import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

/**
 * Server-side Firebase Admin — active only when FIREBASE_SERVICE_ACCOUNT
 * (the full service-account JSON as a single env string) is present.
 * Without it the app silently falls back to the local JSON store +
 * hardcoded login, so dev never breaks.
 */

export function firebaseAdminEnabled(): boolean {
  return !!process.env.FIREBASE_SERVICE_ACCOUNT;
}

let _app: App | null = null;

function adminApp(): App {
  if (_app) return _app;
  if (getApps().length) return (_app = getApp());
  // Accepts the service account either as raw JSON (quoted or not) or
  // base64-encoded — base64 is the safest paste for env dashboards.
  let raw = process.env.FIREBASE_SERVICE_ACCOUNT!.trim();
  if (
    (raw.startsWith("'") && raw.endsWith("'")) ||
    (raw.startsWith('"') && raw.endsWith('"'))
  ) {
    raw = raw.slice(1, -1);
  }
  const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  const serviceAccount = JSON.parse(json);
  return (_app = initializeApp({ credential: cert(serviceAccount) }));
}

export function adminAuth() {
  return getAuth(adminApp());
}

export function adminDb() {
  return getFirestore(adminApp());
}
