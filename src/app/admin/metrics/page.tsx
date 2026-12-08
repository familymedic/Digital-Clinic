"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminGuard from "@/components/AdminGuard";
import { supabase } from "@/lib/supabaseClient";
import AdminDoctorViews from "@/components/AdminDoctorViews";
import AdminPageInterest from "@/components/AdminPageInterest";
import { BarChart, BarList, Card, LineChart, Tile } from "@/components/metrics/MetricsCharts";
import {
  MAX_CUSTOM_DAYS, PRESETS, addDays, aggregate, appAggregate, compactPkr, dayKey, dayStartMs, deltaText, longDate,
  makePeriod, previousPeriod, rangeText, ratioText, shortDate,
  type AppRow, type ConsultRow, type FlowRow, type PayRow, type PresetKey, type ViewRow,
} from "@/lib/metricsData";
import { buildCsv, downloadBlob, fileStem, renderPartnerPdf, renderPng, type ExportInput } from "@/lib/metricsExport";

// Business metrics, redesigned 2026-12-08: dark theme, bigger type, period buttons (Today, 7, 30,
// 90 days or a custom range of up to 180 days), a comparison with the period before, charts, and
// one Export button (partner report PDF without money or patient counts, an image of the page for
// WhatsApp, and a CSV).
//
// Data sources are the same as before and need no new migration: site_page_views (0036),
// consultations and payments (admin-only SELECT policies), admin_patient_flow_rows() (0040) and
// app_install_events (0060, read fail-soft). Everything is counted in the browser, in Pakistan
// time, from rows read in pages of 1,000 (Supabase caps one request at 1,000 rows).

async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<{ data: T[] | null; error: string | null }> {
  const pageSize = 1000;
  const all: T[] = [];
  for (let from = 0; from < 500_000; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) return { data: null, error: error.message };
    all.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return { data: all, error: null };
}

async function fetchAppEvents(eventType: AppRow["event_type"], sinceIso: string | null): Promise<AppRow[] | null> {
  if (!supabase) return null;
  const pageSize = 1000;
  const all: AppRow[] = [];
  for (let from = 0; from < 100_000; from += pageSize) {
    let query = supabase
      .from("app_install_events")
      .select("event_type, platform, visitor_id, created_at")
      .eq("event_type", eventType)
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (sinceIso) query = query.gte("created_at", sinceIso);
    const { data, error } = await query;
    if (error) return null;
    all.push(...(data as AppRow[]));
    if (!data || data.length < pageSize) break;
  }
  return all;
}

interface Raw { views: ViewRow[]; consultations: ConsultRow[]; payments: PayRow[]; flow: FlowRow[]; installs: AppRow[] | null; opens: AppRow[] | null; sinceKey: string }

const pill = "min-h-[44px] rounded-full border px-4 text-[16px] font-semibold transition-colors";
const dateInput = "min-h-[44px] rounded-xl border border-[#1f3b3c] bg-[#0f2021] px-3 text-[16px] text-[#eaf6f4] outline-none focus:border-[#2dd4bf] [color-scheme:dark]";

