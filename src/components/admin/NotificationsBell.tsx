"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Bell } from "lucide-react";
import { gsap } from "@/lib/anim";

export interface Notification {
  projectId: string;
  projectName: string;
  phaseName: string;
  kind: "overdue" | "today" | "soon";
  daysOverdue: number;
  daysUntil: number;
}

export function NotificationsBell({ items }: { items: Notification[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const overdue = items.filter((i) => i.kind === "overdue").length;

  useEffect(() => {
    if (!open) return;
    gsap.fromTo(
      listRef.current,
      { opacity: 0, y: -6, scale: 0.98 },
      { opacity: 1, y: 0, scale: 1, duration: 0.18, ease: "power2.out" },
    );
    function onDown(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg p-2 text-gunmetal/60 transition-colors hover:bg-gunmetal/5 hover:text-gunmetal"
        aria-label={`Notifications${items.length ? ` — ${items.length} deadline alerts` : ""}`}
      >
        <Bell className="h-5 w-5" />
        {items.length > 0 && (
          <span
            className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
              overdue > 0 ? "bg-red-500" : "bg-amber-500"
            }`}
          >
            {items.length}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={listRef}
          className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-gunmetal/10 bg-white shadow-xl"
        >
          <p className="border-b border-gunmetal/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-gunmetal/50">
            Deadline alerts
          </p>
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gunmetal/50">
              Nothing due — all phases on track.
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {items.map((n, i) => (
                <li key={i}>
                  <Link
                    href={`/admin/projects/${n.projectId}`}
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-2.5 px-4 py-2.5 transition-colors hover:bg-alabaster/70"
                  >
                    <AlertTriangle
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        n.kind === "overdue" ? "text-red-500" : "text-amber-500"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gunmetal">{n.phaseName}</p>
                      <p className="truncate text-xs text-gunmetal/50">{n.projectName}</p>
                    </div>
                    <span
                      className={`ml-auto shrink-0 text-xs font-medium ${
                        n.kind === "overdue"
                          ? "text-red-600"
                          : n.kind === "today"
                            ? "text-amber-600"
                            : "text-gunmetal/60"
                      }`}
                    >
                      {n.kind === "overdue"
                        ? `${n.daysOverdue}d overdue`
                        : n.kind === "today"
                          ? "Today"
                          : `in ${n.daysUntil}d`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
