"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Copy, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { gsap, useGSAP } from "@/lib/anim";
import { villaTypeLabel } from "@/lib/admin/calc";
import { StatusPill } from "./ui";

interface Row {
  id: string;
  slug: string;
  projectName: string;
  customerName: string;
  status: string;
  villaType: string;
  villaCount: number;
  buildMonths: number;
  total: number;
  totalLabel: string;
  startDate: string;
}

export function DashboardClient({
  projects,
  readOnly = false,
}: {
  projects: Row[];
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.from("tbody tr", {
        opacity: 0,
        y: 10,
        duration: 0.35,
        ease: "power2.out",
        stagger: 0.05,
      });
    },
    { scope: ref, dependencies: [projects.length] },
  );

  async function createProject() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(res.status === 403 ? "Your account is read-only." : body.error ?? "Create failed");
        return;
      }
      router.push(`/admin/projects/${body.id}`);
    } finally {
      setBusy(false);
    }
  }

  async function duplicate(id: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duplicateId: id }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(res.status === 403 ? "Your account is read-only." : body.error ?? "Duplicate failed");
        return;
      }
      router.push(`/admin/projects/${body.id}`);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string, name: string) {
    if (!confirm(`Delete "${name}"? This can't be undone.`)) return;
    setError(null);
    const res = await fetch(`/api/admin/projects/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setError(res.status === 403 ? "Your account is read-only." : "Delete failed");
      return;
    }
    router.refresh();
  }

  return (
    <div ref={ref} className="rounded-xl border border-gunmetal/10 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-gunmetal/10 px-5 py-4">
        <h2 className="font-serif text-lg text-gunmetal">Projects</h2>
        {readOnly ? (
          <span className="rounded-full border border-gunmetal/15 bg-gunmetal/5 px-3 py-1 text-xs font-medium text-gunmetal/60">
            View-only
          </span>
        ) : (
          <button
            onClick={createProject}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-lg bg-gunmetal px-3.5 py-2 text-sm font-medium text-alabaster transition-colors hover:bg-gunmetal/90 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" /> New project
          </button>
        )}
      </div>

      {error && (
        <p className="border-b border-gunmetal/10 bg-red-50 px-5 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}

      {projects.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-gunmetal/50">
          No projects yet — create your first one.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gunmetal/10 text-xs uppercase tracking-wide text-gunmetal/50">
                <th className="px-5 py-3 font-medium">Project</th>
                <th className="px-3 py-3 font-medium">Customer</th>
                <th className="px-3 py-3 font-medium">Villa</th>
                <th className="px-3 py-3 font-medium">Build</th>
                <th className="px-3 py-3 font-medium">Total</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-gunmetal/5 transition-colors last:border-0 hover:bg-alabaster/60"
                >
                  <td className="px-5 py-3">
                    <Link
                      href={`/admin/projects/${p.id}`}
                      onClick={() => setOpeningId(p.id)}
                      className="inline-flex items-center gap-1.5 font-medium text-gunmetal hover:text-blue-green"
                    >
                      {p.projectName}
                      {openingId === p.id && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-green" />
                      )}
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-gunmetal/70">{p.customerName || "—"}</td>
                  <td className="px-3 py-3 text-gunmetal/70">
                    {p.villaCount}× {villaTypeLabel(p.villaType)}
                  </td>
                  <td className="px-3 py-3 text-gunmetal/70">{p.buildMonths} mo</td>
                  <td className="px-3 py-3 font-medium text-gunmetal">{p.totalLabel}</td>
                  <td className="px-3 py-3">
                    <StatusPill status={p.status} />
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <a
                        href={`/p/${p.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open public proposal"
                        className="rounded-lg p-1.5 text-gunmetal/45 transition-all duration-150 hover:bg-blue-green/10 hover:text-blue-green active:scale-90"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                      {!readOnly && (
                        <>
                          <button
                            onClick={() => duplicate(p.id)}
                            disabled={busy}
                            title="Duplicate proposal"
                            className="rounded-lg p-1.5 text-gunmetal/45 transition-all duration-150 hover:bg-moss-green/10 hover:text-moss-green active:scale-90 disabled:opacity-40"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => remove(p.id, p.projectName)}
                            title="Delete project"
                            className="rounded-lg p-1.5 text-gunmetal/45 transition-all duration-150 hover:bg-brown/10 hover:text-brown active:scale-90"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
