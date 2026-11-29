import type { App } from "firebase-admin/app";

/**
 * Server-side Firebase Admin — active only when FIREBASE_SERVICE_ACCOUNT
 * contains a parseable service-account JSON (raw JSON, quoted, or base64).
 * A missing OR malformed value falls back to the local JSON store +
 * hardcoded login, so a bad env paste never takes the site down.
 *
 * All firebase-admin imports are dynamic: the package is only loaded the
 * first time Firestore/Auth is actually needed. If it can't load in the
 * serverless bundle, routes still render — the repo layer catches the
 * failure and falls back to the JSON store.
 */

function parseServiceAccount(): Record<string, unknown> | null {
  let raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) return null;
  if (
    (raw.startsWith("'") && raw.endsWith("'")) ||
    (raw.startsWith('"') && raw.endsWith('"'))
  ) {
    raw = raw.slice(1, -1);
  }
  try {
    const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const parsed = JSON.parse(json);
    if (!parsed?.project_id || !parsed?.private_key || !parsed?.client_email) return null;
    return parsed;
  } catch {
    return null;
  }
}

let _enabled: boolean | null = null;
let _serviceAccount: Record<string, unknown> | null = null;

export function firebaseAdminEnabled(): boolean {
  if (_enabled !== null) return _enabled;
  _serviceAccount = parseServiceAccount();
  _enabled = _serviceAccount !== null;
  if (!_enabled && process.env.FIREBASE_SERVICE_ACCOUNT)
    console.error(
      "[admin] FIREBASE_SERVICE_ACCOUNT is set but can't be parsed — falling back to the local JSON store. Check the value in your env settings.",
    );
  return _enabled;
}

let _app: App | null = null;

async function adminApp(): Promise<App> {
  if (_app) return _app;
  const { cert, getApp, getApps, initializeApp } = await import("firebase-admin/app");
  if (getApps().length) return (_app = getApp());
  const serviceAccount = _serviceAccount ?? parseServiceAccount();
  if (!serviceAccount)
    throw new Error("FIREBASE_SERVICE_ACCOUNT missing or invalid");
  return (_app = initializeApp({ credential: cert(serviceAccount) }));
}

export async function adminAuth() {
  const { getAuth } = await import("firebase-admin/auth");
  return getAuth(await adminApp());
}

export async function adminDb() {
  const { getFirestore } = await import("firebase-admin/firestore");
  return getFirestore(await adminApp());
}
