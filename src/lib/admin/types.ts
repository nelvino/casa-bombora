// Shared domain types for the Casa Bombora sales admin.
// These map 1:1 onto the Firestore document shapes we'll move to later —
// keep them flat and JSON-serialisable.

export type ProjectStatus = "draft" | "active" | "archived";

export type CostCategory =
  | "land"
  | "legal"
  | "notary"
  | "permits"
  | "tax"
  | "design"
  | "interior"
  | "management"
  | "other";

export type PhaseStatus = "not-started" | "in-progress" | "done";

export interface ExtraCost {
  id: string;
  label: string;
  category: CostCategory;
  amount: number;
  /** 0-indexed month offset from project startDate */
  month: number;
  /** optional colour override — falls back to the category colour */
  color?: string;
}

export interface PaymentStep {
  /** 0-indexed month offset from startDate */
  month: number;
  /** % of the plan's own base (landCost or buildCost) due that month */
  percent: number;
}

export interface Phase {
  id: string;
  name: string;
  color: string;
  /** 0-indexed month offset from startDate */
  startMonth: number;
  durationMonths: number;
  status: PhaseStatus;
  notes: string;
  /** optional ISO deadline (YYYY-MM-DD) — drives due/overdue alerts */
  dueDate?: string;
  /**
   * Finish-to-start dependency: id of the phase this one follows.
   * When the predecessor's end month shifts, this phase shifts by the
   * same delta (preserving any manual lag). See shiftDependents().
   */
  dependsOn?: string;
}

export interface ExpenseItem {
  id: string;
  name: string;
  /** monthly amount in project currency */
  monthly: number;
}

export interface RevenueAssumptions {
  /** nightly rate in project currency */
  nightlyRate: number;
  /** 0–100 */
  occupancyPct: number;
  /** annual price growth, 0–100 */
  annualGrowthPct: number;
  /** % of gross revenue taken by OTA platforms (Airbnb/Booking) */
  otaFeePct: number;
  /** % of after-OTA revenue taken by the villa manager */
  managementFeePct: number;
  /** PB1 hospitality tax — inclusive of gross (tax = gross × p/(100+p)) */
  pb1Pct: number;
  /** monthly operating expenses (electricity, staff, pool, etc.) */
  expenses: ExpenseItem[];
  /** projection horizon in years */
  years: number;
}

export interface Project {
  id: string;
  /** public share slug for /p/[slug] */
  slug: string;
  status: ProjectStatus;
  customerName: string;
  projectName: string;
  villaCount: number;
  villaType: string;
  /** ISO code from CURRENCIES — every amount on this proposal is in it */
  currency: string;
  landCost: number;
  buildCost: number;
  /** chart colours for the two payment streams */
  landColor?: string;
  buildColor?: string;
  /** months from startDate to handover */
  buildMonths: number;
  /** ISO date */
  startDate: string;
  /** installments as % of landCost */
  landPlan: PaymentStep[];
  /** installments as % of buildCost */
  buildPlan: PaymentStep[];
  extraCosts: ExtraCost[];
  phases: Phase[];
  revenue: RevenueAssumptions;
  createdAt: string;
  updatedAt: string;
}
