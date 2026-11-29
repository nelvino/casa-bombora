"use client";

export interface TipRow {
  label: string;
  value: string;
  color?: string;
}

/**
 * SVG tooltip for the admin charts — a floating card anchored above a
 * hovered column, flipping to stay inside the plot bounds. Fade+rise via
 * CSS transition on the wrapper <g>.
 */
export function HoverTip({
  x,
  anchorY,
  title,
  rows,
  minX,
  maxX,
}: {
  x: number;
  /** y to float above — typically the top of the hovered bar */
  anchorY: number;
  title: string;
  rows: TipRow[];
  minX: number;
  maxX: number;
}) {
  const w = 168;
  const lineH = 15;
  const h = 24 + rows.length * lineH;
  const tx = Math.max(minX, Math.min(x - w / 2, maxX - w));
  const ty = Math.max(2, anchorY - h - 8);

  return (
    <g
      pointerEvents="none"
      style={{ transition: "opacity .15s ease-out, transform .15s ease-out" }}
    >
      <rect
        x={tx}
        y={ty}
        width={w}
        height={h}
        rx={7}
        fill="#ffffff"
        stroke="#e5e0d5"
        style={{ filter: "drop-shadow(0 2px 6px rgb(29 38 50 / 0.12))" }}
      />
      <text x={tx + 10} y={ty + 16} fontSize={11} fontWeight={600} fill="#1d2632">
        {title}
      </text>
      {rows.map((r, i) => (
        <g key={i}>
          <circle cx={tx + 13} cy={ty + 27 + i * lineH} r={3} fill={r.color ?? "#8a8578"} />
          <text x={tx + 21} y={ty + 31 + i * lineH} fontSize={10} fill="#55534a">
            {r.label}
          </text>
          <text
            x={tx + w - 10}
            y={ty + 31 + i * lineH}
            fontSize={10}
            textAnchor="end"
            fontWeight={600}
            fill="#1d2632"
          >
            {r.value}
          </text>
        </g>
      ))}
    </g>
  );
}
