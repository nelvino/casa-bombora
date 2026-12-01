import { describe, expect, it } from "vitest";
import {
  convertProjectAmounts,
  BALI_SEASONALITY,
  DEFAULT_CURRENCY,
  contractPrice,
  currencyOf,
  defaultBuildPlan,
  defaultLandPlan,
  extraTotal,
  fmtCompact,
  fmtMoney,
  grandTotal,
  migrateProject,
  monthLabel,
  monthlyProjections,
  newProject,
  phaseAlerts,
  phaseDepCycle,
  shiftDependents,
  planTotalPct,
  paymentTimeline,
  phaseEndMonth,
  revenueWaterfall,
  sanitizeProjectPatch,
  validateProject,
  hasBlockingErrors,
  yearlyProjections,
} from "../calc";
import type { Phase, Project } from "../types";

function project(overrides: Partial<Project> = {}): Project {
  return newProject({
    id: "t1",
    slug: "t1",
    landCost: 100_000,
    buildCost: 200_000,
    buildMonths: 10,
    startDate: "2026-03-15",
    landPlan: [
      { month: 0, percent: 50 },
      { month: 5, percent: 50 },
    ],
    buildPlan: [
      { month: 0, percent: 30 },
      { month: 4, percent: 30 },
      { month: 9, percent: 40 },
    ],
    extraCosts: [
      { id: "a", label: "Legal", category: "legal", amount: 5000, month: 0 },
      { id: "b", label: "Permits", category: "permits", amount: 4000, month: 3 },
    ],
    revenue: {
      nightlyRate: 400,
      occupancyPct: 80,
      annualGrowthPct: 10,
      otaFeePct: 15,
      managementFeePct: 15,
      pb1Pct: 10,
      expenses: [{ id: "e1", name: "Staffing", monthly: 1000 }],
      years: 5,
    },
    ...overrides,
  });
}

describe("totals", () => {
  it("computes contract, extras and grand totals", () => {
    const p = project();
    expect(contractPrice(p)).toBe(300_000);
    expect(extraTotal(p)).toBe(9_000);
    expect(grandTotal(p)).toBe(309_000);
  });
});

