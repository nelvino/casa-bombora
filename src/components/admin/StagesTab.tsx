"use client";

import { useRef, useState } from "react";
import { useDrag } from "@use-gesture/react";
import { AlertTriangle, Bell, GripVertical, Plus, Trash2 } from "lucide-react";
import type { Phase, PhaseStatus, Project } from "@/lib/admin/types";
import { monthLabel, parseLocalDate, phaseAlerts, phaseDepCycle, phaseEndMonth, shiftDependents, uid } from "@/lib/admin/calc";
import { gsap, useGSAP } from "@/lib/anim";
import { Gantt } from "./charts/Gantt";
import { Card, Field, Modal, inputCls } from "./ui";

const COLUMNS: { status: PhaseStatus; title: string }[] = [
  { status: "not-started", title: "Not started" },
  { status: "in-progress", title: "In progress" },
  { status: "done", title: "Done" },
];

export function StagesTab({
  project,
  update,
  readOnly = false,
}: {
  project: Project;
  update: (patch: Partial<Project>) => void;
  readOnly?: boolean;
}) {
  const [editing, setEditing] = useState<Phase | null>(null);
  const [dragOver, setDragOver] = useState<{
    id: string;
    col: PhaseStatus | null;
    index: number;
  } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const prevStatus = useRef<Record<string, PhaseStatus>>({});
  const alerts = phaseAlerts(project);

  function patchPhase(id: string, patch: Partial<Phase>) {
    const before = project.phases.find((p) => p.id === id);
    let phases = project.phases.map((p) => (p.id === id ? { ...p, ...patch } : p));
    // finish→start cascade: if this phase's end month moved, every phase
    // that depends on it (transitively) shifts by the same delta.
    if (before && (patch.startMonth !== undefined || patch.durationMonths !== undefined)) {
      const next = phases.find((p) => p.id === id);
      if (next) {
        const delta =
          next.startMonth + next.durationMonths - (before.startMonth + before.durationMonths);
        phases = shiftDependents(phases, id, delta);
      }
    }
    update({ phases });
  }

  // Pop-in animation for cards that just changed column
  useGSAP(
    () => {
      const changed = project.phases.filter(
        (p) => prevStatus.current[p.id] && prevStatus.current[p.id] !== p.status,
      );
      prevStatus.current = Object.fromEntries(project.phases.map((p) => [p.id, p.status]));
      if (changed.length)
        gsap.fromTo(
          changed.map((p) => `[data-card="${p.id}"]`).join(","),
          { scale: 0.9, opacity: 0, y: 8 },
          { scale: 1, opacity: 1, y: 0, duration: 0.3, ease: "back.out(1.7)", stagger: 0.05 },
        );
    },
    { scope: boardRef, dependencies: [project.phases] },
  );

  /**
   * Where a card would land: which column + insertion index among that
   * column's cards (excluding the dragged card itself).
   */
  function dropTarget(e: unknown, excludeId: string): { col: PhaseStatus | null; index: number } {
    const ev = e as {
      clientX?: number;
      clientY?: number;
      touches?: TouchList;
      changedTouches?: TouchList;
    };
    const t = ev.touches?.[0] ?? ev.changedTouches?.[0];
    const clientX = t?.clientX ?? ev.clientX;
    const clientY = t?.clientY ?? ev.clientY;
    if (clientX == null || clientY == null) return { col: null, index: -1 };
    const el = document.elementFromPoint(clientX, clientY);
    const colEl = el?.closest<HTMLElement>("[data-col]");
    if (!colEl) return { col: null, index: -1 };
    const col = colEl.dataset.col as PhaseStatus;
    const items = project.phases.filter((p) => p.status === col && p.id !== excludeId);
    const card = el?.closest<HTMLElement>("[data-card]");
    if (!card || card.dataset.card === excludeId) return { col, index: items.length };
    const rect = card.getBoundingClientRect();
    const before = clientY < rect.top + rect.height / 2;
    const i = items.findIndex((p) => p.id === card.dataset.card);
    return { col, index: i === -1 ? items.length : before ? i : i + 1 };
  }

  /** Drop: move to another column and/or reorder inside it. */
  function dropCard(id: string, target: { col: PhaseStatus | null; index: number }) {
    setDragOver(null);
    const ph = project.phases.find((p) => p.id === id);
    if (!ph || !target.col || target.index < 0) return;
    const rest = project.phases.filter((p) => p.id !== id);
    const next = { ...ph, status: target.col };
    const colItems = rest.filter((p) => p.status === target.col);
    if (target.index >= colItems.length) {
      const last = colItems[colItems.length - 1];
      rest.splice(last ? rest.indexOf(last) + 1 : rest.length, 0, next);
    } else {
      rest.splice(rest.indexOf(colItems[target.index]), 0, next);
    }
    update({ phases: rest });
  }

  function saveEditing() {
    if (!editing) return;
    patchPhase(editing.id, editing);
    setEditing(null);
  }

  function movePhase(id: string, dir: -1 | 1) {
    const order: PhaseStatus[] = ["not-started", "in-progress", "done"];
    const ph = project.phases.find((p) => p.id === id);
    if (!ph) return;
    const next = Math.min(2, Math.max(0, order.indexOf(ph.status) + dir));
    patchPhase(id, { status: order[next] });
  }

  return (
    <div className="space-y-5">
      {alerts.length > 0 && (
        <Card
          title={
            <span className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-lion" /> Deadlines
            </span>
          }
        >
          <ul className="space-y-1.5">
            {alerts.map((a) => (
              <li key={a.phase.id}>
                <button
                  onClick={() => setEditing(a.phase)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-gunmetal/5"
                >
                  <AlertTriangle
                    className={`h-3.5 w-3.5 shrink-0 ${
                      a.kind === "overdue" ? "text-red-500" : "text-amber-500"
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-gunmetal">
                    {a.phase.name}
                  </span>
                  <span
                    suppressHydrationWarning
                    className={`text-xs font-medium ${
                      a.kind === "overdue"
                        ? "text-red-600"
                        : a.kind === "today"
                          ? "text-amber-600"
                          : "text-gunmetal/60"
                    }`}
                  >
                    {a.kind === "overdue"
                      ? `${a.daysOverdue} day${a.daysOverdue === 1 ? "" : "s"} overdue`
                      : a.kind === "today"
                        ? "Due today"
                        : `Due in ${a.daysUntil} day${a.daysUntil === 1 ? "" : "s"}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card
        title="Stages board"
        action={
          <button
            onClick={() =>
              update({
                phases: [
                  ...project.phases,
                  {
                    id: uid(),
                    name: "New phase",
                    color: "#8a8a8a",
                    startMonth: project.buildMonths,
                    durationMonths: 1,
                    status: "not-started",
                    notes: "",
                  },
                ],
              })
            }
            className="flex items-center gap-1.5 rounded-lg border border-dashed border-gunmetal/20 px-3 py-1.5 text-xs font-medium text-gunmetal/60 hover:border-blue-green hover:text-blue-green"
          >
            <Plus className="h-3.5 w-3.5" /> Add phase
          </button>
        }
      >
        <div ref={boardRef} className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = project.phases.filter((p) => p.status === col.status);
            // map insertion index (excl. dragged card) → full-list position
            const dragIdx = items.findIndex((p) => p.id === dragOver?.id);
            const insertAt =
              dragOver?.col === col.status
                ? dragIdx === -1
                  ? dragOver.index
                  : dragOver.index + (dragOver.index >= dragIdx ? 1 : 0)
                : -1;
            return (
              <div
                key={col.status}
                data-col={col.status}
                className={`rounded-xl bg-alabaster/70 p-3 transition-all duration-200 ${
                  insertAt >= 0 ? "bg-blue-green/10 ring-2 ring-blue-green/40" : ""
                }`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gunmetal/60">
                    {col.title}
                  </p>
                  <span className="rounded-full bg-gunmetal/10 px-2 py-0.5 text-[11px] font-medium text-gunmetal/60">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((ph, r) => (
                    <div key={ph.id}>
                      {insertAt === r && (
                        <div className="mb-2 h-0.5 rounded-full bg-blue-green shadow-[0_0_6px_rgba(47,143,131,.6)]" />
                      )}
                      <StageCard
                        ph={ph}
                        startDate={project.startDate}
                        readOnly={readOnly}
                        ghost={dragOver?.id === ph.id}
                        onOpen={() => !readOnly && setEditing(ph)}
                        onMove={movePhase}
                        onDragOver={(t) => setDragOver({ id: ph.id, ...t })}
                        onDrop={(t) => dropCard(ph.id, t)}
                        dropTarget={(e) => dropTarget(e, ph.id)}
                      />
                    </div>
                  ))}
                  {insertAt === items.length && (
                    <div className="h-0.5 rounded-full bg-blue-green shadow-[0_0_6px_rgba(47,143,131,.6)]" />
                  )}
                  {items.length === 0 && (
                    <p className="px-1 py-6 text-center text-xs text-gunmetal/40">No phases here</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Timeline (Gantt)">
        <Gantt
          project={project}
          onPhaseClick={readOnly ? undefined : setEditing}
          onPhaseMove={
            readOnly
              ? undefined
              : (id, startMonth, durationMonths) =>
                  patchPhase(id, { startMonth, durationMonths })
          }
          onReorder={
            readOnly
              ? undefined
              : (from, to) => {
                  const arr = [...project.phases];
                  const [moved] = arr.splice(from, 1);
                  if (!moved) return;
                  arr.splice(to, 0, moved);
                  update({ phases: arr });
                }
          }
        />
      </Card>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.name ?? "Phase"}>
        {editing && (
          <div className="space-y-4">
            <Field label="Name">
              <input
                className={inputCls}
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={`Start month — ${monthLabel(project.startDate, editing.startMonth)}`}>
                <input
                  type="number"
                  min={0}
                  max={60}
                  className={inputCls}
                  value={editing.startMonth}
                  onChange={(e) =>
                    setEditing({ ...editing, startMonth: Math.max(0, Math.round(+e.target.value || 0)) })
                  }
                />
              </Field>
              <Field label="Duration (months)">
                <input
                  type="number"
                  min={1}
                  max={48}
                  className={inputCls}
                  value={editing.durationMonths}
                  onChange={(e) =>
                    setEditing({ ...editing, durationMonths: Math.max(1, Math.round(+e.target.value || 1)) })
                  }
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Field label="Status">
                <select
                  className={inputCls}
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as PhaseStatus })
                  }
                >
                  <option value="not-started">Not started</option>
                  <option value="in-progress">In progress</option>
                  <option value="done">Done</option>
                </select>
              </Field>
              <Field label="Deadline (optional)" className="sm:col-span-1">
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    className={inputCls}
                    value={editing.dueDate ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, dueDate: e.target.value || undefined })
                    }
                  />
                  {editing.dueDate && (
                    <button
                      onClick={() => setEditing({ ...editing, dueDate: undefined })}
                      className="shrink-0 text-xs text-gunmetal/40 hover:text-red-600"
                      title="Clear deadline"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </Field>
              <Field label="Colour">
                <input
                  type="color"
                  className="h-9 w-full cursor-pointer rounded-lg border border-gunmetal/15 bg-white p-1"
                  value={editing.color}
                  onChange={(e) => setEditing({ ...editing, color: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Depends on — finish → start">
              <select
                className={inputCls}
                value={editing.dependsOn ?? ""}
                onChange={(e) => {
                  const dep = e.target.value || undefined;
                  const pred = project.phases.find((p) => p.id === dep);
                  setEditing({
                    ...editing,
                    dependsOn: dep,
                    // snap to the predecessor's end — user can still add lag after
                    ...(dep && pred
                      ? { startMonth: pred.startMonth + pred.durationMonths }
                      : {}),
                  });
                }}
              >
                <option value="">None — scheduled manually</option>
                {project.phases
                  .filter(
                    (p) =>
                      p.id !== editing.id &&
                      !phaseDepCycle(project.phases, editing.id, p.id),
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
              {editing.dependsOn && (
                <p className="mt-1 text-[11px] text-gunmetal/50">
                  Follows the previous phase — shifts automatically when its end moves.
                </p>
              )}
            </Field>
            <Field label="Notes">
              <textarea
                rows={3}
                className={inputCls}
                value={editing.notes}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
              />
            </Field>
            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => {
                  update({
                    phases: project.phases
                      .filter((p) => p.id !== editing.id)
                      .map((p) =>
                        p.dependsOn === editing.id ? { ...p, dependsOn: undefined } : p,
                      ),
                  });
                  setEditing(null);
                }}
                className="flex items-center gap-1.5 text-sm text-red-600 hover:underline"
              >
                <Trash2 className="h-4 w-4" /> Delete phase
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-gunmetal/15 px-4 py-2 text-sm text-gunmetal/70 hover:bg-gunmetal/5"
                >
                  Cancel
                </button>
                <button
                  onClick={saveEditing}
                  className="rounded-lg bg-gunmetal px-4 py-2 text-sm font-medium text-alabaster hover:bg-gunmetal/90"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function dueBadge(ph: Phase): { label: string; cls: string } | null {
  if (!ph.dueDate) return null;
  const today = new Date();
  const a = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const due = parseLocalDate(ph.dueDate);
  const b = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
  const days = Math.round((b - a) / 86_400_000); // >0 = future
  if (ph.status === "done")
    return { label: "Done", cls: "bg-green-700/10 text-green-800" };
  if (days < 0)
    return {
      label: `${-days}d overdue`,
      cls: "bg-red-100 text-red-700",
    };
  if (days === 0) return { label: "Due today", cls: "bg-amber-100 text-amber-700" };
  if (days <= 14) return { label: `Due in ${days}d`, cls: "bg-amber-100/70 text-amber-700" };
  return { label: `Due ${due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`, cls: "bg-gunmetal/8 text-gunmetal/60" };
}

function StageCard({
  ph,
  startDate,
  readOnly = false,
  ghost,
  onOpen,
  onMove,
  onDragOver,
  onDrop,
  dropTarget,
}: {
  ph: Phase;
  startDate: string;
  readOnly?: boolean;
  ghost: boolean;
  onOpen: () => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onDragOver: (t: { col: PhaseStatus | null; index: number }) => void;
  onDrop: (t: { col: PhaseStatus | null; index: number }) => void;
  dropTarget: (e: unknown) => { col: PhaseStatus | null; index: number };
}) {
  const [mv, setMv] = useState<[number, number] | null>(null);
  const movedRef = useRef(false);

  const bind = useDrag(
    ({ movement: [mx, my], active, event, last }) => {
      if (active) {
        movedRef.current = true;
        setMv([mx, my]);
        onDragOver(dropTarget(event));
      } else if (last) {
        const t = dropTarget(event);
        setMv(null);
        onDrop(t);
        setTimeout(() => (movedRef.current = false), 50);
      }
    },
    { enabled: !readOnly, filterTaps: true, threshold: 4, pointer: { touch: true } },
  );

  const dragging = mv !== null;
  const due = dueBadge(ph);

  return (
    <div
      data-card={ph.id}
      {...bind()}
      onClick={() => {
        if (movedRef.current) return;
        onOpen();
      }}
      className={`group rounded-lg border bg-white p-3 ${
        ghost ? "invisible" : ""
      } ${
        dragging
          ? "z-50 cursor-grabbing border-blue-green/40 shadow-xl"
          : readOnly
            ? "border-gunmetal/10 shadow-sm"
            : "cursor-grab border-gunmetal/10 shadow-sm transition-shadow hover:shadow-md"
      }`}
      style={{
        position: "relative",
        transform: dragging ? `translate(${mv[0]}px, ${mv[1]}px) rotate(1.5deg)` : undefined,
        pointerEvents: dragging ? "none" : undefined,
        touchAction: "none",
        transition: dragging ? undefined : "box-shadow .18s ease",
      }}
    >
      <div className="flex items-start gap-2">
        <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-gunmetal/20" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: ph.color }}
            />
            <p className="truncate text-sm font-medium text-gunmetal">{ph.name}</p>
            {due && (
              <span
                suppressHydrationWarning
                className={`ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${due.cls}`}
              >
                {due.label}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-gunmetal/50">
            {monthLabel(startDate, ph.startMonth)} →{" "}
            {monthLabel(startDate, phaseEndMonth(ph) + 1)} · {ph.durationMonths} mo
          </p>
        </div>
      </div>
      <div
        className="mt-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => onMove(ph.id, -1)}
          disabled={ph.status === "not-started"}
          className="rounded border border-gunmetal/10 px-2 py-0.5 text-[11px] text-gunmetal/60 hover:border-blue-green disabled:opacity-30"
        >
          ← Back
        </button>
        <button
          onClick={() => onMove(ph.id, 1)}
          disabled={ph.status === "done"}
          className="rounded border border-gunmetal/10 px-2 py-0.5 text-[11px] text-gunmetal/60 hover:border-blue-green disabled:opacity-30"
        >
          Advance →
        </button>
      </div>
    </div>
  );
}
