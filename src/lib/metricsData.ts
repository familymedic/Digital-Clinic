// Pure helpers for the admin Business metrics page (2026-12-08 redesign): periods in Pakistan time,
// one pass over the raw rows to get totals, daily series, sources and the funnel, and the
// comparison with the period just before. No database or browser code here, so it can be tested
// on its own (see _t/metrics_data_test.cjs).

export interface ViewRow { path: string; referrer_host: string | null; visitor_id: string; created_at: string }
export interface ConsultRow { status: string; created_at: string }
export interface PayRow { status: string; amount: number; refunded_amount: number | null; created_at: string }
export interface FlowRow { account_id: string; relationship: string; created_at: string }
export interface AppRow { event_type: "installed" | "app_opened"; platform: "android" | "ios" | "desktop" | "other"; visitor_id: string; created_at: string }

const PKT_MS = 5 * 3600 * 1000; // Pakistan has no daylight saving time

export const MAX_CUSTOM_DAYS = 180;

export type PresetKey = "today" | "7d" | "30d" | "90d" | "custom";
export const PRESETS: { key: PresetKey; label: string; days: number }[] = [
  { key: "today", label: "Today", days: 1 },
  { key: "7d", label: "7 days", days: 7 },
  { key: "30d", label: "30 days", days: 30 },
  { key: "90d", label: "90 days", days: 90 },
  { key: "custom", label: "Custom", days: 0 },
];

