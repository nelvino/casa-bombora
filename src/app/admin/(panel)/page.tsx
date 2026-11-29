import { listProjects } from "@/lib/admin/store";
import { grandTotal, fmtMoney, fmtCompact, yearlyProjections } from "@/lib/admin/calc";
import { DashboardClient } from "@/components/admin/DashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const list = await listProjects();
  const pipeline = list.reduce((s, p) => s + grandTotal(p), 0);
  const avgRoi =
    list.length > 0
      ? list.reduce((s, p) => s + (yearlyProjections(p)[0]?.roiPct ?? 0), 0) / list.length
      : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gunmetal/10 bg-white p-5">
          <p className="text-xs uppercase tracking-wide text-gunmetal/50">Projects</p>
          <p className="mt-1 font-serif text-3xl text-gunmetal">{list.length}</p>
        </div>
        <div className="rounded-xl border border-gunmetal/10 bg-white p-5">
          <p className="text-xs uppercase tracking-wide text-gunmetal/50">Pipeline value</p>
          <p className="mt-1 font-serif text-3xl text-gunmetal">{fmtCompact(pipeline)}</p>
        </div>
        <div className="rounded-xl border border-gunmetal/10 bg-white p-5">
          <p className="text-xs uppercase tracking-wide text-gunmetal/50">Avg. projected ROI (yr 1)</p>
          <p className="mt-1 font-serif text-3xl text-gunmetal">{avgRoi.toFixed(1)}%</p>
        </div>
      </div>

      <DashboardClient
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
          totalLabel: fmtMoney(grandTotal(p)),
          startDate: p.startDate,
        }))}
      />
    </div>
  );
}
