// Business metrics page (dark theme, periods, exports) with mocked Supabase and a stored admin
// session. Run with the dev server on :3100 (node _t/metrics_e2e.cjs). SHOTS=dir for screenshots.
const { chromium } = require("playwright");
const fs = require("fs");
const BASE = "http://localhost:3100";
const OUT = process.env.SHOTS || "_t/";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const ADMIN = "00000000-0000-0000-0000-00000000a001";
const jwt = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: ADMIN, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 7200 })}.sig`;
const session = { access_token: jwt, refresh_token: "r", token_type: "bearer", expires_in: 7200, expires_at: Math.floor(Date.now() / 1000) + 7200, user: { id: ADMIN, aud: "authenticated", role: "authenticated", email: "admin@x.com", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" } };
let fails = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };

// deterministic sample data over the last 75 days
const DAY = 864e5;
const NOW = Date.now();
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const views = [], consultations = [], payments = [], flow = [], installs = [], opens = [];
const hosts = [null, null, "www.google.com", "www.google.com", "www.google.com", "l.wa.me", "l.facebook.com", "l.instagram.com", "example.org"];
const pages = ["/", "/", "/", "/locator", "/locator", "/doctors", "/book", "/how-it-works"];
for (let d = 74; d >= 0; d--) {
  const n = 25 + Math.floor(rnd() * 40) + (74 - d);
  for (let i = 0; i < n; i++) {
    const t = new Date(NOW - d * DAY - Math.floor(rnd() * 12 * 3600e3)).toISOString();
    views.push({ path: pages[Math.floor(rnd() * pages.length)], referrer_host: hosts[Math.floor(rnd() * hosts.length)], visitor_id: `v${d}-${i % Math.max(10, n - 8)}`, created_at: t });
  }
  for (let i = 0; i < Math.floor(rnd() * 4); i++) {
    const t = new Date(NOW - d * DAY - Math.floor(rnd() * 10 * 3600e3)).toISOString();
    consultations.push({ status: rnd() > 0.2 ? "completed" : "pending", created_at: t });
    payments.push({ status: "succeeded", amount: 500 + Math.floor(rnd() * 8) * 100, refunded_amount: rnd() > 0.9 ? 500 : null, created_at: t });
  }
  if (rnd() > 0.5) flow.push({ account_id: `a${d}`, relationship: "self", created_at: new Date(NOW - d * DAY).toISOString() });
  if (rnd() > 0.6) { installs.push({ event_type: "installed", platform: rnd() > 0.3 ? "android" : "desktop", visitor_id: `i${d}`, created_at: new Date(NOW - d * DAY).toISOString() }); }
  for (let k = 0; k < 2; k++) opens.push({ event_type: "app_opened", platform: ["android", "ios", "desktop"][Math.floor(rnd() * 3)], visitor_id: `i${d}-${k}`, created_at: new Date(NOW - d * DAY).toISOString() });
}
const TODAY_KEY = new Date(NOW + 5 * 3600e3).toISOString().slice(0, 10);

(async () => {
  const browser = await chromium.launch();
  const mk = async (viewport, extra = {}) => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, acceptDownloads: true, ...extra });
    await ctx.addInitScript(([k, v]) => { localStorage.setItem(k, v); const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.addEventListener("DOMContentLoaded", () => document.head.appendChild(st)); }, ["sb-localhost-auth-token", JSON.stringify(session)]);
    const page = await ctx.newPage();
    const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    // honours offset and limit like PostgREST does, so paging stops on a short page
    const filt = (rows, r) => {
      const u = new URL(r.request().url());
      const g = u.searchParams.get("created_at");
      const since = g && g.startsWith("gte.") ? Date.parse(g.slice(4)) : 0;
      const all = rows.filter((x) => Date.parse(x.created_at) >= since).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
      // postgrest-js turns .range(a, b) into ?offset=a&limit=n
      const off = +(u.searchParams.get("offset") || 0), lim = u.searchParams.get("limit");
      return lim ? all.slice(off, off + +lim) : all.slice(off);
    };
    const seen = { sinceViews: [] };
    await page.route("**/auth/v1/**", (r) => json(r, session.user));
    await page.route("**/rest/v1/admin_profiles*", (r) => json(r, { id: ADMIN, full_name: "Admin", created_at: "2026-01-01T00:00:00Z" }));
    await page.route("**/rest/v1/site_page_views*", (r) => {
      if (r.request().method() === "HEAD") return r.fulfill({ status: 200, headers: { "content-range": `0-0/${views.length}` }, body: "" });
      seen.sinceViews.push(new URL(r.request().url()).searchParams.get("created_at"));
      return json(r, filt(views, r));
    });
    await page.route("**/rest/v1/consultations*", (r) => json(r, filt(consultations, r)));
    await page.route("**/rest/v1/payments*", (r) => json(r, filt(payments, r)));
    await page.route("**/rest/v1/app_install_events*", (r) => { const u = new URL(r.request().url()); const et = (u.searchParams.get("event_type") || "").replace("eq.", ""); return json(r, filt(et === "installed" ? installs : opens, r)); });
    await page.route("**/rest/v1/doctor_events*", (r) => json(r, []));
    await page.route("**/rest/v1/rpc/*", (r) => { const name = r.request().url().split("/rpc/")[1].split("?")[0]; if (name === "admin_patient_flow_rows") return json(r, filt(flow, r)); if (name === "admin_doctor_view_stats") return json(r, []); return json(r, null); });
    return { ctx, page, seen };
  };

  // ---------------- desktop
  const d = await mk({ width: 1440, height: 1000 });
  const p = d.page;
  const errors = []; p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(BASE + "/admin/metrics", { waitUntil: "domcontentloaded", timeout: 120000 });
  await p.waitForSelector('[data-testid="tile-unique-visitors"]', { timeout: 120000 });
  const body = async () => p.textContent("body");
  ok(await p.locator('[data-testid="metrics-dark"]').count() === 1, "dark layout is shown");
  const bg = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="metrics-dark"]')).backgroundColor);
  ok(bg === "rgb(14, 27, 28)", "dark background colour " + bg);
  ok((await body()).includes("Metrics") && (await body()).includes("Family Medic · Admin"), "title and eyebrow");
  for (const t of ["unique visitors", "page views", "new families", "bookings started", "revenue collected", "refunded"]) ok((await body()).includes(t), "tile: " + t);
  ok((await body()).includes("Visitors per day") && (await body()).includes("Revenue per day"), "both charts present");
  ok((await body()).includes("Where visitors come from") && (await body()).includes("From visit to consultation"), "sources and funnel present");
  ok((await body()).includes("Top pages") && (await body()).includes("Installed app") && (await body()).includes("People registered"), "bottom cards present");
  ok((await body()).includes("Doctor views and page interest"), "older doctor-views and page-interest boxes kept");
  ok((await body()).includes("% vs previous 30 days"), "comparison with the previous 30 days");
  ok(/Peak \d+/.test(await body()), "peak label on visitors chart");
  ok(/Best day:/.test(await body()), "best day label on revenue chart");
  const src = await p.locator("body").innerText();
  ok(/Google search/.test(src) && /WhatsApp/.test(src) && /Facebook/.test(src) && /Direct/.test(src), "sources are grouped into names");
  await p.screenshot({ path: OUT + "metrics-desktop-30d.png", fullPage: true });

  // minimum font sizes (bigger-fonts requirement): nothing visible in the dark area under 14px
  const small = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('[data-testid="metrics-dark"] *').forEach((el) => {
      if (el.closest("section[aria-label='Doctor views and page interest']")) return;
      const cs = getComputedStyle(el);
      const txt = Array.from(el.childNodes).filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(" ");
      if (txt && parseFloat(cs.fontSize) < 14) out.push(cs.fontSize + " " + txt.slice(0, 40));
    });
    return out;
  });
  ok(small.length === 0, "no text under 14px in the dark part" + (small.length ? " -> " + JSON.stringify(small.slice(0, 5)) : ""));

  // periods
  const since30 = d.seen.sinceViews.map((s) => Date.parse(s.slice(4)));
  await p.getByRole("button", { name: "Today", exact: true }).click();
  await p.waitForTimeout(400);
  ok((await body()).includes("vs yesterday"), "Today compares with yesterday");
  await p.getByRole("button", { name: "7 days", exact: true }).click();
  await p.waitForTimeout(300);
  ok((await body()).includes("vs previous 7 days"), "7 days compares with the previous 7 days");
  const loadsBefore = d.seen.sinceViews.length;
  await p.getByRole("button", { name: "90 days", exact: true }).click();
  await p.waitForFunction(() => document.body.innerText.includes("previous 90 days"), null, { timeout: 20000 }).catch(() => {});
  ok(d.seen.sinceViews.length > loadsBefore, "90 days reads further back");
  ok((await body()).includes("previous 90 days"), "90 days compares with the previous 90 days");
  const axis90 = await p.locator('[data-testid="line-chart"]').first().textContent();
  ok(axis90.length > 0, "90 day chart renders");
  await p.screenshot({ path: OUT + "metrics-desktop-90d.png", fullPage: true });
  await p.getByRole("button", { name: "30 days", exact: true }).click();
  await p.waitForTimeout(300);
  const loads2 = d.seen.sinceViews.length;
  await p.getByRole("button", { name: "7 days", exact: true }).click();
  await p.waitForTimeout(300);
  ok(d.seen.sinceViews.length === loads2, "going back to a shorter period does not reload");

  // custom range
  await p.getByRole("button", { name: /Custom/ }).click();
  await p.waitForSelector('[data-testid="custom-range"]');
  await p.getByLabel("From date").fill(new Date(NOW - 20 * DAY + 5 * 3600e3).toISOString().slice(0, 10));
  await p.getByLabel("To date").fill(new Date(NOW - 10 * DAY + 5 * 3600e3).toISOString().slice(0, 10));
  await p.getByRole("button", { name: "Show these dates" }).click();
  await p.waitForTimeout(500);
  ok((await body()).includes("those 11 days") || (await body()).includes("vs previous 11 days"), "custom range of 11 days applied");
  await p.getByLabel("From date").fill("2025-01-01");
  await p.getByRole("button", { name: "Show these dates" }).click();
  ok((await p.textContent('[data-testid="custom-range"]')).includes("up to 180 days"), "a range over 180 days is refused with a message");
  await p.getByRole("button", { name: "30 days", exact: true }).click();
  await p.waitForTimeout(300);

  // exports (desktop buttons)
  const dl = async (name) => { const [dlw] = await Promise.all([p.waitForEvent("download", { timeout: 20000 }), p.getByRole("button", { name }).click()]); const path = OUT + "dl-" + dlw.suggestedFilename(); await dlw.saveAs(path); return { f: dlw.suggestedFilename(), path }; };
  const csv = await dl("CSV");
  const csvText = fs.readFileSync(csv.path, "utf8");
  ok(/family-medic-metrics-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv/.test(csv.f), "csv file name " + csv.f);
  ok(csvText.includes("Revenue collected after refunds") && csvText.includes("Unique visitors") && csvText.includes("Where visitors come from"), "csv has summary and sources");
  ok(csvText.split("\n").filter((l) => /^\d{4}-\d{2}-\d{2},/.test(l)).length === 30, "csv has one row per day (30)");
  const pdf = await dl("Partner report (PDF)");
  const pdfBuf = fs.readFileSync(pdf.path);
  ok(pdfBuf.slice(0, 5).toString() === "%PDF-" && pdfBuf.length > 2000, "partner report is a PDF " + pdf.f + " " + pdfBuf.length + " bytes");
  const png = await dl("Image");
  const pngBuf = fs.readFileSync(png.path);
  ok(pngBuf.slice(1, 4).toString() === "PNG" && pngBuf.length > 20000, "image is a PNG " + pngBuf.length + " bytes");
  ok(errors.length === 0, "no page errors" + (errors.length ? " " + errors[0] : ""));
  await d.ctx.close();

  // ---------------- phone
  const ph = await mk({ width: 390, height: 844 }, { deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const q = ph.page;
  await q.goto(BASE + "/admin/metrics", { waitUntil: "domcontentloaded", timeout: 120000 });
  await q.waitForSelector('[data-testid="tile-unique-visitors"]', { timeout: 120000 });
  const hscroll = await q.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(hscroll <= 1, "no sideways scrolling on a phone (overflow " + hscroll + "px)");
  ok(await q.getByRole("button", { name: /Export/ }).isVisible(), "single Export button on the phone");
  ok(!(await q.getByRole("button", { name: "Partner report (PDF)" }).first().isVisible().catch(() => false)), "three desktop buttons hidden on the phone");
  await q.screenshot({ path: OUT + "metrics-phone-top.png" });
  await q.screenshot({ path: OUT + "metrics-phone-full.png", fullPage: true });
  const cols = await q.evaluate(() => { const t = document.querySelectorAll('[data-testid^="tile-"]'); const xs = new Set(Array.from(t).map((e) => Math.round(e.getBoundingClientRect().left))); return xs.size; });
  ok(cols === 2, "stat tiles in two columns on the phone (" + cols + ")");
  const tooSmallTap = await q.evaluate(() => Array.from(document.querySelectorAll('[data-testid="metrics-dark"] button')).filter((b) => b.offsetParent && !b.closest("section[aria-label='Doctor views and page interest']") && b.getBoundingClientRect().height < 44).map((b) => b.textContent.trim().slice(0, 20)));
  ok(tooSmallTap.length === 0, "all buttons at least 44px tall" + (tooSmallTap.length ? " -> " + tooSmallTap : ""));
  await q.getByRole("button", { name: /Export/ }).click();
  await q.waitForSelector('[aria-label="Export this page"]');
  const dialog = await q.locator('[aria-label="Export this page"]').textContent();
  ok(dialog.includes("Export this page") && dialog.includes("Partner report (PDF)") && dialog.includes("Traffic and growth only. No revenue, no patient counts.") && dialog.includes("Save as image") && dialog.includes("Whole page, ready to send on WhatsApp") && dialog.includes("Download CSV"), "export sheet text matches the mockup");
  await q.screenshot({ path: OUT + "metrics-phone-export.png" });
  const [dlp] = await Promise.all([q.waitForEvent("download", { timeout: 20000 }), q.getByRole("button", { name: /Download CSV/ }).click()]);
  ok(dlp.suggestedFilename().endsWith(".csv"), "CSV from the sheet downloads");
  await q.waitForTimeout(300);
  ok((await q.locator('[aria-label="Export this page"]').count()) === 0, "sheet closes after export");
  await q.getByRole("button", { name: /Export/ }).click();
  await q.locator('[aria-label="Export this page"] button[aria-label="Close"]').click({ position: { x: 10, y: 10 } });
  ok((await q.locator('[aria-label="Export this page"]').count()) === 0, "sheet closes with the backdrop");
  await ph.ctx.close();

  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})();
