import { listProjects } from "@/lib/admin/store";
import { currentUser } from "@/lib/admin/auth";
import { currencyOf, grandTotal, fmtMoney, fmtCompact, yearlyProjections } from "@/lib/admin/calc";
import { DashboardClient } from "@/components/admin/DashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const user = currentUser();
  const readOnly = user?.role !== "admin";
  const list = await listProjects();
  // Stats count live pipeline only — archived proposals are withdrawn.
  const active = list.filter((p) => p.status !== "archived");
  // Pipeline totals are per-currency — summing mixed currencies would be wrong.
  const byCurrency = new Map<string, number>();
  for (const p of active) {
    const c = currencyOf(p);
    byCurrency.set(c, (byCurrency.get(c) ?? 0) + grandTotal(p));
  }
  const pipelineLabel =
    [...byCurrency.entries()].map(([c, v]) => fmtCompact(v, c)).join(" + ") || "—";
  const avgRoi =
    active.length > 0
      ? active.reduce((s, p) => s + (yearlyProjections(p)[0]?.roiPct ?? 0), 0) / active.length
      : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gunmetal/10 bg-white p-5">
          <p className="text-xs uppercase tracking-wide text-gunmetal/50">Projects</p>
          <p className="mt-1 font-serif text-3xl text-gunmetal">{active.length}</p>
        </div>
        <div className="rounded-xl border border-gunmetal/10 bg-white p-5">
          <p className="text-xs uppercase tracking-wide text-gunmetal/50">Pipeline value</p>
          <p className="mt-1 font-serif text-3xl text-gunmetal">{pipelineLabel}</p>
        </div>
        <div className="rounded-xl border border-gunmetal/10 bg-white p-5">
          <p className="text-xs uppercase tracking-wide text-gunmetal/50">Avg. projected ROI (yr 1)</p>
          <p className="mt-1 font-serif text-3xl text-gunmetal">{avgRoi.toFixed(1)}%</p>
        </div>
      </div>

      <DashboardClient
        readOnly={readOnly}
        projects={list.map((p) => ({
          id: p.id,
          slug: p.slug,
          projectName: p.projectName,
          customerName: p.customerName,
          status: p.status,
          villaType: p.villaType,
          villaCount: p.villaCount,
          buildMonths: p.buildMonths,
          total: grandTotal(p),
          totalLabel: fmtMoney(grandTotal(p), currencyOf(p)),
          startDate: p.startDate,
        }))}
      />
    </div>
  );
}
