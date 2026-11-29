import { describe, expect, it } from "vitest";
import {
  BALI_SEASONALITY,
  contractPrice,
  defaultPaymentPlan,
  extraTotal,
  fmtCompact,
  grandTotal,
  monthLabel,
  monthlyProjections,
  newProject,
  paymentPlanTotalPct,
  paymentTimeline,
  phaseEndMonth,
  yearlyProjections,
} from "../calc";
import type { Project } from "../types";

function project(overrides: Partial<Project> = {}): Project {
  return newProject({
    id: "t1",
    slug: "t1",
    landCost: 100_000,
    buildCost: 200_000,
    buildMonths: 10,
    startDate: "2026-03-15",
    paymentPlan: [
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
      managementFeePct: 20,
      taxPct: 10,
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
  it("converts plan % into money against the contract price", () => {
    const slices = paymentTimeline(project());
    expect(slices[0].installment).toBe(90_000); // 30% of 300k
    expect(slices[4].installment).toBe(90_000);
    expect(slices[9].installment).toBe(120_000); // 40%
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

describe("paymentPlanTotalPct", () => {
  it("sums the plan", () => {
    expect(paymentPlanTotalPct(project())).toBe(100);
  });
});

describe("monthLabel", () => {
  it("rolls across year boundaries", () => {
    expect(monthLabel("2026-03-15", 0)).toBe("Mar 2026");
    expect(monthLabel("2026-03-15", 10)).toBe("Jan 2027");
  });
});

describe("yearlyProjections", () => {
  it("computes gross/net/ROI against the grand total", () => {
    const p = project();
    const [y1] = yearlyProjections(p);
    // gross = 400 * 0.80 * 360 = 115200; net = 70% => 80640
    expect(y1.gross).toBeCloseTo(115_200);
    expect(y1.net).toBeCloseTo(80_640);
    expect(y1.roiPct).toBeCloseTo((80_640 / 309_000) * 100);
  });

  it("compounds annual growth", () => {
    const [, y2] = yearlyProjections(project());
    expect(y2.gross).toBeCloseTo(115_200 * 1.1);
  });

  it("tracks cumulative recovery", () => {
    const ys = yearlyProjections(project());
    expect(ys[2].cumulativeNet).toBeCloseTo(80_640 + 80_640 * 1.1 + 80_640 * 1.1 * 1.1);
    expect(ys[0].recoveredPct).toBeCloseTo((80_640 / 309_000) * 100);
  });

  it("never divides by zero", () => {
    const p = project({ landCost: 0, buildCost: 0, extraCosts: [] });
    expect(yearlyProjections(p)[0].roiPct).toBe(0);
    expect(yearlyProjections(p)[0].recoveredPct).toBe(0);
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

  it("keeps occupancy capped and revenue consistent with ADR", () => {
    const p = project({ revenue: { ...project().revenue, occupancyPct: 100 } });
    for (const m of monthlyProjections(p)) {
      expect(m.occupancyPct).toBeLessThanOrEqual(97);
      expect(m.revenue).toBeCloseTo(m.adr * m.occupancyPct * 0.3);
    }
  });

  it("seasonality curve averages near 1", () => {
    const avg = BALI_SEASONALITY.reduce((a, b) => a + b) / 12;
    expect(avg).toBeGreaterThan(0.95);
    expect(avg).toBeLessThan(1.08);
  });
});

describe("defaultPaymentPlan", () => {
  it("always totals 100% and fits within the build", () => {
    for (const m of [1, 6, 12, 24]) {
      const plan = defaultPaymentPlan(m);
      expect(plan.reduce((s, x) => s + x.percent, 0)).toBe(100);
      for (const s of plan) expect(s.month).toBeLessThan(m);
    }
  });
});

describe("helpers", () => {
  it("phaseEndMonth is inclusive", () => {
    expect(phaseEndMonth({ id: "x", name: "", color: "", startMonth: 3, durationMonths: 4, status: "not-started", notes: "" })).toBe(6);
  });

  it("fmtCompact formats thousands and millions", () => {
    expect(fmtCompact(950)).toBe("$950");
    expect(fmtCompact(45_000)).toBe("$45.0K");
    expect(fmtCompact(150_000)).toBe("$150K");
    expect(fmtCompact(1_250_000)).toBe("$1.3M");
  });
});
