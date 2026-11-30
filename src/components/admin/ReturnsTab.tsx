"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ExpenseItem, Project, RevenueAssumptions } from "@/lib/admin/types";
import {
  SCENARIO_FACTORS,
  annualExpenses,
  currencyOf,
  fmtCompact,
  fmtMoney,
  grandTotal,
  monthlyExpenses,
  monthlyProjections,
  revenueWaterfall,
  uid,
  yearlyProjections,
  type RevenueScenario,
} from "@/lib/admin/calc";
import { ProjectionChart } from "./charts/ProjectionChart";
import { Card, Field, MoneyInput, inputCls } from "./ui";

export function ReturnsTab({
  project,
  update,
  readOnly = false,
}: {
  project: Project;
  update: (patch: Partial<Project>) => void;
  readOnly?: boolean;
}) {
  const [scenario, setScenario] = useState<RevenueScenario>("default");
  const cur = currencyOf(project);
  const fm = (n: number) => fmtMoney(n, cur);
  const fc = (n: number) => fmtCompact(n, cur);
  const yearly = yearlyProjections(project, scenario);
  const monthly = monthlyProjections(project, scenario);
  const r = project.revenue;
  const sf = SCENARIO_FACTORS[scenario];
  const effRate = r.nightlyRate * sf.adr;
  const effOcc = Math.min(97, r.occupancyPct * sf.occ);
  const scenarioName = scenario === "optimistic" ? "Optimistic" : "Pessimistic";

  function setR(patch: Partial<RevenueAssumptions>) {
    update({ revenue: { ...r, ...patch } });
  }

  function setExpense(i: number, patch: Partial<ExpenseItem>) {
    const clean: Partial<ExpenseItem> = { ...patch };
    if (clean.monthly != null) clean.monthly = Math.max(0, clean.monthly);
    setR({ expenses: r.expenses.map((e, j) => (j === i ? { ...e, ...clean } : e)) });
  }

  const y1 = yearly[0];
  const payback = yearly.find((y) => y.recoveredPct >= 100);
  const units = Math.max(1, project.villaCount || 1);
  const waterfall = y1 ? revenueWaterfall(y1.gross, r, annualExpenses(r) * units) : null;
  const opexMonthly = monthlyExpenses(r);

  const scenarios: { key: RevenueScenario; label: string; hint: string }[] = [
    { key: "pessimistic", label: "Pessimistic", hint: "rate −20% · occ −20%" },
    { key: "default", label: "Default", hint: "" },
    { key: "optimistic", label: "Optimistic", hint: "rate +20% · occ +10%" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-end gap-2">
        <span className="text-xs uppercase tracking-wide text-gunmetal/50">Scenario</span>
        <div className="flex rounded-lg border border-gunmetal/15 bg-white p-0.5">
          {scenarios.map((s) => (
            <button
              key={s.key}
              onClick={() => setScenario(s.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                scenario === s.key
                  ? s.key === "pessimistic"
                    ? "bg-red-100 text-red-700"
                    : s.key === "optimistic"
                      ? "bg-blue-green/15 text-blue-green"
                      : "bg-gunmetal/10 text-gunmetal"
                  : "text-gunmetal/50 hover:text-gunmetal"
              }`}
            >
              {s.label}
              {s.hint && <span className="ml-1 opacity-70">{s.hint}</span>}
            </button>
          ))}
        </div>
      </div>

      {/* The scenario pills above stay interactive for viewers — they only
          change local view state. Everything below mutates via update(). */}
      <fieldset disabled={readOnly} className="contents">
        <div className="mt-5 space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card title="Revenue assumptions" className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label={`Nightly rate (${cur})`}>
              <MoneyInput
                value={r.nightlyRate}
                onChange={(n) => setR({ nightlyRate: n })}
              />
              {scenario !== "default" && (
                <p className="mt-1 text-xs font-medium text-blue-green">
                  → {fm(effRate)} in {scenarioName} ({sf.adr >= 1 ? "+" : ""}
                  {Math.round((sf.adr - 1) * 100)}%)
                </p>
              )}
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
              {scenario !== "default" && (
                <p className="mt-1 text-xs font-medium text-blue-green">
                  → {effOcc.toFixed(1)}% in {scenarioName} ({sf.occ >= 1 ? "+" : ""}
                  {Math.round((sf.occ - 1) * 100)}%)
                </p>
              )}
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
            <Field label="OTA fee % — of gross">
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                className={inputCls}
                value={r.otaFeePct}
                onChange={(e) => setR({ otaFeePct: Math.max(0, +e.target.value || 0) })}
              />
            </Field>
            <Field label="Management fee % — of after-OTA">
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                className={inputCls}
                value={r.managementFeePct}
                onChange={(e) => setR({ managementFeePct: Math.max(0, +e.target.value || 0) })}
              />
            </Field>
            <Field label="PB1 tax % — inclusive">
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                className={inputCls}
                value={r.pb1Pct}
                onChange={(e) => setR({ pb1Pct: Math.max(0, +e.target.value || 0) })}
              />
            </Field>
            <Field label="Projection years">
              <input
                type="number"
                min={1}
                max={30}
                className={inputCls}
                value={r.years}
                onChange={(e) => setR({ years: Math.max(1, Math.min(30, Math.round(+e.target.value || 1))) })}
              />
            </Field>
          </div>
          {r.pb1Pct > 0 && (
            <p className="mt-3 text-xs text-gunmetal/50">
              PB1 is tax-inclusive: a {r.pb1Pct}% rate takes gross ÷{" "}
              {((100 + r.pb1Pct) / r.pb1Pct).toFixed(1)} of revenue.
            </p>
          )}
        </Card>

        <Card title="At a glance">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Total investment</dt>
              <dd className="font-medium">{fm(grandTotal(project))}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Year 1 gross</dt>
              <dd className="font-medium">{y1 ? fm(y1.gross) : "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Year 1 gross yield</dt>
              <dd className="font-medium">
                {y1 && grandTotal(project) > 0
                  ? `${((y1.gross / grandTotal(project)) * 100).toFixed(1)}%`
                  : "—"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Year 1 net revenue</dt>
              <dd className="font-medium">{y1 ? fm(y1.net) : "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Year 1 net ROI</dt>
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
        <ProjectionChart data={monthly} currency={cur} />
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Revenue waterfall — Year 1">
          <div className="space-y-1.5">
            <WaterfallRow
              currency={cur}
              icon="up"
              label="Gross revenue"
              value={waterfall?.gross ?? 0}
              variant="header"
            />
            <WaterfallRow
              currency={cur}
              label={`OTA platform fee (${r.otaFeePct}%)`}
              value={-(waterfall?.ota ?? 0)}
            />
            <WaterfallRow
              currency={cur}
              label={`Management fee (${r.managementFeePct}% of after-OTA)`}
              value={-(waterfall?.management ?? 0)}
            />
            <WaterfallRow
              currency={cur}
              label={`PB1 tax (${r.pb1Pct}% inclusive)`}
              value={-(waterfall?.pb1 ?? 0)}
            />
            <WaterfallRow
              currency={cur}
              label="Operating expenses"
              value={-(waterfall?.expenses ?? 0)}
            />
            <WaterfallRow
              currency={cur}
              icon="down"
              label="Owner net income"
              value={waterfall?.net ?? 0}
              variant="footer"
            />
          </div>
          {r.pb1Pct > 0 && (
            <p className="mt-3 text-xs text-gunmetal/50">
              PB1 is calculated as tax included in gross revenue (gross × {r.pb1Pct} ÷{" "}
              {100 + r.pb1Pct}).
            </p>
          )}
        </Card>

        <Card
          title="Monthly operating costs"
          action={units > 1 ? <span className="text-xs text-gunmetal/50">per villa</span> : undefined}
        >
          <div className="mb-3 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-gunmetal/5 px-4 py-3 text-center">
              <div className="text-xs uppercase tracking-wide text-gunmetal/50">Monthly</div>
              <div className="font-serif text-xl text-gunmetal">{fm(opexMonthly)}</div>
            </div>
            <div className="rounded-lg bg-gunmetal/5 px-4 py-3 text-center">
              <div className="text-xs uppercase tracking-wide text-gunmetal/50">Annual</div>
              <div className="font-serif text-xl text-gunmetal">{fm(annualExpenses(r))}</div>
            </div>
          </div>
          {units > 1 && (
            <p className="mb-3 rounded-lg bg-gunmetal/5 px-3 py-2 text-xs text-gunmetal/60">
              Costs are entered per villa — the project has {units} villas, so totals are
              multiplied by {units} ({fm(annualExpenses(r) * units)}/yr).
            </p>
          )}
          <div className="space-y-2">
            {r.expenses.map((e, i) => (
              <div key={e.id} className="grid grid-cols-[1fr_110px_auto] items-center gap-2">
                <input
                  className={inputCls}
                  value={e.name}
                  placeholder="Expense name"
                  onChange={(ev) => setExpense(i, { name: ev.target.value })}
                />
                <MoneyInput
                  value={e.monthly}
                  onChange={(n) => setExpense(i, { monthly: n })}
                />
                <button
                  onClick={() => setR({ expenses: r.expenses.filter((_, j) => j !== i) })}
                  className="rounded-lg p-2 text-gunmetal/40 hover:bg-red-50 hover:text-red-600"
                  aria-label="Remove expense"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button
              onClick={() =>
                setR({ expenses: [...r.expenses, { id: uid(), name: "", monthly: 0 }] })
              }
              className="flex items-center gap-1.5 rounded-lg border border-dashed border-gunmetal/20 px-3 py-2 text-xs font-medium text-gunmetal/60 hover:border-blue-green hover:text-blue-green"
            >
              <Plus className="h-3.5 w-3.5" /> Add expense
            </button>
          </div>
        </Card>
      </div>

      <Card title="Month-by-month breakdown — Year 1">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gunmetal/10 text-xs uppercase tracking-wide text-gunmetal/50">
                <th className="py-2 pr-3 font-medium">Month</th>
                <th className="py-2 pr-3 font-medium">Occ</th>
                <th className="py-2 pr-3 font-medium">Nights</th>
                <th className="py-2 pr-3 font-medium">ADR</th>
                <th className="py-2 pr-3 font-medium">Gross</th>
                <th className="py-2 pr-3 font-medium">PB1</th>
                <th className="py-2 pr-3 font-medium">OTA</th>
                <th className="py-2 pr-3 font-medium">After OTA</th>
                <th className="py-2 pr-3 font-medium">Mgt fee</th>
                <th className="py-2 pr-3 font-medium">Expenses</th>
                <th className="py-2 font-medium">Net</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((m) => (
                <tr key={m.month} className="border-b border-gunmetal/5 last:border-0">
                  <td className="py-2 pr-3 font-medium text-gunmetal">{m.month}</td>
                  <td className="py-2 pr-3 text-gunmetal/70">{m.occupancyPct.toFixed(0)}%</td>
                  <td className="py-2 pr-3 text-gunmetal/70">{m.nights.toFixed(0)}</td>
                  <td className="py-2 pr-3 text-gunmetal/70">{fc(m.adr)}</td>
                  <td className="py-2 pr-3 text-gunmetal/70">{fc(m.gross)}</td>
                  <td className="py-2 pr-3 text-red-500/80">{fc(m.pb1)}</td>
                  <td className="py-2 pr-3 text-red-500/80">{fc(m.ota)}</td>
                  <td className="py-2 pr-3 text-blue-green">{fc(m.afterOta)}</td>
                  <td className="py-2 pr-3 text-red-500/80">{fc(m.management)}</td>
                  <td className="py-2 pr-3 text-red-500/80">{fc(m.expenses)}</td>
                  <td className="py-2 font-medium text-gunmetal">{fc(m.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Year-by-year projection">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gunmetal/10 text-xs uppercase tracking-wide text-gunmetal/50">
                <th className="py-2 pr-4 font-medium">Year</th>
                <th className="py-2 pr-4 font-medium">Gross</th>
                <th className="py-2 pr-4 font-medium">Costs</th>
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
                  <td className="py-2 pr-4 text-gunmetal/70">{fc(y.gross)}</td>
                  <td className="py-2 pr-4 text-red-500/80">
                    {fc(y.ota + y.management + y.pb1 + y.expenses)}
                  </td>
                  <td className="py-2 pr-4 text-gunmetal/70">{fc(y.net)}</td>
                  <td className="py-2 pr-4 font-medium text-blue-green">{y.roiPct.toFixed(1)}%</td>
                  <td className="py-2 pr-4 text-gunmetal/70">{fc(y.cumulativeNet)}</td>
                  <td className="py-2 text-gunmetal/70">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-gunmetal/10">
                        <div
                          className="h-full rounded-full bg-blue-green"
                          style={{ width: `${Math.min(100, Math.max(0, y.recoveredPct))}%` }}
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
      </fieldset>
    </div>
  );
}

function WaterfallRow({
  icon,
  label,
  value,
  variant,
  currency,
}: {
  icon?: "up" | "down";
  label: string;
  value: number;
  variant?: "header" | "footer";
  currency: string;
}) {
  const base =
    variant === "header"
      ? "bg-gunmetal/5 font-medium"
      : variant === "footer"
        ? "bg-blue-green/10 font-medium"
        : "";
  return (
    <div className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${base}`}>
      <span className="flex items-center gap-2 text-gunmetal/80">
        {icon === "up" && <ArrowUp className="h-3.5 w-3.5 text-blue-green" />}
        {icon === "down" && <ArrowDown className="h-3.5 w-3.5 text-blue-green" />}
        {!icon && <span className="w-3.5 text-center text-red-400">–</span>}
        {label}
      </span>
      <span className={variant ? "text-gunmetal" : "text-red-500/90"}>
        {value < 0 ? `– ${fmtMoney(-value, currency)}` : fmtMoney(value, currency)}
      </span>
    </div>
  );
}
