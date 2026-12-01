import type { ExpenseItem, ExtraCost, Phase, Project, RevenueAssumptions } from "./types";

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

/** Default colours for the two payment streams — overridable per project. */
export const LAND_COLOR = "#b08a4f";
export const BUILD_COLOR = "#445464";

export function landColor(p: Project): string {
  return p.landColor ?? LAND_COLOR;
}

export function buildColor(p: Project): string {
  return p.buildColor ?? BUILD_COLOR;
}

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
  // Day-of-month is irrelevant to a month label — pin to the 1st so a
  // 31st start can't overflow into the following month (Jan 31 + 1 → Feb,
  // not Mar 3).
  const m = new Date(d.getFullYear(), d.getMonth() + monthOffset, 1);
  return `${MONTHS[m.getMonth()]} ${m.getFullYear()}`;
}

export interface MonthSlice {
  month: number;
  label: string;
  /** land installments this month ($) */
  land: number;
  /** construction installments this month ($) */
  construction: number;
  /** extra costs grouped by category */
  extras: { category: string; label: string; amount: number; color?: string }[];
  extrasTotal: number;
  total: number;
  cumulative: number;
}

/**
 * Full payment timeline: one row per month covering the build period and
 * any extra costs that fall outside it. Land and construction installments
 * are tracked as separate streams.
 */
export function paymentTimeline(p: Project): MonthSlice[] {
  const lastMonth = Math.max(
    p.buildMonths - 1,
    ...p.landPlan.map((s) => s.month),
    ...p.buildPlan.map((s) => s.month),
    ...p.extraCosts.map((c) => c.month),
    0,
  );
  const slices: MonthSlice[] = [];
  let cumulative = 0;
  for (let m = 0; m <= lastMonth; m++) {
    const landPct = p.landPlan
      .filter((s) => s.month === m)
      .reduce((s, x) => s + x.percent, 0);
    const buildPct = p.buildPlan
      .filter((s) => s.month === m)
      .reduce((s, x) => s + x.percent, 0);
    const land = (landPct / 100) * p.landCost;
    const construction = (buildPct / 100) * p.buildCost;
    const extras = p.extraCosts
      .filter((c) => c.month === m)
      .map((c) => ({ category: c.category, label: c.label, amount: c.amount, color: c.color }));
    const extrasTotal = extras.reduce((s, e) => s + e.amount, 0);
    const total = land + construction + extrasTotal;
    cumulative += total;
    slices.push({
      month: m,
      label: monthLabel(p.startDate, m),
      land,
      construction,
      extras,
      extrasTotal,
      total,
      cumulative,
    });
  }
  return slices;
}

export function planTotalPct(plan: { percent: number }[]): number {
  return plan.reduce((s, x) => s + x.percent, 0);
}

/* ---------- deadline alerts ---------- */

export interface PhaseAlert {
  phase: Phase;
  /** >0 when the deadline has passed */
  daysOverdue: number;
  /** >0 when the deadline is still ahead */
  daysUntil: number;
  kind: "overdue" | "today" | "soon";
}

/** Days between two dates, ignoring time-of-day. */
function dayDiff(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86_400_000);
}

/**
 * Deadline alerts for a project: phases with a dueDate that aren't done.
 * "soon" covers anything due within the next 14 days; done phases never alert.
 */
export function phaseAlerts(p: Project, now: Date = new Date()): PhaseAlert[] {
  return p.phases
    .filter((ph) => ph.dueDate && ph.status !== "done")
    .map((ph) => {
      const days = dayDiff(parseLocalDate(ph.dueDate!), now); // >0 = overdue
      return {
        phase: ph,
        daysOverdue: Math.max(0, days),
        daysUntil: Math.max(0, -days),
        kind: days > 0 ? ("overdue" as const) : days === 0 ? ("today" as const) : ("soon" as const),
      };
    })
    .filter((a) => a.kind !== "soon" || a.daysUntil <= 14)
    .sort((a, b) => b.daysOverdue - a.daysOverdue || a.daysUntil - b.daysUntil);
}

/* ---------- validation ---------- */

export type IssueArea = "overview" | "payments" | "stages" | "returns";

export interface Issue {
  level: "error" | "warning";
  area: IssueArea;
  message: string;
}

/**
 * Whole-project validation. "error" issues block saving (enforced by the
 * API too); "warning" issues are shown but the project still saves.
 */
