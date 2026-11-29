"use client";

import { useState } from "react";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import type { Phase, PhaseStatus, Project } from "@/lib/admin/types";
import { monthLabel, phaseEndMonth, uid } from "@/lib/admin/calc";
import { Gantt } from "./charts/Gantt";
import { Card, Field, Modal, StatusPill, inputCls } from "./ui";

const COLUMNS: { status: PhaseStatus; title: string }[] = [
  { status: "not-started", title: "Not started" },
  { status: "in-progress", title: "In progress" },
  { status: "done", title: "Done" },
];

export function StagesTab({
  project,
  update,
}: {
  project: Project;
  update: (patch: Partial<Project>) => void;
}) {
  const [editing, setEditing] = useState<Phase | null>(null);

  function patchPhase(id: string, patch: Partial<Phase>) {
    update({ phases: project.phases.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = project.phases.filter((p) => p.status === col.status);
            return (
              <div key={col.status} className="rounded-xl bg-alabaster/70 p-3">
                <div className="mb-3 flex items-center justify-between px-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gunmetal/60">
                    {col.title}
                  </p>
                  <span className="rounded-full bg-gunmetal/10 px-2 py-0.5 text-[11px] font-medium text-gunmetal/60">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((ph) => (
                    <div
                      key={ph.id}
                      onClick={() => setEditing(ph)}
                      className="group cursor-pointer rounded-lg border border-gunmetal/10 bg-white p-3 shadow-sm transition-shadow hover:shadow-md"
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
                          </div>
                          <p className="mt-1 text-xs text-gunmetal/50">
                            {monthLabel(project.startDate, ph.startMonth)} →{" "}
                            {monthLabel(project.startDate, phaseEndMonth(ph) + 1)} ·{" "}
                            {ph.durationMonths} mo
                          </p>
                        </div>
                      </div>
                      <div
                        className="mt-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => movePhase(ph.id, -1)}
                          disabled={ph.status === "not-started"}
                          className="rounded border border-gunmetal/10 px-2 py-0.5 text-[11px] text-gunmetal/60 hover:border-blue-green disabled:opacity-30"
                        >
                          ← Back
                        </button>
                        <button
                          onClick={() => movePhase(ph.id, 1)}
                          disabled={ph.status === "done"}
                          className="rounded border border-gunmetal/10 px-2 py-0.5 text-[11px] text-gunmetal/60 hover:border-blue-green disabled:opacity-30"
                        >
                          Advance →
                        </button>
                      </div>
                    </div>
                  ))}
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
        <Gantt project={project} onPhaseClick={setEditing} />
      </Card>

      <Modal open={!!editing} onClose={saveEditing} title={editing?.name ?? "Phase"}>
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
                    setEditing({ ...editing, startMonth: Math.max(0, +e.target.value || 0) })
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
                    setEditing({ ...editing, durationMonths: Math.max(1, +e.target.value || 1) })
                  }
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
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
              <Field label="Colour">
                <input
                  type="color"
                  className="h-9 w-full cursor-pointer rounded-lg border border-gunmetal/15 bg-white p-1"
                  value={editing.color}
                  onChange={(e) => setEditing({ ...editing, color: e.target.value })}
                />
              </Field>
            </div>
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
                  update({ phases: project.phases.filter((p) => p.id !== editing.id) });
                  setEditing(null);
                }}
                className="flex items-center gap-1.5 text-sm text-red-600 hover:underline"
              >
                <Trash2 className="h-4 w-4" /> Delete phase
              </button>
              <button
                onClick={saveEditing}
                className="rounded-lg bg-gunmetal px-4 py-2 text-sm font-medium text-alabaster hover:bg-gunmetal/90"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
