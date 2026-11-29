// One-off: creates the "Yolla Example" comparison project in Firestore.
// Runs against the real backend the deployed site reads.
//   node scripts/create-yolla-example.mjs
import { readFileSync } from "fs";
import { createRequire } from "module";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

// ——— load service account from .env.local ———
const env = readFileSync(resolve(root, ".env.local"), "utf8");
const b64 = env.match(/^FIREBASE_SERVICE_ACCOUNT=(.+)$/m)?.[1]?.trim();
if (!b64) throw new Error("FIREBASE_SERVICE_ACCOUNT not found in .env.local");
const sa = JSON.parse(Buffer.from(b64, "base64").toString("utf8"));

const { cert, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp({ credential: cert(sa) });
const db = getFirestore();

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const mk = (name, monthly) => ({ id: uid(), name, monthly });
const phase = (name, color, startMonth, durationMonths, notes) => ({
  id: uid(), name, color, startMonth, durationMonths, status: "not-started", notes,
});
const cost = (label, category, amount, month) => ({ id: uid(), label, category, amount, month });

const now = new Date().toISOString();

const project = {
  id: uid(),
  slug: "yolla-example",
  status: "draft",
  customerName: "Yolla comparison",
  projectName: "Yolla Example",
  villaCount: 1,
  villaType: "mezzanine",
  currency: "USD",
  landCost: 50_000,
  buildCost: 120_000,
  buildMonths: 10,
  startDate: now.slice(0, 10),
  landPlan: [
    { month: 0, percent: 50 },
    { month: 6, percent: 50 },
  ],
  buildPlan: [
    { month: 0, percent: 20 },
    { month: 3, percent: 20 },
    { month: 6, percent: 20 },
    { month: 8, percent: 20 },
    { month: 10, percent: 20 },
  ],
  extraCosts: [
    cost("Legal services", "legal", 4000, 0),
    cost("Notary fees", "notary", 3000, 0),
    cost("Taxes & registration", "tax", 5000, 0),
    cost("Permits (PBG/SLF)", "permits", 5000, 1),
    cost("Interior & FF&E", "interior", 10000, 9),
  ],
  phases: [
    phase("Land & Legal", "#b08a4f", 0, 2, "Lease agreement, notary, permits kickoff."),
    phase("Design & Permits", "#7a6fa8", 1, 3, "Mezzanine 1BR design, engineering, PBG/SLF permits."),
    phase("Construction", "#4fa8a0", 3, 5, "Structure, MEP, roofing, finishes."),
    phase("Interior & FF&E", "#a89a6f", 7, 2, "Furniture, fixtures, styling, snagging."),
    phase("Handover & Management", "#6fa87a", 9, 2, "Final inspection, handover, management onboarding."),
  ],
  revenue: {
    nightlyRate: 175, // Rp 2,800,000 ≈ $175 — Yolla's ADR
    occupancyPct: 80, // Yolla's expected occupancy
    annualGrowthPct: 6,
    otaFeePct: 15,
    managementFeePct: 15,
    pb1Pct: 10,
    expenses: [
      mk("Electricity", 150), mk("Internet", 20), mk("Garbage collection", 13),
      mk("Banjar fee", 13), mk("Water", 60), mk("Ads / Software", 20),
      mk("Insurance", 25), mk("Tax filing & bookkeeping", 35), mk("Laundry", 55),
      mk("Staffing", 375), mk("Pool & garden", 50), mk("Small maintenance", 30),
      mk("Supplies", 25),
    ],
    years: 10,
  },
  createdAt: now,
  updatedAt: now,
};

await db.collection("projects").doc(project.id).set(project);
console.log(`Created ${project.projectName} (${project.id}) — /p/${project.slug}`);
console.log(`Grand total: $${(project.landCost + project.buildCost + project.extraCosts.reduce((s, c) => s + c.amount, 0)).toLocaleString()}`);
process.exit(0);
