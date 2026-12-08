"use client";

import { niceScale } from "@/lib/metricsData";

// Dark-theme building blocks for the admin Business metrics page. Axis labels are real HTML (not
// SVG text) so they stay readable on a phone; only the line itself is drawn in SVG.

export const DARK = {
  card: "rounded-3xl border border-[#1f3b3c] bg-[#132527] p-5 sm:p-6",
  title: "text-[19px] font-extrabold leading-tight text-[#eaf6f4] sm:text-[21px]",
  sub: "mt-1 text-[15px] text-[#9db9b5]",
};

export function Card({ title, sub, right, children, className = "" }: { title?: string; sub?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`${DARK.card} ${className}`}>
      {title && (
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className={DARK.title}>{title}</h2>
            {sub && <p className={DARK.sub}>{sub}</p>}
          </div>
          {right && <div className="shrink-0 text-[15px] font-bold text-[#2dd4bf]">{right}</div>}
        </div>
      )}
      <div className={title ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export function Tile({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div className="rounded-3xl border border-[#1f3b3c] bg-[#132527] p-4 sm:p-5" data-testid={`tile-${label.replace(/\s+/g, "-")}`}>
      <div className="text-[34px] font-extrabold leading-none text-[#2dd4bf] sm:text-[40px]">{value}</div>
      <div className="mt-2 text-[17px] font-medium text-[#eaf6f4]">{label}</div>
      {note && <div className="mt-1 text-[15px] font-semibold leading-snug text-[#2dd4bf]/90">{note}</div>}
    </div>
  );
}

function yTicks(max: number, fmt: (n: number) => string): { v: number; label: string }[] {
  return [0, 1, 2, 3].map((i) => ({ v: (max * i) / 3, label: fmt((max * i) / 3) }));
}

/** Area line of one number per day. */
export function LineChart({ values, labels, peakIndex, empty = "Nothing recorded in this period." }: { values: number[]; labels: string[]; peakIndex: number; empty?: string }) {
  const max = niceScale(Math.max(1, ...values)).max;
  const n = values.length;
  const any = values.some((v) => v > 0);
  const x = (i: number) => (n <= 1 ? 50 : (i / (n - 1)) * 100);
  const y = (v: number) => 100 - (v / max) * 100;
  const pts = values.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`);
  const ticks = yTicks(max, (v) => String(Math.round(v)));
  const lastDot = n > 0 ? { left: x(n - 1), top: y(values[n - 1]) } : null;
  return (
    <div data-testid="line-chart">
      <div className="flex">
        <div className="relative h-[190px] w-12 shrink-0 text-right text-[14px] text-[#9db9b5] sm:h-[210px]">
          {ticks.map((t) => (
            <span key={t.v} className="absolute right-2 -translate-y-1/2" style={{ top: `${100 - (t.v / max) * 100}%` }}>{t.label}</span>
          ))}
        </div>
        <div className="relative h-[190px] flex-1 sm:h-[210px]">
          {ticks.map((t) => (
            <div key={t.v} className="absolute left-0 right-0 border-t border-[#1f3b3c]" style={{ top: `${100 - (t.v / max) * 100}%` }} />
          ))}
          {any ? (
            <>
              <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <polygon points={`${x(0)},100 ${pts.join(" ")} ${x(n - 1)},100`} fill="rgba(45,212,191,0.20)" />
                <polyline points={pts.join(" ")} fill="none" stroke="#2dd4bf" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
              {lastDot && <span className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#2dd4bf]" style={{ left: `${lastDot.left}%`, top: `${lastDot.top}%` }} />}
              {peakIndex >= 0 && (
                <span className="absolute -translate-x-1/2 -translate-y-full whitespace-nowrap pb-1 text-[14px] font-bold text-[#2dd4bf]" style={{ left: `${Math.min(92, Math.max(8, x(peakIndex)))}%`, top: `${y(values[peakIndex])}%` }}>
                  Peak {values[peakIndex]}
                </span>
              )}
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-[16px] text-[#9db9b5]">{empty}</div>
          )}
        </div>
      </div>
      <XLabels labels={labels} />
    </div>
  );
}

function XLabels({ labels }: { labels: string[] }) {
  if (labels.length === 0) return null;
  const mid = labels[Math.floor((labels.length - 1) / 2)];
  return (
    <div className="ml-12 mt-2 flex justify-between text-[14px] text-[#9db9b5]">
      <span>{labels[0]}</span>
      {labels.length > 2 && <span>{mid}</span>}
      {labels.length > 1 && <span>{labels[labels.length - 1]}</span>}
    </div>
  );
}

/** One bar per day. The best day is lit. */
export function BarChart({ values, labels, bestIndex, fmt, empty = "Nothing recorded in this period." }: { values: number[]; labels: string[]; bestIndex: number; fmt: (n: number) => string; empty?: string }) {
  const max = niceScale(Math.max(1, ...values)).max;
  const any = values.some((v) => v > 0);
  const ticks = yTicks(max, fmt);
  return (
    <div data-testid="bar-chart">
      <div className="flex">
        <div className="relative h-[190px] w-14 shrink-0 text-right text-[14px] text-[#9db9b5] sm:h-[210px]">
          {ticks.map((t) => (
            <span key={t.v} className="absolute right-2 -translate-y-1/2" style={{ top: `${100 - (t.v / max) * 100}%` }}>{t.label}</span>
          ))}
        </div>
        <div className="relative h-[190px] flex-1 sm:h-[210px]">
          {ticks.map((t) => (
            <div key={t.v} className="absolute left-0 right-0 border-t border-[#1f3b3c]" style={{ top: `${100 - (t.v / max) * 100}%` }} />
          ))}
          {any ? (
            <div className="absolute inset-0 flex items-end gap-[2px]">
              {values.map((v, i) => (
                <div key={i} className="flex h-full flex-1 items-end">
                  <div className={`w-full rounded-t-[3px] ${i === bestIndex ? "bg-[#2dd4bf]" : "bg-[#2a6a66]"}`} style={{ height: `${(v / max) * 100}%`, minHeight: v > 0 ? 2 : 0 }} />
                </div>
              ))}
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-[16px] text-[#9db9b5]">{empty}</div>
          )}
        </div>
      </div>
      <div className="ml-14 mt-2 flex justify-between text-[14px] text-[#9db9b5]">
        <span>{labels[0]}</span>
        {labels.length > 2 && <span>{labels[Math.floor((labels.length - 1) / 2)]}</span>}
        {labels.length > 1 && <span>{labels[labels.length - 1]}</span>}
      </div>
    </div>
  );
}

/** Name above its bar and number, nothing cramped (also used for the funnel). */
export function BarList({ rows, empty = "Nothing recorded yet." }: { rows: { label: string; value: number }[]; empty?: string }) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-[16px] text-[#9db9b5]">{empty}</p>;
  return (
    <ul className="space-y-3.5">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-[17px]">
            <span className="min-w-0 truncate text-[#eaf6f4]">{r.label}</span>
            <span className="font-bold text-[#eaf6f4]">{r.value.toLocaleString("en-US")}</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#0f2021]">
            <div className={`h-full rounded-full ${i === 0 ? "bg-[#2dd4bf]" : "bg-[#35504f]"}`} style={{ width: `${Math.max(1.5, (r.value / top) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
