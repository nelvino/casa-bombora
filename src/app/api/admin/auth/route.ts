import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSession,
  sessionCookie,
  userFromIdToken,
  verifyCredentials,
} from "@/lib/admin/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const { email, password, idToken } = await req.json().catch(() => ({}));
  const user = idToken
    ? await userFromIdToken(String(idToken))
    : verifyCredentials(String(email ?? ""), String(password ?? ""));
  if (!user) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true, user });
  res.cookies.set(sessionCookie(createSession(user)));
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ name: SESSION_COOKIE_NAME, value: "", path: "/", maxAge: 0 });
  return res;
}
