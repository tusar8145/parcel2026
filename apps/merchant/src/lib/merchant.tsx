/**
 * The merchant workspace (shared/merchant-bridge.js resolveMerchant / boot), for both merchant types:
 *   - GET /merchants/me/workspaces: every merchant this person belongs to (the switcher always lists them all).
 *   - "All merchants": a person with 2+ active merchants of one type opens on them all together (the default; one
 *     "All" per type when they have both types). The lists and counts that support it ask the API with
 *     ?merchantId=all&merchantType=<type> (their active merchants of that type only); the other pages ask which
 *     merchant first (ChooseMerchant).
 *   - One merchant: GET /merchants/me?merchantId=<id>; every /merchants/me/* and /parcels call carries ?merchantId= (q()).
 *   - The choice is kept for the browser session; a stale one (access removed) falls back to the default.
 *   - Banking & Financial and E-commerce differ in words and features (`doc`, `panel`); an account that isn't
 *     active only gets "Account verification".
 *   - Live: merchant.updated (suspended → verification screen), parcel events refresh the lists and counts.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError, describe } from "@panel/lib/api";
import { useLive } from "@panel/lib/events";

/** Each merchant type's words (banking-merchant/bridge.js, ecommerce-merchant/bridge.js) */
export interface PanelWords {
  type: "BANKING_FINANCIAL" | "ECOMMERCE";
  typeLabel: string;
  ownerLabel: string;
  staffLabel: string;
}
const WORDS: Record<PanelWords["type"], PanelWords> = {
  BANKING_FINANCIAL: { type: "BANKING_FINANCIAL", typeLabel: "Banking & Financial merchant", ownerLabel: "Corporate owner", staffLabel: "Operations staff" },
  ECOMMERCE: { type: "ECOMMERCE", typeLabel: "E-commerce merchant", ownerLabel: "Store owner", staffLabel: "Store staff" },
};
export const panelFor = (type: string) => WORDS[type === "BANKING_FINANCIAL" ? "BANKING_FINANCIAL" : "ECOMMERCE"];
/** Who may open the panel: PANEL_ROLES["banking-merchant"] / ["ecommerce-merchant"] in shared/api.js. */
export const MERCHANT_ROLES = ["MERCHANT_OWNER", "MERCHANT_STAFF", "SUPER_ADMIN"];
const WORKSPACE_KEY = "deliveryfast-merchant-workspace";
type MerchantType = "ECOMMERCE" | "BANKING_FINANCIAL";

export interface Merchant {
  id: string;
  code: string;
  name: string;
  type: MerchantType;
  status: string;
  myRole?: "MERCHANT_OWNER" | "MERCHANT_STAFF" | string;
  kyc?: { status?: string; rejectionReason?: string | null; submittedAt?: string | null; reviewedAt?: string | null } | null;
  [key: string]: unknown;
}

/** A merchant this person belongs to (GET /merchants/me/workspaces). */
export interface Workspace {
  id: string;
  code: string;
  name: string;
  type: MerchantType;
  status: string;
  role: "MERCHANT_OWNER" | "MERCHANT_STAFF" | string;
}
/** Where the switcher can go: "All merchants" of a type, or one merchant. */
export type Target = { all: true; type: MerchantType } | Workspace;

type Ready = { merchant: Merchant; workspaces: Workspace[]; allType: MerchantType | null };
type State = { status: "loading" } | { status: "error"; message: string } | { status: "none" } | ({ status: "ready" } & Ready);

interface MerchantApi {
  /** One merchant, or (All merchants) a stand-in with id "all", the type and "<N> merchants" as its code. */
  merchant: Merchant;
  workspaces: Workspace[];
  /** All merchants: the lists and counts cover `inView`; pages for one merchant ask which (ChooseMerchant). */
  all: boolean;
  /** The merchants the view covers: All merchants' active merchants of the type, else the one merchant. */
  inView: Workspace[];
  /** The "All merchants" choices: types with 2+ active merchants, with how many. */
  allChoices: { type: MerchantType; count: number }[];
  /** Banking & Financial (documents) or E-commerce: the words, columns and features differ. */
  doc: boolean;
  panel: PanelWords;
  isOwner: boolean;
  /** Not active (under review, information requested, not approved, suspended): only the verification screen. */
  locked: boolean;
  /** "?merchantId=…" (or "&merchantId=…" with sep "&") for the API calls of this view; All merchants: "all" and the type. */
  q: (sep?: "?" | "&") => string;
  /** Whether a record of this merchant belongs to the view (the one merchant, or one of All merchants'). */
  covers: (merchantId: string) => boolean;
  reload: () => Promise<void>;
  /** Opens All merchants of a type, or one merchant, optionally on another page (`path`, e.g. "/new-requests?new=1"). */
  switchTo: (target: Target, path?: string) => void;
}

const Ctx = createContext<MerchantApi | null>(null);

function stored(): string | null {
  try {
    return new URLSearchParams(location.search).get("merchant") || sessionStorage.getItem(WORKSPACE_KEY);
  } catch {
    return null;
  }
}
function forget() {
  try {
    sessionStorage.removeItem(WORKSPACE_KEY);
  } catch {
    /* private mode */
  }
}

