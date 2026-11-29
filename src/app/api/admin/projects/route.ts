import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  requireWriter,
  verifySession,
} from "@/lib/admin/auth";
import { projects } from "@/lib/admin/store";
import { newProject, sanitizeProjectPatch, validateProject } from "@/lib/admin/calc";

export const dynamic = "force-dynamic";

function authed(): boolean {
  return !!verifySession(cookies().get(SESSION_COOKIE_NAME)?.value);
}

export async function GET() {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await projects.list());
}

export async function POST(req: NextRequest) {
  if (!authed()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await requireWriter()))
    return NextResponse.json({ error: "Read-only account" }, { status: 403 });
  const body = await req.json().catch(() => ({}));

  // Duplicate: POST { duplicateId } copies an existing project server-side
  // — fresh id/slug/timestamps, name suffixed "(copy)", back to draft.
  if (typeof body === "object" && body !== null) {
    const dupId = (body as { duplicateId?: unknown }).duplicateId;
    if (typeof dupId === "string") {
      const src = await projects.get(dupId);
      if (!src) return NextResponse.json({ error: "Source not found" }, { status: 404 });
      const seed = sanitizeProjectPatch(src);
      delete seed.slug;
      const copy = newProject({
        ...seed,
        projectName: `${src.projectName} (copy)`,
        status: "draft",
      });
      await projects.create(copy);
      return NextResponse.json(copy, { status: 201 });
    }
  }

  // sanitize strips id/slug/createdAt/updatedAt — the server owns identity
  // fields, so a client can't overwrite another project or squat a slug.
  const seed = sanitizeProjectPatch(body);
  delete seed.slug;
  const project = newProject(seed);
  const errors = validateProject(project).filter((i) => i.level === "error");
  if (errors.length)
    return NextResponse.json({ error: "Validation failed", issues: errors }, { status: 400 });
  await projects.create(project);
  return NextResponse.json(project, { status: 201 });
}
