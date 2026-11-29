"use client";

import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useDrag } from "@use-gesture/react";
import type { Phase, Project } from "@/lib/admin/types";
import { monthLabel } from "@/lib/admin/calc";
import { gsap, useGSAP } from "@/lib/anim";

const STATUS_LABEL: Record<string, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  done: "Done",
};

const EASE = "cubic-bezier(.22,1,.36,1)";

interface DragPreview {
  id: string;
  start: number;
  dur: number;
}

/**
 * Phase Gantt — one row per phase, bars spanning start→end month.
 * In the admin editor (`onPhaseMove` provided) bars can be dragged to
 * reschedule and resized from their right edge; click opens the detail modal.
 */
export function Gantt({
  project,
  onPhaseClick,
  onPhaseMove,
}: {
  project: Project;
  onPhaseClick?: (phase: Phase) => void;
  onPhaseMove?: (id: string, startMonth: number, durationMonths: number) => void;
}) {
  const phases = project.phases;
  const totalMonths = Math.max(
    project.buildMonths,
    ...phases.map((p) => p.startMonth + p.durationMonths),
    1,
  );
  const rowH = 44;
  const labelW = 168;
  const padT = 30;
  const padB = 26;
  const W = 1000;
  const iw = W - labelW - 24;
  const H = padT + padB + phases.length * rowH;
  const x = (m: number) => labelW + (m / totalMonths) * iw;
  const w = (m: number) => (m / totalMonths) * iw;

  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<DragPreview | null>(null);
  const dragRef = useRef<DragPreview | null>(null);
  dragRef.current = drag;

  useGSAP(
    () => {
      gsap.from("[data-gbar]", {
        scaleX: 0,
        transformOrigin: "0% 50%",
        duration: 0.55,
        ease: "power3.out",
        stagger: 0.07,
      });
      gsap.from("[data-gname]", {
        opacity: 0,
        x: -10,
        duration: 0.4,
        ease: "power2.out",
        stagger: 0.07,
      });
      gsap.from("[data-grange]", { opacity: 0, duration: 0.5, stagger: 0.07, delay: 0.2 });
    },
    { scope: svgRef, dependencies: [phases.length, totalMonths] },
  );

  /** screen px per month — the SVG scales with its container */
  function pxPerMonth() {
    const renderedW = svgRef.current?.getBoundingClientRect().width ?? W;
    return (iw / totalMonths) * (renderedW / W);
  }

  function commit() {
    const d = dragRef.current;
    setDrag(null);
    if (!d || !onPhaseMove) return;
    const ph = phases.find((p) => p.id === d.id);
    if (ph && (d.start !== ph.startMonth || d.dur !== ph.durationMonths))
      onPhaseMove(d.id, d.start, d.dur);
  }

  return (
    <div className="w-full overflow-x-auto">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="min-w-[640px] w-full"
        role="img"
        aria-label="Project phases timeline"
      >
        {/* month ticks */}
        {Array.from({ length: totalMonths + 1 }, (_, m) => (
          <g key={m}>
            <line x1={x(m)} x2={x(m)} y1={padT - 6} y2={H - padB + 6} stroke="#eee9dd" strokeWidth="1" />
            {totalMonths <= 18 || m % 2 === 0 ? (
              <text x={x(m) + 3} y={padT - 10} fontSize="10.5" fill="#8a8578">
                {monthLabel(project.startDate, m)}
              </text>
            ) : null}
          </g>
        ))}

        {phases.map((ph, i) => {
          const d = drag?.id === ph.id ? drag : null;
          return (
            <PhaseBar
              key={ph.id}
              ph={ph}
              y={padT + i * rowH + rowH / 2}
              start={d?.start ?? ph.startMonth}
              dur={d?.dur ?? ph.durationMonths}
              dragging={!!d}
              editable={!!onPhaseMove}
              startDate={project.startDate}
              totalMonths={totalMonths}
              x={x}
              w={w}
              pxPerMonth={pxPerMonth}
              onPreview={(start, dur) => setDrag({ id: ph.id, start, dur })}
              onCommit={commit}
              onTap={() => onPhaseClick?.(ph)}
            />
          );
        })}
      </svg>
      {onPhaseMove && (
        <p className="mt-1 px-1 text-[11px] text-gunmetal/40">
          Drag a bar to reschedule · drag its right edge to resize · click for details
        </p>
      )}
    </div>
  );
}