/** Types with 2+ active merchants, the type with the most first. */
function allChoicesOf(workspaces: Workspace[]) {
  const count = new Map<MerchantType, number>();
  for (const w of workspaces) if (w.status === "ACTIVE") count.set(w.type, (count.get(w.type) ?? 0) + 1);
  return [...count].filter(([, n]) => n >= 2).map(([type, n]) => ({ type, count: n })).sort((a, b) => b.count - a.count);
}

async function resolve(): Promise<Ready | null> {
  const workspaces = (await api<{ items: Workspace[] }>("/merchants/me/workspaces")).items;
  if (!workspaces.length) return null;
  const choices = allChoicesOf(workspaces);
  const wanted = stored();
  // A remembered "All merchants" of a type that still has 2+ active merchants.
  const allWanted = wanted?.startsWith("all:") ? (wanted.slice(4) as MerchantType) : null;
  if (allWanted && choices.some(c => c.type === allWanted)) return { merchant: allStandIn(workspaces, allWanted), workspaces, allType: allWanted };
  // A remembered merchant still in the list.
  if (wanted && !allWanted && workspaces.some(w => w.id === wanted)) {
    try {
      return { merchant: await api<Merchant>(`/merchants/me?merchantId=${encodeURIComponent(wanted)}`), workspaces, allType: null };
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 403) throw error;
    }
  }
  if (wanted) forget();
  // The default: All merchants (the type with the most), else the first active merchant, else the first one.
  if (choices.length) return { merchant: allStandIn(workspaces, choices[0].type), workspaces, allType: choices[0].type };
  const first = workspaces.find(w => w.status === "ACTIVE") ?? workspaces[0];
  return { merchant: await api<Merchant>(`/merchants/me?merchantId=${first.id}`), workspaces, allType: null };
}

const inViewOf = (workspaces: Workspace[], type: MerchantType) => workspaces.filter(w => w.status === "ACTIVE" && w.type === type);

/** The stand-in "merchant" of All merchants: what the pages read (name, code, type, status, role). */
function allStandIn(workspaces: Workspace[], type: MerchantType): Merchant {
  const view = inViewOf(workspaces, type);
  return {
    id: "all",
    code: `${view.length} merchants`,
    name: "All merchants",
    type,
    status: "ACTIVE",
    myRole: view.every(w => w.role === "MERCHANT_OWNER") ? "MERCHANT_OWNER" : "MERCHANT_STAFF",
  };
}

export function MerchantProvider({ children, fallback }: { children: ReactNode; fallback: (state: Exclude<State, { status: "ready" }>) => ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const qc = useQueryClient();

  const load = useCallback(async () => {
    try {
      const found = await resolve();
      if (!found) return setState({ status: "none" });
      setState({ status: "ready", ...found });
    } catch (error) {
      setState({ status: "error", message: describe(error) });
    }
  }, []);
  useEffect(() => void load(), [load]);

  const ready = state.status === "ready" ? state : null;
  // The account itself: suspended (or approved) switches between the verification screen and the panel at once.
  useLive(
    ["merchant.updated"],
    async () => {
      if (!ready) return;
      if (ready.allType) return void load();
      const fresh = await api<Merchant>(`/merchants/me?merchantId=${ready.merchant.id}`).catch(() => null);
      if (fresh) setState(s => (s.status === "ready" ? { ...s, merchant: fresh } : s));
      void qc.invalidateQueries({ queryKey: ["m"] });
    },
    { enabled: !!ready, fallbackMs: 300_000 },
  );
  // A changed parcel: every list and count of this panel reloads (debounced).
  useLive(["parcel.created", "parcel.updated"], () => void qc.invalidateQueries({ queryKey: ["m"] }), { enabled: !!ready, debounceMs: 800 });

  const value = useMemo<MerchantApi | null>(() => {
    if (state.status !== "ready") return null;
    const m = state.merchant;
    const all = !!state.allType;
    const inView = all ? inViewOf(state.workspaces, state.allType!) : state.workspaces.filter(w => w.id === m.id);
    return {
      merchant: m,
      workspaces: state.workspaces,
      all,
      inView,
      allChoices: allChoicesOf(state.workspaces),
      doc: m.type === "BANKING_FINANCIAL",
      panel: panelFor(m.type),
      isOwner: m.myRole === "MERCHANT_OWNER",
      locked: m.status !== "ACTIVE",
      q: (sep = "?") => (all ? `${sep}merchantId=all&merchantType=${state.allType}` : `${sep}merchantId=${m.id}`),
      covers: id => (all ? inView.some(w => w.id === id) : id === m.id),
      reload: async () => {
        if (all) return load();
        const fresh = await api<Merchant>(`/merchants/me?merchantId=${m.id}`);
        setState(s => (s.status === "ready" ? { ...s, merchant: fresh } : s));
      },
      switchTo: (target, path) => {
        try {
          sessionStorage.setItem(WORKSPACE_KEY, "all" in target ? `all:${target.type}` : target.id);
        } catch {
          /* private mode */
        }
        location.href = `/merchant${path ?? "/"}`;
      },
    };
  }, [state, load]);

  if (state.status !== "ready" || !value) return <>{fallback(state as Exclude<State, { status: "ready" }>)}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMerchant() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useMerchant outside MerchantProvider");
  return value;
}