export function validateProject(p: Project): Issue[] {
  const issues: Issue[] = [];
  const err = (area: IssueArea, message: string) => issues.push({ level: "error", area, message });
  const warn = (area: IssueArea, message: string) => issues.push({ level: "warning", area, message });
  const lbl = (m: number) =>
    /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) ? monthLabel(p.startDate, m) : `month ${m + 1}`;

  // overview
  if (!p.projectName.trim()) warn("overview", "Project has no name");
  if (!p.customerName.trim()) warn("overview", "No customer name set — the proposal header will look empty");
  if (!Number.isInteger(p.villaCount) || p.villaCount < 1)
    err("overview", "Villa count must be a whole number of at least 1");
  else if (p.villaCount > 50) err("overview", "Villa count can't exceed 50");
  if (p.landCost < 0 || p.buildCost < 0) err("overview", "Land and build costs can't be negative");
  if (contractPrice(p) <= 0) warn("overview", "Contract price is $0 — charts, totals and ROI will be empty");
  if (!Number.isInteger(p.buildMonths) || p.buildMonths < 1)
    err("overview", "Build duration must be a whole number of months, at least 1");
  else if (p.buildMonths > 60) err("overview", "Build duration can't exceed 60 months");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.startDate) || isNaN(parseLocalDate(p.startDate).getTime()))
    err("overview", "Start date is missing or invalid");

  // payment plans — land and construction are validated independently
  const validatePlan = (
    label: string,
    baseName: string,
    plan: { month: number; percent: number }[],
    base: number,
  ) => {
    const totalPct = planTotalPct(plan);
    if (plan.length > 120) err("payments", `${label} has ${plan.length} installments — the limit is 120`);
    if (plan.length === 0 && base > 0)
      warn("payments", `${label} is empty — the ${baseName} isn't scheduled`);
    if (plan.length > 0 && base <= 0)
      warn("payments", `${label} has installments but the ${baseName} is $0`);
    if (totalPct > 100.01)
      err("payments", `${label} totals ${round1(totalPct)}% — that's ${round1(totalPct - 100)}% over the ${baseName}`);
    else if (totalPct < 99.99 && plan.length > 0)
      warn("payments", `${label} only covers ${round1(totalPct)}% of the ${baseName} — ${round1(100 - totalPct)}% is unallocated`);
    plan.forEach((s, i) => {
      if (!(s.percent >= 0)) err("payments", `${label} installment ${i + 1} has a negative %`);
      if (!(s.month >= 0)) err("payments", `${label} installment ${i + 1} has a negative month`);
      else if (!Number.isInteger(s.month))
        err("payments", `${label} installment ${i + 1} has a fractional month — it would never land on the schedule`);
      else if (s.month >= p.buildMonths)
        err("payments", `${label} installment ${i + 1} lands in ${lbl(s.month)} — after the ${p.buildMonths}-month build ends`);
    });
    const monthCount = new Map<number, number>();
    plan.forEach((s) => monthCount.set(s.month, (monthCount.get(s.month) ?? 0) + 1));
    for (const [m, n] of monthCount)
      if (n > 1) warn("payments", `${label}: ${lbl(m)} has ${n} installments — they're summed on the timeline; consider merging them`);
  };
  validatePlan("Land payment plan", "land cost", p.landPlan, p.landCost);
  validatePlan("Construction payment plan", "build cost", p.buildPlan, p.buildCost);

  // extra costs
  if (p.extraCosts.length > 50)
    err("payments", `${p.extraCosts.length} one-off costs — the limit is 50`);
  p.extraCosts.forEach((c, i) => {
    const name = c.label.trim() || `cost #${i + 1}`;
    if (!(c.amount >= 0)) err("payments", `"${name}" has a negative amount`);
    else if (c.amount === 0) warn("payments", `"${name}" has no amount set`);
    if (!c.label.trim()) warn("payments", `One-off cost #${i + 1} has no label`);
    if (!(c.month >= 0)) err("payments", `"${name}" has a negative month`);
    else if (!Number.isInteger(c.month))
      err("payments", `"${name}" has a fractional month — it would never land on the schedule`);
    else if (c.month >= p.buildMonths)
      warn("payments", `"${name}" lands in ${lbl(c.month)} — after the ${p.buildMonths}-month build ends`);
  });

  // phases
  if (p.phases.length > 30) err("stages", `${p.phases.length} phases — the limit is 30`);
  p.phases.forEach((ph) => {
    const name = ph.name.trim() || "unnamed phase";
    if (!ph.name.trim()) warn("stages", "A phase has no name");
    if (ph.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(ph.dueDate))
      warn("stages", `Phase "${name}" has an invalid deadline`);
    if (!(ph.startMonth >= 0)) err("stages", `Phase "${name}" starts before month 1`);
    else if (!Number.isInteger(ph.startMonth))
      err("stages", `Phase "${name}" has a fractional start month`);
    if (!Number.isInteger(ph.durationMonths) || ph.durationMonths < 1)
      err("stages", `Phase "${name}" needs a whole-month duration of at least 1`);
    else if (phaseEndMonth(ph) > p.buildMonths)
      warn("stages", `Phase "${name}" ends in ${lbl(phaseEndMonth(ph))} — well beyond the ${p.buildMonths}-month build`);
    if (ph.dependsOn && !p.phases.some((x) => x.id === ph.dependsOn))
      warn("stages", `Phase "${name}" depends on a phase that doesn't exist`);
    else if (ph.dependsOn && phaseDepCycle(p.phases, ph.id, ph.dependsOn))
      warn("stages", `Phase "${name}" is part of a circular dependency — auto-shifting may behave unexpectedly`);
  });

  // revenue
  const r = p.revenue;
  if (!(r.nightlyRate >= 0)) err("returns", "Nightly rate can't be negative");
  if (!(r.occupancyPct >= 0) || r.occupancyPct > 100) err("returns", "Occupancy must be between 0 and 100%");
  else if (r.occupancyPct > 95) warn("returns", `Occupancy of ${r.occupancyPct}% is unrealistically high for Bali`);
  for (const [label, v] of [
    ["OTA fee", r.otaFeePct],
    ["Management fee", r.managementFeePct],
    ["PB1 tax", r.pb1Pct],
  ] as const) {
    if (!(v >= 0)) err("returns", `${label} can't be negative`);
    else if (v >= 100) err("returns", `${label} of ${v}% leaves nothing for the owner`);
  }
  const deductions = (r.otaFeePct ?? 0) / 100 + (r.managementFeePct ?? 0) / 100;
  if (deductions >= 1)
    err("returns", "OTA + management fees total 100% — net revenue would be zero");
  if ((r.expenses ?? []).length > 50)
    err("returns", `${r.expenses.length} expense lines — the limit is 50`);
  (r.expenses ?? []).forEach((e, i) => {
    if (!e.name.trim()) warn("returns", `Operating expense #${i + 1} has no name`);
    if (!(e.monthly >= 0)) err("returns", `Expense "${e.name.trim() || `#${i + 1}`}" can't be negative`);
  });
  if (!Number.isInteger(r.years) || r.years < 1)
    err("returns", "Projection needs a whole number of years, at least 1");
  else if (r.years > 30) err("returns", "Projection is capped at 30 years");
  if (r.annualGrowthPct <= -50) warn("returns", `Annual growth of ${r.annualGrowthPct}% seems extreme`);
  const units = Math.max(1, p.villaCount || 1);
  const y1gross = (r.nightlyRate * (r.occupancyPct / 100)) * 360 * units;
  if (annualExpenses(r) * units > y1gross * 0.8 && y1gross > 0)
    warn("returns", "Operating expenses are over 80% of projected gross revenue — check the numbers");
  if (y1gross > 0 && revenueWaterfall(y1gross, r, annualExpenses(r) * units).net < 0)
    warn("returns", "Year-1 owner net is negative — fees and costs exceed projected revenue");

  return issues;
}

