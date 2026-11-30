"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, XCircle } from "lucide-react";
import type { Issue } from "@/lib/admin/calc";
import { gsap, useGSAP } from "@/lib/anim";

export const inputCls =
  "w-full rounded-lg border border-gunmetal/15 bg-white px-3 py-2 text-sm text-gunmetal outline-none transition-colors focus:border-blue-green";

export const labelCls =
  "mb-1 block text-xs font-medium uppercase tracking-wide text-gunmetal/60";

export function Field({
  label,
  children,
  className,
  error,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  error?: boolean;
}) {
  return (
    <div className={className}>
      <label className={`${labelCls} ${error ? "text-red-600" : ""}`}>{label}</label>
      {children}
    </div>
  );
}

/**
 * Paste-tolerant money parsing. Commas are always grouping separators
 * ("1,500,000" → 1500000); a single dot with ≤2 trailing digits is a
 * decimal ("350.50" → 351, "12.5" → 13); any other dot pattern is
 * grouping ("150.000" → 150000, "1.500.000" → 1500000). Capped at 15
 * integer digits to stay inside float precision (IDR runs long).
 */
function parseMoneyInput(raw: string): number {
  let s = raw.replace(/[^\d.,]/g, "");
  if (!s) return 0;
  if (s.includes(",")) {
    s = s.replace(/,/g, "");
    const frac = s.split(".")[1];
    s = s.split(".").length === 2 && frac.length <= 2 ? s : s.replace(/\./g, "");
  } else {
    const parts = s.split(".");
    s = parts.length === 2 && parts[1].length <= 2 ? s : s.replace(/\./g, "");
  }
  const intPart = s.split(".")[0];
  if (intPart.length > 15) s = intPart.slice(0, 15);
  return Math.round(parseFloat(s) || 0);
}

/**
 * Money input — text input that formats with thousand separators while
 * keeping a numeric value. The caret is restored after each reformat so
 * typing mid-number doesn't jump the cursor to the end.
 */
export function MoneyInput({
  value,
  onChange,
  className,
  placeholder,
}: {
  value: number;
  onChange: (n: number) => void;
  className?: string;
  placeholder?: string;
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      className={className ?? inputCls}
      value={value.toLocaleString("en-US")}
      placeholder={placeholder}
      onChange={(e) => {
        const el = e.target;
        const caret = el.selectionStart ?? el.value.length;
        const digitsBefore = el.value.slice(0, caret).replace(/\D/g, "").length;
        const num = parseMoneyInput(el.value);
        onChange(num);
        requestAnimationFrame(() => {
          const formatted = num.toLocaleString("en-US");
          let pos = 0;
          let seen = 0;
          while (pos < formatted.length && seen < digitsBefore) {
            if (/\d/.test(formatted[pos])) seen++;
            pos++;
          }
          el.setSelectionRange(pos, pos);
        });
      }}
    />
  );
}

export function Card({
  title,
  action,
  children,
  className,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-gunmetal/10 bg-white p-5 shadow-sm ${className ?? ""}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between">
          {title && <h3 className="font-serif text-lg text-gunmetal">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  const wrapRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);

  // Animate in on open; when closed externally, fade out quietly.
  useEffect(() => {
    if (open) {
      setMounted(true);
      closing.current = false;
    } else if (mounted && !closing.current) {
      closing.current = true;
      gsap.to(wrapRef.current, {
        opacity: 0,
        duration: 0.16,
        ease: "power1.in",
        onComplete: () => setMounted(false),
      });
    }
  }, [open, mounted]);

  useGSAP(
    () => {
      if (!open || !wrapRef.current || !boxRef.current) return;
      gsap.fromTo(wrapRef.current, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power1.out" });
      gsap.fromTo(
        boxRef.current,
        { opacity: 0, scale: 0.93, y: 14 },
        { opacity: 1, scale: 1, y: 0, duration: 0.35, ease: "power3.out" },
      );
    },
    { dependencies: [open, mounted] },
  );

  function requestClose() {
    if (closing.current) return;
    closing.current = true;
    gsap.to(boxRef.current, { opacity: 0, scale: 0.96, y: 8, duration: 0.16, ease: "power2.in" });
    gsap.to(wrapRef.current, {
      opacity: 0,
      duration: 0.18,
      ease: "power1.in",
      onComplete: () => {
        setMounted(false);
        onClose();
      },
    });
  }

  if (!mounted) return null;
  return (
    <div
      ref={wrapRef}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-gunmetal/60 p-4 backdrop-blur-sm"
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={boxRef}
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-serif text-xl text-gunmetal">{title}</h3>
          <button
            onClick={requestClose}
            className="rounded-full bg-gunmetal/5 p-1.5 text-gunmetal/70 hover:bg-gunmetal/10"
            aria-label="Close"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function IssueBanner({ issues }: { issues: Issue[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (ref.current?.children.length)
        gsap.from(ref.current.children, {
          opacity: 0,
          y: -8,
          duration: 0.3,
          ease: "power2.out",
          stagger: 0.08,
        });
    },
    { scope: ref, dependencies: [issues.length] },
  );
  if (!issues.length) return null;
  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level === "warning");
  return (
    <div ref={ref} className="space-y-2">
      {errors.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-red-800">
            <XCircle className="h-4 w-4" />
            {errors.length} {errors.length === 1 ? "issue" : "issues"} to fix — saving is paused
          </p>
          <ul className="list-inside list-disc space-y-0.5 text-sm text-red-700">
            {errors.map((e, i) => (
              <li key={i}>{e.message}</li>
            ))}
          </ul>
        </div>
      )}
      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-amber-800">
            <AlertTriangle className="h-4 w-4" />
            {warnings.length} {warnings.length === 1 ? "warning" : "warnings"}
          </p>
          <ul className="list-inside list-disc space-y-0.5 text-sm text-amber-700">
            {warnings.map((w, i) => (
              <li key={i}>{w.message}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    draft: "bg-gunmetal/5 text-gunmetal/60 ring-gunmetal/15",
    active: "bg-emerald-500/10 text-emerald-700 ring-emerald-600/30",
    archived: "bg-lion/15 text-brown ring-lion/40",
    "not-started": "bg-gunmetal/5 text-gunmetal/60 ring-gunmetal/15",
    "in-progress": "bg-blue-green/10 text-blue-green ring-blue-green/30",
    done: "bg-emerald-500/10 text-emerald-700 ring-emerald-600/30",
  };
  const dots: Record<string, string> = {
    draft: "bg-gunmetal/40",
    active: "bg-emerald-600",
    archived: "bg-brown/60",
    "not-started": "bg-gunmetal/40",
    "in-progress": "bg-blue-green",
    done: "bg-emerald-600",
  };
  const pulse = status === "active" || status === "in-progress";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles[status] ?? styles.draft}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${dots[status] ?? dots.draft} ${
          pulse ? "animate-pulse" : ""
        }`}
      />
      {status.replace("-", " ")}
    </span>
  );
}
