import { notFound } from "next/navigation";
import { projects } from "@/lib/admin/store";
import { currentUser } from "@/lib/admin/auth";
import { ProjectEditor } from "@/components/admin/ProjectEditor";

export const dynamic = "force-dynamic";

export default async function AdminProjectPage({ params }: { params: { id: string } }) {
  const project = await projects.get(params.id);
  if (!project) notFound();
  const user = currentUser();
  return <ProjectEditor key={project.id} initial={project} readOnly={user?.role !== "admin"} />;
}
