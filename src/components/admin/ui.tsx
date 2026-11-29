"use client";

export const inputCls =
  "w-full rounded-lg border border-gunmetal/15 bg-white px-3 py-2 text-sm text-gunmetal outline-none transition-colors focus:border-blue-green";

export const labelCls =
  "mb-1 block text-xs font-medium uppercase tracking-wide text-gunmetal/60";

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className={labelCls}>{label}</label>
      {children}
    </div>
  );
}

export function Card({
  title,
  action,
  children,
  className,
}: {
  title?: string;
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
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-gunmetal/60 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-serif text-xl text-gunmetal">{title}</h3>
          <button
            onClick={onClose}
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

export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    draft: "bg-gunmetal/10 text-gunmetal/70",
    active: "bg-blue-green/15 text-blue-green",
    archived: "bg-lion/15 text-lion",
    "not-started": "bg-gunmetal/10 text-gunmetal/70",
    "in-progress": "bg-blue-green/15 text-blue-green",
    done: "bg-green-700/15 text-green-800",
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? styles.draft}`}>
      {status.replace("-", " ")}
    </span>
  );
}
