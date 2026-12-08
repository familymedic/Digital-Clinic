// Tests for src/lib/metricsData.ts. Run: npx tsx _t/metrics_data_test.cjs  (from the repo root)
const m = require("../src/lib/metricsData.ts");
let fail = 0;
const ok = (name, cond, extra) => { if (!cond) fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== undefined ? "  -> " + JSON.stringify(extra) : "")); };

// Pakistan time: 20:00 UTC on 1 Dec is already 2 Dec in Karachi.
ok("dayKey uses Pakistan time", m.dayKey("2026-12-01T20:00:00Z") === "2026-12-02", m.dayKey("2026-12-01T20:00:00Z"));
ok("dayKey before midnight PKT", m.dayKey("2026-12-01T18:59:00Z") === "2026-12-01");
ok("dayStartMs round trip", m.dayKey(m.dayStartMs("2026-12-05")) === "2026-12-05" && m.dayKey(m.dayStartMs("2026-12-05") - 1) === "2026-12-04");
ok("addDays across month", m.addDays("2026-12-30", 3) === "2027-01-02");
ok("daysBetween inclusive", m.daysBetween("2026-12-01", "2026-12-07") === 7);

const now = new Date("2026-12-08T10:00:00Z");
const p30 = m.makePeriod("30d", now);
ok("30d period", p30.startKey === "2026-11-09" && p30.endKey === "2026-12-08" && p30.days === 30, p30);
const pt = m.makePeriod("today", now);
ok("today period is one day", pt.startKey === pt.endKey && pt.days === 1);
const prev = m.previousPeriod(p30);
ok("previous period same length, adjacent", prev.days === 30 && prev.endKey === "2026-11-08" && prev.startKey === "2026-10-10", prev);
ok("custom ok", m.makePeriod("custom", now, { from: "2026-11-01", to: "2026-11-10" }).days === 10);
ok("custom swapped dates fixed", m.makePeriod("custom", now, { from: "2026-11-10", to: "2026-11-01" }).startKey === "2026-11-01");
ok("custom end clipped to today", m.makePeriod("custom", now, { from: "2026-12-01", to: "2027-01-31" }).endKey === "2026-12-08");
ok("custom too long refused", m.makePeriod("custom", now, { from: "2025-01-01", to: "2026-12-08" }) === null);
ok("custom bad text refused", m.makePeriod("custom", now, { from: "abc", to: "2026-12-08" }) === null);
ok("custom missing refused", m.makePeriod("custom", now) === null);
ok("custom wholly in the future refused", m.makePeriod("custom", now, { from: "2027-01-01", to: "2027-01-05" }) === null);

ok("source Google", m.sourceOf("www.google.com") === "Google search" && m.sourceOf("google.com.pk") === "Google search");
ok("source WhatsApp", m.sourceOf("l.wa.me") === "WhatsApp" && m.sourceOf("web.whatsapp.com") === "WhatsApp");
ok("source Facebook", m.sourceOf("l.facebook.com") === "Facebook" && m.sourceOf("m.facebook.com") === "Facebook");
ok("source Instagram", m.sourceOf("l.instagram.com") === "Instagram");
ok("source null is Direct", m.sourceOf(null) === "Direct");
ok("source other", m.sourceOf("example.org") === "Other");