/** YYYY-MM-DD of an instant, in Pakistan time. */
export function dayKey(d: Date | string | number): string {
  return new Date(new Date(d).getTime() + PKT_MS).toISOString().slice(0, 10);
}
/** The instant a Pakistan day starts, as milliseconds. */
export function dayStartMs(key: string): number {
  return Date.parse(`${key}T00:00:00Z`) - PKT_MS;
}
export function addDays(key: string, n: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000) + 1;
}
export function listDays(startKey: string, endKey: string): string[] {
  const out: string[] = [];
  for (let k = startKey; k <= endKey && out.length < 400; k = addDays(k, 1)) out.push(k);
  return out;
}
export function isDayKey(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export interface Period { startKey: string; endKey: string; days: number; label: string }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function shortDate(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  void y;
  return `${d} ${MONTHS[m - 1]}`;
}
export function longDate(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
export function rangeText(p: Period): string {
  return p.startKey === p.endKey ? longDate(p.endKey) : `${shortDate(p.startKey)} to ${longDate(p.endKey)}`;
}

/** Period for a preset ending today (Pakistan time), or for a custom from/to pair. null = bad custom range. */
export function makePeriod(preset: PresetKey, now: Date, custom?: { from: string; to: string }): Period | null {
  const today = dayKey(now);
  if (preset === "custom") {
    if (!custom || !isDayKey(custom.from) || !isDayKey(custom.to)) return null;
    let { from, to } = custom;
    if (from > to) [from, to] = [to, from];
    if (to > today) to = today;
    if (from > to) return null;
    const days = daysBetween(from, to);
    if (days > MAX_CUSTOM_DAYS) return null;
    return { startKey: from, endKey: to, days, label: days === 1 ? "that day" : `those ${days} days` };
  }
  const days = PRESETS.find((p) => p.key === preset)?.days ?? 30;
  return {
    startKey: addDays(today, -(days - 1)),
    endKey: today,
    days,
    label: days === 1 ? "today" : `the last ${days} days`,
  };
}

/** The period of the same length that ends the day before this one starts. */
export function previousPeriod(p: Period): Period {
  const end = addDays(p.startKey, -1);
  return { startKey: addDays(end, -(p.days - 1)), endKey: end, days: p.days, label: p.days === 1 ? "yesterday" : `the ${p.days} days before` };
}

// ------------------------------------------------------------------ sources
export const SOURCE_ORDER = ["Google search", "Direct", "WhatsApp", "Facebook", "Instagram", "Other"] as const;
export type SourceName = (typeof SOURCE_ORDER)[number];

/** Group a referrer host into a name a person recognises. null = typed or bookmarked (Direct). */
export function sourceOf(host: string | null): SourceName {
  if (!host) return "Direct";
  const h = host.toLowerCase();
  if (/(^|\.)google\./.test(h) || h === "bing.com" || h.endsWith(".bing.com") || h.includes("duckduckgo") || h.includes("yahoo.")) return "Google search";
  if (h.includes("whatsapp") || h === "wa.me" || h.endsWith(".wa.me")) return "WhatsApp";
  if (h.includes("facebook") || h === "fb.com" || h.endsWith(".fb.com") || h === "fb.me" || h.includes("messenger")) return "Facebook";
  if (h.includes("instagram")) return "Instagram";
  return "Other";
}
function isOwnHost(host: string | null): boolean {
  return !!host && /thefamilymedic\.com$/i.test(host.trim());
}

// ------------------------------------------------------------------ one period
export interface DayPoint { day: string; visitors: number; views: number; revenue: number; refunded: number; bookings: number; newFamilies: number }
export interface PeriodStats {
  period: Period;
  uniqueVisitors: number;
  pageViews: number;
  bookingsStarted: number;
  completed: number;
  revenue: number;
  refunded: number;
  refundCount: number;
  newFamilies: number;
  newPatients: number;
  series: DayPoint[];
  sources: { name: SourceName; visitors: number }[];
  topPages: { path: string; views: number }[];
  peakVisitors: { day: string; visitors: number } | null;
  bestRevenue: { day: string; revenue: number } | null;
}

export interface RawRows { views: ViewRow[]; consultations: ConsultRow[]; payments: PayRow[]; flow: FlowRow[] }

export function aggregate(period: Period, raw: RawRows): PeriodStats {
  const inP = (iso: string) => {
    const k = dayKey(iso);
    return k >= period.startKey && k <= period.endKey;
  };
  const days = listDays(period.startKey, period.endKey);
  const byDay = new Map<string, DayPoint>(days.map((d) => [d, { day: d, visitors: 0, views: 0, revenue: 0, refunded: 0, bookings: 0, newFamilies: 0 }]));
  const dayVisitors = new Map<string, Set<string>>();

  const all = new Set<string>();
  const firstSource = new Map<string, { at: string; src: SourceName }>();
  const firstAny = new Map<string, string>();
  const pageCounts = new Map<string, number>();
  let pageViews = 0;
  for (const v of raw.views) {
    if (!inP(v.created_at)) continue;
    pageViews++;
    all.add(v.visitor_id);
    const k = dayKey(v.created_at);
    const pt = byDay.get(k);
    if (pt) pt.views++;
    if (!dayVisitors.has(k)) dayVisitors.set(k, new Set());
    dayVisitors.get(k)!.add(v.visitor_id);
    pageCounts.set(v.path, (pageCounts.get(v.path) ?? 0) + 1);
    // A visitor's source is how they first arrived from outside the site during the period.
    if (!firstAny.has(v.visitor_id) || v.created_at < firstAny.get(v.visitor_id)!) firstAny.set(v.visitor_id, v.created_at);
    if (v.referrer_host && !isOwnHost(v.referrer_host)) {
      const cur = firstSource.get(v.visitor_id);
      if (!cur || v.created_at < cur.at) firstSource.set(v.visitor_id, { at: v.created_at, src: sourceOf(v.referrer_host) });
    }
  }
  for (const [k, set] of dayVisitors) {
    const pt = byDay.get(k);
    if (pt) pt.visitors = set.size;
  }
  const srcCounts = new Map<SourceName, number>();
  for (const id of all) {
    const s = firstSource.get(id)?.src ?? "Direct";
    srcCounts.set(s, (srcCounts.get(s) ?? 0) + 1);
  }
  const sources = SOURCE_ORDER.map((name) => ({ name, visitors: srcCounts.get(name) ?? 0 }))
    .filter((s) => s.visitors > 0)
    .sort((a, b) => b.visitors - a.visitors);

  let bookingsStarted = 0, completed = 0;
  for (const c of raw.consultations) {
    if (!inP(c.created_at)) continue;
    bookingsStarted++;
    if (c.status === "completed") completed++;
    const pt = byDay.get(dayKey(c.created_at));
    if (pt) pt.bookings++;
  }

  let revenue = 0, refunded = 0, refundCount = 0;
  for (const p of raw.payments) {
    if (p.status !== "succeeded" || !inP(p.created_at)) continue;
    const ref = p.refunded_amount ?? 0;
    revenue += p.amount - ref;
    refunded += ref;
    if (ref > 0) refundCount++;
    const pt = byDay.get(dayKey(p.created_at));
    if (pt) { pt.revenue += p.amount - ref; pt.refunded += ref; }
  }

  let newFamilies = 0, newPatients = 0;
  for (const f of raw.flow) {
    if (!inP(f.created_at)) continue;
    newPatients++;
    if (f.relationship === "self") {
      newFamilies++;
      const pt = byDay.get(dayKey(f.created_at));
      if (pt) pt.newFamilies++;
    }
  }

  const series = days.map((d) => byDay.get(d)!);
  let peak: PeriodStats["peakVisitors"] = null;
  let best: PeriodStats["bestRevenue"] = null;
  for (const pt of series) {
    if (pt.visitors > 0 && (!peak || pt.visitors > peak.visitors)) peak = { day: pt.day, visitors: pt.visitors };
    if (pt.revenue > 0 && (!best || pt.revenue > best.revenue)) best = { day: pt.day, revenue: pt.revenue };
  }
  const topPages = Array.from(pageCounts.entries()).map(([path, views]) => ({ path, views })).sort((a, b) => b.views - a.views).slice(0, 6);

  return {
    period, uniqueVisitors: all.size, pageViews, bookingsStarted, completed, revenue, refunded, refundCount,
    newFamilies, newPatients, series, sources, topPages, peakVisitors: peak, bestRevenue: best,
  };
}

/** Change against the period before, as a whole percent. null when there is nothing to compare with. */
export function pctChange(cur: number, prev: number): number | null {
  if (prev <= 0) return null;
  return Math.round(((cur - prev) / prev) * 100);
}
export function deltaText(cur: number, prev: number, prevLabel: string): string {
  const c = pctChange(cur, prev);
  if (c === null) return cur > 0 ? `nothing to compare with ${prevLabel}` : `no data ${prevLabel}`;
  return `${c > 0 ? "+" : ""}${c}% vs ${prevLabel}`;
}
export function ratioText(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  const r = (part / whole) * 100;
  return r >= 10 ? `${Math.round(r)}%` : `${r.toFixed(1)}%`;
}

// ------------------------------------------------------------------ installed app
export const PLATFORM_LABELS: Record<AppRow["platform"], string> = { android: "Android", ios: "iPhone / iPad", desktop: "Desktop", other: "Other" };
export interface AppStats { installsInPeriod: number; activeInPeriod: number; installsAllTime: number; byPlatform: { label: string; people: number }[] }
export function appAggregate(period: Period, installs: AppRow[], opens: AppRow[]): AppStats {
  const inP = (iso: string) => { const k = dayKey(iso); return k >= period.startKey && k <= period.endKey; };
  const inst = new Set(installs.filter((e) => inP(e.created_at)).map((e) => e.visitor_id));
  const act = opens.filter((e) => inP(e.created_at));
  const byPlatform = (Object.keys(PLATFORM_LABELS) as AppRow["platform"][])
    .map((p) => ({ label: PLATFORM_LABELS[p], people: new Set(act.filter((e) => e.platform === p).map((e) => e.visitor_id)).size }))
    .filter((r) => r.people > 0)
    .sort((a, b) => b.people - a.people);
  return {
    installsInPeriod: inst.size,
    activeInPeriod: new Set(act.map((e) => e.visitor_id)).size,
    installsAllTime: new Set(installs.map((e) => e.visitor_id)).size,
    byPlatform,
  };
}

/** Compact number for tiles and axes: 21,300 stays whole, 214,000 becomes 214k. */
export function compactPkr(n: number): string {
  if (n >= 1_000_000) return `PKR ${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}M`;
  if (n >= 10_000) return `PKR ${Math.round(n / 1000)}k`;
  return `PKR ${Math.round(n).toLocaleString("en-US")}`;
}
/** Axis with three equal steps of a round size: 402 -> max 450 (steps of 150), 2,500 -> max 3,000. */
export function niceScale(n: number): { max: number; step: number } {
  if (n <= 0) return { max: 3, step: 1 };
  const raw = n / 3;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / pow;
  const nice = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].find((v) => v >= m - 1e-9) ?? 10;
  const step = nice * pow;
  return { max: step * 3, step };
}
export function niceMax(n: number): number {
  if (n <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(n)));
  const m = n / pow;
  const step = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10;
  return step * pow;
}
