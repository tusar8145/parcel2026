/**
 * Scan desk › Rider operation: the rider app's steps, done for the rider each scanned parcel is assigned to (no rider is
 * chosen): hub-desk/rider-op/parcels/:trackingId/… on the server finds the parcel's pickup rider, delivery rider or
 * return run's rider and refuses a parcel without one; then the rider app's own rules, the rider's pay and cash.
 * Pickup from merchant, Receive from hub (optional, a check only), Start deliveries, Deliver (code, signature or photo;
 * cash; partial), Could not deliver (reason; try again / return to sender) and Returned to merchant. The rider app's
 * wording (mobile/rider_app/lib/scan.dart, deliveries.dart).
 */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError, describe } from "@panel/lib/api";
import { num } from "@panel/lib/format";
import { Button, Panel } from "@panel/ui/kit";
import { Select } from "@panel/ui/Select";
import { LogList, shrink, type LogEntry } from "./deskShared";
import { normalizeScan, ScanInput, type ScanInputHandle } from "./scanner";

type Step = "pickup" | "receive" | "start" | "deliver" | "failed" | "returned";
const STEPS: [Step, string][] = [
  ["pickup", "Pickup from merchant"],
  ["receive", "Receive from hub (optional)"],
  ["start", "Start deliveries"],
  ["deliver", "Deliver"],
  ["failed", "Could not deliver"],
  ["returned", "Returned to merchant"],
];
const HINT: Record<Step, string> = {
  pickup: "At a merchant: scan each parcel they hand over. It is collected by the parcel's pickup rider.",
  receive: "At the hub: scan the parcels given to a rider to see whose they are (deliveries and returns). Nothing changes.",
  start: "Before the rider leaves: scan each parcel as it is loaded. It goes out with its delivery rider; the recipient gets the delivery code by SMS.",
  deliver: "At the door: scan the parcel, then the cash and the proof. The cash is held by the parcel's delivery rider.",
  failed: "Choose the reason and what happens next once, then scan each parcel it applies to.",
  returned: "Scan each parcel the merchant takes back. It counts for the rider of its return run.",
};
/** Fallback while the super admin's list loads (GET /delivery/fail-reasons). */
const REASONS = ["Recipient unavailable", "Incorrect address", "Recipient refused", "Unable to contact recipient", "Access / safety issue"];
const PROOF_LABEL: Record<string, string> = { OTP: "Recipient's code", SIGNATURE: "Signature", PHOTO: "Photo", NONE: "No proof" };
/** The statuses a delivery can be completed from (as the rider app's list). */
const DELIVERABLE = ["ASSIGNED", "OUT_FOR_DELIVERY", "RETRY_SCHEDULED", "EXCEPTION"];
const taka = (n: number) => `৳${num(n)}`;

interface TaskParcel {
  trackingId: string;
  status: string;
  statusLabel?: string;
  recipient?: { name?: string | null; phone?: string | null } | null;
  merchant?: { name?: string } | null;
  codAmount?: number | string | null;
  proofRequired?: boolean;
  proofMethods?: string[];
  deliveryCodeSent?: boolean;
  devDeliveryCode?: string | null;
}
interface Rider {
  id: string;
  code: string;
  name: string;
}
/** GET hub-desk/rider-op/parcels/:trackingId: the parcel and the rider it is assigned to. */
interface Assigned {
  trackingId: string;
  step: "pickup" | "delivery" | "return";
  rider: Rider;
  parcel: TaskParcel;
}
/** A refusal for the log: the code first, unless the message starts with it. */
const said = (code: string, message: string) => (message.startsWith(code) ? message : `${code}: ${message}`);
const who = (r?: Rider | null) => (r ? `${r.code} · ${r.name}` : "the rider");

/** Kept while the panel is open (switching tabs keeps the work). */
const rop = {
  step: "pickup" as Step,
  reason: "",
  next: "RETRY",
  note: "",
  receivedBy: "",
  logs: { pickup: [], receive: [], start: [], deliver: [], failed: [], returned: [] } as Record<Step, LogEntry[]>,
};

/** The parcel's assigned rider does the step (the answer names the rider). */
const at = (code: string, path = "") => `/hub-desk/rider-op/parcels/${encodeURIComponent(code)}${path}`;
const post = (code: string, path: string, body: Record<string, unknown>) => api<Record<string, unknown> & { rider?: Rider }>(at(code, path), { method: "POST", body });

