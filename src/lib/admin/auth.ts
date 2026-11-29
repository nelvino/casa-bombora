import crypto from "crypto";
import { cookies } from "next/headers";

/**
 * Auth foundation.
 * Now: hardcoded users + HMAC-signed httpOnly session cookie.
 * Later: swap `verifyCredentials` for Firebase Auth (sign-in on client,
 * verify the ID token here with firebase-admin and set the same cookie).
 * `AdminUser.role` maps directly onto a Firestore custom claim / rules role.
 */

export interface AdminUser {
  email: string;
  name: string;
  role: "admin" | "viewer";
}

interface SessionPayload {
  email: string;
  name: string;
  role: AdminUser["role"];
  exp: number;
}

const COOKIE_NAME = "cb_admin";
const SESSION_DAYS = 7;

// TODO(firebase): replace with Firebase Auth — kept flat so the swap is a
// one-function change. Override via env ADMIN_USERS as JSON.
const HARDCODED_USERS: (AdminUser & { password: string })[] = [
  { email: "admin@casabombora.com", name: "Admin", role: "admin", password: "bombora2026" },
];

function users(): (AdminUser & { password: string })[] {
  try {
    if (process.env.ADMIN_USERS) return JSON.parse(process.env.ADMIN_USERS);
  } catch {}
  return HARDCODED_USERS;
}

export function verifyCredentials(email: string, password: string): AdminUser | null {
  const u = users().find(
    (x) => x.email.toLowerCase() === email.toLowerCase().trim() && x.password === password,
  );
  if (!u) return null;
  return { email: u.email, name: u.name, role: u.role };
}

export type IdTokenAuthResult =
  | { user: AdminUser }
  | {
      error: "unconfigured" | "invalid_token" | "not_admin" | "backend_error";
      /** underlying error message — for diagnosis, shown to the admin */
      detail?: string;
    };

/**
 * Firebase securetoken public certs (kid → PEM x509), fetched once per
 * hour / on kid miss. Verified with Node crypto — no firebase-admin auth,
 * no jwks-rsa, no ESM/CJS hazard.
 */
const SECURETOKEN_CERT_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
let _certs: Record<string, string> | null = null;
let _certsAt = 0;

async function googleCert(kid: string): Promise<string | null> {
  if (!_certs || Date.now() - _certsAt > 3600_000 || !(kid in _certs)) {
    try {
      const r = await fetch(SECURETOKEN_CERT_URL, { cache: "no-store" });
      if (!r.ok) return null;
      _certs = (await r.json()) as Record<string, string>;
      _certsAt = Date.now();
    } catch {
      return null;
    }
  }
  return _certs?.[kid] ?? null;
}

/**
 * Firebase path: verify a client ID token (RS256 against Google's
 * securetoken x509 certs, aud/iss/exp claims checked), then resolve the
 * user's role from the `admins` Firestore collection (doc id = email,
 * field `role`). Unknown users get no session — add their email as an
 * `admins` doc. Returns typed errors so the UI can say WHY a sign-in was
 * rejected.
 */
export async function userFromIdToken(idToken: string): Promise<IdTokenAuthResult> {
  const { adminDb, firebaseAdminEnabled, serviceAccountProjectId } =
    await import("./firebaseAdmin");
  const projectId =
    serviceAccountProjectId() ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? null;
  if (!projectId) return { error: "unconfigured", detail: "no firebase project id" };

  const parts = idToken.split(".");
  if (parts.length !== 3)
    return { error: "invalid_token", detail: "malformed JWT" };
  const [h, p, s] = parts;

  let header: { kid?: string };
  let claims: Record<string, unknown>;
  try {
    header = JSON.parse(Buffer.from(h, "base64url").toString());
    claims = JSON.parse(Buffer.from(p, "base64url").toString());
  } catch {
    return { error: "invalid_token", detail: "malformed JWT segments" };
  }

  if (claims.aud !== projectId)
    return { error: "invalid_token", detail: `aud ${String(claims.aud)}` };
  if (claims.iss !== `https://securetoken.google.com/${projectId}`)
    return { error: "invalid_token", detail: `iss ${String(claims.iss)}` };
  if (typeof claims.exp !== "number" || claims.exp * 1000 < Date.now())
    return { error: "invalid_token", detail: "expired" };

  const cert = header.kid ? await googleCert(header.kid) : null;
  if (!cert)
    return { error: "backend_error", detail: `google cert fetch failed kid=${header.kid}` };
  let ok = false;
  try {
    ok = crypto
      .createVerify("RSA-SHA256")
      .update(`${h}.${p}`)
      .verify(cert, s, "base64url");
  } catch (e) {
    return { error: "invalid_token", detail: e instanceof Error ? e.message : String(e) };
  }
  if (!ok) return { error: "invalid_token", detail: "signature mismatch" };

  const email = typeof claims.email === "string" ? claims.email : undefined;
  if (!email) return { error: "invalid_token", detail: "no email claim" };
  const name = typeof claims.name === "string" ? claims.name : email;

  if (!firebaseAdminEnabled())
    return { error: "unconfigured", detail: "no service account for role lookup" };

  try {
    const snap = await (await adminDb())
      .collection("admins")
      .doc(email.toLowerCase())
      .get();
    if (!snap.exists) {
      console.error(`[admin] ${email} signed in but has no doc in the admins collection`);
      return { error: "not_admin" };
    }
    const role = (snap.data()?.role as AdminUser["role"]) ?? "viewer";
    return { user: { email, name: name ?? email, role } };
  } catch (e) {
    console.error("[admin] admins collection lookup failed:", e);
    return { error: "backend_error", detail: e instanceof Error ? e.message : String(e) };
  }
}

function secret(): string {
  return process.env.ADMIN_SESSION_SECRET || "dev-only-secret-change-me";
}

function sign(data: string): string {
  return crypto.createHmac("sha256", secret()).update(data).digest("base64url");
}

export function createSession(user: AdminUser): string {
  const payload: SessionPayload = {
    ...user,
    exp: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function verifySession(token: string | undefined): AdminUser | null {
  if (!token) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = Buffer.from(sign(data));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual))
    return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString()) as SessionPayload;
    if (payload.exp < Date.now()) return null;
    return { email: payload.email, name: payload.name, role: payload.role };
  } catch {
    return null;
  }
}

export function sessionCookie(token: string) {
  return {
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;

/** Server-side: current admin user from the request cookie, or null. */
export function currentUser(): AdminUser | null {
  return verifySession(cookies().get(COOKIE_NAME)?.value);
}
