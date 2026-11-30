/**
 * The top bar's search: a box that opens the search window (click it, or press "/"), as in Courier Operations. Type or
 * scan a tracking ID, CN (pre-printed CNs are the tracking ID), order reference, or the recipient's phone or name: the
 * parcel opens at once over the whole window (tracking steps and history, then its details in columns), with its
 * status under the search box; other matches show there as tags, one click away. Only this merchant's parcels are
 * found (the API scopes it) and only what a merchant may see is shown (ParcelContent). Nothing found: a page whose
 * name matches opens (the original search's shortcut). Esc, the ✕ or a click outside closes it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { normalizeBdPhone } from "@delivery-fast/shared/dist/phone.js";
import { api, ApiError, describe } from "@panel/lib/api";
import { Icon } from "@panel/ui/Icon";
import { useMerchant } from "@/lib/merchant";
import { labelOf, PAGES, slugOf } from "@/app/nav";
import { ParcelContent } from "./ParcelDrawer";
import "./global-search.css";

const TRACKING_ID = /^[A-Z]{2,4}-?\d{6}-?[0-9A-Z]{4,8}$/;
const TONE: Record<string, string> = { DELIVERED: "good", RETURNED: "warn", RETURN_SCHEDULED: "warn", PICKUP_CANCELLED: "bad", EXCEPTION: "bad", OUT_FOR_DELIVERY: "info", IN_TRANSIT: "info" };

export interface Found {
  trackingId: string;
  merchantOrderRef?: string | null;
  status?: string;
  statusLabel?: string;
  recipient?: { name?: string; phone?: string };
  merchant?: { id: string } | null;
}

export function GlobalSearch() {
  const m = useMerchant();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const words = m.doc ? "Tracking ID, CN, reference or recipient…" : "Tracking ID, order ref, phone or name…";
  return (
    <>
      <button type="button" className="gs-trigger" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Find a parcel">
        <Icon name="search" />
        <span className="gs-trigger-text">{words}</span>
        <kbd>/</kbd>
      </button>
      {open ? <SearchDialog placeholder={words} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** The chosen parcel's status, under the search box (the details below have no header of their own). */
function StatusLine({ id }: { id: string }) {
  const q = useQuery({ queryKey: ["m", "parcel", id], queryFn: () => api<Found & { incomplete?: boolean; failedAttempts?: number }>(`/parcels/${encodeURIComponent(id)}`), staleTime: 5_000 });
  const p = q.data;
  if (!p) return <span className="gs-status faint">Loading…</span>;
  return (
    <span className="gs-status">
      <span className={`pill ${TONE[p.status ?? ""] ?? ""}`}>{p.statusLabel}</span>
      {p.incomplete ? <span className="pill warn">Needs info</span> : null}
      {p.failedAttempts && !["DELIVERED", "PICKUP_CANCELLED"].includes(p.status ?? "") ? <span className="pill bad">{`Failed ×${p.failedAttempts}`}</span> : null}
      <span className="gs-status-meta">{[p.merchantOrderRef, p.recipient?.name].filter(Boolean).join(" · ")}</span>
    </span>
  );
}

