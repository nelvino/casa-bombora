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
const ROW_H = 44;
/** hard ceiling for drag/resize — matches the phase modal's month inputs */
const MAX_MONTHS = 60;

interface DragPreview {
  id: string;
  start: number;
  dur: number;
}

/**
 * Phase Gantt — one row per phase, bars spanning start→end month.
 * In the admin editor (`onPhaseMove` provided) bars can be dragged to
 * reschedule and resized from their right edge; click opens the detail modal.
 * `onReorder` enables vertical row reordering (drag the phase-name area).
 * Phases with `dependsOn` draw finish→start connector lines.
 */
export function Gantt({
  project,
  onPhaseClick,
  onPhaseMove,
  onReorder,
}: {
  project: Project;
  onPhaseClick?: (phase: Phase) => void;
  onPhaseMove?: (id: string, startMonth: number, durationMonths: number) => void;
  /** move the phase at index `from` to index `to` in project.phases */
  onReorder?: (from: number, to: number) => void;
}) {
  const phases = project.phases;
  const totalMonths = Math.max(
    project.buildMonths,
    ...phases.map((p) => p.startMonth + p.durationMonths),
    1,
  );
  const labelW = 168;
  const padT = 30;
  const padB = 26;
  const W = 1000;
  const iw = W - labelW - 24;
  const H = padT + padB + phases.length * ROW_H;
  const x = (m: number) => labelW + (m / totalMonths) * iw;
  const w = (m: number) => (m / totalMonths) * iw;

  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<DragPreview | null>(null);
  const dragRef = useRef<DragPreview | null>(null);
  const [rowDrag, setRowDrag] = useState<{ idx: number; target: number } | null>(null);
  const rowDragRef = useRef<{ idx: number; target: number } | null>(null);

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
    { scope: svgRef, dependencies: [phases.length] },
  );

  /** screen px per month — the SVG scales with its container */
  function pxPerMonth() {
    const renderedW = svgRef.current?.getBoundingClientRect().width ?? W;
    return (iw / totalMonths) * (renderedW / W);
  }

  /** screen px per row */
  function pxPerRow() {
    const renderedW = svgRef.current?.getBoundingClientRect().width ?? W;
    return ROW_H * (renderedW / W);
  }

  function commit() {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d || !onPhaseMove) return;
    const ph = phases.find((p) => p.id === d.id);
    if (ph && (d.start !== ph.startMonth || d.dur !== ph.durationMonths))
      onPhaseMove(d.id, d.start, d.dur);
  }

  function commitRow() {
    const d = rowDragRef.current;
    rowDragRef.current = null;
    setRowDrag(null);
    if (d && onReorder && d.target !== d.idx) onReorder(d.idx, d.target);
  }

  /** bar geometry honoring an in-progress drag preview — also used so
   *  dependency connectors track the bar being moved live. */
  const geom = (ph: Phase) =>
    drag?.id === ph.id
      ? { start: drag.start, dur: drag.dur }
      : { start: ph.startMonth, dur: ph.durationMonths };
  const rowY = (i: number) => padT + i * ROW_H + ROW_H / 2;
  const idxOf = (id: string) => phases.findIndex((p) => p.id === id);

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

        {/* dependency connectors — finish → start elbows, drawn under bars */}
        {phases.map((ph, i) => {
          if (!ph.dependsOn) return null;
          const pi = idxOf(ph.dependsOn);
          if (pi === -1) return null;
          const pred = phases[pi];
          const pg = geom(pred);
          const dg = geom(ph);
          const x1 = x(pg.start + pg.dur);
          const y1 = rowY(pi);
          const x2 = x(dg.start);
          const y2 = rowY(i);
          // normal case elbows right→down→right; when the dependent starts
          // at/before the predecessor's end, route down→left→down instead
          const back = x2 <= x1;
          const midX = x1 + Math.max(10, (x2 - x1) / 2);
          const midY = (y1 + y2) / 2;
          return (
            <g key={`dep-${ph.id}`} data-dep>
              <path
                d={back ? `M${x1},${y1} V${midY} H${x2} V${y2}` : `M${x1},${y1} H${midX} V${y2} H${x2}`}
                fill="none"
                stroke="#5a564c"
                strokeWidth="1.4"
                opacity="0.45"
              />
              <path
                d={`M${x2},${y2} l-6,-3.4 v6.8 z`}
                fill="#5a564c"
                opacity="0.55"
              />
            </g>
          );
        })}

        {/* row-reorder insertion indicator */}
        {rowDrag && (
          <g pointerEvents="none">
            <line
              x1={0}
              x2={W}
              y1={padT + rowDrag.target * ROW_H + (rowDrag.target > rowDrag.idx ? ROW_H : 0)}
              y2={padT + rowDrag.target * ROW_H + (rowDrag.target > rowDrag.idx ? ROW_H : 0)}
              stroke="#2f8f83"
              strokeWidth="2"
              opacity="0.7"
            />
          </g>
        )}

        {phases.map((ph, i) => {
          const d = drag?.id === ph.id ? drag : null;
          return (
            <PhaseBar
              key={ph.id}
              ph={ph}
              y={padT + i * ROW_H + ROW_H / 2}
              start={d?.start ?? ph.startMonth}
              dur={d?.dur ?? ph.durationMonths}
              dragging={!!d}
              rowGhost={rowDrag?.idx === i}
              editable={!!onPhaseMove}
              startDate={project.startDate}
              x={x}
              w={w}
              pxPerMonth={pxPerMonth}
              pxPerRow={pxPerRow}
              onPreview={(start, dur) => {
                const d = { id: ph.id, start, dur };
                dragRef.current = d;
                setDrag(d);
              }}
              onCommit={commit}
              onTap={() => onPhaseClick?.(ph)}
              rowIndex={i}
              maxRow={phases.length - 1}
              onRowPreview={
                onReorder
                  ? (target) => {
                      // no indicator/ghost while hovering the row's own slot
                      const d = target === i ? null : { idx: i, target };
                      rowDragRef.current = d;
                      setRowDrag(d);
                    }
                  : undefined
              }
              onRowCommit={commitRow}
            />
          );
        })}
      </svg>
      {onPhaseMove && (
        <p className="mt-1 px-1 text-[11px] text-gunmetal/40">
          Drag a bar to reschedule · right edge to resize · row label to reorder · click for details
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
  rowGhost,
  editable,
  startDate,
  x,
  w,
  pxPerMonth,
  pxPerRow,
  onPreview,
  onCommit,
  onTap,
  rowIndex,
  maxRow,
  onRowPreview,
  onRowCommit,
}: {
  ph: Phase;
  y: number;
  start: number;
  dur: number;
  dragging: boolean;
  rowGhost: boolean;
  editable: boolean;
  startDate: string;
  x: (m: number) => number;
  w: (m: number) => number;
  pxPerMonth: () => number;
  pxPerRow: () => number;
  onPreview: (start: number, dur: number) => void;
  onCommit: () => void;
  onTap: () => void;
  rowIndex: number;
  maxRow: number;
  onRowPreview?: (target: number) => void;
  onRowCommit: () => void;
}) {
  const bh = 22;
  const movedRef = useRef(false);
  const rowMovedRef = useRef(false);

  const bindMove = useDrag(
    ({ movement: [mx], last }) => {
      movedRef.current = true;
      const dm = Math.round(mx / pxPerMonth());
      onPreview(
        Math.max(0, Math.min(MAX_MONTHS - dur, ph.startMonth + dm)),
        ph.durationMonths,
      );
      if (last) {
        onCommit();
        setTimeout(() => (movedRef.current = false), 50);
      }
    },
    { enabled: editable, filterTaps: true, threshold: 3, pointer: { touch: true } },
  );

  const bindResize = useDrag(
    ({ movement: [mx], last }) => {
      movedRef.current = true;
      const dm = Math.round(mx / pxPerMonth());
      onPreview(
        ph.startMonth,
        Math.max(1, Math.min(MAX_MONTHS - start, ph.durationMonths + dm)),
      );
      if (last) {
        onCommit();
        setTimeout(() => (movedRef.current = false), 50);
      }
    },
    { enabled: editable, filterTaps: true, threshold: 3, pointer: { touch: true } },
  );

  // vertical row reorder — dragged on the phase-name label area
  const bindRow = useDrag(
    ({ movement: [, my], last }) => {
      rowMovedRef.current = true;
      const rows = Math.round(my / pxPerRow());
      onRowPreview?.(Math.max(0, Math.min(maxRow, rowIndex + rows)));
      if (last) {
        onRowCommit();
        setTimeout(() => (rowMovedRef.current = false), 50);
      }
    },
    { enabled: editable && !!onRowPreview, filterTaps: true, threshold: 4, pointer: { touch: true } },
  );

  const geomStyle = {
    x: `${x(start)}px`,
    width: `${Math.max(10, w(dur))}px`,
    ...(dragging ? {} : { transition: `x .35s ${EASE}, width .35s ${EASE}` }),
  } as CSSProperties;

  return (
    <g opacity={rowGhost ? 0.35 : 1} style={{ transition: "opacity .15s" }}>
      <rect
        x={0}
        y={y - ROW_H / 2}
        width={160}
        height={ROW_H}
        fill="transparent"
        className={editable && onRowPreview ? "cursor-grab active:cursor-grabbing" : undefined}
        style={{ touchAction: "pan-x" }}
        onClick={() => {
          if (rowMovedRef.current) return;
          onTap();
        }}
        {...bindRow()}
      >
        <title>
          {editable && onRowPreview ? "Drag to reorder rows · click for details" : ph.name}
        </title>
      </rect>
      {onRowPreview && (
        <g fill="#b3ab98" className="pointer-events-none">
          {[0, 5, 10].map((dy) => (
            <g key={dy}>
              <circle cx={4} cy={y - 5 + dy} r={1.3} />
              <circle cx={9} cy={y - 5 + dy} r={1.3} />
            </g>
          ))}
        </g>
      )}
      <text data-gname x={onRowPreview ? 16 : 0} y={y + 4} fontSize="12.5" fill="#3b3b36" fontWeight="500" className="pointer-events-none select-none">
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
