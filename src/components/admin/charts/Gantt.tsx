import type { Phase, Project } from "@/lib/admin/types";
import { monthLabel, phaseEndMonth } from "@/lib/admin/calc";

/**
 * Phase Gantt — one row per phase, bars spanning start→end month.
 * Pure SVG; `onPhaseClick` is only wired up in the admin editor.
 */
export function Gantt({
  project,
  onPhaseClick,
}: {
  project: Project;
  onPhaseClick?: (phase: Phase) => void;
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

  const statusLabel: Record<string, string> = {
    "not-started": "Not started",
    "in-progress": "In progress",
    done: "Done",
  };

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px] w-full" role="img" aria-label="Project phases timeline">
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
          const y = padT + i * rowH + rowH / 2;
          const bh = 22;
          return (
            <g key={ph.id}>
              <text x={0} y={y + 4} fontSize="12.5" fill="#3b3b36" fontWeight="500">
                {ph.name}
              </text>
              <rect
                x={x(ph.startMonth)}
                y={y - bh / 2}
                width={Math.max(10, w(ph.durationMonths))}
                height={bh}
                rx="11"
                fill={ph.color}
                opacity={ph.status === "done" ? 0.45 : ph.status === "in-progress" ? 1 : 0.75}
                className={onPhaseClick ? "cursor-pointer" : undefined}
                onClick={onPhaseClick ? () => onPhaseClick(ph) : undefined}
              >
                <title>{`${ph.name} — ${statusLabel[ph.status]}`}</title>
              </rect>
              <text
                x={x(ph.startMonth) + 12}
                y={y + 4}
                fontSize="11"
                fill="#fff"
                fontWeight="600"
                className={onPhaseClick ? "pointer-events-none" : undefined}
              >
                {statusLabel[ph.status]}
              </text>
              <text x={x(phaseEndMonth(ph)) + w(1) + 8 > x(ph.startMonth) + w(ph.durationMonths) + 8 ? x(ph.startMonth) + w(ph.durationMonths) + 8 : x(phaseEndMonth(ph)) + w(1) + 8} y={y + 4} fontSize="10.5" fill="#8a8578">
                {monthLabel(project.startDate, ph.startMonth)} → {monthLabel(project.startDate, phaseEndMonth(ph) + 1)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