export default function RiderOperation() {
  const [, force] = useState(0);
  const redraw = () => force(n => n + 1);
  const set = (patch: Partial<typeof rop>) => (Object.assign(rop, patch), redraw());
  const add = (step: Step, entry: LogEntry) => {
    rop.logs[step] = [entry, ...rop.logs[step]].slice(0, 100);
    redraw();
  };

  return (
    <Panel title="Rider operation" subtitle="Scan a parcel: the step is done for the rider it is assigned to, with the rider app's own rules. A parcel with no rider assigned is refused. You are recorded as the one who entered it.">
      <div className="panel-body">
        <div className="row" role="tablist" aria-label="Rider steps" style={{ gap: 6, flexWrap: "wrap", margin: "0 0 10px" }}>
          {STEPS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={rop.step === id} className={`button sm${rop.step === id ? " primary" : ""}`} onClick={() => set({ step: id })}>
              {label}
            </button>
          ))}
        </div>
        <p className="muted" style={{ margin: "0 0 10px", fontSize: 12.5 }}>
          {HINT[rop.step]}
        </p>
        <StepBody key={rop.step} step={rop.step} add={add} set={set} />
        <LogList entries={rop.logs[rop.step]} />
      </div>
    </Panel>
  );
}

interface StepProps {
  step: Step;
  add: (step: Step, entry: LogEntry) => void;
  set: (patch: Partial<typeof rop>) => void;
}

function StepBody(props: StepProps) {
  switch (props.step) {
    case "pickup":
      return <ScanStep {...props} label="Scan each parcel the merchant hands over" run={code => post(code, "/pickup", { outcome: "COLLECTED" }).then(r => `${code} collected · ${who(r.rider)}`)} />;
    case "receive":
      return <ReceiveStep {...props} />;
    case "start":
      return <ScanStep {...props} label="Scan each parcel as the rider loads it" run={code => post(code, "/start-delivery", {}).then(r => `${code} out for delivery with ${who(r.rider)} · code sent to the recipient`)} />;
    case "deliver":
      return <DeliverStep {...props} />;
    case "failed":
      return <FailedStep {...props} />;
    case "returned":
      return <ReturnedStep {...props} />;
  }
}

/** One scan box: each code runs the step; the answer (or the API's refusal) goes to the log. */
function ScanStep({ step, add, label, run, children }: StepProps & { label: string; run: (code: string) => Promise<string>; children?: React.ReactNode }) {
  const box = useRef<ScanInputHandle>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function scan(raw: string) {
    const code = normalizeScan(raw);
    queue.current = queue.current.then(async () => {
      try {
        const message = await run(code);
        box.current?.feedback(true, message);
        add(step, { tone: "", message, at: new Date() });
      } catch (error) {
        // The API's refusal as it says it; a check of our own (Receive from hub) as written.
        const message = said(code, error instanceof ApiError || !(error instanceof Error) ? describe(error) : error.message);
        box.current?.feedback(false, message);
        add(step, { tone: "bad", message, at: new Date() });
      }
    });
  }
  return (
    <>
      {children}
      <ScanInput ref={box} onScan={scan} label={label} id="ropScan" />
    </>
  );
}

function ReceiveStep(props: StepProps) {
  return (
    <ScanStep
      {...props}
      label="Scan each parcel the hub gives the rider"
      run={async code => {
        const a = await api<Assigned>(at(code));
        if (a.step === "pickup") throw new Error(`still a pickup of ${who(a.rider)}, not at the hub yet.`);
        return a.step === "return" ? `${code} is on ${who(a.rider)}'s return run` : `${code} is ${who(a.rider)}'s delivery: ${a.parcel.recipient?.name ?? ""}`.trim();
      }}
    />
  );
}

