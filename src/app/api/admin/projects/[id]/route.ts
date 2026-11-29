import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession } from "@/lib/admin/auth";
import { projects } from "@/lib/admin/store";
import { validateProject } from "@/lib/admin/calc";

export const dynamic = "force-dynamic";

function authed(): boolean {
  return !!verifySession(cookies().get(SESSION_COOKIE_NAME)?.value);
}

function canWrite(): boolean {
  return verifySession(cookies().get(SESSION_COOKIE_NAME)?.value)?.role === "admin";
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const project = await projects.get(params.id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(project);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite()) return NextResponse.json({ error: "Read-only account" }, { status: 403 });
  const patch = await req.json().catch(() => ({}));
  const existing = await projects.get(params.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const merged = { ...existing, ...patch, id: existing.id };
  const errors = validateProject(merged).filter((i) => i.level === "error");
  if (errors.length)
    return NextResponse.json({ error: "Validation failed", issues: errors }, { status: 400 });
  const updated = await projects.update(params.id, patch);
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite()) return NextResponse.json({ error: "Read-only account" }, { status: 403 });
  const ok = await projects.remove(params.id);
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
