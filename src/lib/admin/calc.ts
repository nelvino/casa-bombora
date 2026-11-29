import type { ExtraCost, Phase, Project } from "./types";

export const COST_CATEGORY_LABELS: Record<string, string> = {
  land: "Land",
  legal: "Legal",
  notary: "Notary",
  permits: "Permits",
  tax: "Taxes",
  design: "Design",
  interior: "Interior",
  management: "Management",
  other: "Other",
};

export const COST_CATEGORY_COLORS: Record<string, string> = {
  land: "#b08a4f",
  legal: "#7a6fa8",
  notary: "#a87a7a",
  permits: "#6f8fa8",
  tax: "#a87a9a",
  design: "#4fa8a0",
  interior: "#a89a6f",
  management: "#6fa87a",
  other: "#8a8a8a",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Parse "YYYY-MM-DD" as a LOCAL date — `new Date(iso)` parses as UTC and
 * shifts the month in timezones behind UTC. */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function contractPrice(p: Project): number {
  return p.landCost + p.buildCost;
}

export function extraTotal(p: Project): number {
  return p.extraCosts.reduce((s, c) => s + c.amount, 0);
}

export function grandTotal(p: Project): number {
  return contractPrice(p) + extraTotal(p);
}

export function monthLabel(startDate: string, monthOffset: number): string {
  const d = parseLocalDate(startDate);
  d.setMonth(d.getMonth() + monthOffset);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export interface MonthSlice {
  month: number;
  label: string;
  /** installment from the payment plan (% of contract) */
  installment: number;
  /** extra costs grouped by category */
  extras: { category: string; label: string; amount: number }[];
  extrasTotal: number;
  total: number;
  cumulative: number;
}

/**
 * Full payment timeline: one row per month covering the build period and
 * any extra costs that fall outside it.
 */
export function paymentTimeline(p: Project): MonthSlice[] {
  const base = contractPrice(p);
  const lastMonth = Math.max(
    p.buildMonths - 1,
    ...p.paymentPlan.map((s) => s.month),
    ...p.extraCosts.map((c) => c.month),
    0,
  );
  const slices: MonthSlice[] = [];
  let cumulative = 0;
  for (let m = 0; m <= lastMonth; m++) {
    const pct = p.paymentPlan
      .filter((s) => s.month === m)
      .reduce((s, x) => s + x.percent, 0);
    const installment = (pct / 100) * base;
    const extras = p.extraCosts
      .filter((c) => c.month === m)
      .map((c) => ({ category: c.category, label: c.label, amount: c.amount }));
    const extrasTotal = extras.reduce((s, e) => s + e.amount, 0);
    const total = installment + extrasTotal;
    cumulative += total;
    slices.push({
      month: m,
      label: monthLabel(p.startDate, m),
      installment,
      extras,
      extrasTotal,
      total,
      cumulative,
    });
  }
  return slices;
}

export function paymentPlanTotalPct(p: Project): number {
  return p.paymentPlan.reduce((s, x) => s + x.percent, 0);
}

/** Bali seasonality index (1 = average month) — peaks Jul–Oct & Christmas */
export const BALI_SEASONALITY = [
  0.95, 0.88, 0.92, 0.98, 1.02, 1.08, 1.18, 1.2, 1.12, 1.08, 0.95, 1.05,
];

export interface MonthlyProjection {
  month: string;
  revenue: number;
  adr: number;
  occupancyPct: number;
}

export interface YearProjection {
  year: number;
  gross: number;
  net: number;
  roiPct: number;
  cumulativeNet: number;
  /** cumulative net vs grand total — payback tracking */
  recoveredPct: number;
}

export function monthlyProjections(p: Project): MonthlyProjection[] {
  const r = p.revenue;
  const start = parseLocalDate(p.startDate);
  start.setMonth(start.getMonth() + p.buildMonths);
  const out: MonthlyProjection[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(start);
    d.setMonth(d.getMonth() + i);
    const s = BALI_SEASONALITY[d.getMonth()];
    const occupancyPct = Math.min(97, r.occupancyPct * s);
    const adr = r.nightlyRate * (0.9 + s * 0.1);
    out.push({
      month: MONTHS[d.getMonth()],
      revenue: adr * occupancyPct * 0.3, // 30 nights
      adr,
      occupancyPct,
    });
  }
  return out;
}

export function yearlyProjections(p: Project): YearProjection[] {
  const r = p.revenue;
  const total = grandTotal(p);
  const out: YearProjection[] = [];
  let cum = 0;
  for (let y = 1; y <= r.years; y++) {
    const adr = r.nightlyRate * Math.pow(1 + r.annualGrowthPct / 100, y - 1);
    const gross = adr * (r.occupancyPct / 100) * 360;
    const net = gross * (1 - r.managementFeePct / 100 - r.taxPct / 100);
    cum += net;
    out.push({
      year: y,
      gross,
      net,
      roiPct: total > 0 ? (net / total) * 100 : 0,
      cumulativeNet: cum,
      recoveredPct: total > 0 ? (cum / total) * 100 : 0,
    });
  }
  return out;
}

export function phaseEndMonth(ph: Phase): number {
  return ph.startMonth + Math.max(0, ph.durationMonths - 1);
}

export function fmtMoney(n: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(n);
}

export function fmtCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}K`;
  return `$${n.toFixed(0)}`;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function defaultPhases(buildMonths: number): Phase[] {
  return [
    { id: uid(), name: "Land & Legal", color: "#b08a4f", startMonth: 0, durationMonths: 2, status: "not-started", notes: "Due diligence, lease agreement, notary, permits kickoff." },
    { id: uid(), name: "Design & Permits", color: "#7a6fa8", startMonth: 1, durationMonths: 3, status: "not-started", notes: "Architecture, engineering drawings, PBG/SLF permits." },
    { id: uid(), name: "Construction", color: "#4fa8a0", startMonth: 3, durationMonths: Math.max(4, buildMonths - 5), status: "not-started", notes: "Structure, MEP, roofing, finishes. Weekly photo reports." },
    { id: uid(), name: "Interior & FF&E", color: "#a89a6f", startMonth: Math.max(3, buildMonths - 3), durationMonths: 2, status: "not-started", notes: "Furniture, fixtures, styling, snagging." },
    { id: uid(), name: "Handover & Management", color: "#6fa87a", startMonth: Math.max(4, buildMonths - 1), durationMonths: 2, status: "not-started", notes: "Final inspection, handover pack, onboarding with management." },
  ];
}

export function defaultPaymentPlan(buildMonths: number): { month: number; percent: number }[] {
  const m = Math.max(1, buildMonths);
  return [
    { month: 0, percent: 20 },
    { month: Math.min(2, m - 1), percent: 20 },
    { month: Math.min(5, m - 1), percent: 20 },
    { month: Math.min(8, m - 1), percent: 20 },
    { month: m - 1, percent: 20 },
  ];
}

export function newProject(seed?: Partial<Project>): Project {
  const now = new Date().toISOString();
  const buildMonths = seed?.buildMonths ?? 12;
  return {
    id: uid(),
    slug: uid(),
    status: "draft",
    customerName: "",
    projectName: "New villa project",
    villaCount: 1,
    villaType: "2-level-2br",
    currency: "USD",
    landCost: 0,
    buildCost: 0,
    buildMonths,
    startDate: now.slice(0, 10),
    paymentPlan: defaultPaymentPlan(buildMonths),
    extraCosts: [],
    phases: defaultPhases(buildMonths),
    revenue: {
      nightlyRate: 350,
      occupancyPct: 75,
      annualGrowthPct: 6,
      managementFeePct: 20,
      taxPct: 10,
      years: 10,
    },
    createdAt: now,
    updatedAt: now,
    ...seed,
  };
}

export const VILLA_TYPES = [
  { value: "1-level-1br", label: "1 level · 1 bedroom" },
  { value: "1-level-2br", label: "1 level · 2 bedrooms" },
  { value: "2-level-2br", label: "2 levels · 2 bedrooms" },
  { value: "2-level-3br", label: "2 levels · 3 bedrooms" },
  { value: "3-level-3br", label: "3 levels · 3 bedrooms" },
  { value: "mezzanine", label: "Mezzanine" },
  { value: "custom", label: "Custom" },
];