function DeliverStep(props: StepProps) {
  const [open, setOpen] = useState<Assigned | null>(null);
  const box = useRef<ScanInputHandle>(null);
  const fail = (message: string) => {
    box.current?.feedback(false, message);
    props.add("deliver", { tone: "bad", message, at: new Date() });
  };
  if (open)
    return (
      <DeliverForm
        parcel={open.parcel}
        rider={open.rider}
        onCancel={() => setOpen(null)}
        onDone={message => {
          props.add("deliver", { tone: "", message, at: new Date() });
          setOpen(null);
        }}
      />
    );
  return (
    <ScanInput
      ref={box}
      id="ropScan"
      label="Scan the parcel at the door"
      onScan={raw => {
        const code = normalizeScan(raw);
        api<Assigned>(at(code, "?step=delivery")).then(
          a => (DELIVERABLE.includes(a.parcel.status) ? setOpen(a) : fail(`${code} is ${a.parcel.statusLabel || a.parcel.status}: nothing to deliver.`)),
          e => fail(said(code, describe(e))),
        );
      }}
    />
  );
}

function DeliverForm({ parcel, rider, onCancel, onDone }: { parcel: TaskParcel; rider: Rider; onCancel: () => void; onDone: (message: string) => void }) {
  const cod = Number(parcel.codAmount ?? 0);
  const required = parcel.proofRequired !== false;
  const methods = [...(parcel.proofMethods?.length ? parcel.proofMethods : ["OTP", "SIGNATURE", "PHOTO"]), ...(required ? [] : ["NONE"])];
  const relations = useQuery({ queryKey: ["receiver-relations"], queryFn: async () => (await api<{ relations: string[] }>("/delivery/receiver-relations")).relations, staleTime: 10 * 60_000 });
  const [receivedBy, setReceivedBy] = useState(parcel.recipient?.name ?? "");
  const [relation, setRelation] = useState("Self");
  const [method, setMethod] = useState(required ? methods[0] : "NONE");
  const [otp, setOtp] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [partial, setPartial] = useState(false);
  const [cash, setCash] = useState(String(cod));
  const [cashConfirmed, setCashConfirmed] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pad = useRef<SignaturePadHandle>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const started = parcel.deliveryCodeSent === true || parcel.status === "OUT_FOR_DELIVERY";

  async function resend() {
    try {
      await post(parcel.trackingId, "/resend-code", {});
      setError(null);
      setOtp("");
      alertOk("A new code was sent to the recipient.");
    } catch (e) {
      setError(describe(e));
    }
  }
  const [okText, alertOk] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!receivedBy.trim()) return setError("Enter who received it.");
    let proof: Record<string, string> | undefined;
    if (method === "OTP") {
      if (!otp.trim()) return setError("Enter the code from the recipient's SMS.");
      proof = { method: "OTP", otp: otp.trim() };
    } else if (method === "SIGNATURE") {
      const png = pad.current?.toDataUrl();
      if (!png) return setError("Ask the recipient to sign in the box.");
      proof = { method: "SIGNATURE", image: png };
    } else if (method === "PHOTO") {
      if (!photo) return setError("Take a photo of the signed invoice.");
      proof = { method: "PHOTO", image: photo };
    }
    const collected = partial ? Number(cash) : cod;
    if (partial && (!Number.isFinite(collected) || collected < 0 || collected > cod)) return setError(`Enter an amount from ৳0 to ${taka(cod)}`);
    if (cod > 0 && !partial && !cashConfirmed) return setError(`Confirm that the rider collected ${taka(cod)}.`);
    setBusy(true);
    try {
      await post(parcel.trackingId, "/delivery", {
        outcome: "DELIVERED",
        receivedBy: receivedBy.trim(),
        receiverRelation: relation,
        ...(proof ? { proof } : {}),
        codCollected: collected,
        ...(partial ? { partial: true } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
        capture: { capturedAt: new Date().toISOString() },
      });
      const what = partial ? `${parcel.trackingId} partly delivered · ${taka(collected)} collected` : `${parcel.trackingId} delivered${cod > 0 ? ` · ${taka(collected)} collected` : ""}`;
      onDone(`${what} · ${who(rider)}`);
    } catch (e) {
      setError(describe(e));
      setBusy(false);
    }
  }

  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 16, display: "grid", gap: 14 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16 }} className="mono">{`Deliver ${parcel.trackingId}`}</h3>
          <small className="faint">{[parcel.recipient?.name, parcel.recipient?.phone, parcel.statusLabel, `Rider ${who(rider)}`].filter(Boolean).join(" · ")}</small>
        </div>
        <Button size="sm" onClick={onCancel}>
          Back to scanning
        </Button>
      </div>
      <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <label className="field">
          <span>Received by · Name</span>
          <input className="input" maxLength={120} value={receivedBy} onChange={e => setReceivedBy(e.target.value)} />
        </label>
        <label className="field">
          <span>Relation to the recipient</span>
          <Select className="select" value={relation} onChange={e => setRelation(e.target.value)}>
            {(relations.data?.length ? relations.data : ["Self"]).map(r => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {cod > 0 ? (
        <div className="field">
          <span className="field-label">Cash</span>
          {!partial ? (
            <label className="check" style={{ fontWeight: 700, color: "var(--good)" }}>
              <input type="checkbox" checked={cashConfirmed} onChange={e => setCashConfirmed(e.target.checked)} /> {`The rider collected ${taka(cod)}`}
            </label>
          ) : null}
          {parcel.merchant ? (
            <label className="check">
              <input type="checkbox" checked={partial} onChange={e => setPartial(e.target.checked)} /> Partial delivery · The recipient kept only part of the order; the rest goes back to the merchant.
            </label>
          ) : null}
          {partial ? (
            <label className="field" style={{ maxWidth: 260 }}>
              <span>{`Cash collected (৳0 to ${taka(cod)})`}</span>
              <input className="input" type="number" min={0} max={cod} step="any" value={cash} onChange={e => setCash(e.target.value)} />
            </label>
          ) : null}
        </div>
      ) : (
        <p className="muted" style={{ margin: 0 }}>No cash to collect</p>
      )}
      <div className="field">
        <span className="field-label">Proof</span>
        {methods.length > 1 ? (
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            {methods.map(m => (
              <button key={m} type="button" className={`button sm${method === m ? " primary" : ""}`} onClick={() => setMethod(m)}>
                {PROOF_LABEL[m] ?? m}
              </button>
            ))}
          </div>
        ) : null}
        {method === "NONE" ? <p className="muted" style={{ margin: "6px 0 0" }}>This parcel was booked without proof required: the delivery can be completed without it.</p> : null}
        {method === "OTP" ? (
          <div style={{ display: "grid", gap: 6, marginTop: 6, maxWidth: 360 }}>
            {!started ? <p style={{ margin: 0, color: "var(--warn, #8a5300)" }}>Start the delivery first: the code is sent to the recipient then.</p> : null}
            <input className="input" inputMode="numeric" maxLength={8} placeholder="Code from the recipient's SMS" value={otp} onChange={e => setOtp(e.target.value)} />
            {parcel.devDeliveryCode ? <small className="faint">{`Test code: ${parcel.devDeliveryCode}`}</small> : null}
            <div>
              <Button size="sm" disabled={!started} onClick={() => void resend()}>
                Send the code again
              </Button>
              {okText ? <small className="faint" style={{ marginLeft: 8 }}>{okText}</small> : null}
            </div>
          </div>
        ) : null}
        {method === "SIGNATURE" ? (
          <div style={{ marginTop: 6 }}>
            <SignaturePad ref={pad} />
            <div className="row" style={{ gap: 8, marginTop: 4 }}>
              <small className="faint">The recipient signs in the box.</small>
              <Button size="sm" onClick={() => pad.current?.clear()}>
                Clear
              </Button>
            </div>
          </div>
        ) : null}
        {method === "PHOTO" ? (
          <div className="row" style={{ gap: 8, marginTop: 6 }}>
            <Button icon="camera" onClick={() => photoInput.current?.click()}>
              {photo ? "Take it again" : "Take a photo of the signed invoice"}
            </Button>
            {photo ? <img src={photo} alt="Signed invoice" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: "1px solid var(--line)" }} /> : null}
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) shrink(file).then(setPhoto, err => setError(describe(err)));
              }}
            />
          </div>
        ) : null}
      </div>
      <label className="field">
        <span>Note (optional)</span>
        <input className="input" maxLength={500} value={note} onChange={e => setNote(e.target.value)} />
      </label>
      {error ? (
        <p role="alert" className="form-error" style={{ margin: 0 }}>
          {error}
        </p>
      ) : null}
      <div>
        <Button variant="primary" icon="check" disabled={busy} onClick={() => void submit()}>
          {busy ? "Saving…" : "Confirm delivery"}
        </Button>
      </div>
    </div>
  );
}

