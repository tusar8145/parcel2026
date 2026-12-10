/** New requests and All requests (shared/merchant-orders.js headings and tools). */
import { PageHeading } from "@panel/ui/kit";
import { useEffect } from "react";
import { useLocation, useSearchParams } from "react-router";
import { Button } from "@panel/ui/kit";
import { RequestList } from "@/features/parcels/RequestList";
import { openNewRequest } from "@/features/booking/NewRequest";
import { openImport, openImportHistory } from "@panel/ui/Importer";
import { printLabels } from "@panel/lib/print";
import { useMerchant } from "@/lib/merchant";
import { refreshMerchant } from "@/features/parcels/actions";
import { openReturns } from "@/features/parcels/Returns";
import { pickMerchantFor } from "@/features/workspace/ChooseMerchant";
import { pageBySlug, pathOf } from "@/app/nav";

/**
 * All merchants › an action for one merchant (new request, import): the chosen merchant opens on the requests page
 * the person is on, or on New requests when they started elsewhere (Overview) — those pages open the form from `?new=`.
 */
export function actionPath(pathname: string, doc: boolean, what: string) {
  const id = pageBySlug(pathname.split("/")[1])?.id;
  return `${id === "New requests" || id === "All requests" ? pathname : pathOf("New requests", doc)}?new=${what}`;
}

function ReturnsButton() {
  const [, setParams] = useSearchParams();
  return (
    <Button icon="box" onClick={() => void openReturns(id => setParams(p => (p.set("parcel", id), p)))}>
      Returns (RTO)
    </Button>
  );
}

/** The import settings of this merchant (merchant-bridge.js importConfig): its template, its package's services, labels. */
function useImportConfig() {
  const m = useMerchant();
  const hub = (m.merchant.pickupHub as { id?: string } | null | undefined)?.id;
  return { kind: m.doc ? "document" : "ecommerce", merchantId: m.merchant.id, hubId: hub || undefined, noun: m.doc ? "consignments" : "orders", printLabels: (ids: string[]) => void printLabels(ids), onDone: refreshMerchant };
}

/** "Import Excel" (the classic panel's "Import batch") and its history. */
export function ImportButtons() {
  const cfg = useImportConfig();
  const m = useMerchant();
  const { pathname } = useLocation();
  // All merchants: an import belongs to one merchant — ask which, then open it with the importer.
  const run = (what: "import" | "import-history", open: () => unknown) => (m.all ? void pickMerchantFor(m, what === "import" ? "Import Excel" : "Import history", actionPath(pathname, m.doc, what)) : void open());
  return (
    <>
      <Button icon="upload" title={`Book many ${m.doc ? "requests" : "orders"} at once from an Excel or CSV file`} onClick={() => run("import", () => openImport(cfg))}>
        Import Excel
      </Button>
      <Button icon="history" title="Past imports with their results and downloads" onClick={() => run("import-history", () => openImportHistory(cfg))}>
        Import history
      </Button>
    </>
  );
}

/** "New delivery request": the form, then the new request's details. */
function NewRequestButton() {
  const m = useMerchant();
  const [, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const open = () => (m.all ? void pickMerchantFor(m, m.doc ? "New delivery request" : "Create order", actionPath(pathname, m.doc, "request")) : void openNewRequest(id => setParams(p => (p.set("parcel", id), p))));
  return (
    <Button variant="primary" icon="plus" onClick={open}>
      {m.doc ? "New delivery request" : "Create order"}
    </Button>
  );
}


export function NewRequests() {
  const m = useMerchant();
  useOpenFromAddress();
  return (
    <>
      <PageHeading
        title={m.doc ? "New requests" : "New orders"}
        subtitle="Booked and waiting to be collected or brought to a hub. Everything you create starts here."
        actions={
          <>
            <NewRequestButton />
            <ImportButtons />
          </>
        }
      />
      <RequestList kind="new" />
    </>
  );
}

export function AllRequests() {
  const m = useMerchant();
  useOpenFromAddress();
  return (
    <>
      <PageHeading
        title={m.doc ? "All requests" : "All orders"}
        subtitle={`Every ${m.doc ? "request" : "order"}, with its full journey. Filter, export or print any of them.`}
        actions={
          <>
            <ReturnsButton />
            <NewRequestButton />
            <ImportButtons />
          </>
        }
      />
      <RequestList kind="all" />
    </>
  );
}

/**
 * ?new=request | import | import-history (All merchants › an action for one merchant): the chosen merchant's workspace
 * opens the form once, then the address is left clean.
 */
function useOpenFromAddress() {
  const m = useMerchant();
  const cfg = useImportConfig();
  const [params, setParams] = useSearchParams();
  const wanted = params.get("new");
  useEffect(() => {
    if (!wanted || m.all) return;
    setParams(
      p => {
        p.delete("new");
        return p;
      },
      { replace: true },
    );
    if (wanted === "request") void openNewRequest(id => setParams(p => (p.set("parcel", id), p)));
    else if (wanted === "import") void openImport(cfg);
    else if (wanted === "import-history") void openImportHistory(cfg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, m.all]);
}
