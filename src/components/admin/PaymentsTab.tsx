"use client";

import { Plus, Trash2 } from "lucide-react";
import type { CostCategory, Project } from "@/lib/admin/types";
import {
  COST_CATEGORY_LABELS,
  COST_CATEGORY_COLORS,
  contractPrice,
  fmtMoney,
  fmtCompact,
  monthLabel,
  paymentPlanTotalPct,
  paymentTimeline,
  uid,
} from "@/lib/admin/calc";
import { PaymentChart } from "./charts/PaymentChart";
import { Card, Field, inputCls } from "./ui";

const CATEGORIES = Object.keys(COST_CATEGORY_LABELS) as CostCategory[];

export function PaymentsTab({
  project,
  update,
}: {
  project: Project;
  update: (patch: Partial<Project>) => void;
}) {
  const slices = paymentTimeline(project);
  const totalPct = paymentPlanTotalPct(project);
  const pctOk = Math.abs(totalPct - 100) < 0.01;

  function setStep(i: number, patch: Partial<{ month: number; percent: number }>) {
    const paymentPlan = project.paymentPlan.map((s, j) => (j === i ? { ...s, ...patch } : s));
    update({ paymentPlan });
  }

  function setCost(i: number, patch: Partial<Project["extraCosts"][number]>) {
    const extraCosts = project.extraCosts.map((c, j) => (j === i ? { ...c, ...patch } : c));
    update({ extraCosts });
  }

  const rowCls = "grid grid-cols-[1fr_1fr_auto] items-end gap-2";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card
          title="Payment plan"
          action={
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                pctOk ? "bg-blue-green/15 text-blue-green" : "bg-lion/15 text-lion"
              }`}
            >
              {totalPct.toFixed(0)}% of contract
            </span>
          }
        >
          <p className="mb-3 text-xs text-gunmetal/50">
            % of contract price ({fmtMoney(contractPrice(project))}) due each month. Should total 100%.
          </p>
          <div className="space-y-2">
            {project.paymentPlan.map((s, i) => (
              <div key={i} className={rowCls}>
                <Field label={`Month — ${monthLabel(project.startDate, s.month)}`}>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    className={inputCls}
                    value={s.month}
                    onChange={(e) => setStep(i, { month: Math.max(0, +e.target.value || 0) })}
                  />
                </Field>
                <Field label="% due">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    className={inputCls}
                    value={s.percent}
                    onChange={(e) => setStep(i, { percent: Math.max(0, +e.target.value || 0) })}
                  />
                </Field>
                <button
                  onClick={() =>
                    update({ paymentPlan: project.paymentPlan.filter((_, j) => j !== i) })
                  }
                  className="mb-1 rounded-lg p-2 text-gunmetal/40 hover:bg-red-50 hover:text-red-600"
                  aria-label="Remove installment"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button
              onClick={() =>
                update({
                  paymentPlan: [
                    ...project.paymentPlan,
                    { month: project.buildMonths - 1, percent: 0 },
                  ],
                })
              }
              className="flex items-center gap-1.5 rounded-lg border border-dashed border-gunmetal/20 px-3 py-2 text-xs font-medium text-gunmetal/60 hover:border-blue-green hover:text-blue-green"
            >
              <Plus className="h-3.5 w-3.5" /> Add installment
            </button>
          </div>
        </Card>

        <Card title="One-off costs">
          <p className="mb-3 text-xs text-gunmetal/50">
            Lawyer, notary, taxes, permits, interior — each lands on its own month.
          </p>
          <div className="space-y-3">
            {project.extraCosts.map((c, i) => (
              <div key={c.id} className="rounded-lg border border-gunmetal/10 p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_130px]">
                  <Field label="Label">
                    <input
                      className={inputCls}
                      value={c.label}
                      onChange={(e) => setCost(i, { label: e.target.value })}
                    />
                  </Field>
                  <Field label="Category">
                    <select
                      className={inputCls}
                      value={c.category}
                      onChange={(e) => setCost(i, { category: e.target.value as CostCategory })}
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {COST_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Amount (USD)">
                    <input
                      type="number"
                      min={0}
                      className={inputCls}
                      value={c.amount || ""}
                      onChange={(e) => setCost(i, { amount: +e.target.value || 0 })}
                    />
                  </Field>
                  <div className="flex items-end gap-2">
                    <Field label={`Month — ${monthLabel(project.startDate, c.month)}`} className="flex-1">
                      <input
                        type="number"
                        min={0}
                        max={60}
                        className={inputCls}
                        value={c.month}
                        onChange={(e) => setCost(i, { month: Math.max(0, +e.target.value || 0) })}
                      />
                    </Field>
                    <button
                      onClick={() =>
                        update({ extraCosts: project.extraCosts.filter((_, j) => j !== i) })
                      }
                      className="mb-1 rounded-lg p-2 text-gunmetal/40 hover:bg-red-50 hover:text-red-600"
                      aria-label="Remove cost"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            <button
              onClick={() =>
                update({
                  extraCosts: [
                    ...project.extraCosts,
                    { id: uid(), label: "", category: "legal", amount: 0, month: 0 },
                  ],
                })
              }
              className="flex items-center gap-1.5 rounded-lg border border-dashed border-gunmetal/20 px-3 py-2 text-xs font-medium text-gunmetal/60 hover:border-blue-green hover:text-blue-green"
            >
              <Plus className="h-3.5 w-3.5" /> Add cost
            </button>
          </div>
        </Card>
      </div>

      <Card title="Payment timeline">
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gunmetal/60">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-4 rounded-sm bg-[#445464]" /> Installments
          </span>
          {Object.entries(COST_CATEGORY_COLORS)
            .filter(([cat]) => project.extraCosts.some((c) => c.category === cat))
            .map(([cat, color]) => (
              <span key={cat} className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: color }} />
                {COST_CATEGORY_LABELS[cat]}
              </span>
            ))}
        </div>
        <PaymentChart slices={slices} />
      </Card>

      <Card title="Month-by-month schedule">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gunmetal/10 text-xs uppercase tracking-wide text-gunmetal/50">
                <th className="py-2 pr-4 font-medium">Month</th>
                <th className="py-2 pr-4 font-medium">Installment</th>
                <th className="py-2 pr-4 font-medium">One-off costs</th>
                <th className="py-2 pr-4 font-medium">Total due</th>
                <th className="py-2 font-medium">Paid to date</th>
              </tr>
            </thead>
            <tbody>
              {slices.map((s) => (
                <tr key={s.month} className="border-b border-gunmetal/5 last:border-0">
                  <td className="py-2 pr-4 font-medium text-gunmetal">{s.label}</td>
                  <td className="py-2 pr-4 text-gunmetal/70">
                    {s.installment > 0 ? fmtMoney(s.installment) : "—"}
                  </td>
                  <td className="py-2 pr-4 text-gunmetal/70">
                    {s.extras.length
                      ? s.extras.map((e) => `${e.label} (${fmtCompact(e.amount)})`).join(", ")
                      : "—"}
                  </td>
                  <td className="py-2 pr-4 font-medium text-gunmetal">
                    {s.total > 0 ? fmtMoney(s.total) : "—"}
                  </td>
                  <td className="py-2 text-blue-green">{fmtMoney(s.cumulative)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
