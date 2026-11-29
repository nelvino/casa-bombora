"use client";

import type { Project, RevenueAssumptions } from "@/lib/admin/types";
import {
  fmtCompact,
  fmtMoney,
  grandTotal,
  monthlyProjections,
  yearlyProjections,
} from "@/lib/admin/calc";
import { ProjectionChart } from "./charts/ProjectionChart";
import { Card, Field, inputCls } from "./ui";

export function ReturnsTab({
  project,
  update,
}: {
  project: Project;
  update: (patch: Partial<Project>) => void;
}) {
  const yearly = yearlyProjections(project);
  const monthly = monthlyProjections(project);
  const r = project.revenue;

  function setR(patch: Partial<RevenueAssumptions>) {
    update({ revenue: { ...r, ...patch } });
  }

  const y1 = yearly[0];
  const payback = yearly.find((y) => y.recoveredPct >= 100);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card title="Revenue assumptions" className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label="Nightly rate (USD)">
              <input
                type="number"
                min={0}
                className={inputCls}
                value={r.nightlyRate || ""}
                onChange={(e) => setR({ nightlyRate: +e.target.value || 0 })}
              />
            </Field>
            <Field label="Occupancy %">
              <input
                type="number"
                min={0}
                max={100}
                className={inputCls}
                value={r.occupancyPct}
                onChange={(e) => setR({ occupancyPct: Math.min(100, Math.max(0, +e.target.value || 0)) })}
              />
            </Field>
            <Field label="Annual growth %">
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                className={inputCls}
                value={r.annualGrowthPct}
                onChange={(e) => setR({ annualGrowthPct: Math.max(0, +e.target.value || 0) })}
              />
            </Field>
            <Field label="Management fee %">
              <input
                type="number"
                min={0}
                max={100}
                className={inputCls}
                value={r.managementFeePct}
                onChange={(e) => setR({ managementFeePct: Math.max(0, +e.target.value || 0) })}
              />
            </Field>
            <Field label="Tax %">
              <input
                type="number"
                min={0}
                max={100}
                className={inputCls}
                value={r.taxPct}
                onChange={(e) => setR({ taxPct: Math.max(0, +e.target.value || 0) })}
              />
            </Field>
            <Field label="Projection years">
              <input
                type="number"
                min={1}
                max={30}
                className={inputCls}
                value={r.years}
                onChange={(e) => setR({ years: Math.max(1, Math.min(30, +e.target.value || 1)) })}
              />
            </Field>
          </div>
        </Card>

        <Card title="At a glance">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Total investment</dt>
              <dd className="font-medium">{fmtMoney(grandTotal(project))}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Year 1 net revenue</dt>
              <dd className="font-medium">{y1 ? fmtMoney(y1.net) : "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Year 1 ROI</dt>
              <dd className="font-serif text-xl text-blue-green">
                {y1 ? `${y1.roiPct.toFixed(1)}%` : "—"}
              </dd>
            </div>
            <div className="flex justify-between border-t border-gunmetal/10 pt-2">
              <dt className="text-gunmetal/60">Payback</dt>
              <dd className="font-medium">
                {payback ? `Year ${payback.year}` : `>${r.years} yrs`}
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      <Card title="First-year monthly performance (seasonal)">
        <ProjectionChart data={monthly} />
      </Card>

      <Card title="Year-by-year projection">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gunmetal/10 text-xs uppercase tracking-wide text-gunmetal/50">
                <th className="py-2 pr-4 font-medium">Year</th>
                <th className="py-2 pr-4 font-medium">Gross</th>
                <th className="py-2 pr-4 font-medium">Net</th>
                <th className="py-2 pr-4 font-medium">ROI</th>
                <th className="py-2 pr-4 font-medium">Cumulative net</th>
                <th className="py-2 font-medium">% recovered</th>
              </tr>
            </thead>
            <tbody>
              {yearly.map((y) => (
                <tr key={y.year} className="border-b border-gunmetal/5 last:border-0">
                  <td className="py-2 pr-4 font-medium text-gunmetal">{y.year}</td>
                  <td className="py-2 pr-4 text-gunmetal/70">{fmtCompact(y.gross)}</td>
                  <td className="py-2 pr-4 text-gunmetal/70">{fmtCompact(y.net)}</td>
                  <td className="py-2 pr-4 font-medium text-blue-green">{y.roiPct.toFixed(1)}%</td>
                  <td className="py-2 pr-4 text-gunmetal/70">{fmtCompact(y.cumulativeNet)}</td>
                  <td className="py-2 text-gunmetal/70">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-gunmetal/10">
                        <div
                          className="h-full rounded-full bg-blue-green"
                          style={{ width: `${Math.min(100, y.recoveredPct)}%` }}
                        />
                      </div>
                      {y.recoveredPct.toFixed(0)}%
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
