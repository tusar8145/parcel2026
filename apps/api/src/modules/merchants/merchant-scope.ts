import { z } from "zod";
import type { Db } from "../../common/prisma.service";
import type { Actor } from "../../common/auth/actor";
import { forbidden } from "../../common/errors";

/**
 * "All merchants" in the merchant panel: `merchantId=all` (with `merchantType`) on the lists and counts that support
 * it means every ACTIVE merchant of that type the signed-in person is an owner or staff member of — re-checked in the
 * database, never anyone else's. Staff and API keys get 403.
 */
export const ALL_MERCHANTS = "all";
export const merchantTypeQuery = z.enum(["ECOMMERCE", "BANKING_FINANCIAL"], "Choose ECOMMERCE or BANKING_FINANCIAL");
/** A merchant id, or "all" (the person's active merchants). */
export const merchantIdOrAll = z.union([z.literal(ALL_MERCHANTS), z.uuid("merchantId must be a valid id or all")]);
export const merchantScopeShape = { merchantId: merchantIdOrAll.optional(), merchantType: merchantTypeQuery.optional() };

export async function merchantScopeIds(db: Db, actor: Actor, type?: "ECOMMERCE" | "BANKING_FINANCIAL"): Promise<string[]> {
  if (actor.kind !== "user") throw forbidden("All merchants is for people who belong to merchant accounts");
  const rows = await db.userRole.findMany({
    where: { userId: actor.userId, role: { in: ["MERCHANT_OWNER", "MERCHANT_STAFF"] }, merchant: { status: "ACTIVE", ...(type ? { type } : {}) } },
    select: { merchantId: true },
  });
  const ids = [...new Set(rows.map(r => r.merchantId).filter((id): id is string => !!id))];
  if (!ids.length) throw forbidden("You're not a member of an active merchant account");
  return ids;
}

/** Owner of every one of these merchants: owner-only figures and columns (charges) show in All merchants then. */
export async function ownsAll(db: Db, actor: Actor, ids: string[]): Promise<boolean> {
  if (actor.kind !== "user" || !ids.length) return false;
  const owned = await db.userRole.findMany({ where: { userId: actor.userId, role: "MERCHANT_OWNER", merchantId: { in: ids } }, select: { merchantId: true } });
  return new Set(owned.map(r => r.merchantId)).size === ids.length;
}
