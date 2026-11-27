"use client";

// Single-series column chart (e.g. orders per day), drawn as plain SVG.
// Follows the data-viz rules used across the app:
//   * bars at most 24px wide, 4px rounded top, square at the baseline
//   * hairline, recessive gridlines; one axis only
//   * no legend box (one series: the card title says what is plotted)
//   * hover/focus tooltip on every bar, with a hit area wider than the bar
//   * a hidden table with the same numbers for screen readers
import { useEffect, useId, useRef, useState } from "react";

const H = 180; // plot height
const PAD = { top: 12, right: 8, bottom: 26, left: 40 };

function niceMax(v) {
  if (v <= 0) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow >= v / 4) * pow;
  return Math.ceil(v / step) * step;
}

// Rect with only the top corners rounded (radius r), sitting on the baseline.
function barPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}

// data = [{ key, label, shortLabel, value, valueText, detail }]
export default function ColumnChart({ data, title, color = "#059669" }) {
  const [active, setActive] = useState(null);
  const id = useId();
  // Draw at the real width of the card, so text stays 11px on a phone
  // instead of the whole picture being scaled down.
  const box = useRef(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const innerW = width - PAD.left - PAD.right;
  const slot = innerW / data.length;
  const barW = Math.min(24, slot * 0.6);
  const ticks = [0, max / 2, max];
  const y = (v) => PAD.top + H - (v / max) * H;
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.floor(innerW / 34)));

  return (
    <div className="relative" ref={box}>
      <svg viewBox={`0 0 ${width} ${H + PAD.top + PAD.bottom}`} className="w-full" role="img" aria-labelledby={`${id}-t`}>
        <title id={`${id}-t`}>{title}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="#e5e9e7" strokeWidth="1" />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-400 text-[11px]">
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = PAD.left + i * slot + (slot - barW) / 2;
          const h = Math.max(0, y(0) - y(d.value));
          return (
            <g
              key={d.key}
              tabIndex={0}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className="cursor-default outline-none"
              aria-label={`${d.label}: ${d.valueText}`}
            >
              {/* generous invisible hit area */}
              <rect x={PAD.left + i * slot} y={PAD.top} width={slot} height={H} fill="transparent" />
              {h > 0 && (
                <path d={barPath(x, y(d.value), barW, h, 4)} fill={color} opacity={active == null || active === i ? 1 : 0.45} />
              )}
              {i % labelEvery === (data.length - 1) % labelEvery && (
                <text x={x + barW / 2} y={PAD.top + H + 17} textAnchor="middle" className="fill-slate-400 text-[11px]">
                  {d.shortLabel}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {active != null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lift"
          style={{
            left: `${((PAD.left + active * slot + slot / 2) / width) * 100}%`,
            top: `${(y(data[active].value) / (H + PAD.top + PAD.bottom)) * 100}%`,
          }}
        >
          <p className="font-semibold">{data[active].valueText}</p>
          <p className="text-slate-300">{data[active].label}{data[active].detail ? ` · ${data[active].detail}` : ""}</p>
        </div>
      )}

      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}><th scope="row">{d.label}</th><td>{d.valueText}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
