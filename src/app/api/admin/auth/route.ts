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
    user = verifyCredentials(String(email ?? ""), String(password ?? ""));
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
