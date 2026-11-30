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

/**
 * Env dashboards mangle private keys in every conceivable way — escaped
 * "\n" kept literally, or newlines stripped flat. Rebuild a valid PEM in
 * all cases so the credential works regardless of how it was pasted.
 */
function normalizePrivateKey(k: unknown): unknown {
  if (typeof k !== "string") return k;
  const unescaped = k.replace(/\\n/g, "\n");
  if (unescaped.includes("\n")) return unescaped;
  const m = unescaped.match(/-----BEGIN ([A-Z ]+)-----\s*([A-Za-z0-9+/=\s]+?)\s*-----END \1-----/);
  if (!m) return k;
  const body = m[2].replace(/\s+/g, "");
  const wrapped = body.match(/.{1,64}/g)?.join("\n") ?? body;
  return `-----BEGIN ${m[1]}-----\n${wrapped}\n-----END ${m[1]}-----`;
}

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
    parsed.private_key = normalizePrivateKey(parsed.private_key);
    return parsed;
  } catch {
    return null;
  }
}

let _enabled: boolean | null = null;
let _serviceAccount: Record<string, unknown> | null = null;

/** Parsed project_id — also used by the jose-free token verifier. */
export function serviceAccountProjectId(): string | null {
  const sa = _serviceAccount ?? parseServiceAccount();
  return (sa?.project_id as string) ?? null;
}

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

// Memoize on globalThis, not module scope: Next dev loads this module in
// several isolated module graphs (RSC, route handlers), and hot reloads
// re-instantiate it. A module-level memo lets a second instance call
// initializeApp()/settings() on the already-initialized SDK → the throw
// silently degrades reads to the JSON fallback. globalThis is shared.
const _g = globalThis as {
  __cbApp?: Promise<App>;
  __cbDb?: Promise<FirebaseFirestore.Firestore>;
};

async function adminApp(): Promise<App> {
  return (_g.__cbApp ??= (async () => {
    const { cert, getApp, getApps, initializeApp } = await import("firebase-admin/app");
    if (getApps().length) return getApp();
    const serviceAccount = _serviceAccount ?? parseServiceAccount();
    if (!serviceAccount)
      throw new Error("FIREBASE_SERVICE_ACCOUNT missing or invalid");
    return initializeApp({ credential: cert(serviceAccount) });
  })()).catch((e) => {
    // A poisoned cache must self-heal — an early failure (e.g. transient
    // network) otherwise stays rejected for the life of the process.
    _g.__cbApp = undefined;
    throw e;
  });
}

export function adminDb() {
  return (_g.__cbDb ??= (async () => {
    const { getFirestore } = await import("firebase-admin/firestore");
    const db = getFirestore(await adminApp());
    // Silently drop undefined fields instead of throwing — sanitizers
    // and patches can produce them for optional keys (e.g. a cost with
    // no color), and a missing optional field should never 500 a save.
    // Another module instance may have already called settings() on this
    // shared instance (stale globalThis after a dev reload) — the settings
    // are identical, so the "already initialized" throw is safe to ignore.
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      /* settings already applied by an earlier module instance */
    }
    return db;
  })()).catch((e) => {
    _g.__cbDb = undefined;
    throw e;
  });
}
