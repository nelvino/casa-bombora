"use client";

import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { MonthlyProjection } from "@/lib/admin/calc";
import { DEFAULT_CURRENCY, fmtCompact, fmtMoney } from "@/lib/admin/calc";
import { gsap, useGSAP } from "@/lib/anim";
import { HoverTip } from "./HoverTip";

const EASE = "cubic-bezier(.22,1,.36,1)";
const morph = (props: Record<string, number>): CSSProperties =>
  ({
    ...Object.fromEntries(Object.entries(props).map(([k, v]) => [k, `${v}px`])),
    transition: `${Object.keys(props)
      .map((k) => `${k} .4s ${EASE}`)
      .join(", ")}`,
  }) as CSSProperties;

/**
 * Combined performance chart — one graph, three series:
 *   Rental Revenue  (bars, left $ axis)
 *   ADR             (line, left $ axis)
 *   Occupancy       (line, right % axis)
 */
export function ProjectionChart({
  data,
  height = 260,
  currency = DEFAULT_CURRENCY,
}: {
  data: MonthlyProjection[];
  height?: number;
  currency?: string;
}) {
  const fm = (n: number) => fmtMoney(n, currency);
  const fc = (n: number) => fmtCompact(n, currency);
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from("[data-bar]", {
        scaleY: 0,
        transformOrigin: "50% 100%",
        duration: 0.55,
        stagger: 0.04,
      });
      ref.current?.querySelectorAll<SVGPathElement>("[data-line]").forEach((path, idx) => {
        const len = path.getTotalLength();
        tl.fromTo(
          path,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: 0.9, ease: "power2.inOut" },
          0.4 + idx * 0.15,
        );
      });
      tl.from(
        "[data-dot]",
        { scale: 0, transformOrigin: "50% 50%", duration: 0.35, ease: "back.out(2.2)", stagger: 0.025 },
        0.7,
      );
    },
    { scope: ref, dependencies: [data.length] },
  );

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
    <div ref={ref} className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px] w-full" role="img" aria-label="Revenue projections">
        {yTicks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={yMoney(t)} y2={yMoney(t)} stroke="#e5e0d5" strokeWidth="1" />
            <text x={padL - 8} y={yMoney(t) + 4} textAnchor="end" fontSize="11" fill="#8a8578">
              {fc(t)}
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
              data-bar
              x={x(i) - bw / 2}
              y={yMoney(d.revenue)}
              width={bw}
              height={padT + ih - yMoney(d.revenue)}
              rx="4"
              fill="#8db8d9"
              opacity="0.8"
              style={morph({ y: yMoney(d.revenue), height: padT + ih - yMoney(d.revenue) })}
            >
              <title>{`${d.month} — revenue ${fc(d.revenue)}`}</title>
            </rect>
          );
        })}

        {/* ADR line (scaled to monthly equivalent for visual fit) */}
        <path
          data-line
          d={line(data.map((d) => d.adr * 30), yMoney)}
          fill="none"
          stroke="#445464"
          strokeWidth="2.5"
        />
        {/* occupancy line */}
        <path
          data-line
          d={line(data.map((d) => d.occupancyPct), yOcc)}
          fill="none"
          stroke="#b08a4f"
          strokeWidth="2.5"
          strokeDasharray="1 0"
        />
        {data.map((d, i) => (
          <g key={i}>
            <circle
              data-dot
              cx={x(i)}
              cy={yMoney(d.adr * 30)}
              r="3.5"
              fill="#445464"
              style={morph({ cx: x(i), cy: yMoney(d.adr * 30) })}
            >
              <title>{`${d.month} — ADR ${fc(d.adr)}`}</title>
            </circle>
            <circle
              data-dot
              cx={x(i)}
              cy={yOcc(d.occupancyPct)}
              r="3.5"
              fill="#b08a4f"
              style={morph({ cx: x(i), cy: yOcc(d.occupancyPct) })}
            >
              <title>{`${d.month} — occupancy ${d.occupancyPct.toFixed(0)}%`}</title>
            </circle>
            <text x={x(i)} y={padT + ih + 18} textAnchor="middle" fontSize="11" fill="#8a8578">
              {d.month}
            </text>
          </g>
        ))}

        {/* hover overlay — one invisible slot per column */}
        {data.map((_, i) => (
          <rect
            key={i}
            x={padL + slot * i}
            y={padT}
            width={slot}
            height={ih}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          />
        ))}

        {/* hover guide + tooltip */}
        {hover != null && data[hover] && (
          <g pointerEvents="none">
            <rect
              x={padL + slot * hover}
              y={padT}
              width={slot}
              height={ih}
              fill="#1d2632"
              opacity="0.05"
              rx="4"
            />
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={padT}
              y2={padT + ih}
              stroke="#445464"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.4"
            />
            <HoverTip
              x={x(hover)}
              anchorY={yMoney(data[hover].revenue)}
              title={data[hover].month}
              rows={[
                { label: "Gross revenue", value: fm(data[hover].gross), color: "#8db8d9" },
                { label: "Owner net", value: fm(data[hover].net), color: "#2f8f83" },
                { label: "ADR", value: fm(data[hover].adr), color: "#445464" },
                {
                  label: "Occupancy",
                  value: `${data[hover].occupancyPct.toFixed(0)}%`,
                  color: "#b08a4f",
                },
                { label: "Nights", value: data[hover].nights.toFixed(0) },
              ]}
              minX={padL}
              maxX={W - padR}
            />
          </g>
        )}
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
