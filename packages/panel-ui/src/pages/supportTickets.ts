/**
 * Support tickets as the Support page's inbox lists them (staff with support:manage: every ticket; other staff: their
 * own), shared by the page and the menu's count of open tickets, which loads with the panel and follows live
 * ticket.updated / application.updated events. Small on purpose: the menu imports it, the Support page loads later.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useLive } from "../lib/events";

// packages/shared/src/roles.ts: support:manage and support:create.
export const STAFF_ROLES = ["SUPER_ADMIN", "OPS_MANAGER", "SUPPORT_AGENT"];
export const REQUESTER_ROLES = ["CUSTOMER", "MERCHANT_OWNER", "MERCHANT_STAFF", "RIDER", "HUB_OPERATOR", ...STAFF_ROLES];

export interface Sla {
  state: string;
  firstResponseAt?: string | null;
  firstResponseDueAt?: string | null;
  firstResponseBreached?: boolean;
  resolutionDueAt?: string | null;
  paused?: boolean;
  escalationLevel?: number;
}
export interface Ticket {
  number: string;
  status: string;
  statusLabel: string;
  priority: string;
  subject: string;
  category: string;
  relatedRef?: string | null;
  requester: { id: string; name: string; phone?: string | null };
  assignee: { id: string; name: string } | null;
  lastMessage?: { preview: string } | null;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  sla?: Sla | null;
  survey?: { rating?: number } | null;
}

export async function fetchTickets() {
  const all: Ticket[] = [];
  let cursor: string | null = null;
  do {
    const page: { items: Ticket[]; nextCursor: string | null } = await api(`/support/tickets?limit=200${cursor ? `&cursor=${cursor}` : ""}`);
    all.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor && all.length < 1000);
  return all;
}

/** Still needing work: anything but Resolved and Closed. */
export const isOpenTicket = (t: Pick<Ticket, "statusLabel">) => !["Resolved", "Closed"].includes(t.statusLabel);

/** The inbox's tickets (one query for the page and the menu). */
export function useInboxTickets() {
  const { user, hasRole } = useAuth();
  const qc = useQueryClient();
  const staff = hasRole(...STAFF_ROLES);
  const tickets = useQuery({
    queryKey: ["support", "tickets", user?.id],
    queryFn: async () => {
      const items = await fetchTickets();
      // Staff see every ticket; other staff only their own.
      return staff ? items : items.filter(t => t.requester.id === user?.id);
    },
    enabled: !!user && hasRole(...REQUESTER_ROLES),
    staleTime: 15_000,
    retry: false,
  });
  useLive(["ticket.updated", "application.updated"], () => void qc.invalidateQueries({ queryKey: ["support"] }), { fallbackMs: 120_000 });
  return tickets;
}
