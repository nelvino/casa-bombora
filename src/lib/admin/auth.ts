import crypto from "crypto";
import { cookies } from "next/headers";
import { firebaseAdminEnabled } from "./firebaseAdmin";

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

// Fallback account for local dev only. Once Firebase is configured in
// production this is disabled — Google sign-in + the admins collection or
// an explicit ADMIN_USERS env are the only ways in.
const HARDCODED_USERS: (AdminUser & { password: string })[] = [
  { email: "admin@casabombora.com", name: "Admin", role: "admin", password: "bombora2026" },
];

function users(): (AdminUser & { password: string })[] {
  if (process.env.ADMIN_USERS) {
    try {
      return JSON.parse(process.env.ADMIN_USERS);
    } catch {
      // Misconfigured env must NOT silently enable the fallback account.
      console.error("[admin] ADMIN_USERS is set but invalid JSON — no password users active");
      return [];
    }
  }
  // No explicit user list: the hardcoded account exists for local dev only.
  // It must NEVER unlock a production deploy — a repo-committed credential
  // would otherwise open the panel whenever Firebase is misconfigured.
  if (process.env.NODE_ENV !== "development") return [];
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
// kids that produced a cert miss — negative-cached 10 min so a bogus-kid
// flood can't force a cert fetch per request.
const _kidMisses = new Map<string, number>();

async function googleCert(kid: string): Promise<string | null> {
  const missed = _kidMisses.get(kid);
  if (missed && Date.now() - missed < 600_000) return null;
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
  if (!(_certs && kid in _certs)) {
    _kidMisses.set(kid, Date.now());
    return null;
  }
  _kidMisses.delete(kid);
  return _certs[kid];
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

function secret(): string | null {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") {
    // Fail closed — a predictable secret lets anyone mint admin sessions.
    console.error("[admin] ADMIN_SESSION_SECRET is not set in production — sessions disabled");
    return null;
  }
  return "dev-only-secret-change-me";
}

function sign(data: string): string | null {
  const s = secret();
  if (!s) return null;
  return crypto.createHmac("sha256", s).update(data).digest("base64url");
}

export function createSession(user: AdminUser): string | null {
  const sig = sign("");
  if (sig === null) return null;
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
  const signed = sign(data);
  if (signed === null) return null;
  const expected = Buffer.from(signed);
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

/**
 * Like currentUser() but for write paths — additionally re-reads the
 * admins/{email} doc so a demoted admin loses write access immediately
 * instead of riding the baked-in cookie role for up to 7 days. If the
 * lookup fails, the cookie role is kept (don't lock out on a Firestore
 * hiccup).
 */
export async function requireWriter(): Promise<AdminUser | null> {
  const u = currentUser();
  if (!u || u.role !== "admin") return null;
  if (firebaseAdminEnabled()) {
    try {
      const { adminDb } = await import("./firebaseAdmin");
      const snap = await (await adminDb())
        .collection("admins")
        .doc(u.email.toLowerCase())
        .get();
      if (snap.exists && snap.data()?.role !== "admin") return null;
    } catch (e) {
      console.error("[admin] role re-check failed, keeping cookie role:", e);
    }
  }
  return u;
}
