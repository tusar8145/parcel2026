import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import { operationNow } from "../../common/operation-time";
import { z } from "zod";
import { TERMINAL_STATUSES, type ParcelStatus } from "@delivery-fast/shared";
import { PrismaService, type Db } from "../../common/prisma.service";
import { AuditService } from "../../common/audit.service";
import { RealtimeService } from "../../common/realtime.service";
import { nextNumber } from "../../common/counters";
import { AppError, conflict, forbidden, notFound } from "../../common/errors";
import { pageArgs, pageQuerySchema, toPage } from "../../common/pagination";
import { actorLabel, merchantIdsOf, type Actor } from "../../common/auth/actor";
import type { RequestMeta } from "../../common/auth/decorators";
import type { Parcel, Prisma, ReturnRun } from "../../generated/prisma/client";
import { WebhooksService } from "../notifications/webhooks.service";
import { InboxService } from "../notifications/inbox.service";
import { notifyRider } from "../notifications/new-work";
import { LedgerService } from "../finance/ledger.service";
import { ParcelWorkflowService, parcelEvent, type AfterCommit } from "../parcels/parcel-workflow.service";
import { assertRiderAssignable, opsHubScope } from "../parcels/ops-scope";
import { recordFranchiseReturn } from "../franchise/franchise-commission";
import { ALL_MERCHANTS, merchantScopeIds, merchantScopeShape } from "../merchants/merchant-scope";
import { returnChargeFor } from "./return-charge";
import { codeVariants } from "../ops/ops-common";
import { HubDeskService } from "../parcels/hub-desk.service";
import { centralHubId } from "../money/accounts-config";

/** Standard reasons (free text is also accepted). */
export const RETURN_REASONS = [
  "Recipient refused",
  "Recipient unreachable",
  "Wrong or incomplete address",
  "Recipient asked to cancel",
  "Damaged in transit",
  "Merchant cancelled the order",
  "Delivery attempts exhausted",
] as const;

/** Statuses from which a merchant may ask for a return (picked up, not delivered yet). */
const RETURNABLE: ParcelStatus[] = ["PICKED_UP", "AT_HUB", "IN_TRANSIT", "ASSIGNED", "OUT_FOR_DELIVERY", "RETRY_SCHEDULED", "EXCEPTION"];
/** Statuses operations can put on a return run (the parcel is held by operations). */
const SCHEDULABLE: ParcelStatus[] = ["AT_HUB", "RETRY_SCHEDULED", "EXCEPTION"];

const reason = z.string().trim().min(3, "Enter the reason (at least 3 characters)").max(300, "Use at most 300 characters");

/** Scan desk → Return rider assign: the scanned parcel joins the rider's planned run for its merchant (created when none). */
export const deskReturnAssignSchema = z
  .object({
    code: z.string().trim().min(3).max(64),
    /** Required unless `complete`: the rider taking the returns. */
    riderId: z.uuid("Choose the rider").optional(),
    hubId: z.uuid().optional(),
    /** For parcels without a return reason yet. */
    reason: reason.optional(),
    /** Return complete too: the parcel is returned to its merchant at once (no run to send out, no rider scan). */
    complete: z.boolean().default(false),
    source: z.enum(["CAMERA", "KEYBOARD", "MANUAL"]).default("KEYBOARD"),
  })
  .refine(v => v.complete || !!v.riderId, { message: "Choose the rider", path: ["riderId"] });
export const deskReturnRunsQuerySchema = z.object({ hubId: z.uuid().optional() });
/**
 * Scan desk → Return issue: the scanned parcel goes back to its sender. With a rider, it joins that rider's return run
 * here (the rider takes it straight to the merchant); without one it's on the returns list, and with `toCentral` it is
 * sent on to the central hub in the same scan (where the return runs are made).
 */
export const deskReturnIssueSchema = z.object({
  code: z.string().trim().min(3).max(64),
  reason: reason,
  riderId: z.uuid().optional(),
  toCentral: z.boolean().default(false),
  hubId: z.uuid().optional(),
  source: z.enum(["CAMERA", "KEYBOARD", "MANUAL"]).default("KEYBOARD"),
});
/** Scan desk → Return transfer: a parcel going back to its sender leaves this hub for the central hub. */
export const deskReturnTransferSchema = z.object({
  code: z.string().trim().min(3).max(64),
  hubId: z.uuid().optional(),
  /** For a parcel without a return yet: it's issued with this reason first. */
  reason: reason.optional(),
  source: z.enum(["CAMERA", "KEYBOARD", "MANUAL"]).default("KEYBOARD"),
});
/** The returns at one hub, step by step (Scan desk and the Operations app). */
export const deskReturnsSummaryQuerySchema = z.object({ hubId: z.uuid().optional() });
export const returnRequestSchema = z.object({ reason });
export const listReturnsQuerySchema = pageQuerySchema.extend({
  /** requested: asked for (or scheduled for return), not yet on a run · scheduled: on a run · returned: back with the merchant · received: merchant confirmed. */
  stage: z.enum(["requested", "scheduled", "returned", "received", "all"]).default("all"),
  ...merchantScopeShape,
  q: z.string().trim().max(60).optional(),
});
export const createReturnRunSchema = z.object({
  merchantId: z.uuid("Choose the merchant"),
  trackingIds: z.array(z.string().trim().min(4).max(40)).min(1, "Choose at least one parcel").max(200, "At most 200 parcels per run"),
  hubId: z.uuid().optional(),
  riderId: z.uuid().optional(),
  /** Used for parcels that have no return reason yet. */
  reason: reason.optional(),
  note: z.string().trim().max(500).optional(),
});
export const addToReturnRunSchema = z.object({
  trackingIds: z.array(z.string().trim().min(4).max(40)).min(1, "Choose at least one parcel").max(200, "At most 200 parcels per run"),
  /** Used for parcels that have no return reason yet. */
  reason: reason.optional(),
});
export const dispatchReturnRunSchema = z.object({ riderId: z.uuid().optional() });
export const completeReturnRunSchema = z.object({
  /** Parcels the merchant did not take back (they go back to the hub). Everything else is returned. */
  notReturned: z.array(z.string().trim().min(4).max(40)).max(200).default([]),
  note: z.string().trim().max(500).optional(),
});
export const listReturnRunsQuerySchema = pageQuerySchema.extend({
  status: z.enum(["PLANNED", "OUT_FOR_RETURN", "COMPLETED", "CANCELLED"]).optional(),
  merchantId: z.uuid().optional(),
});

