"use client";

import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { MonthSlice } from "@/lib/admin/calc";
import type { Phase } from "@/lib/admin/types";
import { COST_CATEGORY_COLORS, DEFAULT_CURRENCY, fmtCompact, fmtMoney } from "@/lib/admin/calc";
import { gsap, useGSAP } from "@/lib/anim";
import { HoverTip } from "./HoverTip";

const EASE = "cubic-bezier(.22,1,.36,1)";

const STATUS_LABEL: Record<string, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  done: "Done",
};

/** Geometry props as CSS so bars/dots glide when data changes live. */
const morph = (props: Record<string, number>): CSSProperties =>
  ({
    ...Object.fromEntries(Object.entries(props).map(([k, v]) => [k, `${v}px`])),
    transition: `${Object.keys(props)
      .map((k) => `${k} .4s ${EASE}`)
      .join(", ")}`,
  }) as CSSProperties;

/**
 * Payment timeline: stacked bars (installment + extra-cost categories per
 * month) with a cumulative-spend line overlay. Pure SVG — renders server-side.
 */
export function PaymentChart({
  slices,
  height = 260,
  landColor = "#b08a4f",
  buildColor = "#445464",
  currency = DEFAULT_CURRENCY,
  phases = [],
}: {
  slices: MonthSlice[];
  height?: number;
  landColor?: string;
  buildColor?: string;
  currency?: string;
  phases?: Phase[];
}) {
  const fm = (n: number) => fmtMoney(n, currency);
  const fc = (n: number) => fmtCompact(n, currency);
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from("[data-phase-band]", { opacity: 0, duration: 0.4 }, 0);
      tl.from("[data-bar]", {
        scaleY: 0,
        transformOrigin: "50% 100%",
        duration: 0.55,
        stagger: 0.035,
      });
      const cum = ref.current?.querySelector<SVGPathElement>("[data-cum]");
      if (cum) {
        const len = cum.getTotalLength();
        tl.fromTo(
          cum,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: 0.9, ease: "power2.inOut" },
          0.35,
        );
      }
      tl.from(
        "[data-dot]",
        { scale: 0, transformOrigin: "50% 50%", duration: 0.35, ease: "back.out(2.2)", stagger: 0.035 },
        0.55,
      ).from(
        "[data-total]",
        { opacity: 0, y: -5, duration: 0.35, stagger: 0.035 },
        0.45,
      );
    },
    { scope: ref, dependencies: [slices.length] },
  );
  const W = 1000;
  const H = height;
  const padL = 52;
  const padR = 52;

  // Phase ribbon — a compressed gantt across the top of the chart on the
  // same month axis. Overlapping phases pack into sub-rows (≤4 shown).
  const ribbonRows: Phase[][] = [];
  for (const ph of [...phases].sort((a, b) => a.startMonth - b.startMonth)) {
    const row = ribbonRows.find(
      (r) =>
        !r.some(
          (q) =>
            q.startMonth < ph.startMonth + ph.durationMonths &&
            ph.startMonth < q.startMonth + q.durationMonths,
        ),
    );
    if (row) row.push(ph);
    else ribbonRows.push([ph]);
  }
  const ribbon = ribbonRows.slice(0, 4);
  const ribbonH = ribbon.length ? ribbon.length * 11 + 6 : 0;

  const padT = 16 + ribbonH;
  const padB = 60; // room for the M{n} second line under month labels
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

  // Phase months before the first payment (e.g. "Sourcing & Negotiation")
  // get a tinted band so the pre-contract months don't look like dead
  // space. A phase that overlaps the first payment only shades the months
  // before it — driven by the phase's own start/duration/color, so edits
  // are followed automatically.
  const monthIdx = (m: number) => slices.findIndex((s) => s.month === m);
  const firstPayMonth = slices.find((s) => s.total > 0)?.month;
  const slotAt = (m: number) => {
    const i = monthIdx(m);
    return i === -1 ? n : i;
  };
  const prePhases =
    firstPayMonth == null
      ? []
      : phases
          .filter((ph) => ph.startMonth < firstPayMonth)
          .map((ph) => ({
            ph,
            x0: padL + slot * slotAt(ph.startMonth),
            x1:
              padL +
              slot *
                Math.min(
                  slotAt(ph.startMonth + ph.durationMonths),
                  slotAt(firstPayMonth),
                ),
          }))
          .filter((b) => b.x1 > b.x0);

  return (
    <div ref={ref} className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px] w-full" role="img" aria-label="Payment timeline">
        {/* gridlines + left axis */}
        {yTicks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={yBar(t)} y2={yBar(t)} stroke="#e5e0d5" strokeWidth="1" />
            <text x={padL - 8} y={yBar(t) + 4} textAnchor="end" fontSize="11" fill="#8a8578">
              {fc(t)}
            </text>
          </g>
        ))}
        {/* right axis (cumulative) */}
        {cumTicks.map((t, i) => (
          <text key={i} x={W - padR + 8} y={yCum(t) + 4} textAnchor="start" fontSize="11" fill="#445464">
            {fc(t)}
          </text>
        ))}

        {/* phase ribbon — every phase on the shared month axis */}
        {ribbon.map((row, r) =>
          row.map((ph) => {
            const x0 = padL + slot * slotAt(ph.startMonth);
            const x1 =
              padL + slot * Math.min(slotAt(ph.startMonth + ph.durationMonths), n);
            const w = x1 - x0;
            if (w <= 0) return null;
            const y = 6 + r * 11;
            return (
              <g key={`rib-${ph.id ?? ph.name}`} data-phase-band>
                <rect
                  x={x0}
                  y={y}
                  width={w}
                  height={8}
                  rx={4}
                  fill={ph.color ?? "#8a8a8a"}
                  opacity={
                    ph.status === "done" ? 0.4 : ph.status === "in-progress" ? 0.9 : 0.65
                  }
                >
                  <title>{`${ph.name} — M${ph.startMonth}→M${ph.startMonth + ph.durationMonths - 1} (${STATUS_LABEL[ph.status] ?? ph.status})`}</title>
                </rect>
                {w >= 64 && (
                  <text
                    x={(x0 + x1) / 2}
                    y={y + 6.5}
                    textAnchor="middle"
                    fontSize="7.5"
                    fontWeight="600"
                    fill="#fff"
                    className="pointer-events-none select-none"
                    textLength={Math.min(w - 8, ph.name.length * 4.7)}
                    lengthAdjust="spacingAndGlyphs"
                  >
                    {ph.name}
                  </text>
                )}
              </g>
            );
          }),
        )}

        {/* pre-payment phase bands (e.g. Sourcing & Negotiation) */}
        {prePhases.map(({ ph, x0, x1 }) => {
          const c = ph.color ?? "#8a8a8a";
          const w = x1 - x0;
          return (
            <g key={ph.id ?? ph.name} data-phase-band>
              <rect x={x0} y={padT} width={w} height={ih} fill={c} opacity="0.1" rx="6" />
              <rect
                x={x0}
                y={padT}
                width={w}
                height={ih}
                fill="none"
                stroke={c}
                strokeWidth="1"
                strokeDasharray="4 3"
                opacity="0.4"
                rx="6"
              />
              <text
                x={(x0 + x1) / 2}
                y={padT + 13}
                textAnchor="middle"
                fontSize="9.5"
                fontStyle="italic"
                fill="#5a564c"
                textLength={w < 118 ? Math.max(28, w - 8) : undefined}
                lengthAdjust="spacingAndGlyphs"
              >
                {ph.name}
              </text>
            </g>
          );
        })}

        {slices.map((s, i) => {
          let acc = 0;
          return (
            <g key={s.month}>
              {s.land > 0 && (
                <rect
                  data-bar
                  x={x(i) - barW / 2}
                  y={yBar(s.land)}
                  width={barW}
                  height={padT + ih - yBar(s.land)}
                  rx="3"
                  fill={landColor}
                  style={morph({ y: yBar(s.land), height: padT + ih - yBar(s.land) })}
                >
                  <title>{`${s.label} — land ${fc(s.land)}`}</title>
                </rect>
              )}
              {s.construction > 0 && (
                <rect
                  data-bar
                  x={x(i) - barW / 2}
                  y={yBar(s.land + s.construction)}
                  width={barW}
                  height={yBar(s.land) - yBar(s.land + s.construction)}
                  rx="3"
                  fill={buildColor}
                  style={morph({
                    y: yBar(s.land + s.construction),
                    height: yBar(s.land) - yBar(s.land + s.construction),
                  })}
                >
                  <title>{`${s.label} — construction ${fc(s.construction)}`}</title>
                </rect>
              )}
              {(() => {
                acc = s.land + s.construction;
                return s.extras.map((e, j) => {
                  const y0 = yBar(acc);
                  const y1 = yBar(acc + e.amount);
                  acc += e.amount;
                  return (
                    <rect
                      key={j}
                      data-bar
                      x={x(i) - barW / 2}
                      y={y1}
                      width={barW}
                      height={Math.max(2, y0 - y1)}
                      rx="3"
                      fill={e.color ?? COST_CATEGORY_COLORS[e.category] ?? "#8a8a8a"}
                      style={morph({ y: y1, height: Math.max(2, y0 - y1) })}
                    >
                      <title>{`${s.label} — ${e.label} ${fc(e.amount)}`}</title>
                    </rect>
                  );
                });
              })()}
              {s.total > 0 && (
                <text
                  data-total
                  x={x(i)}
                  y={yBar(s.total) - 6}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#3b3b36"
                >
                  {fc(s.total)}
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
                  <tspan x={x(i)} dy="13" fontWeight="600" fill="#5a564c">
                    M{s.month}
                  </tspan>
                </text>
              ) : null}
            </g>
          );
        })}

        {/* cumulative line */}
        <path data-cum d={cumPath} fill="none" stroke="#2f8f83" strokeWidth="2.5" />
        {slices.map((s, i) => (
          <circle
            key={i}
            data-dot
            cx={x(i)}
            cy={yCum(s.cumulative)}
            r="3.5"
            fill="#2f8f83"
            style={morph({ cx: x(i), cy: yCum(s.cumulative) })}
          >
            <title>{`${s.label} — scheduled to date ${fc(s.cumulative)}`}</title>
          </circle>
        ))}
        <text x={W - padR} y={padT - 4} textAnchor="end" fontSize="11" fill="#2f8f83" fontWeight="600">
          Cumulative →
        </text>

        {/* hover overlay — one invisible slot per month */}
        {slices.map((_, i) => (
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
        {hover != null && slices[hover] && (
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
              anchorY={yBar(slices[hover].total)}
              title={`${slices[hover].label} · M${slices[hover].month}`}
              rows={[
                // phases active in the hovered month
                ...(phases
                  .filter(
                    (ph) =>
                      slices[hover].month >= ph.startMonth &&
                      slices[hover].month < ph.startMonth + ph.durationMonths,
                  )
                  .map((ph) => ({
                    label: ph.name,
                    value:
                      slices[hover].total > 0
                        ? (STATUS_LABEL[ph.status] ?? ph.status)
                        : "no payments due",
                    color: ph.color ?? "#8a8a8a",
                  }))),
                ...(slices[hover].land > 0
                  ? [{ label: "Land", value: fm(slices[hover].land), color: landColor }]
                  : []),
                ...(slices[hover].construction > 0
                  ? [
                      {
                        label: "Construction",
                        value: fm(slices[hover].construction),
                        color: buildColor,
                      },
                    ]
                  : []),
                ...(slices[hover].extrasTotal > 0
                  ? [
                      {
                        label: "One-off costs",
                        value: fm(slices[hover].extrasTotal),
                        color: "#8a8578",
                      },
                    ]
                  : []),
                { label: "Due this month", value: fm(slices[hover].total), color: "#1d2632" },
                {
                  label: "Scheduled to date",
                  value: fm(slices[hover].cumulative),
                  color: "#2f8f83",
                },
              ]}
              minX={padL}
              maxX={W - padR}
            />
          </g>
        )}
      </svg>
      {slices.length > 0 && (
        <p className="mt-1 text-center text-xs text-gunmetal/50">
          {slices.length} month{slices.length === 1 ? "" : "s"} (M0–M
          {slices[slices.length - 1].month}) · {slices[0].label} →{" "}
          {slices[slices.length - 1].label}
        </p>
      )}
    </div>
  );
}