function FailedStep(props: StepProps) {
  const reasons = useQuery({ queryKey: ["fail-reasons"], queryFn: async () => (await api<{ reasons: string[] }>("/delivery/fail-reasons")).reasons, staleTime: 10 * 60_000 });
  // As the rider app's batch "Could not deliver": the list without "Other" (that one needs a note per parcel).
  const list = (reasons.data?.length ? reasons.data : REASONS).filter(r => r !== "Other");
  const reason = list.includes(rop.reason) ? rop.reason : (list[0] ?? "");
  useEffect(() => {
    if (reason && reason !== rop.reason) rop.reason = reason;
  }, [reason]);
  return (
    <ScanStep
      {...props}
      label="Scan each parcel it applies to"
      run={code =>
        post(code, "/delivery", { outcome: "FAILED", reason, nextAction: rop.next, ...(rop.note.trim() ? { note: rop.note.trim() } : {}) }).then(
          r => `${code} saved: ${reason} (${rop.next === "RETRY" ? "try again" : "return to sender"}) · ${who(r.rider)}`,
        )
      }
    >
      <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 10 }}>
        <label className="field">
          <span>Why could they not be delivered?</span>
          <Select className="select" value={reason} onChange={e => props.set({ reason: e.target.value })}>
            {list.map(r => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </label>
        <div className="field">
          <span className="field-label">What next?</span>
          <div className="row" style={{ gap: 6 }}>
            {[
              ["RETRY", "Try again"],
              ["RETURN", "Return to sender"],
            ].map(([v, l]) => (
              <button key={v} type="button" className={`button sm${rop.next === v ? " primary" : ""}`} onClick={() => props.set({ next: v })}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Note (optional)</span>
          <input className="input" maxLength={500} value={rop.note} onChange={e => props.set({ note: e.target.value })} />
        </label>
      </div>
    </ScanStep>
  );
}

function ReturnedStep(props: StepProps) {
  return (
    <ScanStep
      {...props}
      label="Scan each parcel the merchant takes back"
      run={code =>
        post(code, "/return", rop.receivedBy.trim() ? { receivedBy: rop.receivedBy.trim() } : {}).then(
          r => `${code} returned${r.merchant ? ` to ${String(r.merchant)}` : ""} · ${who(r.rider)}${r.runCompleted ? ` · ${String(r.run ?? "the run")} complete` : ""}`,
        )
      }
    >
      <label className="field" style={{ maxWidth: 360, marginBottom: 10 }}>
        <span>Who is taking the parcels back? · Name (optional)</span>
        <input className="input" maxLength={120} value={rop.receivedBy} onChange={e => props.set({ receivedBy: e.target.value })} />
      </label>
    </ScanStep>
  );
}

// ───────────── signature pad ─────────────

interface SignaturePadHandle {
  toDataUrl: () => string | null;
  clear: () => void;
}

/** A box the recipient signs in (mouse, pen or finger): a PNG data URL, or null while nothing is drawn. */
const SignaturePad = function SignaturePad({ ref }: { ref: React.Ref<SignaturePadHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawn = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * e.currentTarget.width) / r.width, y: ((e.clientY - r.top) * e.currentTarget.height) / r.height };
  };
  const clear = () => {
    const c = canvas.current;
    if (!c) return;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    drawn.current = false;
  };
  useEffect(clear, []);
  const handle: SignaturePadHandle = { toDataUrl: () => (drawn.current && canvas.current ? canvas.current.toDataURL("image/png") : null), clear };
  if (typeof ref === "function") ref(handle);
  else if (ref) (ref as React.MutableRefObject<SignaturePadHandle | null>).current = handle;
  return (
    <canvas
      ref={canvas}
      width={640}
      height={220}
      aria-label="Signature box"
      style={{ width: "100%", maxWidth: 520, height: 180, border: "1px solid var(--line)", borderRadius: 10, background: "#fff", touchAction: "none", cursor: "crosshair" }}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = point(e);
      }}
      onPointerMove={e => {
        if (!last.current) return;
        const g = e.currentTarget.getContext("2d")!;
        const p = point(e);
        g.strokeStyle = "#101828";
        g.lineWidth = 3;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(last.current.x, last.current.y);
        g.lineTo(p.x, p.y);
        g.stroke();
        last.current = p;
        drawn.current = true;
      }}
      onPointerUp={() => (last.current = null)}
      onPointerLeave={() => (last.current = null)}
    />
  );
};
