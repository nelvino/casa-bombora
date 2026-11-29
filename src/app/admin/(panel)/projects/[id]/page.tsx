import { notFound } from "next/navigation";
import { projects } from "@/lib/admin/store";
import { ProjectEditor } from "@/components/admin/ProjectEditor";

export const dynamic = "force-dynamic";

export default async function AdminProjectPage({ params }: { params: { id: string } }) {
  const project = await projects.get(params.id);
  if (!project) notFound();
  return <ProjectEditor key={project.id} initial={project} />;
}