function SearchDialog({ placeholder, onClose }: { placeholder: string; onClose: () => void }) {
  const m = useMerchant();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const detailClose = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  const [value, setValue] = useState("");
  const [results, setResults] = useState<Found[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const seq = useRef(0);

  // Opens with a short fade-and-rise; closes the same way before it is removed.
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    input.current?.focus();
    return () => cancelAnimationFrame(id);
  }, []);
  const close = useCallback(() => {
    setShown(false);
    setTimeout(onClose, 200);
  }, [onClose]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && close();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [close]);

  const own = useCallback((p: Found) => !p.merchant || p.merchant.id === m.merchant.id, [m.merchant.id]);
  const find = useCallback(
    async (text: string): Promise<Found[]> => {
      const upper = text.toUpperCase();
      const code = upper.replace(/\s+/g, "");
      if (TRACKING_ID.test(code)) {
        try {
          const p = await api<Found>(`/parcels/${encodeURIComponent(code)}`);
          if (own(p)) return [p];
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 404) throw error;
        }
      }
      // A phone number in any form searches by its last 10 digits; anything else (a name, part of an ID) as typed.
      let tel = "";
      try {
        tel = normalizeBdPhone(text);
      } catch {
        tel = "";
      }
      const term = tel ? tel.slice(-10) : text;
      const page = await api<{ items: Found[] }>(`/parcels?limit=20&q=${encodeURIComponent(term)}${m.q("&")}`);
      const items = page.items.filter(own);
      const exact = items.filter(p => p.trackingId === code || p.trackingId === upper || (p.merchantOrderRef && p.merchantOrderRef.toUpperCase() === upper));
      return exact.length === 1 ? exact : items;
    },
    [m, own],
  );

  const run = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      const mine = ++seq.current;
      if (text.length < 3) {
        setResults(null);
        setPicked(null);
        setError("");
        return [] as Found[];
      }
      setBusy(true);
      try {
        const found = await find(text);
        if (mine !== seq.current) return found;
        setResults(found);
        setPicked(found[0]?.trackingId ?? null);
        setError("");
        return found;
      } catch (e) {
        if (mine === seq.current) setError(describe(e));
        return [] as Found[];
      } finally {
        if (mine === seq.current) setBusy(false);
      }
    },
    [find],
  );

  useEffect(() => {
    const t = setTimeout(() => void run(value), 350);
    return () => clearTimeout(t);
  }, [value, run]);

  // Enter (a scanner's, too): search now; nothing found, a page whose name matches opens.
  const onKey = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const raw = value.trim();
    if (!raw) return;
    const found = await run(raw);
    if (!found.length) {
      const page = /api|webhook/i.test(raw) ? PAGES.find(p => p.id === "API & Webhooks") : PAGES.find(p => labelOf(p, m.doc).toLowerCase().includes(raw.toLowerCase()));
      if (page) {
        close();
        navigate(`/${slugOf(page, m.doc)}`);
        return;
      }
    }
    input.current?.select();
  };

  const text = value.trim();
  const list = results ?? [];
  return createPortal(
    <div className={`gs-backdrop${shown ? " in" : ""}`} role="presentation" onMouseDown={e => e.target === e.currentTarget && close()}>
      <section className="gs-panel" role="dialog" aria-modal="true" aria-label="Find a parcel">
        <header className="gs-head">
          <div className="gs-head-row">
            <label className="gs-field">
              <Icon name="search" size={18} />
              <input ref={input} className="gs-input" type="search" autoComplete="off" placeholder={placeholder} aria-label="Find a parcel" value={value} onChange={e => setValue(e.target.value)} onKeyDown={e => void onKey(e)} />
              {busy ? (
                <span className="gs-spin" aria-label="Searching" />
              ) : text ? (
                <button type="button" className="gs-clear" aria-label="Clear" onClick={() => (setValue(""), setResults(null), setPicked(null), input.current?.focus())}>
                  Clear
                </button>
              ) : null}
            </label>
            <button type="button" className="gs-close" aria-label="Close" onClick={close}>
              <Icon name="x" />
            </button>
          </div>
          {picked ? (
            <div className="gs-head-row gs-sub">
              <StatusLine id={picked} />
              {list.length > 1 ? (
                <span className="gs-chips" aria-label="Other matches">
                  <small className="faint">{`${list.length} matches:`}</small>
                  {list.slice(0, 12).map(p => (
                    <button key={p.trackingId} type="button" className={`gs-chip${p.trackingId === picked ? " on" : ""}`} onClick={() => setPicked(p.trackingId)} title={[p.recipient?.name, p.statusLabel].filter(Boolean).join(" · ")}>
                      {p.trackingId}
                    </button>
                  ))}
                </span>
              ) : null}
            </div>
          ) : null}
        </header>
        {picked ? (
          <div className="gs-full" key={picked}>
            <ParcelContent id={picked} close={close} closeRef={detailClose} wide />
          </div>
        ) : (
          <div className="gs-results">
            {error ? <div className="callout bad" style={{ margin: "0 0 10px" }}>{error}</div> : null}
            {!text ? (
              <div className="gs-empty">
                <span className="gs-empty-icon">
                  <Icon name="search" size={26} />
                </span>
                <strong>Find a parcel</strong>
                <span>{m.doc ? "Type or scan a tracking ID or CN, your reference, or the recipient's phone or name." : "Type or scan a tracking ID or CN, your order reference, or your customer's phone or name."}</span>
                <span className="gs-keys">
                  <kbd>Enter</kbd> search · <kbd>Esc</kbd> close
                </span>
              </div>
            ) : text.length < 3 ? (
              <div className="gs-empty">
                <span>Type at least 3 characters.</span>
              </div>
            ) : busy || !results ? (
              <div className="gs-empty">
                <span>Searching…</span>
              </div>
            ) : (
              <div className="gs-empty">
                <strong>No parcel found</strong>
                <span>{`Nothing in your account matches “${text}”. Check the tracking ID, reference or phone number.`}</span>
              </div>
            )}
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
}