describe("paymentTimeline", () => {
  it("converts plan % into money against each plan's own base", () => {
    const slices = paymentTimeline(project());
    expect(slices[0].land).toBe(50_000); // 50% of 100k land
    expect(slices[0].construction).toBe(60_000); // 30% of 200k build
    expect(slices[4].construction).toBe(60_000);
    expect(slices[5].land).toBe(50_000);
    expect(slices[9].construction).toBe(80_000); // 40%
  });

  it("places extra costs on their own months", () => {
    const slices = paymentTimeline(project());
    expect(slices[0].extrasTotal).toBe(5_000);
    expect(slices[3].extrasTotal).toBe(4_000);
    expect(slices[1].extrasTotal).toBe(0);
  });

  it("accumulates correctly and ends at the grand total", () => {
    const slices = paymentTimeline(project());
    const last = slices[slices.length - 1];
    expect(last.cumulative).toBe(grandTotal(project()));
    // cumulative is monotonically increasing
    for (let i = 1; i < slices.length; i++) {
      expect(slices[i].cumulative).toBeGreaterThanOrEqual(slices[i - 1].cumulative);
    }
  });

  it("extends the timeline past buildMonths when a cost lands later", () => {
    const p = project({
      extraCosts: [{ id: "x", label: "Late", category: "other", amount: 1000, month: 14 }],
    });
    const slices = paymentTimeline(p);
    expect(slices).toHaveLength(15); // months 0..14
  });

  it("emits every month even when nothing is due", () => {
    const slices = paymentTimeline(project());
    expect(slices.map((s) => s.month)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(slices[1].total).toBe(0);
    expect(slices[1].cumulative).toBe(slices[0].cumulative);
  });
});

describe("planTotalPct", () => {
  it("sums each plan independently", () => {
    const p = project();
    expect(planTotalPct(p.landPlan)).toBe(100);
    expect(planTotalPct(p.buildPlan)).toBe(100);
  });
});

describe("monthLabel", () => {
  it("rolls across year boundaries", () => {
    expect(monthLabel("2026-03-15", 0)).toBe("Mar 2026");
    expect(monthLabel("2026-03-15", 10)).toBe("Jan 2027");
  });

  it("doesn't skip months on 29th–31st start dates", () => {
    expect(monthLabel("2026-01-31", 1)).toBe("Feb 2026");
    expect(monthLabel("2026-01-31", 2)).toBe("Mar 2026");
    expect(monthLabel("2026-12-31", 1)).toBe("Jan 2027");
  });
});

// net for a year's gross under the test fixture: 15% OTA, 15% mgt on
// after-OTA, PB1 = gross/11 (10% inclusive), $12k/yr expenses.
const netOf = (gross: number) => gross * 0.85 * 0.85 - gross / 11 - 12_000;

describe("revenueWaterfall", () => {
  it("applies OTA → management → PB1 → expenses in the right order", () => {
    const r = project().revenue;
    const w = revenueWaterfall(110_000, r, 12_000);
    expect(w.ota).toBeCloseTo(16_500); // 15% of gross
    expect(w.afterOta).toBeCloseTo(93_500);
    expect(w.management).toBeCloseTo(14_025); // 15% of after-OTA, not gross
    expect(w.pb1).toBeCloseTo(10_000); // 10% inclusive ⇒ gross ÷ 11
    expect(w.net).toBeCloseTo(93_500 - 14_025 - 10_000 - 12_000);
  });
});

describe("yearlyProjections", () => {
  it("computes gross/net/ROI against the grand total", () => {
    const p = project();
    const [y1] = yearlyProjections(p);
    // gross = 400 * 0.80 * 360 = 115200; net via waterfall
    expect(y1.gross).toBeCloseTo(115_200);
    expect(y1.net).toBeCloseTo(netOf(115_200));
    expect(y1.roiPct).toBeCloseTo((netOf(115_200) / 309_000) * 100);
  });

  it("compounds annual growth", () => {
    const [, y2] = yearlyProjections(project());
    expect(y2.gross).toBeCloseTo(115_200 * 1.1);
  });

  it("tracks cumulative recovery", () => {
    const ys = yearlyProjections(project());
    expect(ys[2].cumulativeNet).toBeCloseTo(
      netOf(115_200) + netOf(115_200 * 1.1) + netOf(115_200 * 1.1 * 1.1),
    );
    expect(ys[0].recoveredPct).toBeCloseTo((netOf(115_200) / 309_000) * 100);
  });

  it("never divides by zero", () => {
    const p = project({ landCost: 0, buildCost: 0, extraCosts: [] });
    expect(yearlyProjections(p)[0].roiPct).toBe(0);
    expect(yearlyProjections(p)[0].recoveredPct).toBe(0);
  });

  it("scales gross with the scenario lens", () => {
    const p = project();
    const base = yearlyProjections(p, "default")[0].gross;
    // optimistic: ADR ×1.2, occupancy ×1.1 → gross ×1.32
    expect(yearlyProjections(p, "optimistic")[0].gross).toBeCloseTo(base * 1.32);
    // pessimistic: −20% on both → ×0.64
    expect(yearlyProjections(p, "pessimistic")[0].gross).toBeCloseTo(base * 0.64);
  });
});

describe("monthlyProjections", () => {
  it("emits 12 seasonal months starting after handover", () => {
    const p = project();
    const out = monthlyProjections(p);
    expect(out).toHaveLength(12);
    // buildMonths=10 from Mar 2026 → first rental month Jan 2027
    expect(out[0].month).toBe("Jan");
  });

  it("keeps occupancy capped and gross consistent with nights × ADR", () => {
    const p = project({ revenue: { ...project().revenue, occupancyPct: 100 } });
    for (const m of monthlyProjections(p)) {
      expect(m.occupancyPct).toBeLessThanOrEqual(97);
      expect(m.gross).toBeCloseTo(m.adr * m.nights);
      expect(m.revenue).toBe(m.gross);
    }
  });

  it("applies the waterfall to each month", () => {
    for (const m of monthlyProjections(project())) {
      expect(m.ota).toBeCloseTo(m.gross * 0.15);
      expect(m.management).toBeCloseTo(m.afterOta * 0.15);
      expect(m.pb1).toBeCloseTo(m.gross / 11);
      expect(m.expenses).toBe(1000);
      expect(m.net).toBeCloseTo(m.afterOta - m.management - m.pb1 - m.expenses);
    }
  });

  it("seasonality curve averages near 1", () => {
    const avg = BALI_SEASONALITY.reduce((a, b) => a + b) / 12;
    expect(avg).toBeGreaterThan(0.95);
    expect(avg).toBeLessThan(1.08);
  });
});

describe("default plans", () => {
  it("build plan always totals 100% and fits within the build", () => {
    for (const m of [1, 6, 12, 24]) {
      const plan = defaultBuildPlan(m);
      expect(plan.reduce((s, x) => s + x.percent, 0)).toBe(100);
      for (const s of plan) expect(s.month).toBeLessThan(m);
    }
  });

  it("land plan totals 100% in two tranches", () => {
    const plan = defaultLandPlan(12);
    expect(plan.reduce((s, x) => s + x.percent, 0)).toBe(100);
    expect(plan).toHaveLength(2);
    expect(plan[0].month).toBe(2); // first tranche lands at land-contract signing (~M2), after sourcing
  });
});

describe("migrateProject", () => {
  it("copies a legacy contract-% plan onto both streams, preserving $ amounts", () => {
    const p = project();
    const legacy = {
      ...p,
      paymentPlan: [
        { month: 0, percent: 50 },
        { month: 6, percent: 50 },
      ],
      landPlan: undefined,
      buildPlan: undefined,
    } as unknown as Project;
    const m = migrateProject(legacy);
    // each stream gets the same schedule as % of its own base
    expect(m.buildPlan).toEqual([
      { month: 0, percent: 50 },
      { month: 6, percent: 50 },
    ]);
    expect(m.landPlan).toEqual([
      { month: 0, percent: 50 },
      { month: 6, percent: 50 },
    ]);
    // month 0: 50% of 100k land + 50% of 200k build = 150k — same as 50% of 300k
    const slices = paymentTimeline(m);
    expect(slices[0].land).toBe(50_000);
    expect(slices[0].construction).toBe(100_000);
    // grand total is preserved exactly
    expect(slices[slices.length - 1].cumulative).toBe(grandTotal(m));
    expect((m as unknown as { paymentPlan?: unknown }).paymentPlan).toBeUndefined();
  });

  it("leaves already-migrated projects semantically untouched", () => {
    const p = project();
    const m = migrateProject(p);
    expect(m.landPlan).toEqual(p.landPlan);
    expect(m.buildPlan).toEqual(p.buildPlan);
  });

  it("handles a project with no land cost", () => {
    const p = project({ landCost: 0 });
    const legacy = {
      ...p,
      paymentPlan: [{ month: 0, percent: 100 }],
      landPlan: undefined,
      buildPlan: undefined,
    } as unknown as Project;
    const m = migrateProject(legacy);
    expect(m.landPlan).toEqual([]);
    expect(m.buildPlan).toEqual([{ month: 0, percent: 100 }]);
  });

  it("sanitises float noise on stored percents", () => {
    const p = project({
      buildPlan: [{ month: 0, percent: 4.960000000000008 }],
      landPlan: [{ month: 0, percent: 50.00000001 }],
    });
    const m = migrateProject(p);
    expect(m.buildPlan[0].percent).toBe(4.96);
    expect(m.landPlan[0].percent).toBe(50);
  });

  it("leaves already-migrated projects semantically untouched", () => {
    const p = project();
    const m = migrateProject(p);
    expect(m.landPlan).toEqual(p.landPlan);
    expect(m.buildPlan).toEqual(p.buildPlan);
  });

  it("backfills OTA/PB1/expenses and maps legacy taxPct onto pb1Pct", () => {
    const p = project();
    const legacy = {
      ...p,
      revenue: {
        nightlyRate: 400, occupancyPct: 80, annualGrowthPct: 10,
        managementFeePct: 20, taxPct: 12, years: 5,
      },
    } as unknown as Project;
    const m = migrateProject(legacy);
    expect(m.revenue.otaFeePct).toBe(15);
    expect(m.revenue.pb1Pct).toBe(12); // legacy tax → PB1
    expect(m.revenue.managementFeePct).toBe(20);
    expect(m.revenue.expenses.length).toBeGreaterThan(0);
    expect((m.revenue as unknown as { taxPct?: unknown }).taxPct).toBeUndefined();
  });
});

describe("validateProject", () => {
  const errors = (p: Project) => validateProject(p).filter((i) => i.level === "error");
  const warnings = (p: Project) => validateProject(p).filter((i) => i.level === "warning");

  it("a well-formed project has no errors and no warnings", () => {
    const p = project({ customerName: "Buyer" });
    expect(validateProject(p)).toHaveLength(0);
  });

  it("rejects a plan over 100% of its own base", () => {
    const p = project({
      buildPlan: [
        { month: 0, percent: 50 },
        { month: 1, percent: 60 },
      ],
    });
    expect(hasBlockingErrors(validateProject(p))).toBe(true);
    expect(errors(p)[0].message).toMatch(/110%|over the build cost/);
  });

  it("rejects the land plan independently of the build plan", () => {
    const p = project({ landPlan: [{ month: 0, percent: 150 }] });
    expect(errors(p).some((e) => /over the land cost/.test(e.message))).toBe(true);
  });

  it("warns when a plan's cost is $0 but it has installments", () => {
    const p = project({ landCost: 0 });
    expect(warnings(p).some((w) => /land cost is \$0/.test(w.message))).toBe(true);
  });

  it("warns but does not block a plan under 100%", () => {
    const p = project({
      buildPlan: [
        { month: 0, percent: 30 },
        { month: 1, percent: 30 },
      ],
    });
    expect(errors(p)).toHaveLength(0);
    expect(warnings(p).some((w) => /unallocated/.test(w.message))).toBe(true);
  });

  it("rejects an installment scheduled after the build ends", () => {
    const p = project({
      buildPlan: [
        { month: 0, percent: 50 },
        { month: 12, percent: 50 }, // buildMonths = 10
      ],
    });
    expect(errors(p).some((e) => /after the 10-month build/.test(e.message))).toBe(true);
  });

  it("rejects negative percents and months", () => {
    const p = project({ buildPlan: [{ month: -1, percent: -5 }] });
    expect(errors(p).length).toBeGreaterThanOrEqual(2);
  });

  it("warns on duplicate installment months (they merge on the timeline)", () => {
    const p = project({
      buildPlan: [
        { month: 0, percent: 40 },
        { month: 0, percent: 30 },
        { month: 5, percent: 30 },
      ],
    });
    expect(warnings(p).some((w) => /summed|merg/i.test(w.message))).toBe(true);
  });

  it("warns on extra costs landing after the build — they still save", () => {
    const p = project({
      extraCosts: [{ id: "x", label: "MGMT", category: "management", amount: 5000, month: 14 }],
    });
    expect(errors(p)).toHaveLength(0);
    expect(warnings(p).some((w) => /after the 10-month build/.test(w.message))).toBe(true);
  });

  it("rejects negative cost amounts", () => {
    const p = project({
      extraCosts: [{ id: "x", label: "Bad", category: "other", amount: -100, month: 0 }],
    });
    expect(errors(p).some((e) => /negative amount/.test(e.message))).toBe(true);
  });

  it("rejects impossible revenue assumptions", () => {
    const p = project({
      revenue: { ...project().revenue, occupancyPct: 110 },
    });
    expect(errors(p).some((e) => /Occupancy/.test(e.message))).toBe(true);
    const p2 = project({
      revenue: { ...project().revenue, occupancyPct: 80, otaFeePct: 60, managementFeePct: 50 },
    });
    expect(errors(p2).some((e) => /net revenue would be zero/.test(e.message))).toBe(true);
  });

  it("rejects an invalid start date", () => {
    const p = project({ startDate: "not-a-date" });
    expect(errors(p).some((e) => /Start date/.test(e.message))).toBe(true);
  });

  it("rejects phases with no duration", () => {
    const p = project({
      phases: [{ id: "x", name: "Build", color: "#000", startMonth: 0, durationMonths: 0, status: "not-started", notes: "" }],
    });
    expect(errors(p).some((e) => /duration/.test(e.message))).toBe(true);
  });
});

describe("phaseAlerts", () => {
  const NOW = new Date(2026, 5, 10); // Jun 10 2026 local
  const phase = (id: string, dueDate: string | undefined, status: "not-started" | "in-progress" | "done" = "in-progress") => ({
    id, name: id, color: "#000", startMonth: 0, durationMonths: 1, status, notes: "", dueDate,
  });

  it("flags overdue, today, and upcoming deadlines", () => {
    const p = project({
      phases: [
        phase("late", "2026-06-05"),   // 5 days overdue
        phase("today", "2026-06-10"),  // due today
        phase("soon", "2026-06-20"),   // in 10 days
      ],
    });
    const alerts = phaseAlerts(p, NOW);
    expect(alerts.map((a) => a.phase.id)).toEqual(["late", "today", "soon"]);
    expect(alerts[0].daysOverdue).toBe(5);
    expect(alerts[1].kind).toBe("today");
    expect(alerts[2].daysUntil).toBe(10);
  });

  it("ignores done phases and deadlines beyond 14 days", () => {
    const p = project({
      phases: [
        phase("finished", "2026-06-01", "done"), // overdue but done → silent
        phase("far", "2026-07-30"),              // 50 days out → not surfaced yet
      ],
    });
    expect(phaseAlerts(p, NOW)).toHaveLength(0);
  });

  it("ignores phases without a deadline", () => {
    const p = project({ phases: [phase("open", undefined)] });
    expect(phaseAlerts(p, NOW)).toHaveLength(0);
  });
});

describe("helpers", () => {
  it("phaseEndMonth is inclusive", () => {
    expect(phaseEndMonth({ id: "x", name: "", color: "", startMonth: 3, durationMonths: 4, status: "not-started", notes: "" })).toBe(6);
  });

  it("fmtCompact formats thousands and millions", () => {
    expect(fmtCompact(950)).toBe("$950");
    expect(fmtCompact(45_000)).toBe("$45K");
    expect(fmtCompact(150_000)).toBe("$150K");
    expect(fmtCompact(1_250_000)).toBe("$1.3M");
  });

  it("fmtMoney/fmtCompact use the right symbol per currency", () => {
    expect(fmtMoney(12_500, "EUR")).toBe("€12,500");
    expect(fmtMoney(16_000_000, "IDR")).toBe("Rp16,000,000");
    expect(fmtMoney(12_500, "AUD")).toBe("A$12,500");
    expect(fmtMoney(-500, "USD")).toBe("-$500");
    expect(fmtCompact(40_600_000, "IDR")).toBe("Rp40.6M");
    expect(fmtCompact(246_000, "GBP")).toBe("£246K");
    expect(fmtCompact(1_500, "SGD")).toBe("S$1.5K");
  });

  it("currencyOf falls back to the app default for unknown codes", () => {
    expect(currencyOf({ currency: "EUR" } as Project)).toBe("EUR");
    expect(currencyOf({ currency: "BTC" } as Project)).toBe(DEFAULT_CURRENCY);
    expect(currencyOf({ currency: "" } as Project)).toBe(DEFAULT_CURRENCY);
  });

  it("migrateProject backfills currency", () => {
    const p = migrateProject({ ...project(), currency: undefined } as unknown as Project);
    expect(p.currency).toBe(DEFAULT_CURRENCY);
  });

  it("sanitizeProjectPatch accepts known currencies and drops unknown", () => {
    expect(sanitizeProjectPatch({ currency: "IDR" }).currency).toBe("IDR");
    expect(sanitizeProjectPatch({ currency: "BTC" }).currency).toBeUndefined();
    expect(sanitizeProjectPatch({ currency: 42 }).currency).toBeUndefined();
  });

  it("sanitizeProjectPatch rounds whole-unit fields instead of dropping them", () => {
    const patch = sanitizeProjectPatch({
      villaCount: 1.5,
      buildMonths: 12.7,
      landPlan: [{ month: 2.5, percent: 50 }],
      revenue: { ...project().revenue, years: 10.4 },
    });
    expect(patch.villaCount).toBe(2);
    expect(patch.buildMonths).toBe(13);
    expect(patch.landPlan?.[0]?.month).toBe(3);
    expect(patch.revenue?.years).toBe(10);
  });

  it("sanitizeProjectPatch rejects non-hex colors but keeps the element", () => {
    const phase = project().phases[0];
    const patch = sanitizeProjectPatch({
      phases: [{ ...phase, color: "url(https://evil.example/x.png)" }],
      landColor: "red",
    });
    expect(patch.phases).toHaveLength(1);
    expect(patch.phases?.[0]?.color).toBe("#8a8a8a");
    expect(patch.landColor).toBeUndefined();
    expect(
      sanitizeProjectPatch({ landColor: "#4fa8a0" }).landColor,
    ).toBe("#4fa8a0");
  });
});

describe("currency conversion", () => {
  it("convertProjectAmounts scales every monetary field, nothing else", () => {
    const src = project({ currency: "USD" });
    const patch = convertProjectAmounts(src, 1.5, "AUD");
    expect(patch.landCost).toBe(150_000); // 100k * 1.5
    expect(patch.buildCost).toBe(300_000); // 200k * 1.5
    expect(patch.extraCosts?.[0].amount).toBe(7_500); // 5k * 1.5
    expect(patch.revenue?.nightlyRate).toBe(600); // 400 * 1.5
    expect(patch.revenue?.expenses?.[0].monthly).toBe(1_500); // 1000 * 1.5
    // percentages and plans untouched
    expect(patch.landPlan).toBeUndefined();
    expect(patch.revenue?.occupancyPct).toBe(80);
    expect(patch.revenue?.otaFeePct).toBe(15);
  });

  it("rounds IDR to the nearest 1,000", () => {
    const src = project({ currency: "USD" });
    const patch = convertProjectAmounts(src, 16_000, "IDR");
    expect(patch.landCost).toBe(1_600_000_000);
    expect(patch.revenue?.nightlyRate).toBe(6_400_000); // 400 * 16000
    // expenses round to 1000s, not precise cents
    for (const e of patch.revenue?.expenses ?? []) expect(e.monthly % 1000).toBe(0);
  });
});

describe("shiftDependents", () => {
  const mk = (id: string, start: number, dur: number, dependsOn?: string): Phase => ({
    id, name: id, color: "#888", startMonth: start, durationMonths: dur,
    status: "not-started", notes: "", dependsOn,
  });

  it("shifts direct and transitive dependents by the end delta, preserving lag", () => {
    const phases = [
      mk("a", 0, 2),
      mk("b", 2, 3, "a"),      // starts exactly at a's end
      mk("c", 7, 2, "b"),      // 2 months of lag after b
      mk("d", 0, 1),           // independent — untouched
    ];
    // a's end moves 2→4 (+2): b 2→4, c 7→9, d stays
    const out = shiftDependents(phases.map(p => p.id === "a" ? { ...p, startMonth: 0, durationMonths: 4 } : p), "a", 2);
    expect(out[1].startMonth).toBe(4);
    expect(out[2].startMonth).toBe(9);
    expect(out[3].startMonth).toBe(0);
  });

  it("handles negative deltas and clamps at month 0", () => {
    const phases = [mk("a", 4, 2), mk("b", 1, 2, "a")];
    const out = shiftDependents(phases, "a", -4);
    expect(out[1].startMonth).toBe(0); // 1 - 4 clamps to 0
  });

  it("does not re-shift the changed phase inside a cycle", () => {
    const phases = [mk("a", 0, 2, "b"), mk("b", 2, 2, "a")]; // a↔b cycle
    const out = shiftDependents(phases, "a", 3);
    expect(out[0].startMonth).toBe(0); // a untouched
    expect(out[1].startMonth).toBe(5); // b shifted
  });
});

describe("phaseDepCycle", () => {
  const mk = (id: string, dependsOn?: string): Phase => ({
    id, name: id, color: "#888", startMonth: 0, durationMonths: 1,
    status: "not-started", notes: "", dependsOn,
  });

  it("detects direct and transitive cycles", () => {
    const phases = [mk("a"), mk("b", "a"), mk("c", "b")];
    expect(phaseDepCycle(phases, "a", "c")).toBe(true);  // a→c→b→a
    expect(phaseDepCycle(phases, "c", "a")).toBe(false); // c→a is fine
  });
});
