import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  requireWriter,
  verifySession,
} from "@/lib/admin/auth";
import { projects, SlugConflictError } from "@/lib/admin/store";
import { sanitizeProjectPatch, validateProject } from "@/lib/admin/calc";

export const dynamic = "force-dynamic";

function authed(): boolean {
  return !!verifySession(cookies().get(SESSION_COOKIE_NAME)?.value);
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,63}$/;

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const project = await projects.get(params.id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(project);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await requireWriter()))
    return NextResponse.json({ error: "Read-only account" }, { status: 403 });
  const existing = await projects.get(params.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Only whitelisted, type-checked fields survive — wrong-typed payloads
  // can no longer crash validation below.
  const patch = sanitizeProjectPatch(await req.json().catch(() => ({})));
  if (patch.slug !== undefined && !SLUG_RE.test(patch.slug))
    return NextResponse.json(
      { error: "Slug must be 3-64 chars of lowercase letters, numbers and dashes" },
      { status: 400 },
    );

  const merged = { ...existing, ...patch, id: existing.id };
  const errors = validateProject(merged).filter((i) => i.level === "error");
  if (errors.length)
    return NextResponse.json({ error: "Validation failed", issues: errors }, { status: 400 });
  // Uniqueness is enforced atomically inside the store's transaction —
  // concurrent PATCHes can't both claim the same slug.
  try {
    const updated = await projects.update(params.id, patch);
    return NextResponse.json(updated);
  } catch (e) {
    if (e instanceof SlugConflictError)
      return NextResponse.json({ error: "That slug is already in use" }, { status: 409 });
    throw e;
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await requireWriter()))
    return NextResponse.json({ error: "Read-only account" }, { status: 403 });
  const ok = await projects.remove(params.id);
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
