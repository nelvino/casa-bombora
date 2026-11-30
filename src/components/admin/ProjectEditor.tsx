"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Copy, ExternalLink } from "lucide-react";
import { gsap, useGSAP } from "@/lib/anim";
import type { Project } from "@/lib/admin/types";
import { currencyOf, hasBlockingErrors, validateProject } from "@/lib/admin/calc";
import { OverviewTab } from "./OverviewTab";
import { PaymentsTab } from "./PaymentsTab";
import { StagesTab } from "./StagesTab";
import { ReturnsTab } from "./ReturnsTab";
import { IssueBanner, StatusPill } from "./ui";

const TABS = ["Overview", "Payments", "Stages", "Returns"] as const;
type Tab = (typeof TABS)[number];

type SaveState = "idle" | "saving" | "saved" | "error" | "invalid";

function saveFailReason(status: number): string {
  switch (status) {
    case 401:
      return "session expired — reload and sign in again";
    case 403:
      return "this account is read-only";
    case 404:
      return "project not found — was it deleted?";
    case 409:
      return "the slug is already used by another proposal";
    case 400:
      return "some fields failed validation";
    default:
      return `server error (${status})`;
  }
}

export function ProjectEditor({
  initial,
  readOnly = false,
}: {
  initial: Project;
  readOnly?: boolean;
}) {
  const [project, setProject] = useState<Project>(initial);
  const [tab, setTab] = useState<Tab>("Overview");
  const [save, setSave] = useState<SaveState>("idle");
  const [failReason, setFailReason] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const dirty = useRef(false);
  const inFlight = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retries = useRef(0);
  const latest = useRef(project);
  latest.current = project;

  function update(patch: Partial<Project>) {
    if (readOnly) return;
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

  function schedulePersist(delay = 800) {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => persist(), delay);
  }

  // Single-flight save — edits that arrive while a PATCH is in flight set
  // `dirty` again and get persisted by the retry in `finally`. A failed
  // PATCH keeps `dirty` and retries with backoff (capped — the unmount and
  // pagehide flushes remain as last resort).
  async function persist(keepalive = false) {
    if (readOnly || inFlight.current) return;
    if (hasBlockingErrors(validateProject(latest.current))) {
      setSave("invalid");
      return; // dirty stays true — saves once the fields validate again
    }
    dirty.current = false;
    inFlight.current = true;
    setSave("saving");
    const { id, createdAt, updatedAt, ...body } = latest.current;
    let failed = false;
    try {
      const res = await fetch(`/api/admin/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        keepalive,
      });
      if (res.ok) {
        setSave("saved");
        retries.current = 0;
        setFailReason(null);
      } else {
        setSave("error");
        setFailReason(saveFailReason(res.status));
        failed = true;
        dirty.current = true;
      }
    } catch {
      setSave("error");
      setFailReason("connection lost — check your network, edits are safe");
      failed = true;
      dirty.current = true;
    } finally {
      inFlight.current = false;
      if (dirty.current) {
        if (failed) retries.current += 1;
        if (!failed || retries.current < 6)
          schedulePersist(failed ? Math.min(800 * 2 ** retries.current, 15000) : 800);
      }
      setTimeout(() => setSave((s) => (s === "saved" ? "idle" : s)), 2000);
    }
  }

  // Debounced auto-save — graphs/tables react instantly from local state.
  useEffect(() => {
    if (!dirty.current) return;
    schedulePersist();
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project]);

  // Last-chance keepalive PATCH for real unloads and client-side
  // navigations (App Router unmounts never fire pagehide). On a hard
  // unload we flush even mid-flight — the browser is about to kill the
  // in-flight (non-keepalive) request anyway, so latest wins. On unmount
  // the JS context stays alive, so mid-flight edits are left to the
  // in-flight request's own retry instead.
  function flushKeepalive(force = false) {
    if (readOnly || !dirty.current) return;
    if (inFlight.current && !force) return;
    if (hasBlockingErrors(validateProject(latest.current))) return;
    dirty.current = false;
    const { id, createdAt, updatedAt, ...body } = latest.current;
    fetch(`/api/admin/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {});
  }

  useEffect(() => {
    const onPageHide = () => flushKeepalive(true);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      flushKeepalive(); // unmount — the Back link and notifications navigate client-side
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
              {project.customerName || "No customer"} · <StatusPill status={project.status} />{" "}
              <span
                className="ml-1 inline-block rounded-full border border-blue-green/30 bg-blue-green/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-blue-green"
                title="Every amount on this proposal is in this currency"
              >
                {currencyOf(project)}
              </span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {save === "error" ? (
            <span
              className="flex max-w-full items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700"
              role="alert"
            >
              <span className="min-w-0">
                Save failed{failReason ? ` — ${failReason}` : ""}
              </span>
              <button
                onClick={() => persist()}
                className="font-semibold underline underline-offset-2 hover:text-red-900"
              >
                Retry now
              </button>
            </span>
          ) : (
            <span className="text-xs text-gunmetal/50" role="status">
              {save === "saving" && "Saving…"}
              {save === "saved" && "Saved ✓"}
              {save === "invalid" && "Fix issues to save"}
            </span>
          )}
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

      {readOnly && (
        <div className="rounded-lg border border-gunmetal/15 bg-gunmetal/5 px-4 py-2.5 text-sm text-gunmetal/70">
          View-only access — you&apos;re signed in as a viewer. Ask an admin to make changes.
        </div>
      )}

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

      {/* fieldset[disabled] locks every form control inside the tab panels
          without touching each component — update() is also guarded.
          ReturnsTab manages its own fieldset so the scenario pills (view
          state only) stay usable for viewers. */}
      <div ref={panelRef}>
        {tab === "Returns" ? (
          <ReturnsTab project={project} update={update} readOnly={readOnly} />
        ) : (
          <fieldset disabled={readOnly} className="contents">
            {tab === "Overview" && <OverviewTab project={project} update={update} />}
            {tab === "Payments" && <PaymentsTab project={project} update={update} />}
            {tab === "Stages" && (
              <StagesTab project={project} update={update} readOnly={readOnly} />
            )}
          </fieldset>
        )}
      </div>
    </div>
  );
}
