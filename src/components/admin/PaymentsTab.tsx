"use client";

import { Plus, Trash2 } from "lucide-react";
import type { CostCategory, PaymentStep, Project } from "@/lib/admin/types";
import {
  COST_CATEGORY_LABELS,
  COST_CATEGORY_COLORS,
  currencyOf,
  landColor,
  buildColor,
  extraTotal,
  fmtMoney,
  fmtCompact,
  grandTotal,
  monthLabel,
  planTotalPct,
  paymentTimeline,
  uid,
} from "@/lib/admin/calc";
import { PaymentChart } from "./charts/PaymentChart";
import { Card, Field, inputCls } from "./ui";

const CATEGORIES = Object.keys(COST_CATEGORY_LABELS) as CostCategory[];

const round2 = (n: number) => Math.round(n * 100) / 100;

export function PaymentsTab({
  project,
  update,
}: {
  project: Project;
  update: (patch: Partial<Project>) => void;
}) {
  const cur = currencyOf(project);
  const fm = (n: number) => fmtMoney(n, cur);
  const fc = (n: number) => fmtCompact(n, cur);
  const slices = paymentTimeline(project);
  const landPct = planTotalPct(project.landPlan);
  const buildPct = planTotalPct(project.buildPlan);
  const landC = landColor(project);
  const buildC = buildColor(project);
  const plansOk = landPct >= 99.99 && buildPct >= 99.99;
  const plansOver = landPct > 100.01 || buildPct > 100.01;

  function setCost(i: number, patch: Partial<Project["extraCosts"][number]>) {
    const extraCosts = project.extraCosts.map((c, j) => (j === i ? { ...c, ...patch } : c));
    update({ extraCosts });
  }

  const stats = [
    { label: "Land cost", value: fm(project.landCost) },
    { label: "Build cost", value: fm(project.buildCost) },
    { label: "One-off costs", value: fm(extraTotal(project)) },
    { label: "Grand total", value: fm(grandTotal(project)) },
    {
      label: "Plans coverage",
      value: `Land ${landPct.toFixed(0)}% · Build ${buildPct.toFixed(0)}%`,
      tone: plansOver ? "text-red-600" : plansOk ? "text-blue-green" : "text-lion",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-gunmetal/10 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-gunmetal/50">{s.label}</p>
            <p className={`mt-1 font-serif text-lg text-gunmetal ${s.tone ?? ""}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <Card title="Payment timeline">
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gunmetal/60">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: landC }} />
            Land
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: buildC }} />
            Construction
          </span>
          {project.extraCosts
            .filter((c, i, arr) => arr.findIndex((x) => x.category === c.category) === i)
            .map((c) => (
              <span key={c.id} className="flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-4 rounded-sm"
                  style={{ background: c.color ?? COST_CATEGORY_COLORS[c.category] }}
                />
                {c.label || COST_CATEGORY_LABELS[c.category]}
              </span>
            ))}
        </div>
        <PaymentChart slices={slices} landColor={landC} buildColor={buildC} currency={cur} />
      </Card>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <PlanEditor
          title="Land payment plan"
          base={project.landCost}
          baseName="land cost"
          accent={landC}
          currency={cur}
          plan={project.landPlan}
          startDate={project.startDate}
          maxMonth={Math.max(0, project.buildMonths - 1)}
          onChange={(landPlan) => update({ landPlan })}
          onColorChange={(c) => update({ landColor: c })}
        />
        <PlanEditor
          title="Construction payment plan"
          base={project.buildCost}
          baseName="build cost"
          accent={buildC}
          currency={cur}
          plan={project.buildPlan}
          startDate={project.startDate}
          maxMonth={Math.max(0, project.buildMonths - 1)}
          onChange={(buildPlan) => update({ buildPlan })}
          onColorChange={(c) => update({ buildColor: c })}
        />
      </div>

      <Card title="One-off costs">
        <p className="mb-3 text-xs text-gunmetal/50">
          Lawyer, notary, taxes, permits, interior, variations — each lands on its own month.
        </p>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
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
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      title="Custom colour"
                      className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-gunmetal/15 bg-white p-0.5"
                      value={c.color ?? COST_CATEGORY_COLORS[c.category]}
                      onChange={(e) => setCost(i, { color: e.target.value })}
                    />
                    <select
                      className={inputCls}
                      value={c.category}
                      onChange={(e) =>
                        setCost(i, { category: e.target.value as CostCategory, color: undefined })
                      }
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {COST_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>
                </Field>
                <Field label="Amount (USD)">
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    value={c.amount || ""}
                    onChange={(e) => setCost(i, { amount: Math.max(0, +e.target.value || 0) })}
                  />
                </Field>
                <div className="flex items-end gap-2">
                  <Field
                    label={`Month — ${monthLabel(project.startDate, c.month)}`}
                    className="flex-1"
                  >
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
        </div>
        <button
          onClick={() =>
            update({
              extraCosts: [
                ...project.extraCosts,
                { id: uid(), label: "", category: "legal", amount: 0, month: 0 },
              ],
            })
          }
          className="mt-3 flex items-center gap-1.5 rounded-lg border border-dashed border-gunmetal/20 px-3 py-2 text-xs font-medium text-gunmetal/60 hover:border-blue-green hover:text-blue-green"
        >
          <Plus className="h-3.5 w-3.5" /> Add cost
        </button>
      </Card>

      <Card title="Month-by-month schedule">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gunmetal/10 text-xs uppercase tracking-wide text-gunmetal/50">
                <th className="py-2 pr-4 font-medium">Month</th>
                <th className="py-2 pr-4 font-medium" style={{ color: landC }}>
                  Land
                </th>
                <th className="py-2 pr-4 font-medium" style={{ color: buildC }}>
                  Construction
                </th>
                <th className="py-2 pr-4 font-medium">One-off costs</th>
                <th className="py-2 pr-4 font-medium">Total due</th>
                <th className="py-2 font-medium">Scheduled to date</th>
              </tr>
            </thead>
            <tbody>
              {slices.map((s) => (
                <tr key={s.month} className="border-b border-gunmetal/5 last:border-0">
                  <td className="py-2 pr-4 font-medium text-gunmetal">{s.label}</td>
                  <td className="py-2 pr-4 text-gunmetal/70">
                    {s.land > 0 ? fm(s.land) : "—"}
                  </td>
                  <td className="py-2 pr-4 text-gunmetal/70">
                    {s.construction > 0 ? fm(s.construction) : "—"}
                  </td>
                  <td className="py-2 pr-4 text-gunmetal/70">
                    {s.extras.length
                      ? s.extras.map((e) => `${e.label} (${fc(e.amount)})`).join(", ")
                      : "—"}
                  </td>
                  <td className="py-2 pr-4 font-medium text-gunmetal">
                    {s.total > 0 ? fm(s.total) : "—"}
                  </td>
                  <td className="py-2 text-blue-green">{fm(s.cumulative)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function PlanEditor({
  title,
  base,
  baseName,
  accent,
  currency,
  plan,
  startDate,
  maxMonth,
  onChange,
  onColorChange,
}: {
  title: string;
  /** the amount this plan is a percentage of */
  base: number;
  baseName: string;
  accent: string;
  currency: string;
  plan: PaymentStep[];
  startDate: string;
  maxMonth: number;
  onChange: (plan: PaymentStep[]) => void;
  onColorChange: (color: string) => void;
}) {
  const totalPct = planTotalPct(plan);
  const pctOk = Math.abs(totalPct - 100) < 0.01;
  const pctOver = totalPct > 100.01;

  function setStep(i: number, patch: Partial<PaymentStep>) {
    const clean: Partial<PaymentStep> = { ...patch };
    if (clean.percent != null) clean.percent = round2(clean.percent);
    if (clean.month != null) clean.month = Math.round(clean.month);
    onChange(plan.map((s, j) => (j === i ? { ...s, ...clean } : s)));
  }

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <input
            type="color"
            title="Stream colour"
            className="h-5 w-6 shrink-0 cursor-pointer rounded border border-gunmetal/15 bg-white p-0.5"
            value={accent}
            onChange={(e) => onColorChange(e.target.value)}
          />
          {title}
        </span>
      }
      action={
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            pctOk
              ? "bg-blue-green/15 text-blue-green"
              : pctOver
                ? "bg-red-100 text-red-700"
                : "bg-lion/15 text-lion"
          }`}
        >
          {totalPct.toFixed(0)}%{pctOver ? " — over!" : ` of ${baseName}`}
        </span>
      }
    >
      <p className="mb-3 text-xs text-gunmetal/50">
        % of the {baseName} ({fmtMoney(base, currency)}) due each month. Must total 100% —
        going over is highlighted, not blocked.
      </p>
      <div className="space-y-2">
        {plan.length === 0 && (
          <p className="rounded-lg border border-dashed border-gunmetal/15 px-3 py-4 text-center text-xs text-gunmetal/45">
            No installments yet
          </p>
        )}
        {(() => {
          let cumulative = 0;
          return plan.map((s, i) => {
            cumulative = round2(cumulative + s.percent);
            const over = cumulative > 100.005;
            return (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <Field label={`Month — ${monthLabel(startDate, s.month)}`}>
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    value={s.month}
                    onChange={(e) => setStep(i, { month: Math.max(0, +e.target.value || 0) })}
                  />
                </Field>
                <Field
                  label={over ? `% due — over 100% (running ${cumulative}%)` : "% due"}
                  error={over}
                >
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    className={`${inputCls} ${over ? "border-red-400 bg-red-50 text-red-700 focus:border-red-500" : ""}`}
                    value={s.percent}
                    onChange={(e) =>
                      setStep(i, { percent: Math.max(0, +e.target.value || 0) })
                    }
                  />
                </Field>
              <button
                onClick={() => onChange(plan.filter((_, j) => j !== i))}
                className="mb-1 rounded-lg p-2 text-gunmetal/40 hover:bg-red-50 hover:text-red-600"
                aria-label="Remove installment"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
          });
        })()}
        <button
          onClick={() => {
            const used = new Set(plan.map((s) => s.month));
            let month = maxMonth;
            for (let m = 0; m <= maxMonth; m++)
              if (!used.has(m)) {
                month = m;
                break;
              }
            onChange([...plan, { month, percent: 0 }]);
          }}
          className="flex items-center gap-1.5 rounded-lg border border-dashed border-gunmetal/20 px-3 py-2 text-xs font-medium text-gunmetal/60 hover:border-blue-green hover:text-blue-green"
        >
          <Plus className="h-3.5 w-3.5" /> Add installment
        </button>
      </div>
    </Card>
  );
}
