import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession } from "@/lib/admin/auth";
import { projects } from "@/lib/admin/store";
import { newProject, validateProject } from "@/lib/admin/calc";

export const dynamic = "force-dynamic";

function authed(): boolean {
  return !!verifySession(cookies().get(SESSION_COOKIE_NAME)?.value);
}

export async function GET() {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await projects.list());
}

function canWrite(): boolean {
  return verifySession(cookies().get(SESSION_COOKIE_NAME)?.value)?.role === "admin";
}

export async function POST(req: NextRequest) {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite()) return NextResponse.json({ error: "Read-only account" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const project = newProject(body);
  const errors = validateProject(project).filter((i) => i.level === "error");
  if (errors.length)
    return NextResponse.json({ error: "Validation failed", issues: errors }, { status: 400 });
  await projects.create(project);
  return NextResponse.json(project, { status: 201 });
}