const returnParcelSelect = {
  id: true,
  trackingId: true,
  merchantOrderRef: true,
  status: true,
  recipientName: true,
  recipientPhone: true,
  deliveryZone: true,
  deliveryDistrict: true,
  codAmount: true,
  totalCharge: true,
  attemptCount: true,
  returnReason: true,
  returnRequestedAt: true,
  returnRequestedBy: true,
  returnCharge: true,
  returnReceivedAt: true,
  returnRunId: true,
  updatedAt: true,
  merchant: { select: { id: true, code: true, name: true } },
  currentHub: { select: { id: true, code: true, name: true } },
  returnRun: { select: { id: true, number: true, status: true } },
} satisfies Prisma.ParcelSelect;
type ReturnParcel = Prisma.ParcelGetPayload<{ select: typeof returnParcelSelect }>;

const returnView = (p: ReturnParcel) => ({
  trackingId: p.trackingId,
  merchantOrderRef: p.merchantOrderRef,
  status: p.status,
  stage: p.returnReceivedAt ? "received" : p.status === "RETURNED" ? "returned" : p.status === "RETURN_SCHEDULED" ? "scheduled" : "requested",
  recipientName: p.recipientName,
  recipientPhone: p.recipientPhone,
  deliveryZone: p.deliveryZone,
  deliveryDistrict: p.deliveryDistrict,
  codAmount: Number(p.codAmount),
  totalCharge: Number(p.totalCharge),
  attemptCount: p.attemptCount,
  reason: p.returnReason,
  requestedAt: p.returnRequestedAt,
  requestedBy: p.returnRequestedBy,
  returnCharge: p.returnCharge == null ? null : Number(p.returnCharge),
  receivedAt: p.returnReceivedAt,
  merchant: p.merchant,
  hub: p.currentHub,
  run: p.returnRun,
  updatedAt: p.updatedAt,
});

const runInclude = {
  merchant: { select: { id: true, code: true, name: true, pickupAddress: true, pickupArea: true, pickupDistrict: true, contactPhone: true } },
  parcels: { select: returnParcelSelect, orderBy: { trackingId: "asc" } },
} satisfies Prisma.ReturnRunInclude;
type RunWithParcels = Prisma.ReturnRunGetPayload<{ include: typeof runInclude }>;

const runView = (r: RunWithParcels | (ReturnRun & { merchant: RunWithParcels["merchant"]; _count?: { parcels: number } })) => ({
  id: r.id,
  number: r.number,
  status: r.status,
  merchant: r.merchant,
  hubId: r.hubId,
  riderId: r.riderId,
  note: r.note,
  createdAt: r.createdAt,
  dispatchedAt: r.dispatchedAt,
  completedAt: r.completedAt,
  parcelCount: "parcels" in r ? r.parcels.length : (r._count?.parcels ?? 0),
  ...("parcels" in r ? { parcels: r.parcels.map(returnView), returnCharges: r.parcels.reduce((a, p) => a + Number(p.returnCharge ?? 0), 0) } : {}),
});

const isStaff = (actor: Actor) => actor.permissions.has("parcel:read:any");

/**
 * Return to merchant (RTO). Merchants ask for a return of a parcel that can't be delivered;
 * operations put returnable parcels on a return run (RETURN_SCHEDULED, with the return charge
 * from the rate card's returnPercent), take them back (RETURNED) and the merchant confirms
 * receipt. Status changes go through ParcelWorkflowService (webhooks, SMS, live updates).
 */
