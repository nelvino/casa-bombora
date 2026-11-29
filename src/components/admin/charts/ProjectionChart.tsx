import type { MonthlyProjection } from "@/lib/admin/calc";
import { fmtCompact } from "@/lib/admin/calc";

/**
 * Combined performance chart — one graph, three series:
 *   Rental Revenue  (bars, left $ axis)
 *   ADR             (line, left $ axis)
 *   Occupancy       (line, right % axis)
 */
export function ProjectionChart({ data, height = 260 }: { data: MonthlyProjection[]; height?: number }) {
  const W = 1000;
  const H = height;
  const padL = 52;
  const padR = 52;
  const padT = 28;
  const padB = 40;
  const iw = W - padL - padR;
  const ih = H - padT - padB;

  const maxMoney = Math.max(1, ...data.map((d) => Math.max(d.revenue, d.adr * 30)));
  const n = Math.max(1, data.length);
  const slot = iw / n;
  const x = (i: number) => padL + slot * i + slot / 2;
  const yMoney = (v: number) => padT + ih - (v / maxMoney) * ih;
  const yOcc = (v: number) => padT + ih - (v / 100) * ih;

  const line = (vals: number[], yFn: (v: number) => number) =>
    vals.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${yFn(v).toFixed(1)}`).join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxMoney * t));

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px] w-full" role="img" aria-label="Revenue projections">
        {yTicks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={yMoney(t)} y2={yMoney(t)} stroke="#e5e0d5" strokeWidth="1" />
            <text x={padL - 8} y={yMoney(t) + 4} textAnchor="end" fontSize="11" fill="#8a8578">
              {fmtCompact(t)}
            </text>
          </g>
        ))}
        {[0, 50, 100].map((t) => (
          <text key={t} x={W - padR + 8} y={yOcc(t) + 4} fontSize="11" fill="#b08a4f">
            {t}%
          </text>
        ))}

        {/* revenue bars */}
        {data.map((d, i) => {
          const bw = Math.min(48, slot * 0.55);
          return (
            <rect
              key={i}
              x={x(i) - bw / 2}
              y={yMoney(d.revenue)}
              width={bw}
              height={padT + ih - yMoney(d.revenue)}
              rx="4"
              fill="#8db8d9"
              opacity="0.8"
            >
              <title>{`${d.month} — revenue ${fmtCompact(d.revenue)}`}</title>
            </rect>
          );
        })}

        {/* ADR line (scaled to monthly equivalent for visual fit) */}
        <path
          d={line(data.map((d) => d.adr * 30), yMoney)}
          fill="none"
          stroke="#445464"
          strokeWidth="2.5"
        />
        {/* occupancy line */}
        <path
          d={line(data.map((d) => d.occupancyPct), yOcc)}
          fill="none"
          stroke="#b08a4f"
          strokeWidth="2.5"
          strokeDasharray="1 0"
        />
        {data.map((d, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={yMoney(d.adr * 30)} r="3.5" fill="#445464">
              <title>{`${d.month} — ADR ${fmtCompact(d.adr)}`}</title>
            </circle>
            <circle cx={x(i)} cy={yOcc(d.occupancyPct)} r="3.5" fill="#b08a4f">
              <title>{`${d.month} — occupancy ${d.occupancyPct.toFixed(0)}%`}</title>
            </circle>
            <text x={x(i)} y={padT + ih + 18} textAnchor="middle" fontSize="11" fill="#8a8578">
              {d.month}
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 px-1 text-xs text-gunmetal/70">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-[#8db8d9]" /> Rental revenue
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-[#445464]" /> ADR (×30 nights)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-[#b08a4f]" /> Occupancy % (right axis)
        </span>
      </div>
    </div>
  );
}
