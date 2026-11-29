import type { MonthSlice } from "@/lib/admin/calc";
import { COST_CATEGORY_COLORS, fmtCompact } from "@/lib/admin/calc";

/**
 * Payment timeline: stacked bars (installment + extra-cost categories per
 * month) with a cumulative-spend line overlay. Pure SVG — renders server-side.
 */
export function PaymentChart({ slices, height = 260 }: { slices: MonthSlice[]; height?: number }) {
  const W = 1000;
  const H = height;
  const padL = 52;
  const padR = 52;
  const padT = 16;
  const padB = 46;
  const iw = W - padL - padR;
  const ih = H - padT - padB;

  const maxBar = Math.max(1, ...slices.map((s) => s.total));
  const maxCum = Math.max(1, slices[slices.length - 1]?.cumulative ?? 1);
  const n = Math.max(1, slices.length);
  const slot = iw / n;
  const barW = Math.min(56, slot * 0.62);
  const x = (i: number) => padL + slot * i + slot / 2;
  const yBar = (v: number) => padT + ih - (v / maxBar) * ih;
  const yCum = (v: number) => padT + ih - (v / maxCum) * ih;

  const cumPath = slices
    .map((s, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${yCum(s.cumulative).toFixed(1)}`)
    .join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxBar * t));
  const cumTicks = [0, 0.5, 1].map((t) => Math.round(maxCum * t));

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px] w-full" role="img" aria-label="Payment timeline">
        {/* gridlines + left axis */}
        {yTicks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={yBar(t)} y2={yBar(t)} stroke="#e5e0d5" strokeWidth="1" />
            <text x={padL - 8} y={yBar(t) + 4} textAnchor="end" fontSize="11" fill="#8a8578">
              {fmtCompact(t)}
            </text>
          </g>
        ))}
        {/* right axis (cumulative) */}
        {cumTicks.map((t, i) => (
          <text key={i} x={W - padR + 8} y={yCum(t) + 4} textAnchor="start" fontSize="11" fill="#445464">
            {fmtCompact(t)}
          </text>
        ))}

        {slices.map((s, i) => {
          let acc = 0;
          return (
            <g key={s.month}>
              {s.installment > 0 && (
                <rect
                  x={x(i) - barW / 2}
                  y={yBar(s.installment)}
                  width={barW}
                  height={padT + ih - yBar(s.installment)}
                  rx="3"
                  fill="#445464"
                >
                  <title>{`${s.label} — installment ${fmtCompact(s.installment)}`}</title>
                </rect>
              )}
              {(() => {
                acc = s.installment;
                return s.extras.map((e, j) => {
                  const y0 = yBar(acc);
                  const y1 = yBar(acc + e.amount);
                  acc += e.amount;
                  return (
                    <rect
                      key={j}
                      x={x(i) - barW / 2}
                      y={y1}
                      width={barW}
                      height={Math.max(2, y0 - y1)}
                      rx="3"
                      fill={COST_CATEGORY_COLORS[e.category] ?? "#8a8a8a"}
                    >
                      <title>{`${s.label} — ${e.label} ${fmtCompact(e.amount)}`}</title>
                    </rect>
                  );
                });
              })()}
              {s.total > 0 && (
                <text
                  x={x(i)}
                  y={yBar(s.total) - 6}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#3b3b36"
                >
                  {fmtCompact(s.total)}
                </text>
              )}
              {slices.length <= 24 ? (
                <text
                  x={x(i)}
                  y={padT + ih + 16}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="#8a8578"
                  transform={`rotate(${n > 12 ? -38 : 0} ${x(i)} ${padT + ih + 16})`}
                >
                  {s.label}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* cumulative line */}
        <path d={cumPath} fill="none" stroke="#2f8f83" strokeWidth="2.5" />
        {slices.map((s, i) => (
          <circle key={i} cx={x(i)} cy={yCum(s.cumulative)} r="3.5" fill="#2f8f83">
            <title>{`${s.label} — paid to date ${fmtCompact(s.cumulative)}`}</title>
          </circle>
        ))}
        <text x={W - padR} y={padT - 4} textAnchor="end" fontSize="11" fill="#2f8f83" fontWeight="600">
          Cumulative →
        </text>
      </svg>
    </div>
  );
}