@Injectable()
export class ReturnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly workflow: ParcelWorkflowService,
    private readonly webhooks: WebhooksService,
    private readonly ledger: LedgerService,
    private readonly realtime: RealtimeService,
  ) {}

  /** In-app / push notifications (property injection keeps the constructor stable). */
  @Inject(InboxService) private readonly inbox!: InboxService;
  @Inject(HubDeskService) private readonly desk!: HubDeskService;

  /** The rider of a return run hears about it (bell and rider app push). */
  private notifyRunRider(db: Db, riderId: string | null | undefined, number: string, parcels: number) {
    return notifyRider(this.inbox, db, riderId, { type: "rider.return_run", title: `Return run ${number}`, body: `${parcels} parcel(s) to take back to the merchant`, page: "Scan parcel" });
  }

  /**
   * The reasons offered on return requests: the list super admins keep in Shared catalogs &
   * locations (platform-config `returnReasons`), else the standard ones. Free text is accepted too.
   */
  async reasons(): Promise<{ reasons: string[] }> {
    const setting = await this.prisma.setting.findUnique({ where: { key: "platform-config" } });
    const saved = (setting?.value as { returnReasons?: unknown } | null)?.returnReasons;
    const list = Array.isArray(saved) ? [...new Set(saved.filter((r): r is string => typeof r === "string").map(r => r.trim()).filter(r => r.length >= 3 && r.length <= 300))] : [];
    return { reasons: list.length ? list : [...RETURN_REASONS] };
  }

  private scope(actor: Actor): Prisma.ParcelWhereInput {
    if (isStaff(actor)) return {};
    const merchants = merchantIdsOf(actor);
    return merchants.length ? { merchantId: { in: merchants } } : { id: "00000000-0000-0000-0000-000000000000" };
  }

  private async ownParcel(db: Db, actor: Actor, trackingId: string) {
    const parcel = await db.parcel.findFirst({ where: { AND: [{ trackingId: trackingId.trim().toUpperCase() }, this.scope(actor), { merchantId: { not: null } }] } });
    if (!parcel) throw notFound("Parcel");
    return parcel;
  }

  // ───────────── merchant side ─────────────

  async list(actor: Actor, query: z.infer<typeof listReturnsQuerySchema>) {
    // "all": the member's active merchants (merchant panel › All merchants).
    const merchantWhere: Prisma.ParcelWhereInput["merchantId"] =
      query.merchantId === ALL_MERCHANTS ? { in: await merchantScopeIds(this.prisma, actor, query.merchantType) } : (query.merchantId ?? { not: null });
    if (query.merchantId && query.merchantId !== ALL_MERCHANTS && !isStaff(actor) && !merchantIdsOf(actor).includes(query.merchantId)) throw forbidden("You're not a member of this merchant");
    const stageWhere: Record<string, Prisma.ParcelWhereInput> = {
      // Asked for and not on a run yet, including parcels scheduled for return without a run.
      requested: { OR: [{ returnRequestedAt: { not: null }, status: { in: RETURNABLE } }, { status: "RETURN_SCHEDULED", returnRunId: null }] },
      scheduled: { status: "RETURN_SCHEDULED" },
      returned: { status: "RETURNED", returnReceivedAt: null },
      received: { status: "RETURNED", returnReceivedAt: { not: null } },
      all: { OR: [{ returnRequestedAt: { not: null } }, { status: { in: ["RETURN_SCHEDULED", "RETURNED"] } }] },
    };
    const q = query.q?.toUpperCase();
    const rows = await this.prisma.parcel.findMany({
      where: {
        AND: [
          this.scope(actor),
          { merchantId: merchantWhere },
          stageWhere[query.stage],
          q ? { OR: [{ trackingId: { contains: q } }, { merchantOrderRef: { contains: query.q, mode: "insensitive" } }, { recipientName: { contains: query.q, mode: "insensitive" } }] } : {},
        ],
      },
      select: returnParcelSelect,
      ...pageArgs(query),
    });
    const page = toPage(rows, query.limit);
    return { items: page.items.map(returnView), nextCursor: page.nextCursor };
  }

  /** The merchant (or operations) asks for the parcel to come back instead of further delivery attempts. */
  async request(actor: Actor, trackingId: string, input: z.infer<typeof returnRequestSchema>, meta: RequestMeta) {
    const after = this.workflow.newAfterCommit();
    const updated = await this.prisma.$transaction(async tx => {
      const parcel = await this.ownParcel(tx, actor, trackingId);
      const status = parcel.status as ParcelStatus;
      if (status === "PENDING_CONFIRMATION" || status === "PICKUP_ASSIGNED" || status === "PICKUP_CONFIRMED")
        throw new AppError("NOT_PICKED_UP", "This parcel hasn't been picked up yet. Cancel the pickup instead.", HttpStatus.CONFLICT);
      if (status === "RETURN_SCHEDULED" || status === "RETURNED") throw conflict("RETURN_IN_PROGRESS", "This parcel is already being returned");
      if (TERMINAL_STATUSES.includes(status) || !RETURNABLE.includes(status)) throw conflict("NOT_RETURNABLE", "This parcel can no longer be returned");
      if (parcel.returnRequestedAt) throw conflict("RETURN_ALREADY_REQUESTED", "A return was already requested for this parcel");
      const by = actorLabel(actor);
      const { count } = await tx.parcel.updateMany({
        where: { id: parcel.id, version: parcel.version },
        data: { returnReason: input.reason, returnRequestedAt: operationNow(), returnRequestedBy: by, version: { increment: 1 } },
      });
      if (!count) throw conflict("PARCEL_CHANGED", "This parcel was just updated by someone else. Refresh and try again.");
      await tx.trackingEvent.create({
        data: {
          parcelId: parcel.id,
          createdAt: operationNow(),
          status: parcel.status,
          title: "Return requested",
          description: `Return to sender requested: ${input.reason}`,
          location: "Delivery Fast",
          actorUserId: actor.kind === "user" ? actor.userId : null,
          actorLabel: by,
        },
      });
      after.webhooks.push(...(await this.webhooks.emit(tx, parcel.merchantId, "shipment.return_requested", { trackingId: parcel.trackingId, merchantOrderRef: parcel.merchantOrderRef, reason: input.reason, at: operationNow().toISOString() })));
      await this.audit.record(actor, { action: "parcel.return_request", entityType: "parcel", entityId: parcel.id, data: { trackingId: parcel.trackingId, reason: input.reason } }, meta, tx);
      const fresh = await tx.parcel.findUniqueOrThrow({ where: { id: parcel.id } });
      after.realtime.push({ ...parcelEvent(fresh), staffPermission: "parcel:read:any" });
      return fresh;
    });
    await this.workflow.flush(after);
    return this.one(updated.id);
  }

  /** The merchant confirms the returned parcel reached them. */
  async confirmReceived(actor: Actor, trackingId: string, meta: RequestMeta) {
    const after = this.workflow.newAfterCommit();
    const updated = await this.prisma.$transaction(async tx => {
      const parcel = await this.ownParcel(tx, actor, trackingId);
      if (parcel.status !== "RETURNED") throw conflict("NOT_RETURNED", "Only returned parcels can be confirmed as received");
      if (parcel.returnReceivedAt) return parcel;
      const now = operationNow();
      await tx.parcel.update({ where: { id: parcel.id }, data: { returnReceivedAt: now, version: { increment: 1 } } });
      await tx.trackingEvent.create({
        data: {
          parcelId: parcel.id,
          createdAt: operationNow(),
          status: "RETURNED",
          title: "Return received",
          description: "The sender confirmed they received the returned parcel.",
          actorUserId: actor.kind === "user" ? actor.userId : null,
          actorLabel: actorLabel(actor),
        },
      });
      after.webhooks.push(...(await this.webhooks.emit(tx, parcel.merchantId, "shipment.return_received", { trackingId: parcel.trackingId, merchantOrderRef: parcel.merchantOrderRef, at: now.toISOString() })));
      await this.audit.record(actor, { action: "parcel.return_received", entityType: "parcel", entityId: parcel.id, data: { trackingId: parcel.trackingId } }, meta, tx);
      const fresh = await tx.parcel.findUniqueOrThrow({ where: { id: parcel.id } });
      after.realtime.push({ ...parcelEvent(fresh), staffPermission: "parcel:read:any" });
      return fresh;
    });
    await this.workflow.flush(after);
    return this.one(updated.id);
  }

  private async one(id: string) {
    return returnView(await this.prisma.parcel.findUniqueOrThrow({ where: { id }, select: returnParcelSelect }));
  }

  // ───────────── operations: return runs ─────────────

  async listRuns(actor: Actor, query: z.infer<typeof listReturnRunsQuerySchema>) {
    const hubs = opsHubScope(actor);
    const rows = await this.prisma.returnRun.findMany({
      where: { status: query.status, merchantId: query.merchantId, ...(hubs ? { hubId: { in: hubs } } : {}) },
      include: { merchant: runInclude.merchant, _count: { select: { parcels: true } } },
      ...pageArgs(query),
    });
    const page = toPage(rows, query.limit);
    return { items: page.items.map(r => runView(r)), nextCursor: page.nextCursor };
  }

  async run(actor: Actor, id: string) {
    const run = await this.prisma.returnRun.findUnique({ where: { id }, include: runInclude });
    const hubs = opsHubScope(actor);
    if (!run || (hubs && run.hubId && !hubs.includes(run.hubId))) throw notFound("Return run");
    return runView(run);
  }

  private async rider(db: Db, riderId: string | undefined, actor?: Actor) {
    if (!riderId) return null;
    const rider = await db.rider.findUnique({ where: { id: riderId }, include: { user: { select: { status: true } } } });
    if (!rider || !rider.active || rider.user.status !== "ACTIVE") throw new AppError("RIDER_UNAVAILABLE", "That rider isn't active", HttpStatus.UNPROCESSABLE_ENTITY);
    if (actor) await assertRiderAssignable(db, actor, rider.id);
    return rider;
  }

  /** Plans a run for one merchant: each parcel moves to RETURN_SCHEDULED with its return charge. */
  async createRun(actor: Actor, input: z.infer<typeof createReturnRunSchema>, meta: RequestMeta) {
    const after = this.workflow.newAfterCommit();
    const hubs = opsHubScope(actor);
    if (hubs && input.hubId && !hubs.includes(input.hubId)) throw forbidden("You can only plan return runs for your own hub");
    const id = await this.prisma.$transaction(
      async tx => {
        const merchant = await tx.merchant.findUnique({ where: { id: input.merchantId }, select: { id: true } });
        if (!merchant) throw notFound("Merchant");
        await this.rider(tx, input.riderId, actor);
        const ids = [...new Set(input.trackingIds.map(t => t.toUpperCase()))];
        const parcels = await this.runnable(tx, ids, input.merchantId, input.reason, hubs);
        const run = await tx.returnRun.create({
          data: {
            number: await nextNumber(tx, "RR"),
            merchantId: input.merchantId,
            hubId: input.hubId ?? parcels.find(p => p.currentHubId)?.currentHubId ?? null,
            riderId: input.riderId,
            note: input.note,
            createdById: actor.kind === "user" ? actor.userId : null,
          },
        });
        for (const parcel of parcels) await this.schedule(tx, actor, parcel, run, input.reason, meta, after);
        await this.notifyRunRider(tx, input.riderId, run.number, parcels.length);
        await this.audit.record(actor, { action: "return_run.create", entityType: "return_run", entityId: run.id, data: { number: run.number, merchantId: input.merchantId, trackingIds: ids } }, meta, tx);
        return run.id;
      },
      { timeout: 30_000 },
    );
    await this.workflow.flush(after);
    this.publishRun(id, input.merchantId);
    return this.run(actor, id);
  }

  /**
   * The parcels for a run of this merchant, or PARCELS_NOT_RETURNABLE with one line per problem. Parcels
   * already scheduled for return without a run (e.g. "Return to sender" in Courier Operations) join it too.
   */
  private async runnable(tx: Db, ids: string[], merchantId: string, reasonText: string | undefined, hubs: string[] | null) {
    const parcels = await tx.parcel.findMany({ where: { trackingId: { in: ids } } });
    const problems: { trackingId: string; message: string }[] = [];
    for (const t of ids) {
      const p = parcels.find(x => x.trackingId === t);
      if (!p) problems.push({ trackingId: t, message: "Not found" });
      else if (p.merchantId !== merchantId) problems.push({ trackingId: t, message: "Belongs to another merchant" });
      else if (p.status === "RETURN_SCHEDULED" && p.returnRunId) problems.push({ trackingId: t, message: "Is already on a return run" });
      else if (p.status !== "RETURN_SCHEDULED" && !SCHEDULABLE.includes(p.status as ParcelStatus))
        problems.push({ trackingId: t, message: `Is ${p.status}; only parcels at a hub, awaiting retry or in exception can be returned` });
      else if (!p.returnReason && !reasonText) problems.push({ trackingId: t, message: "Has no return reason; enter one for the run" });
      else if (hubs && p.currentHubId && !hubs.includes(p.currentHubId)) problems.push({ trackingId: t, message: "Is held at another hub" });
    }
    if (problems.length) throw new AppError("PARCELS_NOT_RETURNABLE", `${problems.length} parcel(s) can't go on this run`, HttpStatus.UNPROCESSABLE_ENTITY, { problems });
    return parcels;
  }

  /** Adds parcels to a planned run of their merchant (the same checks and RETURN_SCHEDULED step as a new run). */
  async addToRun(actor: Actor, id: string, input: z.infer<typeof addToReturnRunSchema>, meta: RequestMeta) {
    const after = this.workflow.newAfterCommit();
    const hubs = opsHubScope(actor);
    let merchantId = "";
    await this.prisma.$transaction(
      async tx => {
        const run = await this.runForUpdate(tx, actor, id);
        merchantId = run.merchantId;
        if (run.status !== "PLANNED") throw conflict("RUN_NOT_PLANNED", "Parcels can only be added to a planned run");
        const ids = [...new Set(input.trackingIds.map(t => t.toUpperCase()))];
        const parcels = await this.runnable(tx, ids, run.merchantId, input.reason, hubs);
        for (const parcel of parcels) await this.schedule(tx, actor, parcel, run, input.reason, meta, after);
        await this.audit.record(actor, { action: "return_run.add_parcels", entityType: "return_run", entityId: run.id, data: { number: run.number, trackingIds: ids } }, meta, tx);
      },
      { timeout: 30_000 },
    );
    await this.workflow.flush(after);
    this.publishRun(id, merchantId);
    return this.run(actor, id);
  }

  private async schedule(tx: Db, actor: Actor, parcel: Parcel, run: ReturnRun, fallbackReason: string | undefined, meta: RequestMeta, after: AfterCommit) {
    const reasonText = parcel.returnReason ?? fallbackReason!;
    // Already scheduled for return (without a run): it joins the run, no status change.
    if (parcel.status === "RETURN_SCHEDULED") {
      const { count } = await tx.parcel.updateMany({
        where: { id: parcel.id, version: parcel.version, status: "RETURN_SCHEDULED", returnRunId: null },
        data: { returnRunId: run.id, returnReason: reasonText, returnCharge: parcel.returnCharge ?? returnChargeFor(parcel), deliveryRiderId: null, version: { increment: 1 } },
      });
      if (!count) throw conflict("PARCEL_CHANGED", `${parcel.trackingId} was just updated by someone else. Refresh and try again.`);
      await tx.trackingEvent.create({
        data: {
          parcelId: parcel.id,
          createdAt: operationNow(),
          status: "RETURN_SCHEDULED",
          title: `Added to return run ${run.number}`,
          description: `The parcel will be returned to the sender (${reasonText}).`,
          visibility: "INTERNAL",
          actorUserId: actor.kind === "user" ? actor.userId : null,
          actorLabel: actorLabel(actor),
          metadata: { returnRunId: run.id, returnRun: run.number },
        },
      });
      const fresh = await tx.parcel.findUniqueOrThrow({ where: { id: parcel.id } });
      after.realtime.push({ ...parcelEvent(fresh), staffPermission: "parcel:read:any" });
      return;
    }
    await this.workflow.transition(
      tx,
      parcel,
      {
        to: "RETURN_SCHEDULED",
        actorRole: "ops",
        data: {
          returnRunId: run.id,
          returnReason: reasonText,
          returnRequestedAt: parcel.returnRequestedAt ?? operationNow(),
          returnRequestedBy: parcel.returnRequestedBy ?? actorLabel(actor),
          returnCharge: parcel.returnCharge ?? returnChargeFor(parcel),
          deliveryRiderId: null,
        },
        description: `The parcel will be returned to the sender (${reasonText}).`,
        metadata: { returnRunId: run.id, returnRun: run.number },
      },
      actor,
      meta,
      after,
    );
  }

  async dispatchRun(actor: Actor, id: string, input: z.infer<typeof dispatchReturnRunSchema>, meta: RequestMeta) {
    await this.prisma.$transaction(async tx => {
      const run = await this.runForUpdate(tx, actor, id);
      if (run.status !== "PLANNED") throw conflict("RUN_NOT_PLANNED", "Only planned runs can be dispatched");
      const riderId = input.riderId ?? run.riderId;
      if (!riderId) throw new AppError("RIDER_REQUIRED", "Choose the rider taking the parcels back", HttpStatus.UNPROCESSABLE_ENTITY);
      await this.rider(tx, riderId, actor);
      await tx.returnRun.update({ where: { id }, data: { status: "OUT_FOR_RETURN", riderId, dispatchedAt: operationNow() } });
      if (riderId !== run.riderId) await this.notifyRunRider(tx, riderId, run.number, await tx.parcel.count({ where: { returnRunId: id, status: "RETURN_SCHEDULED" } }));
      await this.audit.record(actor, { action: "return_run.dispatch", entityType: "return_run", entityId: id, data: { riderId } }, meta, tx);
    });
    const run = await this.run(actor, id);
    this.publishRun(id, run.merchant.id);
    return run;
  }

  /** Marks the run's parcels RETURNED (except those the merchant didn't take back, which go back to the hub). */
  async completeRun(actor: Actor, id: string, input: z.infer<typeof completeReturnRunSchema>, meta: RequestMeta) {
    const after = this.workflow.newAfterCommit();
    let merchantId = "";
    await this.prisma.$transaction(
      async tx => {
        const run = await this.runForUpdate(tx, actor, id);
        merchantId = run.merchantId;
        if (run.status !== "OUT_FOR_RETURN" && run.status !== "PLANNED") throw conflict("RUN_CLOSED", `This run is already ${run.status.toLowerCase()}`);
        const parcels = await tx.parcel.findMany({ where: { returnRunId: id, status: "RETURN_SCHEDULED" } });
        const notReturned = new Set(input.notReturned.map(t => t.toUpperCase()));
        for (const parcel of parcels) {
          if (notReturned.has(parcel.trackingId)) {
            await this.workflow.transition(
              tx,
              parcel,
              { to: "AT_HUB", actorRole: "ops", data: { returnRunId: null }, title: "Return not completed", description: "The return couldn't be completed; the parcel is back at the hub.", internalNote: input.note },
              actor,
              meta,
              after,
            );
            continue;
          }
          const returned = await this.workflow.transition(tx, parcel, { to: "RETURNED", actorRole: "ops", data: { deliveredAt: null }, metadata: { returnRunId: id } }, actor, meta, after);
          // A franchise rider took it back: the rider's return pay and the franchise's return commission.
          if (run.riderId) await recordFranchiseReturn(tx, this.ledger, { riderId: run.riderId, parcel: returned });
        }
        await tx.returnRun.update({ where: { id }, data: { status: "COMPLETED", completedAt: operationNow(), note: input.note ?? run.note } });
        await this.audit.record(actor, { action: "return_run.complete", entityType: "return_run", entityId: id, data: { notReturned: [...notReturned] } }, meta, tx);
      },
      { timeout: 30_000 },
    );
    await this.workflow.flush(after);
    this.publishRun(id, merchantId);
    return this.run(actor, id);
  }

  // ───────────── scan desk ─────────────

  /**
   * Return rider assign (Scan desk): the scanned parcel goes on the chosen rider's planned run for its merchant at
   * this hub, created when there's none (createRun / addToRun, so every return rule applies). Never throws for a
   * parcel problem: the answer says what happened.
   */
  async deskAssign(actor: Actor, input: Omit<z.infer<typeof deskReturnAssignSchema>, "complete"> & { complete?: boolean }, meta: RequestMeta) {
    const variants = codeVariants(input.code);
    const parcel = await this.prisma.parcel.findFirst({ where: { trackingId: { in: variants } }, select: { trackingId: true, merchantId: true, currentHubId: true, status: true, returnRunId: true, merchant: { select: { name: true } } } });
    if (!parcel) return { ok: false, outcome: "NOT_FOUND", message: `No parcel found for ${variants[0]}.`, code: variants[0] };
    const id = parcel.trackingId;
    if (!parcel.merchantId) return { ok: false, outcome: "NOT_MERCHANT", message: `${id} isn't a merchant parcel; return runs go to merchants.`, code: id };
    if (parcel.status === "RETURNED") return { ok: true, outcome: "ALREADY_RETURNED", message: `${id} is already returned to the merchant.`, code: id };
    if (parcel.status === "RETURN_SCHEDULED" && parcel.returnRunId) {
      if (input.complete) return this.deskReturnOne(actor, id, parcel.returnRunId, parcel.merchant?.name, meta);
      const on = await this.prisma.returnRun.findUnique({ where: { id: parcel.returnRunId }, select: { number: true } });
      return { ok: true, outcome: "ALREADY_ON_RUN", message: `${id} is already on return run ${on?.number ?? ""}.`, code: id };
    }
    if (!input.complete && !input.riderId) return { ok: false, outcome: "REFUSED", message: "Choose the rider taking the returns.", code: id };
    const scope = opsHubScope(actor);
    const hubId = input.hubId ?? (scope?.length === 1 ? scope[0] : (parcel.currentHubId ?? undefined));
    try {
      const run = await this.prisma.returnRun.findFirst({ where: { merchantId: parcel.merchantId, riderId: input.riderId ?? null, status: "PLANNED", ...(hubId ? { hubId } : {}) }, orderBy: { createdAt: "desc" }, select: { id: true } });
      const result = run
        ? await this.addToRun(actor, run.id, { trackingIds: [id], reason: input.reason }, meta)
        : await this.createRun(actor, { merchantId: parcel.merchantId, trackingIds: [id], hubId, riderId: input.riderId, reason: input.reason }, meta);
      const r = result as { id: string; number: string; parcelCount?: number; parcels?: unknown[]; rider?: { label?: string; name?: string } | null };
      if (input.complete) return this.deskReturnOne(actor, id, r.id, parcel.merchant?.name, meta);
      const count = r.parcelCount ?? r.parcels?.length;
      return { ok: true, outcome: "ASSIGNED", message: `${id} on return run ${r.number} for ${parcel.merchant?.name ?? "the merchant"}${count ? ` (${count} parcel${count === 1 ? "" : "s"})` : ""}.`, code: id, run: r.number };
    } catch (error) {
      if (error instanceof AppError) {
        const res = error.getResponse() as { message?: string; error?: { message?: string; details?: { problems?: { message: string }[] } }; details?: { problems?: { message: string }[] } };
        const problem = res.details?.problems?.[0]?.message ?? res.error?.details?.problems?.[0]?.message;
        return { ok: false, outcome: "REFUSED", message: `${id}: ${problem ?? res.message ?? res.error?.message ?? error.message}`, code: id };
      }
      throw error;
    }
  }

  /**
   * Return complete at the desk: this one parcel of the run is RETURNED to its merchant now (the run's other parcels
   * stay as they are; the run is completed when none is left to return). With a franchise rider on the run, the
   * rider's return pay and the franchise's commission are recorded as on a completed run.
   */
  private async deskReturnOne(actor: Actor, trackingId: string, runId: string, merchantName: string | undefined, meta: RequestMeta) {
    const after = this.workflow.newAfterCommit();
    let number = "";
    let merchantId = "";
    try {
      await this.prisma.$transaction(
        async tx => {
          const run = await this.runForUpdate(tx, actor, runId);
          number = run.number;
          merchantId = run.merchantId;
          if (run.status !== "PLANNED" && run.status !== "OUT_FOR_RETURN") throw conflict("RUN_CLOSED", `Return run ${run.number} is already ${run.status.toLowerCase()}`);
          const parcel = await tx.parcel.findFirst({ where: { trackingId, returnRunId: runId, status: "RETURN_SCHEDULED" } });
          if (!parcel) throw conflict("NOT_ON_RUN", `It isn't waiting on return run ${run.number}`);
          const returned = await this.workflow.transition(tx, parcel, { to: "RETURNED", actorRole: "ops", data: { deliveredAt: null }, metadata: { returnRunId: runId, desk: true } }, actor, meta, after);
          if (run.riderId) await recordFranchiseReturn(tx, this.ledger, { riderId: run.riderId, parcel: returned });
          const left = await tx.parcel.count({ where: { returnRunId: runId, status: "RETURN_SCHEDULED" } });
          if (!left) await tx.returnRun.update({ where: { id: runId }, data: { status: "COMPLETED", completedAt: operationNow() } });
          await this.audit.record(actor, { action: "return_run.desk_return", entityType: "return_run", entityId: runId, data: { trackingId, completed: !left } }, meta, tx);
        },
        { timeout: 30_000 },
      );
    } catch (error) {
      if (error instanceof AppError) return { ok: false, outcome: "REFUSED", message: `${trackingId}: ${this.problemOf(error)}`, code: trackingId };
      throw error;
    }
    await this.workflow.flush(after);
    this.publishRun(runId, merchantId);
    return { ok: true, outcome: "RETURNED", message: `${trackingId} returned to ${merchantName ?? "the merchant"} (return run ${number}).`, code: trackingId, run: number };
  }

  /** The planned return runs of the desk's hub(s), to send out. */
  async deskPlannedRuns(actor: Actor, query: z.infer<typeof deskReturnRunsQuerySchema>) {
    const scope = opsHubScope(actor);
    if (scope && query.hubId && !scope.includes(query.hubId)) throw forbidden("You can only see your own hub's return runs");
    const hubIds = query.hubId ? [query.hubId] : scope;
    const runs = await this.prisma.returnRun.findMany({
      where: { status: "PLANNED", ...(hubIds ? { hubId: { in: hubIds } } : {}) },
      include: { merchant: { select: { name: true, code: true } }, _count: { select: { parcels: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const riderIds = [...new Set(runs.map(r => r.riderId).filter((x): x is string => !!x))];
    const riders = riderIds.length ? await this.prisma.rider.findMany({ where: { id: { in: riderIds } }, select: { id: true, code: true, user: { select: { name: true } } } }) : [];
    return {
      items: runs.map(r => {
        const rider = riders.find(x => x.id === r.riderId);
        return { id: r.id, number: r.number, merchant: r.merchant, rider: rider ? `${rider.user.name} (${rider.code})` : null, parcels: r._count.parcels, createdAt: r.createdAt };
      }),
    };
  }

  /** The desk's hub: chosen, else the operator's only hub (hub staff only at their own hubs). */
  private deskHubId(actor: Actor, chosen: string | undefined, fallback?: string | null) {
    const scope = opsHubScope(actor);
    if (scope && chosen && !scope.includes(chosen)) throw forbidden("You can only work at your own hub");
    return chosen ?? (scope?.length === 1 ? scope[0] : (fallback ?? undefined));
  }

  private problemOf(error: AppError) {
    const res = error.getResponse() as { message?: string; error?: { message?: string; details?: { problems?: { message: string }[] } }; details?: { problems?: { message: string }[] } };
    return res.details?.problems?.[0]?.message ?? res.error?.details?.problems?.[0]?.message ?? res.message ?? res.error?.message ?? error.message;
  }

  /**
   * Return issue (Scan desk / Operations app): the parcel goes back to its sender. With a rider: on that rider's return
   * run (Return rider assign; the rider takes it straight to the merchant). Without: the return is requested (on the
   * returns list); with toCentral and a central hub that isn't this one, it also leaves for the central hub (Return
   * transfer). Never throws for a parcel problem.
   */
  async deskIssue(actor: Actor, input: z.infer<typeof deskReturnIssueSchema>, meta: RequestMeta) {
    const variants = codeVariants(input.code);
    const parcel = await this.prisma.parcel.findFirst({ where: { trackingId: { in: variants } }, select: { trackingId: true, merchantId: true, currentHubId: true, status: true, returnRequestedAt: true } });
    if (!parcel) return { ok: false, outcome: "NOT_FOUND", message: `No parcel found for ${variants[0]}.`, code: variants[0] };
    const id = parcel.trackingId;
    if (!parcel.merchantId) return { ok: false, outcome: "NOT_MERCHANT", message: `${id} isn't a merchant parcel; returns go to merchants.`, code: id };
    if (parcel.status === "RETURNED") return { ok: true, outcome: "ALREADY_RETURNED", message: `${id} is already returned to the sender.`, code: id };
    const scope = opsHubScope(actor);
    if (scope && !(parcel.currentHubId && scope.includes(parcel.currentHubId))) return { ok: false, outcome: "OTHER_HUB", message: `${id} isn't at your hub.`, code: id };
    if (input.riderId) return this.deskAssign(actor, { code: id, riderId: input.riderId, hubId: input.hubId, reason: input.reason, source: input.source }, meta);
    if (parcel.status === "RETURN_SCHEDULED") return { ok: true, outcome: "ALREADY_ON_RETURN", message: `${id} is already going back to the sender.`, code: id };
    let issued = false;
    if (!parcel.returnRequestedAt) {
      try {
        await this.request(actor, id, { reason: input.reason }, meta);
        issued = true;
      } catch (error) {
        if (error instanceof AppError) return { ok: false, outcome: "REFUSED", message: `${id}: ${this.problemOf(error)}`, code: id };
        throw error;
      }
    }
    const done = issued ? "return issued" : "return already issued";
    const central = await centralHubId(this.prisma);
    const atCentral = !central || parcel.currentHubId === central;
    if (input.toCentral && !atCentral && parcel.status === "AT_HUB") {
      const sent = await this.deskTransfer(actor, { code: id, hubId: input.hubId, source: input.source }, meta);
      return sent.ok ? { ...sent, outcome: "ISSUED_SENT", message: `${id}: ${done}, ${sent.message.replace(`${id} `, "")}` } : { ...sent, message: `${id}: ${done}, but ${sent.message.replace(`${id}: `, "").replace(`${id} `, "it ")}` };
    }
    const next = atCentral ? "assign a return rider (Return rider assign)" : "send it to the central hub (Hub return)";
    return { ok: true, outcome: issued ? "ISSUED" : "ALREADY_ISSUED", message: `${id}: ${done}; next ${next}.`, code: id };
  }

  /**
   * Return transfer: a parcel going back to its sender, held at this hub, leaves for the central hub (in transit; the
   * central hub receives it with Receive at hub). A parcel without a return is issued first when a reason is given.
   */
  async deskTransfer(actor: Actor, input: z.infer<typeof deskReturnTransferSchema>, meta: RequestMeta) {
    const variants = codeVariants(input.code);
    const parcel = await this.prisma.parcel.findFirst({ where: { trackingId: { in: variants } }, select: { trackingId: true, merchantId: true, currentHubId: true, status: true, returnRequestedAt: true } });
    if (!parcel) return { ok: false, outcome: "NOT_FOUND", message: `No parcel found for ${variants[0]}.`, code: variants[0] };
    const id = parcel.trackingId;
    const central = await centralHubId(this.prisma);
    if (!central) return { ok: false, outcome: "NO_CENTRAL_HUB", message: "No central hub is set yet: a super admin chooses it in Platform settings.", code: id };
    if (parcel.status === "IN_TRANSIT" && parcel.currentHubId === central && parcel.returnRequestedAt)
      return { ok: true, outcome: "ALREADY_IN_TRANSIT", message: `${id} is already on its way to the central hub.`, code: id };
    if (parcel.status !== "AT_HUB") return { ok: false, outcome: "NOT_AT_HUB", message: `${id} isn't held at a hub; receive it first.`, code: id };
    if (parcel.currentHubId === central) return { ok: false, outcome: "AT_CENTRAL", message: `${id} is already at the central hub: assign a return rider.`, code: id };
    const hubId = this.deskHubId(actor, input.hubId, parcel.currentHubId);
    if (hubId && parcel.currentHubId !== hubId) return { ok: false, outcome: "OTHER_HUB", message: `${id} isn't at this hub.`, code: id };
    if (!parcel.returnRequestedAt) {
      if (!parcel.merchantId) return { ok: false, outcome: "NOT_MERCHANT", message: `${id} isn't a merchant parcel; returns go to merchants.`, code: id };
      if (!input.reason) return { ok: false, outcome: "NO_RETURN", message: `${id} isn't going back to the sender: enter the return reason to send it back in the same scan (or record Could not deliver → Return to sender first).`, code: id };
      try {
        await this.request(actor, id, { reason: input.reason }, meta);
      } catch (error) {
        if (error instanceof AppError) return { ok: false, outcome: "REFUSED", message: `${id}: ${this.problemOf(error)}`, code: id };
        throw error;
      }
    }
    const r = (await this.desk.transfer(actor, { code: id, toHubId: central, source: input.source }, meta)) as { ok: boolean; outcome: string; message: string; code?: string };
    return r.ok ? { ...r, outcome: "SENT_TO_CENTRAL" } : r;
  }

  /**
   * The returns at a hub, in the order of the work: issued and held here (to send to the central hub, or at the
   * central hub to put on a run), on the way to the central hub, planned runs to send out, runs out with riders.
   */
  async deskSummary(actor: Actor, query: z.infer<typeof deskReturnsSummaryQuerySchema>) {
    const hubId = this.deskHubId(actor, query.hubId);
    if (!hubId) throw new AppError("HUB_REQUIRED", "Choose the hub", HttpStatus.UNPROCESSABLE_ENTITY);
    const central = await centralHubId(this.prisma);
    const centralHub = central ? await this.prisma.hub.findUnique({ where: { id: central }, select: { id: true, name: true, code: true } }) : null;
    const isCentral = !!central && central === hubId;
    const select = { trackingId: true, returnReason: true, returnRequestedAt: true, recipientName: true, merchant: { select: { name: true, code: true } } } as const;
    const [waiting, coming, planned, out] = await Promise.all([
      this.prisma.parcel.findMany({ where: { currentHubId: hubId, status: "AT_HUB", returnRequestedAt: { not: null }, merchantId: { not: null } }, select, orderBy: { returnRequestedAt: "asc" }, take: 300 }),
      isCentral ? this.prisma.parcel.findMany({ where: { currentHubId: hubId, status: "IN_TRANSIT", returnRequestedAt: { not: null } }, select, orderBy: { updatedAt: "asc" }, take: 300 }) : Promise.resolve([]),
      this.prisma.returnRun.count({ where: { hubId, status: "PLANNED" } }),
      this.prisma.returnRun.count({ where: { hubId, status: "OUT_FOR_RETURN" } }),
    ]);
    const view = (p: (typeof waiting)[number]) => ({ trackingId: p.trackingId, merchant: p.merchant?.name ?? null, reason: p.returnReason, recipient: p.recipientName, requestedAt: p.returnRequestedAt });
    return {
      hubId,
      centralHub,
      isCentral,
      /** Issued and held here: at the central hub (or with no central hub set) to put on a run, elsewhere to send on. */
      waiting: { count: waiting.length, next: isCentral || !central ? "ASSIGN_RIDER" : "TRANSFER", items: waiting.map(view) },
      /** On the way to this (the central) hub: receive them with Receive at hub. */
      coming: { count: coming.length, items: coming.map(view) },
      plannedRuns: planned,
      outForReturn: out,
    };
  }

  /** Cancels a planned run: its parcels go back to the hub (the return request stays). */
  async cancelRun(actor: Actor, id: string, meta: RequestMeta) {
    const after = this.workflow.newAfterCommit();
    let merchantId = "";
    await this.prisma.$transaction(
      async tx => {
        const run = await this.runForUpdate(tx, actor, id);
        merchantId = run.merchantId;
        if (run.status !== "PLANNED") throw conflict("RUN_NOT_PLANNED", "Only planned runs can be cancelled");
        const parcels = await tx.parcel.findMany({ where: { returnRunId: id, status: "RETURN_SCHEDULED" } });
        for (const parcel of parcels)
          await this.workflow.transition(
            tx,
            parcel,
            { to: "AT_HUB", actorRole: "ops", data: { returnRunId: null }, title: "Return run cancelled", description: "The parcel is back at the hub awaiting the next return run." },
            actor,
            meta,
            after,
          );
        await tx.returnRun.update({ where: { id }, data: { status: "CANCELLED", completedAt: new Date() } });
        await this.audit.record(actor, { action: "return_run.cancel", entityType: "return_run", entityId: id, data: {} }, meta, tx);
      },
      { timeout: 30_000 },
    );
    await this.workflow.flush(after);
    this.publishRun(id, merchantId);
    return this.run(actor, id);
  }

  private async runForUpdate(tx: Db, actor: Actor, id: string) {
    await tx.$executeRaw`SELECT 1 FROM return_runs WHERE id = ${id}::uuid FOR UPDATE`;
    const run = await tx.returnRun.findUnique({ where: { id } });
    const hubs = opsHubScope(actor);
    if (!run || (hubs && run.hubId && !hubs.includes(run.hubId))) throw notFound("Return run");
    return run;
  }

  private publishRun(id: string, merchantId: string) {
    this.realtime.publish({ type: "return_run.updated", id, staffPermission: "parcel:dispatch", data: { merchantId } });
  }
}