export function hasBlockingErrors(issues: Issue[]): boolean {
  return issues.some((i) => i.level === "error");
}

/**
 * Whitelists + type-checks a request body into a safe Partial<Project>.
 * Everything else — including id/createdAt/updatedAt — is dropped, so a
 * crafted PATCH/POST can't inject foreign keys, wrong-typed fields, or
 * lifecycle timestamps.
 */
export function sanitizeProjectPatch(raw: unknown): Partial<Project> {
  if (typeof raw !== "object" || raw === null) return {};
  const src = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  const str = (v: unknown): v is string => typeof v === "string";
  const isObj = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null;

  for (const k of ["customerName", "projectName", "villaType", "startDate", "slug"] as const)
    if (str(src[k])) out[k] = src[k];
  // Colors must be hex literals — anything else (e.g. `url(...)`) would
  // let a writer pull external resources into the public proposal page.
  const isColor = (v: unknown): v is string => str(v) && /^#[0-9a-fA-F]{3,8}$/.test(v);
  for (const k of ["landColor", "buildColor"] as const) if (isColor(src[k])) out[k] = src[k];
  if (src.status === "draft" || src.status === "active" || src.status === "archived")
    out.status = src.status;
  if (str(src.currency) && CURRENCIES.some((c) => c.code === src.currency))
    out.currency = src.currency;
  for (const k of ["landCost", "buildCost"] as const)
    if (num(src[k])) out[k] = src[k];
  // Whole-unit fields — a fractional month/count silently corrupts the
  // timeline and scaling, so round rather than drop the field.
  for (const k of ["villaCount", "buildMonths"] as const)
    if (num(src[k])) out[k] = Math.round(src[k] as number);

  const isStep = (s: unknown): boolean =>
    isObj(s) && num(s.month) && num(s.percent);
  for (const k of ["landPlan", "buildPlan"] as const)
    if (Array.isArray(src[k]) && src[k].length <= 120)
      out[k] = (src[k] as { month: number; percent: number }[])
        .filter(isStep)
        .map((s) => ({ month: Math.round(s.month), percent: s.percent }));

  const isExtra = (e: unknown): boolean =>
    isObj(e) &&
    str(e.id) && str(e.label) && str(e.category) && num(e.amount) && num(e.month);
  if (Array.isArray(src.extraCosts) && src.extraCosts.length <= 50)
    out.extraCosts = (src.extraCosts as ExtraCost[])
      .filter(isExtra)
      .map((e) => ({
        // Explicit whitelist — unknown keys don't reach Firestore, and
        // `color` only survives as valid hex (an undefined value would
        // make tx.set throw a 500).
        id: e.id,
        label: e.label,
        category: e.category,
        amount: e.amount,
        month: Math.round(e.month),
        ...(isColor(e.color) ? { color: e.color } : {}),
      }));

  const STATUSES = ["not-started", "in-progress", "done"];
  const isPhase = (ph: unknown): boolean =>
    isObj(ph) && str(ph.id) && str(ph.name) &&
    num(ph.startMonth) && num(ph.durationMonths) &&
    STATUSES.includes(ph.status as string) && str(ph.notes);
  if (Array.isArray(src.phases))
    out.phases = (src.phases as Phase[])
      .filter(isPhase)
      .slice(0, 30)
      .map((ph) => ({
        id: ph.id,
        name: ph.name,
        status: ph.status,
        startMonth: Math.round(ph.startMonth),
        durationMonths: Math.round(ph.durationMonths),
        notes: ph.notes,
        color: isColor(ph.color) ? ph.color : "#8a8a8a",
        // a non-string dueDate is dropped, not the whole phase
        ...(str(ph.dueDate) ? { dueDate: ph.dueDate } : {}),
        // dependsOn only survives if it points at a sibling in this patch
        ...(str(ph.dependsOn) ? { dependsOn: ph.dependsOn } : {}),
      }));

  // drop dangling dependsOn (predecessor deleted or not in this patch)
  // and self-references
  if (Array.isArray(out.phases)) {
    const list = out.phases as Phase[];
    const ids = new Set(list.map((p) => p.id));
    out.phases = list.map((p) =>
      p.dependsOn && (p.dependsOn === p.id || !ids.has(p.dependsOn))
        ? { ...p, dependsOn: undefined }
        : p,
    );
  }

  if (isObj(src.revenue)) {
    const r = src.revenue;
    const isExpense = (e: unknown): boolean =>
      isObj(e) && str(e.id) && str(e.name) && num(e.monthly);
    const numeric = [
      "nightlyRate", "occupancyPct", "annualGrowthPct",
      "otaFeePct", "managementFeePct", "pb1Pct", "years",
    ] as const;
    if (
      numeric.every((k) => num(r[k])) &&
      Array.isArray(r.expenses) && r.expenses.length <= 50 && r.expenses.every(isExpense)
    ) {
      const rr = r as unknown as Record<string, number>;
      out.revenue = {
        nightlyRate: rr.nightlyRate,
        occupancyPct: rr.occupancyPct,
        annualGrowthPct: rr.annualGrowthPct,
        otaFeePct: rr.otaFeePct,
        managementFeePct: rr.managementFeePct,
        pb1Pct: rr.pb1Pct,
        years: Math.round(rr.years),
        expenses: (r.expenses as ExpenseItem[]).map((e) => ({
          id: e.id,
          name: e.name,
          monthly: e.monthly,
        })),
      } satisfies RevenueAssumptions;
    }
  }
  return out as Partial<Project>;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Revenue scenario lens — mirrors the industry ±20% optimistic/pessimistic band. */
export type RevenueScenario = "pessimistic" | "default" | "optimistic";

export const SCENARIO_FACTORS: Record<RevenueScenario, { adr: number; occ: number }> = {
  pessimistic: { adr: 0.8, occ: 0.8 },
  default: { adr: 1, occ: 1 },
  optimistic: { adr: 1.2, occ: 1.1 },
};

function scenarioRevenue(r: RevenueAssumptions, s: RevenueScenario): RevenueAssumptions {
  const f = SCENARIO_FACTORS[s];
  return {
    ...r,
    nightlyRate: r.nightlyRate * f.adr,
    occupancyPct: Math.min(97, r.occupancyPct * f.occ),
  };
}

/** Bali seasonality index (1 = average month) — peaks Jul–Oct & Christmas */
export const BALI_SEASONALITY = [
  0.95, 0.88, 0.92, 0.98, 1.02, 1.08, 1.18, 1.2, 1.12, 1.08, 0.95, 1.05,
];

/** Monthly operating expense total for a set of assumptions. */
export function monthlyExpenses(r: RevenueAssumptions): number {
  return (r.expenses ?? []).reduce((s, e) => s + (e.monthly || 0), 0);
}

export function annualExpenses(r: RevenueAssumptions): number {
  return monthlyExpenses(r) * 12;
}

/**
 * The owner-revenue waterfall, applied to any period's gross revenue.
 * Order mirrors the industry model: OTA commission off the top, management
 * fee on what remains after OTA, PB1 as a tax-inclusive slice of gross,
 * then fixed operating expenses.
 */
export interface RevenueWaterfall {
  gross: number;
  ota: number;
  afterOta: number;
  management: number;
  /** tax-inclusive: gross × p/(100+p) — 10% ⇒ gross ÷ 11 */
  pb1: number;
  expenses: number;
  net: number;
}

export function revenueWaterfall(
  gross: number,
  r: RevenueAssumptions,
  expenses: number,
): RevenueWaterfall {
  const ota = (gross * (r.otaFeePct ?? 0)) / 100;
  const afterOta = gross - ota;
  const management = (afterOta * (r.managementFeePct ?? 0)) / 100;
  const pb1Rate = r.pb1Pct ?? 0;
  const pb1 = (gross * pb1Rate) / (100 + pb1Rate);
  const net = afterOta - management - pb1 - expenses;
  return { gross, ota, afterOta, management, pb1, expenses, net };
}

export interface MonthlyProjection extends RevenueWaterfall {
  month: string;
  /** booked nights (occupancy × days in month) */
  nights: number;
  adr: number;
  occupancyPct: number;
  /** kept for chart compatibility — equals gross */
  revenue: number;
}

export interface YearProjection extends RevenueWaterfall {
  year: number;
  /** kept for compatibility — equals gross */
  revenue: number;
  roiPct: number;
  cumulativeNet: number;
  /** cumulative net vs grand total — payback tracking */
  recoveredPct: number;
}

export function monthlyProjections(
  p: Project,
  scenario: RevenueScenario = "default",
): MonthlyProjection[] {
  const r = scenarioRevenue(p.revenue, scenario);
  const units = Math.max(1, p.villaCount || 1);
  const start = parseLocalDate(p.startDate);
  const base = new Date(start.getFullYear(), start.getMonth() + p.buildMonths, 1);
  const opex = monthlyExpenses(r) * units;
  const out: MonthlyProjection[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
    const s = BALI_SEASONALITY[d.getMonth()];
    const occupancyPct = Math.min(97, r.occupancyPct * s);
    const adr = r.nightlyRate * (0.9 + s * 0.1);
    const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const nights = (days * occupancyPct) / 100;
    const w = revenueWaterfall(adr * nights * units, r, opex);
    out.push({
      month: MONTHS[d.getMonth()],
      nights,
      adr,
      occupancyPct,
      ...w,
      revenue: w.gross,
    });
  }
  return out;
}

export function yearlyProjections(
  p: Project,
  scenario: RevenueScenario = "default",
): YearProjection[] {
  const r = scenarioRevenue(p.revenue, scenario);
  const units = Math.max(1, p.villaCount || 1);
  const total = grandTotal(p);
  const out: YearProjection[] = [];
  let cum = 0;
  for (let y = 1; y <= r.years; y++) {
    const adr = r.nightlyRate * Math.pow(1 + r.annualGrowthPct / 100, y - 1);
    const gross = adr * (r.occupancyPct / 100) * 360 * units;
    const w = revenueWaterfall(gross, r, annualExpenses(r) * units);
    cum += w.net;
    out.push({
      year: y,
      ...w,
      revenue: gross,
      roiPct: total > 0 ? (w.net / total) * 100 : 0,
      cumulativeNet: cum,
      recoveredPct: total > 0 ? (cum / total) * 100 : 0,
    });
  }
  return out;
}

export function phaseEndMonth(ph: Phase): number {
  return ph.startMonth + Math.max(0, ph.durationMonths - 1);
}

/**
 * Finish-to-start cascade: after `changedId`'s END month moved by `endDelta`,
 * every phase that depends on it (directly or transitively) shifts by the
 * same delta — preserving whatever manual lag the user set. Cycle-safe:
 * the changed phase itself is never re-shifted.
 */
export function shiftDependents(
  phases: Phase[],
  changedId: string,
  endDelta: number,
): Phase[] {
  if (!endDelta) return phases;
  const byId = new Map(phases.map((p) => [p.id, p]));
  const shifted = new Map<string, Phase>();
  // each node's ACTUAL end delta — a clamped child propagates less than
  // the root delta to its own children, keeping the chain consistent
  const deltas = new Map<string, number>([[changedId, endDelta]]);
  const queue = [changedId];
  while (queue.length) {
    const pid = queue.shift()!;
    const parentDelta = deltas.get(pid);
    if (!parentDelta || !byId.has(pid)) continue;
    for (const p of phases) {
      if (p.dependsOn !== pid || p.id === changedId || shifted.has(p.id)) continue;
      const next = { ...p, startMonth: Math.max(0, p.startMonth + parentDelta) };
      shifted.set(p.id, next);
      deltas.set(p.id, phaseEndMonth(next) - phaseEndMonth(p));
      queue.push(p.id);
    }
  }
  return phases.map((p) => shifted.get(p.id) ?? p);
}

/** Would `phaseId.dependsOn = dependsOn` create a dependency cycle? */
export function phaseDepCycle(
  phases: Phase[],
  phaseId: string,
  dependsOn: string,
): boolean {
  let cur: string | undefined = dependsOn;
  const seen = new Set<string>();
  while (cur) {
    if (cur === phaseId) return true;
    if (seen.has(cur)) return false;
    seen.add(cur);
    cur = phases.find((p) => p.id === cur)?.dependsOn;
  }
  return false;
}

/** Supported proposal currencies — code → display symbol + human label. */
export const CURRENCIES = [
  { code: "USD", symbol: "$", label: "US Dollar" },
  { code: "EUR", symbol: "€", label: "Euro" },
  { code: "AUD", symbol: "A$", label: "Australian Dollar" },
  { code: "GBP", symbol: "£", label: "British Pound" },
  { code: "SGD", symbol: "S$", label: "Singapore Dollar" },
  { code: "IDR", symbol: "Rp", label: "Indonesian Rupiah" },
] as const;

/** App-wide default — override with NEXT_PUBLIC_ADMIN_CURRENCY in env. */
export const DEFAULT_CURRENCY =
  process.env.NEXT_PUBLIC_ADMIN_CURRENCY || "USD";

/** The project's currency, falling back to the app default for unknown codes. */
export function currencyOf(p: Pick<Project, "currency">): string {
  return CURRENCIES.some((c) => c.code === p.currency)
    ? p.currency
    : DEFAULT_CURRENCY;
}

export function currencySymbol(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? `${code} `;
}

/** "Euro (EUR)" — for select options and the /p page disclaimer. */
export function currencyLabel(code: string): string {
  const c = CURRENCIES.find((x) => x.code === code);
  return c ? `${c.label} (${c.code})` : code;
}

export function fmtMoney(n: number, currency = DEFAULT_CURRENCY): string {
  const num = Math.round(Math.abs(n)).toLocaleString("en-US");
  return `${n < 0 ? "-" : ""}${currencySymbol(currency)}${num}`;
}

export function fmtCompact(n: number, currency = DEFAULT_CURRENCY): string {
  const sym = currencySymbol(currency);
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  // strip a meaningless trailing ".0" — "$45K", not "$45.0K"
  const trim = (s: string) => (s.endsWith(".0") ? s.slice(0, -2) : s);
  if (abs >= 1_000_000) return `${sign}${sym}${trim((abs / 1_000_000).toFixed(1))}M`;
  if (abs >= 1_000)
    return `${sign}${sym}${trim((abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1))}K`;
  return `${sign}${sym}${abs.toFixed(0)}`;
}

/** Sensible rounding per currency — IDR to the nearest 1,000, rest to whole units. */
export function roundForCurrency(code: string, n: number): number {
  return code === "IDR" ? Math.round(n / 1000) * 1000 : Math.round(n);
}

/**
 * Multiplies every monetary field of a project by `rate` — used when the
 * user switches a proposal's currency and chooses "convert". Percentages,
 * plans, dates and counts are untouched (they're currency-independent);
 * only absolute amounts move: land/build costs, one-off costs, nightly
 * rate, and monthly expenses.
 */
export function convertProjectAmounts(
  p: Project,
  rate: number,
  to: string,
): Partial<Project> {
  const conv = (n: number) => roundForCurrency(to, n * rate);
  return {
    landCost: conv(p.landCost),
    buildCost: conv(p.buildCost),
    extraCosts: p.extraCosts.map((e) => ({ ...e, amount: conv(e.amount) })),
    revenue: {
      ...p.revenue,
      nightlyRate: conv(p.revenue.nightlyRate),
      expenses: p.revenue.expenses.map((e) => ({ ...e, monthly: conv(e.monthly) })),
    },
  };
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function defaultPhases(buildMonths: number): Phase[] {
  return [
    // Stage 0 — sourcing & negotiation runs BEFORE any client cost:
    // present land/price options, agree terms, then the land contract
    // signs around month 2 with the first payment.
    { id: uid(), name: "Sourcing & Negotiation", color: "#8a8a8a", startMonth: 0, durationMonths: 2, status: "not-started", notes: "Understand goals, present land & price options, LOI & terms. No client costs." },
    { id: uid(), name: "Land & Legal", color: "#b08a4f", startMonth: 2, durationMonths: 2, status: "not-started", notes: "Land contract signed (~M2), due diligence, lease agreement, notary, permits kickoff." },
    { id: uid(), name: "Design & Permits", color: "#7a6fa8", startMonth: 2, durationMonths: 3, status: "not-started", notes: "Architecture, engineering drawings, PBG/SLF permits." },
    { id: uid(), name: "Construction", color: "#4fa8a0", startMonth: 5, durationMonths: Math.max(4, buildMonths - 7), status: "not-started", notes: "Structure, MEP, roofing, finishes. Weekly photo reports." },
    { id: uid(), name: "Interior & FF&E", color: "#a89a6f", startMonth: Math.max(5, buildMonths - 3), durationMonths: 2, status: "not-started", notes: "Furniture, fixtures, styling, snagging." },
    { id: uid(), name: "Handover & Management", color: "#6fa87a", startMonth: Math.max(6, buildMonths - 1), durationMonths: 2, status: "not-started", notes: "Final inspection, handover pack, onboarding with management." },
  ];
}

export function defaultLandPlan(buildMonths: number): { month: number; percent: number }[] {
  const m = Math.max(1, buildMonths);
  // First tranche lands when the land contract signs (~M2) — after the
  // negotiation stage, not on day 0.
  return [
    { month: Math.min(2, m - 1), percent: 50 },
    { month: Math.min(8, m - 1), percent: 50 },
  ];
}

export function defaultBuildPlan(buildMonths: number): { month: number; percent: number }[] {
  const m = Math.max(1, buildMonths);
  return [
    { month: Math.min(2, m - 1), percent: 20 },
    { month: Math.min(4, m - 1), percent: 20 },
    { month: Math.min(7, m - 1), percent: 20 },
    { month: Math.min(10, m - 1), percent: 20 },
    { month: m - 1, percent: 20 },
  ];
}

/**
 * Typical monthly operating costs for a 2BR Bali villa (USD, ≈ IDR 16k:1).
 * Electricity · Internet · Trash+Banjar · Ads/Software · Insurance ·
 * Bookkeeping · Laundry · Staffing · Pool & Garden · Maintenance · Supplies.
 */
export function defaultExpenses(): ExpenseItem[] {
  const mk = (name: string, monthly: number): ExpenseItem => ({ id: uid(), name, monthly });
  return [
    mk("Electricity", 150),
    mk("Internet", 20),
    mk("Garbage collection", 13),
    mk("Banjar fee", 13),
    mk("Water", 60),
    mk("Ads / Software", 20),
    mk("Insurance", 25),
    mk("Tax filing & bookkeeping", 35),
    mk("Laundry", 55),
    mk("Staffing", 375),
    mk("Pool & garden", 50),
    mk("Small maintenance", 30),
    mk("Supplies", 25),
  ];
}

/**
 * Migrates a stored project to the split land/build plan shape.
 * The legacy `paymentPlan` (% of contract) is copied onto both streams —
 * since each % applies to its own base, the monthly dollar amounts and
 * grand total are preserved exactly. Users can then re-time the land
 * tranches independently.
 */
/** Backfills the expanded revenue shape: OTA fee, PB1 (from legacy taxPct), expenses. */
function migrateRevenue(raw: Project): RevenueAssumptions {
  const r = (raw.revenue ?? {}) as RevenueAssumptions & { taxPct?: number };
  const { taxPct, ...rest } = r;
  // Coerce to real numbers — a missing/non-numeric field would fail the
  // sanitizer's numeric check and silently drop the whole revenue block.
  const nr = (v: unknown, d: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : d;
  return {
    ...rest,
    nightlyRate: nr(r.nightlyRate, 0),
    occupancyPct: nr(r.occupancyPct, 80),
    annualGrowthPct: nr(r.annualGrowthPct, 0),
    otaFeePct: nr(r.otaFeePct, 15),
    managementFeePct: nr(r.managementFeePct, 15),
    pb1Pct: nr(r.pb1Pct, nr(taxPct, 10)),
    expenses: Array.isArray(r.expenses)
      ? r.expenses
          .filter((e) => e && typeof e === "object")
          .map((e) => ({
            id: e.id ?? uid(),
            name: e.name ?? "Expense",
            monthly: nr(e.monthly, 0),
          }))
      : defaultExpenses(),
  };
}

export function migrateProject(raw: Project): Project {
  const revenue = migrateRevenue(raw);
  const legacy = (raw as unknown as { paymentPlan?: { month: number; percent: number }[] })
    .paymentPlan;
  // Base fields every stored doc must have — docs written before a field
  // existed (phases, extraCosts, villaCount, colors) get sane defaults.
  // Whole-unit fields are rounded here too, so dirty legacy docs can't hit
  // the blocking "fractional month/count" validation on load.
  const base = {
    ...raw,
    revenue: { ...revenue, years: Math.max(1, Math.round(revenue.years ?? 10)) },
    villaCount: Math.max(1, Math.round(raw.villaCount ?? 1)),
    currency: raw.currency ?? DEFAULT_CURRENCY,
    landCost: raw.landCost ?? 0,
    buildCost: raw.buildCost ?? 0,
    buildMonths: Math.max(1, Math.round(raw.buildMonths ?? 12)),
    customerName: raw.customerName ?? "",
    projectName: raw.projectName ?? "Untitled project",
    phases: Array.isArray(raw.phases)
      ? raw.phases
          .filter((ph) => ph && typeof ph === "object")
          .map((ph) => ({
            ...ph,
            // isPhase() requires all of these — a doc missing one would
            // have the whole phase silently dropped by the sanitizer.
            id: ph.id ?? uid(),
            name: ph.name ?? "Phase",
            status: ["not-started", "in-progress", "done"].includes(ph.status as string)
              ? ph.status
              : "not-started",
            color: /^#[0-9a-fA-F]{3,8}$/.test(ph.color ?? "") ? ph.color : "#8a8a8a",
            notes: ph.notes ?? "",
            dueDate: typeof ph.dueDate === "string" ? ph.dueDate : undefined,
            startMonth: Math.round(ph.startMonth ?? 0),
            durationMonths: Math.round(ph.durationMonths ?? 1),
          }))
      : [],
    extraCosts: Array.isArray(raw.extraCosts)
      ? raw.extraCosts
          .filter((c) => c && typeof c === "object")
          .map((c) => ({
            ...c,
            id: c.id ?? uid(),
            label: c.label ?? "Cost",
            category: c.category ?? "other",
            amount: typeof c.amount === "number" && Number.isFinite(c.amount) ? c.amount : 0,
            month: Math.round(c.month ?? 0),
          }))
      : [],
  };
  const out = { ...base } as Project & { paymentPlan?: unknown };
  const isStep = (s: unknown): s is { month: number; percent: number } =>
    !!s && typeof s === "object";
  const clean = (s: { month: number; percent: number }) => ({
    month: Math.round(s.month ?? 0),
    percent: Math.round((s.percent ?? 0) * 100) / 100,
  });
  const legacyPlan = Array.isArray(legacy) ? legacy.filter(isStep).map(clean) : [];
  // Each plan migrates independently — a doc with only landPlan shouldn't
  // lose it just because buildPlan is absent.
  out.landPlan = Array.isArray(raw.landPlan)
    ? raw.landPlan.filter(isStep).map(clean)
    : base.landCost > 0
      ? legacyPlan
      : [];
  out.buildPlan = Array.isArray(raw.buildPlan)
    ? raw.buildPlan.filter(isStep).map(clean)
    : base.buildCost > 0
      ? legacyPlan
      : [];
  delete out.paymentPlan;
  return out;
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
    currency: DEFAULT_CURRENCY,
    landCost: 0,
    buildCost: 0,
    buildMonths,
    startDate: now.slice(0, 10),
    landPlan: defaultLandPlan(buildMonths),
    buildPlan: defaultBuildPlan(buildMonths),
    extraCosts: [],
    phases: defaultPhases(buildMonths),
    revenue: {
      nightlyRate: 350,
      occupancyPct: 75,
      annualGrowthPct: 6,
      otaFeePct: 15,
      managementFeePct: 15,
      pb1Pct: 10,
      expenses: defaultExpenses(),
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

/** Friendly label for a villaType value — custom/unknown values pass through. */
export function villaTypeLabel(value: string): string {
  if (!value) return "Villa";
  return VILLA_TYPES.find((t) => t.value === value && t.value !== "custom")?.label ?? value;
}