export default function AdminMetrics() {
  const [raw, setRaw] = useState<Raw | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [preset, setPreset] = useState<PresetKey>("30d");
  const [now, setNow] = useState<Date>(() => new Date());
  const [customOpen, setCustomOpen] = useState(false);
  const today = dayKey(now);
  const [from, setFrom] = useState(addDays(today, -13));
  const [to, setTo] = useState(today);
  const [applied, setApplied] = useState<{ from: string; to: string } | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const period = useMemo(() => makePeriod(preset, now, applied ?? undefined) ?? makePeriod("30d", now)!, [preset, now, applied]);
  const prevPeriod = useMemo(() => previousPeriod(period), [period]);
  // Read back far enough for the comparison period, and never less than 30 days (the page-interest box).
  const needSince = useMemo(() => {
    const a = prevPeriod.startKey;
    const b = addDays(dayKey(now), -30);
    return a < b ? a : b;
  }, [prevPeriod, now]);

  const load = useCallback(async (sinceKey: string) => {
    if (!supabase) return;
    setLoading(true);
    setLoadError(null);
    const client = supabase;
    const sinceIso = new Date(dayStartMs(sinceKey)).toISOString();
    const [viewsRes, consultRes, paymentsRes, flowRes] = await Promise.all([
      fetchAllPages<ViewRow>((f, t) => client.from("site_page_views").select("path, referrer_host, visitor_id, created_at").gte("created_at", sinceIso).order("created_at", { ascending: false }).range(f, t)),
      fetchAllPages<ConsultRow>((f, t) => client.from("consultations").select("status, created_at").gte("created_at", sinceIso).order("created_at", { ascending: false }).range(f, t)),
      fetchAllPages<PayRow>((f, t) => client.from("payments").select("status, amount, refunded_amount, created_at").gte("created_at", sinceIso).order("created_at", { ascending: false }).range(f, t)),
      fetchAllPages<FlowRow>((f, t) => client.rpc("admin_patient_flow_rows").order("created_at", { ascending: false }).range(f, t)),
    ]);
    const err = viewsRes.error || consultRes.error || paymentsRes.error || flowRes.error;
    if (err) { setLoadError(err); setLoading(false); return; }
    const [installs, opens] = await Promise.all([fetchAppEvents("installed", null), fetchAppEvents("app_opened", sinceIso)]);
    setRaw({
      views: viewsRes.data as ViewRow[], consultations: consultRes.data as ConsultRow[], payments: paymentsRes.data as PayRow[],
      flow: flowRes.data as FlowRow[], installs, opens: installs && opens ? opens : null, sinceKey,
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!raw || needSince < raw.sinceKey) void load(needSince);
  }, [needSince, raw, loading, load]);

  const stats = useMemo(() => (raw ? aggregate(period, raw) : null), [raw, period]);
  const prev = useMemo(() => (raw ? aggregate(prevPeriod, raw) : null), [raw, prevPeriod]);
  const app = useMemo(() => (raw && raw.installs && raw.opens ? appAggregate(period, raw.installs, raw.opens) : null), [raw, period]);
  const totalFamilies = useMemo(() => (raw ? new Set(raw.flow.map((f) => f.account_id)).size : null), [raw]);
  const totalPatients = raw ? raw.flow.length : null;

  function choose(k: PresetKey) {
    setNow(new Date());
    if (k === "custom") { setCustomOpen((o) => !o); return; }
    setCustomOpen(false);
    setPreset(k);
  }
  function applyCustom() {
    const p = makePeriod("custom", new Date(), { from, to });
    if (!p) {
      setCustomError(`Pick two dates, the last one no later than today, up to ${MAX_CUSTOM_DAYS} days apart.`);
      return;
    }
    setCustomError(null);
    setNow(new Date());
    setApplied({ from: p.startKey, to: p.endKey });
    setPreset("custom");
  }

  const pl = period.days === 1 ? "yesterday" : `previous ${period.days} days`;
  const input: ExportInput | null = stats && prev ? { stats, prev, app, totalFamilies, totalPatients, generatedAt: new Date() } : null;

  async function doExport(kind: "csv" | "png" | "pdf") {
    if (!input) return;
    setBusy(kind);
    setToast(null);
    try {
      const stem = fileStem(input.stats);
      if (kind === "csv") {
        downloadBlob(new Blob([buildCsv(input)], { type: "text/csv;charset=utf-8" }), `${stem}.csv`);
        setToast("CSV downloaded.");
      } else if (kind === "pdf") {
        const bytes = await renderPartnerPdf(input);
        downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), `family-medic-partner-report-${input.stats.period.startKey}-to-${input.stats.period.endKey}.pdf`);
        setToast("Partner report downloaded.");
      } else {
        const blob = await renderPng(input);
        const file = new File([blob], `${stem}.png`, { type: "image/png" });
        const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
        if (nav.canShare && nav.canShare({ files: [file] })) {
          try { await nav.share({ files: [file], title: "Family Medic metrics" }); setToast("Shared."); }
          catch (e) { if ((e as Error).name !== "AbortError") { downloadBlob(blob, `${stem}.png`); setToast("Image downloaded."); } }
        } else {
          downloadBlob(blob, `${stem}.png`);
          setToast("Image downloaded.");
        }
      }
      setSheet(false);
    } catch {
      setToast("That export did not work. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <AdminGuard title="Business metrics">
      {() => (
        <div className="min-h-screen bg-[#0e1b1c] text-[#eaf6f4]" data-testid="metrics-dark">
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
            <Link href="/admin" className="inline-flex min-h-[44px] items-center text-[16px] font-semibold text-[#2dd4bf] underline underline-offset-4">
              ← Back to admin
            </Link>

            <header className="mt-2 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="text-[14px] font-extrabold uppercase tracking-[0.18em] text-[#2dd4bf]">Family Medic · Admin</div>
                <h1 className="mt-1 text-[40px] font-extrabold leading-none sm:text-[46px]">Metrics</h1>
                <p className="mt-3 max-w-xl text-[17px] leading-snug text-[#9db9b5]">
                  Site traffic, bookings and revenue · anonymous counts · <span className="font-bold text-[#eaf6f4]">{rangeText(period)}</span>
                </p>
              </div>
              <div className="flex flex-col gap-3 lg:items-end">
                <div className="flex flex-wrap gap-2 lg:flex-nowrap" role="group" aria-label="Period">
                  {PRESETS.map((p) => {
                    const active = p.key === preset || (p.key === "custom" && customOpen);
                    return (
                      <button key={p.key} type="button" aria-pressed={active} onClick={() => choose(p.key)}
                        className={`${pill} ${active ? "border-[#2dd4bf] bg-[#2dd4bf] text-[#062a27]" : "border-[#1f3b3c] bg-[#132527] text-[#eaf6f4] hover:border-[#2dd4bf]"}`}>
                        {p.key === "custom" ? (preset === "custom" ? "Custom ✓" : "Custom…") : p.label}
                      </button>
                    );
                  })}
                </div>
                <div className="hidden gap-2 sm:flex">
                  <button type="button" disabled={!input || !!busy} onClick={() => doExport("csv")} className={`${pill} border-[#1f3b3c] bg-[#132527] text-[#eaf6f4] hover:border-[#2dd4bf] disabled:opacity-50`}>CSV</button>
                  <button type="button" disabled={!input || !!busy} onClick={() => doExport("png")} className={`${pill} border-[#1f3b3c] bg-[#132527] text-[#eaf6f4] hover:border-[#2dd4bf] disabled:opacity-50`}>{busy === "png" ? "Preparing…" : "Image"}</button>
                  <button type="button" disabled={!input || !!busy} onClick={() => doExport("pdf")} className={`${pill} border-[#2dd4bf] bg-[#2dd4bf] text-[#062a27] hover:bg-[#5eead4] disabled:opacity-50`}>{busy === "pdf" ? "Preparing…" : "Partner report (PDF)"}</button>
                </div>
              </div>
            </header>

            {customOpen && (
              <div className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl border border-[#1f3b3c] bg-[#132527] p-4" data-testid="custom-range">
                <label className="text-[15px] text-[#9db9b5]">From
                  <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} className={`${dateInput} mt-1 block`} aria-label="From date" />
                </label>
                <label className="text-[15px] text-[#9db9b5]">To
                  <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} className={`${dateInput} mt-1 block`} aria-label="To date" />
                </label>
                <button type="button" onClick={applyCustom} className={`${pill} border-[#2dd4bf] bg-[#2dd4bf] text-[#062a27]`}>Show these dates</button>
                {customError && <p className="basis-full text-[15px] text-[#fca5a5]" role="alert">{customError}</p>}
                <p className="basis-full text-[14px] text-[#9db9b5]">Up to {MAX_CUSTOM_DAYS} days. Days are counted in Pakistan time.</p>
              </div>
            )}

            <div className="mt-3 sm:hidden">
              <button type="button" disabled={!input} onClick={() => setSheet(true)} className="min-h-[52px] w-full rounded-2xl border border-[#2dd4bf] text-[17px] font-bold text-[#2dd4bf] disabled:opacity-50">
                ⬇ Export…
              </button>
            </div>

            {toast && <p className="mt-3 text-[15px] font-semibold text-[#2dd4bf]" role="status">{toast}</p>}
            {loadError && <p className="mt-4 text-[16px] text-[#fca5a5]" role="alert">{loadError}</p>}

            {!stats || !prev ? (
              <p className="mt-10 text-[17px] text-[#9db9b5]">{loading || !loadError ? "Loading…" : ""}</p>
            ) : (
              <div className="mt-6 space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
                  <Tile value={stats.uniqueVisitors.toLocaleString("en-US")} label="unique visitors" note={deltaText(stats.uniqueVisitors, prev.uniqueVisitors, pl)} />
                  <Tile value={stats.pageViews.toLocaleString("en-US")} label="page views" note={deltaText(stats.pageViews, prev.pageViews, pl)} />
                  <Tile value={String(stats.newFamilies)} label="new families" note={totalFamilies !== null ? `${totalFamilies.toLocaleString("en-US")} in total` : undefined} />
                  <Tile value={String(stats.bookingsStarted)} label="bookings started" note={`${stats.completed} completed (${ratioText(stats.completed, stats.bookingsStarted)})`} />
                  <Tile value={compactPkr(stats.revenue)} label="revenue collected" note="after refunds" />
                  <Tile value={compactPkr(stats.refunded)} label="refunded" note={`${stats.refundCount} refund${stats.refundCount === 1 ? "" : "s"}`} />
                </div>

                <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
                  <Card title="Visitors per day" sub={`Unique visitors, ${period.label}`}>
                    <LineChart values={stats.series.map((d) => d.visitors)} labels={stats.series.map((d) => shortDate(d.day))}
                      peakIndex={stats.peakVisitors ? stats.series.findIndex((d) => d.day === stats.peakVisitors!.day) : -1} />
                  </Card>
                  <Card title="Where visitors come from" sub={`Each visitor counted once, ${period.label}`}>
                    <BarList rows={stats.sources.map((s) => ({ label: s.name, value: s.visitors }))} />
                  </Card>
                </div>

                <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
                  <Card title="Revenue per day" sub={`PKR collected after refunds, ${period.label}`}
                    right={stats.bestRevenue ? `Best day: ${compactPkr(stats.bestRevenue.revenue).replace("PKR ", "")}` : undefined}>
                    <BarChart values={stats.series.map((d) => d.revenue)} labels={stats.series.map((d) => shortDate(d.day))}
                      bestIndex={stats.bestRevenue ? stats.series.findIndex((d) => d.day === stats.bestRevenue!.day) : -1}
                      fmt={(n) => compactPkr(n).replace("PKR ", "")} />
                  </Card>
                  <Card title="From visit to consultation" sub="Visitors, bookings started, consultations completed">
                    <BarList rows={[
                      { label: "Visitors", value: stats.uniqueVisitors },
                      { label: "Started a booking", value: stats.bookingsStarted },
                      { label: "Completed a consultation", value: stats.completed },
                    ]} />
                    <p className="mt-4 text-[15px] leading-snug text-[#9db9b5]">
                      {ratioText(stats.bookingsStarted, stats.uniqueVisitors)} of visitors started a booking; {ratioText(stats.completed, stats.bookingsStarted)} of those completed.
                    </p>
                  </Card>
                </div>

                <div className="grid gap-5 lg:grid-cols-3">
                  <Card title="Top pages" sub={period.label}>
                    <BarList rows={stats.topPages.map((p) => ({ label: p.path, value: p.views }))} empty="No page views recorded yet." />
                  </Card>
                  <Card title="Installed app" sub="People using the app, by phone type">
                    {app ? (
                      <>
                        <BarList rows={app.byPlatform.map((r) => ({ label: r.label, value: r.people }))} empty="Nobody opened the installed app in this period." />
                        <p className="mt-4 text-[15px] leading-snug text-[#9db9b5]">
                          {app.installsAllTime} installs detected in total · {app.activeInPeriod} {app.activeInPeriod === 1 ? "person" : "people"} opened the app in this period.
                        </p>
                        <details className="mt-3 text-[14px] leading-snug text-[#9db9b5]">
                          <summary className="cursor-pointer font-semibold text-[#2dd4bf]">What these numbers miss</summary>
                          <p className="mt-2">
                            Android and desktop Chrome or Edge report an install; iPhones never do, so iPhone users show up only when they open the app from their home screen.
                            Uninstalls cannot be seen, and someone who clears their browser or uses two devices is counted twice. Counting started the day tracking was switched on.
                          </p>
                        </details>
                      </>
                    ) : (
                      <p className="text-[16px] text-[#9db9b5]">Install tracking is not switched on yet.</p>
                    )}
                  </Card>
                  <Card title="People registered" sub="All time">
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#1f3b3c] bg-[#0f2021] p-4">
                        <div className="text-[40px] font-extrabold leading-none text-[#2dd4bf]">{totalFamilies?.toLocaleString("en-US") ?? "–"}</div>
                        <div className="mt-1 text-[17px]">families</div>
                      </div>
                      <div className="rounded-2xl border border-[#1f3b3c] bg-[#0f2021] p-4">
                        <div className="text-[40px] font-extrabold leading-none text-[#2dd4bf]">{totalPatients?.toLocaleString("en-US") ?? "–"}</div>
                        <div className="mt-1 text-[17px]">patients (family members)</div>
                      </div>
                    </div>
                  </Card>
                </div>

                <section className="rounded-3xl bg-[#f2f8f6] p-4 text-ink-900 sm:p-6" aria-label="Doctor views and page interest">
                  <h2 className="text-[19px] font-extrabold">Doctor views and page interest</h2>
                  <p className="mt-1 text-[15px] text-ink-500">Admin only. These two boxes keep their own period buttons and Excel downloads.</p>
                  <div className="mt-4 space-y-6">
                    {raw && <AdminPageInterest views={raw.views.filter((v) => dayKey(v.created_at) >= addDays(dayKey(now), -29))} />}
                    <AdminDoctorViews />
                  </div>
                </section>

                <p className="pb-6 text-[14px] leading-relaxed text-[#9db9b5]">
                  Anonymous, aggregated counts. A &ldquo;visitor&rdquo; is a device or browser, not a named person. No names, phone numbers or exact locations.
                  Traffic is counted only on the public site (never inside a signed-in dashboard), with no third-party analytics and no IP address stored, so treat it as
                  directionally accurate. Revenue and patient counts are for admin only and are left out of the partner report. Days run midnight to midnight in Pakistan time;
                  the comparison is with {longDate(prevPeriod.startKey)} to {longDate(prevPeriod.endKey)}.
                </p>
              </div>
            )}
          </div>

          {sheet && (
            <div className="fixed inset-0 z-50 flex items-end sm:hidden" role="dialog" aria-modal="true" aria-label="Export this page" onKeyDown={(e) => e.key === "Escape" && setSheet(false)}>
              <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60" onClick={() => setSheet(false)} />
              <div className="relative w-full rounded-t-3xl border border-[#1f3b3c] bg-[#132527] p-5 pb-8">
                <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-[#35504f]" />
                <h2 className="text-[22px] font-extrabold">Export this page</h2>
                <div className="mt-4 space-y-3">
                  <button type="button" disabled={!!busy} onClick={() => doExport("pdf")} className="flex min-h-[72px] w-full items-center gap-4 rounded-2xl bg-[#2dd4bf] p-4 text-left text-[#062a27] disabled:opacity-60">
                    <span className="text-[28px]" aria-hidden="true">📄</span>
                    <span><span className="block text-[18px] font-extrabold">{busy === "pdf" ? "Preparing…" : "Partner report (PDF)"}</span><span className="block text-[15px]">Traffic and growth only. No revenue, no patient counts.</span></span>
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => doExport("png")} className="flex min-h-[72px] w-full items-center gap-4 rounded-2xl border border-[#1f3b3c] bg-[#0f2021] p-4 text-left disabled:opacity-60">
                    <span className="text-[28px]" aria-hidden="true">🖼</span>
                    <span><span className="block text-[18px] font-extrabold">{busy === "png" ? "Preparing…" : "Save as image"}</span><span className="block text-[15px] text-[#9db9b5]">Whole page, ready to send on WhatsApp</span></span>
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => doExport("csv")} className="flex min-h-[72px] w-full items-center gap-4 rounded-2xl border border-[#1f3b3c] bg-[#0f2021] p-4 text-left disabled:opacity-60">
                    <span className="text-[28px]" aria-hidden="true">📊</span>
                    <span><span className="block text-[18px] font-extrabold">Download CSV</span><span className="block text-[15px] text-[#9db9b5]">The numbers for {period.days} day{period.days === 1 ? "" : "s"}, opens in Excel</span></span>
                  </button>
                </div>
                <button type="button" onClick={() => setSheet(false)} className="mt-4 min-h-[48px] w-full text-[16px] font-semibold text-[#9db9b5]">Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminGuard>
  );
}