function PhaseBar({
  ph,
  y,
  start,
  dur,
  dragging,
  editable,
  startDate,
  totalMonths,
  x,
  w,
  pxPerMonth,
  onPreview,
  onCommit,
  onTap,
}: {
  ph: Phase;
  y: number;
  start: number;
  dur: number;
  dragging: boolean;
  editable: boolean;
  startDate: string;
  totalMonths: number;
  x: (m: number) => number;
  w: (m: number) => number;
  pxPerMonth: () => number;
  onPreview: (start: number, dur: number) => void;
  onCommit: () => void;
  onTap: () => void;
}) {
  const bh = 22;
  const movedRef = useRef(false);

  const bindMove = useDrag(
    ({ movement: [mx], last }) => {
      if (last) {
        onCommit();
        setTimeout(() => (movedRef.current = false), 50);
        return;
      }
      movedRef.current = true;
      const dm = Math.round(mx / pxPerMonth());
      onPreview(Math.max(0, Math.min(totalMonths - dur, ph.startMonth + dm)), ph.durationMonths);
    },
    { enabled: editable, filterTaps: true, threshold: 3, pointer: { touch: true } },
  );

  const bindResize = useDrag(
    ({ movement: [mx], last, event }) => {
      event.stopPropagation();
      if (last) {
        onCommit();
        setTimeout(() => (movedRef.current = false), 50);
        return;
      }
      movedRef.current = true;
      const dm = Math.round(mx / pxPerMonth());
      onPreview(ph.startMonth, Math.max(1, Math.min(totalMonths - start, ph.durationMonths + dm)));
    },
    { enabled: editable, filterTaps: true, threshold: 3, pointer: { touch: true } },
  );

  const geomStyle = {
    x: `${x(start)}px`,
    width: `${Math.max(10, w(dur))}px`,
    ...(dragging ? {} : { transition: `x .35s ${EASE}, width .35s ${EASE}` }),
  } as CSSProperties;

  return (
    <g>
      <text data-gname x={0} y={y + 4} fontSize="12.5" fill="#3b3b36" fontWeight="500">
        {ph.name}
      </text>
      <rect
        data-gbar
        x={x(start)}
        y={y - bh / 2}
        width={Math.max(10, w(dur))}
        height={bh}
        rx="11"
        fill={ph.color}
        opacity={ph.status === "done" ? 0.45 : ph.status === "in-progress" ? 1 : 0.75}
        style={{
          ...geomStyle,
          touchAction: "none",
          filter: dragging ? "drop-shadow(0 3px 6px rgba(0,0,0,.3))" : undefined,
        }}
        className={editable ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-pointer"}
        onClick={() => {
          if (movedRef.current) return;
          onTap();
        }}
        {...bindMove()}
      >
        <title>{`${ph.name} — ${STATUS_LABEL[ph.status]}`}</title>
      </rect>
      <text
        x={x(start) + 12}
        y={y + 4}
        fontSize="11"
        fill="#fff"
        fontWeight="600"
        className="pointer-events-none select-none"
      >
        {STATUS_LABEL[ph.status]}
      </text>
      {editable && (
        <rect
          x={x(start) + Math.max(10, w(dur)) - 7}
          y={y - bh / 2}
          width={12}
          height={bh}
          fill="transparent"
          className="cursor-ew-resize"
          style={{ touchAction: "none" }}
          {...bindResize()}
        />
      )}
      <text
        data-grange
        x={x(start) + Math.max(10, w(dur)) + 8}
        y={y + 4}
        fontSize="10.5"
        fill="#8a8578"
        className="pointer-events-none select-none"
      >
        {monthLabel(startDate, start)} → {monthLabel(startDate, start + dur)}
      </text>
    </g>
  );
}
