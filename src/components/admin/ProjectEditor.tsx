"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Copy, ExternalLink } from "lucide-react";
import { gsap, useGSAP } from "@/lib/anim";
import type { Project } from "@/lib/admin/types";
import { hasBlockingErrors, validateProject } from "@/lib/admin/calc";
import { OverviewTab } from "./OverviewTab";
import { PaymentsTab } from "./PaymentsTab";
import { StagesTab } from "./StagesTab";
import { ReturnsTab } from "./ReturnsTab";
import { IssueBanner, StatusPill } from "./ui";

const TABS = ["Overview", "Payments", "Stages", "Returns"] as const;
type Tab = (typeof TABS)[number];

type SaveState = "idle" | "saving" | "saved" | "error" | "invalid";

export function ProjectEditor({ initial }: { initial: Project }) {
  const [project, setProject] = useState<Project>(initial);
  const [tab, setTab] = useState<Tab>("Overview");
  const [save, setSave] = useState<SaveState>("idle");
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const dirty = useRef(false);
  const latest = useRef(project);
  latest.current = project;

  function update(patch: Partial<Project>) {
    dirty.current = true;
    setProject((p) => ({ ...p, ...patch }));
  }

  const issues = validateProject(project);

  // Tab panel slide/fade transition
  useGSAP(
    () => {
      if (panelRef.current)
        gsap.fromTo(
          panelRef.current,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" },
        );
    },
    { dependencies: [tab] },
  );

  // Debounced auto-save — graphs/tables react instantly from local state.
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(async () => {
      dirty.current = false;
      if (hasBlockingErrors(validateProject(latest.current))) {
        setSave("invalid");
        return;
      }
      setSave("saving");
      const { id, createdAt, updatedAt, ...body } = latest.current;
      const res = await fetch(`/api/admin/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setSave(res.ok ? "saved" : "error");
      setTimeout(() => setSave((s) => (s === "saved" ? "idle" : s)), 2000);
    }, 800);
    return () => clearTimeout(t);
  }, [project]);

  const shareUrl = `/p/${project.slug}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="rounded-lg p-2 text-gunmetal/60 transition-colors hover:bg-gunmetal/5 hover:text-gunmetal"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="font-serif text-2xl text-gunmetal">{project.projectName}</h1>
            <p className="text-sm text-gunmetal/60">
              {project.customerName || "No customer"} · <StatusPill status={project.status} />
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gunmetal/50" role="status">
            {save === "saving" && "Saving…"}
            {save === "saved" && "Saved ✓"}
            {save === "error" && "Save failed"}
            {save === "invalid" && "Fix issues to save"}
          </span>
          <button
            onClick={() => {
              navigator.clipboard.writeText(`${location.origin}${shareUrl}`);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="flex items-center gap-1.5 rounded-lg border border-gunmetal/15 px-3 py-2 text-sm text-gunmetal transition-colors hover:border-blue-green hover:text-blue-green"
          >
            <Copy className="h-4 w-4" /> {copied ? "Copied!" : "Copy share link"}
          </button>
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-lg bg-gunmetal px-3 py-2 text-sm font-medium text-alabaster transition-colors hover:bg-gunmetal/90"
          >
            <ExternalLink className="h-4 w-4" /> Preview
          </a>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-gunmetal/10">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t
                ? "border-blue-green text-blue-green"
                : "border-transparent text-gunmetal/60 hover:text-gunmetal"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <IssueBanner issues={issues} />

      <div ref={panelRef}>
        {tab === "Overview" && <OverviewTab project={project} update={update} />}
        {tab === "Payments" && <PaymentsTab project={project} update={update} />}
        {tab === "Stages" && <StagesTab project={project} update={update} />}
        {tab === "Returns" && <ReturnsTab project={project} update={update} />}
      </div>
    </div>
  );
}
