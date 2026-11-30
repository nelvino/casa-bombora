"use client";

import { useMemo, useState } from "react";
import type { Project } from "@/lib/admin/types";
import {
  SCENARIO_FACTORS,
  buildColor,
  contractPrice,
  currencyLabel,
  currencyOf,
  fmtCompact,
  fmtMoney,
  grandTotal,
  landColor,
  monthLabel,
  monthlyProjections,
  parseLocalDate,
  paymentTimeline,
  villaTypeLabel,
  yearlyProjections,
  type RevenueScenario,
} from "@/lib/admin/calc";
import { fxRate } from "@/lib/admin/fx";
import { PaymentChart } from "@/components/admin/charts/PaymentChart";
import { ProjectionChart } from "@/components/admin/charts/ProjectionChart";
import { Gantt } from "@/components/admin/charts/Gantt";

const ALT_CURRENCIES = ["USD", "AUD", "EUR", "GBP", "SGD", "IDR"];

function Section({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-gunmetal/10 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="font-serif text-xl text-gunmetal sm:text-2xl">{title}</h2>
      {sub && <p className="mt-1 text-sm text-gunmetal/60">{sub}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function ProposalView({ project }: { project: Project }) {
  const baseCur = currencyOf(project);
  // Committed display state — cur/rate/source update atomically so a new
  // currency symbol never renders against the previous rate.
  const [disp, setDisp] = useState<{
    cur: string;
    rate: number;
    source: "live" | "fallback" | null;
  }>({ cur: baseCur, rate: 1, source: null });
  const [pendingCur, setPendingCur] = useState<string | null>(null);
  const displayCur = disp.cur;
  const rate = disp.rate;

  const currencies = useMemo(
    () => [baseCur, ...ALT_CURRENCIES.filter((c) => c !== baseCur)],
    [baseCur],
  );

  async function choose(code: string) {
    if (code === displayCur || pendingCur) return;
    if (code === baseCur) {
      setDisp({ cur: baseCur, rate: 1, source: null });
      return;
    }
    setPendingCur(code);
    try {
      const r = await fxRate(baseCur, code);
      setDisp({ cur: code, rate: r.rate, source: r.source });
    } catch {
      setDisp({ cur: baseCur, rate: 1, source: null }); // show correct numbers over a wrong label
    } finally {
      setPendingCur(null);
    }
  }

  // All figures stay in the project's own currency; fm/fc convert at
  // render time. Ratios (ROI %, occupancy, recovered %) never convert.
  const fm = (n: number) => fmtMoney(n * rate, displayCur);
  const fc = (n: number) => fmtCompact(n * rate, displayCur);

  const slices = useMemo(() => paymentTimeline(project), [project]);
  const monthly = useMemo(() => monthlyProjections(project), [project]);
  const yearly = useMemo(() => yearlyProjections(project), [project]);

  // Charts format raw values themselves, so they need display-scaled
  // copies — the tables/cards stay on the raw arrays + fm/fc.
  const chartSlices = useMemo(
    () =>
      slices.map((s) => ({
        ...s,
        land: s.land * rate,
        construction: s.construction * rate,
        extras: s.extras.map((e) => ({ ...e, amount: e.amount * rate })),
        extrasTotal: s.extrasTotal * rate,
        total: s.total * rate,
        cumulative: s.cumulative * rate,
      })),
    [slices, rate],
  );

  const chartMonthly = useMemo(
    () =>
      monthly.map((m) => ({
        ...m,
        gross: m.gross * rate,
        ota: m.ota * rate,
        afterOta: m.afterOta * rate,
        management: m.management * rate,
        pb1: m.pb1 * rate,
        expenses: m.expenses * rate,
        net: m.net * rate,
        revenue: m.revenue * rate,
        adr: m.adr * rate,
      })),
    [monthly, rate],
  );

  const y1 = yearly[0];
  const payback = yearly.find((y) => y.recoveredPct >= 100);

  // Scenario comparison — pessimistic / default / optimistic, with the
  // effective rate + occupancy each scenario assumes.
  const r = project.revenue;
  const scenarioRows = (["pessimistic", "default", "optimistic"] as RevenueScenario[]).map(
    (s) => {
      const f = SCENARIO_FACTORS[s];
      const ys = yearlyProjections(project, s);
      const pb = ys.find((y) => y.recoveredPct >= 100);
      return {
        key: s,
        label: s === "pessimistic" ? "Conservative" : s === "default" ? "Expected" : "Optimistic",
        // raw amounts — fm()/fc() apply the display conversion
        rate: r.nightlyRate * f.adr,
        occ: Math.min(97, r.occupancyPct * f.occ),
        net: ys[0]?.net ?? 0,
        roi: ys[0]?.roiPct ?? 0,
        payback: pb ? `Year ${pb.year}` : `>${r.years} yrs`,
      };
    },
  );

  const start = parseLocalDate(project.startDate);
  const dateFmt = start.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const converted = displayCur !== baseCur;
  const rateLabel =
    rate >= 1000
      ? rate.toLocaleString("en-US", { maximumFractionDigits: 0 })
      : rate >= 1
        ? rate.toFixed(3)
        : rate.toFixed(4);

  return (
    <main className="min-h-screen bg-alabaster">
      <header className="border-b border-gunmetal/10 bg-alabaster">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
          <p className="font-serif text-xl text-gunmetal">Casa Bombora</p>
          <p className="text-xs uppercase tracking-[0.25em] text-blue-green">
            Villa proposal
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        {project.status === "draft" && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-sm font-medium text-amber-800">
            Draft proposal — figures may change before it's final.
          </div>
        )}
        <div className="text-center">
          <p className="text-sm uppercase tracking-[0.25em] text-gunmetal/50">
            Prepared for {project.customerName || "you"} · {dateFmt}
          </p>
          <h1 className="mt-2 font-serif text-3xl text-gunmetal sm:text-4xl">
            {project.projectName}
          </h1>
          <p className="mt-2 text-gunmetal/70">
            {project.villaCount}× {villaTypeLabel(project.villaType)} in Uluwatu, Bali ·{" "}
            {project.buildMonths}-month build
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {currencies.map((c) => (
              <button
                key={c}
                onClick={() => choose(c)}
                disabled={pendingCur !== null}
                className={`rounded-full border px-3 py-1 text-xs font-medium tracking-wide transition-colors disabled:opacity-50 ${
                  c === pendingCur
                    ? "animate-pulse border-blue-green bg-blue-green/10 text-blue-green"
                    : c === displayCur
                      ? "border-blue-green bg-blue-green/10 text-blue-green"
                      : "border-gunmetal/15 bg-gunmetal/5 text-gunmetal/60 hover:border-blue-green/40 hover:text-gunmetal"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-gunmetal/50">
            {pendingCur
              ? `Converting to ${pendingCur}…`
              : converted
                ? `Converted to ${currencyLabel(displayCur)} · 1 ${baseCur} ≈ ${rateLabel} ${displayCur}${
                    disp.source === "fallback" ? " · approximate rate" : " · live rate"
                  }`
                : `All amounts in ${currencyLabel(baseCur)}`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Total investment", fm(grandTotal(project))],
            ["Land + build", fm(contractPrice(project))],
            ["Handover", monthLabel(project.startDate, project.buildMonths)],
            ["Projected yr-1 ROI", y1 ? `${y1.roiPct.toFixed(1)}%` : "—"],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-xl border border-gunmetal/10 bg-white p-4 text-center"
            >
              <p className="text-[11px] uppercase tracking-wide text-gunmetal/50">{label}</p>
              <p className="mt-1 font-serif text-lg text-gunmetal sm:text-xl">{value}</p>
            </div>
          ))}
        </div>

        <Section
          title="When you pay what"
          sub="Land and construction installments plus every one-off cost (legal, notary, permits, interior), month by month."
        >
          <PaymentChart
            slices={chartSlices}
            landColor={landColor(project)}
            buildColor={buildColor(project)}
            currency={displayCur}
            phases={project.phases}
          />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-gunmetal/60">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: landColor(project) }} /> Land
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: buildColor(project) }} /> Construction
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[#2f8f83]" /> Cumulative paid
            </span>
          </div>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gunmetal/10 text-xs uppercase tracking-wide text-gunmetal/50">
                  <th className="py-2 pr-4 font-medium">Month</th>
                  <th className="py-2 pr-4 font-medium">Land</th>
                  <th className="py-2 pr-4 font-medium">Construction</th>
                  <th className="py-2 pr-4 font-medium">Other costs</th>
                  <th className="py-2 pr-4 font-medium">Due</th>
                  <th className="py-2 font-medium">Scheduled to date</th>
                </tr>
              </thead>
              <tbody>
                {slices
                  .filter((s) => s.total > 0)
                  .map((s) => (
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
                      <td className="py-2 pr-4 font-medium text-gunmetal">{fm(s.total)}</td>
                      <td className="py-2 text-blue-green">{fm(s.cumulative)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="How your villa comes together" sub="Every phase of the build, on one timeline.">
          <Gantt project={project} />
          <ul className="mt-6 space-y-3">
            {project.phases.map((ph) => (
              <li key={ph.id} className="flex gap-3">
                <span
                  className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: ph.color }}
                />
                <div>
                  <p className="text-sm font-medium text-gunmetal">
                    {ph.name}
                    <span className="ml-2 font-normal text-gunmetal/50">
                      {monthLabel(project.startDate, ph.startMonth)} · {ph.durationMonths} months
                    </span>
                  </p>
                  {ph.notes && <p className="text-sm text-gunmetal/60">{ph.notes}</p>}
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          title="What your villa can earn"
          sub={`Based on ${fm(project.revenue.nightlyRate)}/night, ${project.revenue.occupancyPct}% occupancy, ${project.revenue.annualGrowthPct}% annual growth — after ${project.revenue.otaFeePct}% OTA commission, ${project.revenue.managementFeePct}% management, ${project.revenue.pb1Pct}% PB1 tax and operating costs.`}
        >
          <ProjectionChart data={chartMonthly} currency={displayCur} />
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-alabaster/70 p-4 text-center">
              <p className="text-[11px] uppercase tracking-wide text-gunmetal/50">
                Year 1 net income
              </p>
              <p className="mt-1 font-serif text-xl text-gunmetal">{y1 ? fm(y1.net) : "—"}</p>
            </div>
            <div className="rounded-xl bg-alabaster/70 p-4 text-center">
              <p className="text-[11px] uppercase tracking-wide text-gunmetal/50">Year 1 ROI</p>
              <p className="mt-1 font-serif text-xl text-blue-green">
                {y1 ? `${y1.roiPct.toFixed(1)}%` : "—"}
              </p>
            </div>
            <div className="rounded-xl bg-alabaster/70 p-4 text-center">
              <p className="text-[11px] uppercase tracking-wide text-gunmetal/50">
                Investment recovered
              </p>
              <p className="mt-1 font-serif text-xl text-gunmetal">
                {payback ? `by year ${payback.year}` : `>${project.revenue.years} yrs`}
              </p>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-gunmetal/10">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gunmetal/10 bg-alabaster/50 text-xs uppercase tracking-wide text-gunmetal/50">
                  <th className="py-2.5 pl-4 pr-4 font-medium">Scenario</th>
                  {scenarioRows.map((s) => (
                    <th
                      key={s.key}
                      className={`py-2.5 pr-4 font-medium ${
                        s.key === "default" ? "bg-blue-green/5 text-blue-green" : ""
                      }`}
                    >
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Nightly rate", (s: (typeof scenarioRows)[number]) => fm(s.rate)],
                    ["Occupancy", (s: (typeof scenarioRows)[number]) => `${s.occ.toFixed(0)}%`],
                    ["Year-1 net income", (s: (typeof scenarioRows)[number]) => fm(s.net)],
                    [
                      "Year-1 net ROI",
                      (s: (typeof scenarioRows)[number]) => `${s.roi.toFixed(1)}%`,
                    ],
                    ["Payback", (s: (typeof scenarioRows)[number]) => s.payback],
                  ] as [string, (s: (typeof scenarioRows)[number]) => string][]
                ).map(([label, cell]) => (
                  <tr key={label} className="border-b border-gunmetal/5 last:border-0">
                    <td className="py-2 pl-4 pr-4 text-gunmetal/60">{label}</td>
                    {scenarioRows.map((s) => (
                      <td
                        key={s.key}
                        className={`py-2 pr-4 ${
                          s.key === "default"
                            ? "bg-blue-green/5 font-medium text-gunmetal"
                            : "text-gunmetal/70"
                        }`}
                      >
                        {cell(s)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gunmetal/10 text-xs uppercase tracking-wide text-gunmetal/50">
                  <th className="py-2 pr-4 font-medium">Year</th>
                  <th className="py-2 pr-4 font-medium">Net income</th>
                  <th className="py-2 pr-4 font-medium">ROI</th>
                  <th className="py-2 font-medium">Cumulative</th>
                </tr>
              </thead>
              <tbody>
                {yearly.map((y) => (
                  <tr key={y.year} className="border-b border-gunmetal/5 last:border-0">
                    <td className="py-2 pr-4 font-medium text-gunmetal">{y.year}</td>
                    <td className="py-2 pr-4 text-gunmetal/70">{fm(y.net)}</td>
                    <td className="py-2 pr-4 text-blue-green">{y.roiPct.toFixed(1)}%</td>
                    <td className="py-2 text-gunmetal/70">{fm(y.cumulativeNet)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <div className="rounded-2xl bg-gunmetal p-8 text-center text-alabaster">
          <h2 className="font-serif text-2xl">Ready to move forward?</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-alabaster/70">
            This is a live proposal — ask us anything and we&apos;ll walk you through every number.
          </p>
          <a
            href="https://wa.me/6281239302063"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-block rounded-full bg-blue-green px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-green/90"
          >
            Chat on WhatsApp
          </a>
        </div>

        <p className="pb-6 text-center text-xs text-gunmetal/40">
          Figures are projections based on stated assumptions, not guarantees. © Casa Bombora
        </p>
      </div>
    </main>
  );
}
