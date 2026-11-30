import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { projects } from "@/lib/admin/store";
import { ProposalView } from "@/components/proposal/ProposalView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your villa proposal | Casa Bombora",
  robots: { index: false, follow: false },
};

export default async function ProposalPage({ params }: { params: { slug: string } }) {
  const project = await projects.getBySlug(params.slug);
  if (!project || project.status === "archived") notFound();
  return <ProposalView project={project} />;
}