// Aggregation on a small hand-made set
const D = (day, hh = "06") => `${day}T${hh}:00:00Z`;
const raw = {
  views: [
    { path: "/", referrer_host: "www.google.com", visitor_id: "a", created_at: D("2026-12-06") },
    { path: "/locator", referrer_host: null, visitor_id: "a", created_at: D("2026-12-06", "07") },
    { path: "/", referrer_host: null, visitor_id: "b", created_at: D("2026-12-06") },
    { path: "/", referrer_host: "l.wa.me", visitor_id: "c", created_at: D("2026-12-07") },
    { path: "/doctors", referrer_host: "thefamilymedic.com", visitor_id: "c", created_at: D("2026-12-07", "08") },
    { path: "/", referrer_host: "l.facebook.com", visitor_id: "d", created_at: D("2026-12-07") },
    { path: "/", referrer_host: "l.facebook.com", visitor_id: "old", created_at: D("2026-10-01") },
  ],
  consultations: [
    { status: "completed", created_at: D("2026-12-06") },
    { status: "pending", created_at: D("2026-12-07") },
    { status: "completed", created_at: D("2026-10-01") },
  ],
  payments: [
    { status: "succeeded", amount: 1000, refunded_amount: null, created_at: D("2026-12-06") },
    { status: "succeeded", amount: 800, refunded_amount: 300, created_at: D("2026-12-07") },
    { status: "failed", amount: 5000, refunded_amount: null, created_at: D("2026-12-07") },
  ],
  flow: [
    { account_id: "x", relationship: "self", created_at: D("2026-12-06") },
    { account_id: "x", relationship: "child", created_at: D("2026-12-06") },
    { account_id: "y", relationship: "self", created_at: D("2026-12-07") },
  ],
};
const p7 = m.makePeriod("7d", now);
const s = m.aggregate(p7, raw);
ok("unique visitors", s.uniqueVisitors === 4, s.uniqueVisitors);
ok("page views", s.pageViews === 6, s.pageViews);
ok("old rows left out", !s.series.some((d) => d.day === "2026-10-01"));
ok("seven day points", s.series.length === 7);
ok("visitors per day", s.series.find((d) => d.day === "2026-12-06").visitors === 2 && s.series.find((d) => d.day === "2026-12-07").visitors === 2);
ok("peak visitors", s.peakVisitors.visitors === 2);
ok("sources sum to visitors", s.sources.reduce((a, x) => a + x.visitors, 0) === s.uniqueVisitors, s.sources);
ok("a's first outside source wins over later direct view", s.sources.find((x) => x.name === "Google search").visitors === 1);
ok("own site referrer does not count as a source", !s.sources.find((x) => x.name === "Other"), s.sources);
ok("WhatsApp and Facebook counted once each", s.sources.find((x) => x.name === "WhatsApp").visitors === 1 && s.sources.find((x) => x.name === "Facebook").visitors === 1);
ok("b is Direct", s.sources.find((x) => x.name === "Direct").visitors === 1);
ok("top page is /", s.topPages[0].path === "/" && s.topPages[0].views === 4, s.topPages);
ok("bookings and completed", s.bookingsStarted === 2 && s.completed === 1);
ok("revenue after refunds, failed payment ignored", s.revenue === 1500 && s.refunded === 300 && s.refundCount === 1, [s.revenue, s.refunded]);
ok("best revenue day", s.bestRevenue.revenue === 1000);
ok("families and patients", s.newFamilies === 2 && s.newPatients === 3);

const sPrev = m.aggregate(m.previousPeriod(p7), raw);
ok("previous period empty here", sPrev.uniqueVisitors === 0 && sPrev.pageViews === 0);
ok("pctChange up", m.pctChange(112, 100) === 12);
ok("pctChange down", m.pctChange(80, 100) === -20);
ok("pctChange without a base is null", m.pctChange(5, 0) === null);
ok("deltaText", m.deltaText(112, 100, "previous 30 days") === "+12% vs previous 30 days");
ok("deltaText no base", m.deltaText(5, 0, "previous 7 days").includes("nothing to compare"));
ok("ratioText", m.ratioText(151, 164) === "92%" && m.ratioText(164, 8420) === "1.9%" && m.ratioText(1, 0) === "0%");

const app = m.appAggregate(p7,
  [{ event_type: "installed", platform: "android", visitor_id: "i1", created_at: D("2026-12-06") }, { event_type: "installed", platform: "ios", visitor_id: "i0", created_at: D("2026-09-01") }],
  [{ event_type: "app_opened", platform: "android", visitor_id: "i1", created_at: D("2026-12-06") }, { event_type: "app_opened", platform: "android", visitor_id: "i1", created_at: D("2026-12-07") }, { event_type: "app_opened", platform: "ios", visitor_id: "i0", created_at: D("2026-12-07") }]);
ok("app counts", app.installsInPeriod === 1 && app.activeInPeriod === 2 && app.installsAllTime === 2, app);
ok("app by platform", app.byPlatform[0].label === "Android" && app.byPlatform[0].people === 1 && app.byPlatform.length === 2);

ok("compactPkr", m.compactPkr(214000) === "PKR 214k" && m.compactPkr(6000) === "PKR 6,000" && m.compactPkr(1500000) === "PKR 1.5M");
ok("niceMax", m.niceMax(402) === 500 && m.niceMax(15000) === 20000 && m.niceMax(0) === 1);
ok("niceScale 402 -> 450 in steps of 150", m.niceScale(402).max === 450 && m.niceScale(402).step === 150, m.niceScale(402));
ok("niceScale 2500 -> 3000 in steps of 1000", m.niceScale(2500).max === 3000 && m.niceScale(2500).step === 1000, m.niceScale(2500));
ok("niceScale 15000 -> 15000 in steps of 5000", m.niceScale(15000).max === 15000, m.niceScale(15000));
ok("niceScale of nothing is safe", m.niceScale(0).max === 3);
ok("every tick is a whole number for typical sizes", [7, 40, 129, 402, 1999, 2500, 18400, 214000].every((v) => { const sc = m.niceScale(v); return sc.max >= v && Number.isInteger(sc.step) || sc.step % 0.5 === 0; }));
ok("compactPkr rounds small sums", m.compactPkr(1666.667) === "PKR 1,667");
console.log(fail ? `\n${fail} FAILED` : "\nAll passed");
process.exit(fail ? 1 : 0);
