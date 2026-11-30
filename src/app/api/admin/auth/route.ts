import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSession,
  sessionCookie,
  userFromIdToken,
  verifyCredentials,
  type AdminUser,
} from "@/lib/admin/auth";

export const dynamic = "force-dynamic";

/**
 * In-memory throttle on the password path — 5 failed attempts per IP per
 * 5 minutes. (The idToken path is exempt: Google already throttles its
 * sign-in, and wrong tokens aren't credential guesses.)
 */
const attempts = new Map<string, { n: number; resetAt: number }>();
const WINDOW_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function clientIp(req: NextRequest): string {
  // Prefer the platform-trusted header; the leftmost XFF entry is
  // client-controlled, so fall back to the rightmost (proxy-appended) one.
  const nf = req.headers.get("x-nf-client-connection-ip");
  if (nf) return nf.trim();
  const xff = req.headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean);
  return xff?.at(-1) ?? req.headers.get("x-real-ip") ?? "unknown";
}

function isThrottled(ip: string): boolean {
  const a = attempts.get(ip);
  if (!a) return false;
  if (Date.now() >= a.resetAt) {
    attempts.delete(ip);
    return false;
  }
  return a.n >= MAX_ATTEMPTS;
}

function recordFailure(ip: string) {
  const a = attempts.get(ip);
  if (!a || Date.now() >= a.resetAt) {
    attempts.set(ip, { n: 1, resetAt: Date.now() + WINDOW_MS });
    // keep the map bounded — drop stale entries while we're here
    if (attempts.size > 1000)
      for (const [k, v] of attempts) if (Date.now() >= v.resetAt) attempts.delete(k);
  } else {
    a.n += 1;
  }
}

export async function POST(req: NextRequest) {
  const { email, password, idToken } = await req.json().catch(() => ({}));
  let user: AdminUser | null = null;
  if (idToken) {
    const result = await userFromIdToken(String(idToken));
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error, detail: result.detail },
        { status: 401 },
      );
    }
    user = result.user;
  } else {
    const ip = clientIp(req);
    if (isThrottled(ip))
      return NextResponse.json(
        { error: "Too many attempts — try again in a few minutes" },
        { status: 429 },
      );
    user = verifyCredentials(String(email ?? ""), String(password ?? ""));
    if (!user) recordFailure(ip);
    else attempts.delete(ip);
  }
  if (!user) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
  const token = createSession(user);
  if (!token)
    return NextResponse.json(
      { error: "session_unavailable", detail: "ADMIN_SESSION_SECRET is not configured" },
      { status: 503 },
    );
  const res = NextResponse.json({ ok: true, user });
  res.cookies.set(sessionCookie(token));
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ name: SESSION_COOKIE_NAME, value: "", path: "/", maxAge: 0 });
  return res;
}
