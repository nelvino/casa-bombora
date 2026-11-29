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
}

export interface PaymentStep {
  /** 0-indexed month offset from startDate */
  month: number;
  /** % of the contract price (land + build) due that month */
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
}

export interface RevenueAssumptions {
  /** nightly rate in project currency */
  nightlyRate: number;
  /** 0–100 */
  occupancyPct: number;
  /** annual price growth, 0–100 */
  annualGrowthPct: number;
  /** % of gross revenue taken by management */
  managementFeePct: number;
  /** % of gross revenue paid as tax */
  taxPct: number;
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
  currency: "USD";
  landCost: number;
  buildCost: number;
  /** months from startDate to handover */
  buildMonths: number;
  /** ISO date */
  startDate: string;
  paymentPlan: PaymentStep[];
  extraCosts: ExtraCost[];
  phases: Phase[];
  revenue: RevenueAssumptions;
  createdAt: string;
  updatedAt: string;
}
