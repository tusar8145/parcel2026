/**
 * All merchants › a page that belongs to one merchant (booking, recipients, products, balance, reports, API,
 * services, settings): which merchant? Choosing one opens it on this page; the switcher brings All merchants back.
 */
import { useLocation } from "react-router";
import { PageHeading, Panel } from "@panel/ui/kit";
import { openForm } from "@panel/ui/dialogs";
import { useMerchant, type Workspace } from "@/lib/merchant";

export function ChooseMerchant({ title }: { title: string }) {
  const m = useMerchant();
  const { pathname } = useLocation();
  return (
    <>
      <PageHeading title={title} subtitle="This page is for one merchant at a time. Choose which one." />
      <Panel title="Choose a merchant" subtitle={`${m.inView.length} merchants · the menu's workspace card brings All merchants back`}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Merchant</th>
                <th>Your role</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {m.inView.map(w => (
                <tr key={w.id}>
                  <td>
                    <span className="strong">{w.name}</span>
                    <span className="sub">{w.code}</span>
                  </td>
                  <td>{w.role === "MERCHANT_OWNER" ? m.panel.ownerLabel : m.panel.staffLabel}</td>
                  <td style={{ textAlign: "right" }}>
                    <button type="button" className="button sm primary" onClick={() => m.switchTo(w, pathname)}>
                      {`Open ${title}`}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

/**
 * All merchants › an action for one merchant (a new request, an import, a pickup): asks which merchant, then opens
 * it on `path` (the page opens the form from `?new=…`). Returns false when the person closes the question.
 */
export async function pickMerchantFor(m: ReturnType<typeof useMerchant>, action: string, path: string): Promise<boolean> {
  const v = await openForm({
    title: action,
    description: "Choose the merchant. Its workspace opens with the form.",
    submit: "Continue",
    fields: [{ id: "id", label: "Merchant", type: "select", required: true, options: m.inView.map((w: Workspace) => ({ value: w.id, label: `${w.name} (${w.code})` })) }],
  });
  const chosen = v && m.inView.find(w => w.id === v.id);
  if (!chosen) return false;
  m.switchTo(chosen, path);
  return true;
}
