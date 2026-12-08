// Exports for the admin Business metrics page: CSV (everything), a PNG of the whole page for
// WhatsApp, and a partner report PDF that holds traffic and growth only.
//
// The partner report deliberately leaves out money, refunds, families and patients registered,
// and bookings or consultations. Those are for admin only (the page says so too).

import {
  PLATFORM_LABELS, compactPkr, deltaText, longDate, niceScale, pctChange, previousPeriod, rangeText, shortDate, ratioText,
  type AppStats, type PeriodStats,
} from "@/lib/metricsData";

export interface ExportInput {
  stats: PeriodStats;
  prev: PeriodStats;
  app: AppStats | null;
  totalFamilies: number | null;
  totalPatients: number | null;
  generatedAt: Date;
}

export function fileStem(stats: PeriodStats): string {
  return `family-medic-metrics-${stats.period.startKey}-to-${stats.period.endKey}`;
}

function prevLabel(stats: PeriodStats): string {
  return stats.period.days === 1 ? "yesterday" : `previous ${stats.period.days} days`;
}

// ------------------------------------------------------------------ CSV
function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function buildCsv(x: ExportInput): string {
  const { stats: s, prev: p } = x;
  const rows: (string | number)[][] = [];
  rows.push(["Family Medic metrics (admin)"]);
  rows.push(["Period", `${s.period.startKey} to ${s.period.endKey}`, `${s.period.days} day(s), Pakistan time`]);
  rows.push(["Generated", x.generatedAt.toISOString()]);
  rows.push([]);
  rows.push(["Summary", "This period", "Previous period"]);
  rows.push(["Unique visitors", s.uniqueVisitors, p.uniqueVisitors]);
  rows.push(["Page views", s.pageViews, p.pageViews]);
  rows.push(["New families", s.newFamilies, p.newFamilies]);
  rows.push(["New patients", s.newPatients, p.newPatients]);
  rows.push(["Bookings started", s.bookingsStarted, p.bookingsStarted]);
  rows.push(["Consultations completed", s.completed, p.completed]);
  rows.push(["Revenue collected after refunds (PKR)", s.revenue, p.revenue]);
  rows.push(["Refunded (PKR)", s.refunded, p.refunded]);
  rows.push(["Payments with a refund", s.refundCount, p.refundCount]);
  if (x.totalFamilies !== null) rows.push(["Families registered (all time)", x.totalFamilies]);
  if (x.totalPatients !== null) rows.push(["Patients registered (all time)", x.totalPatients]);
  rows.push([]);
  rows.push(["Day", "Unique visitors", "Page views", "Bookings started", "New families", "Revenue after refunds (PKR)", "Refunded (PKR)"]);
  for (const d of s.series) rows.push([d.day, d.visitors, d.views, d.bookings, d.newFamilies, d.revenue, d.refunded]);
  rows.push([]);
  rows.push(["Where visitors come from", "Visitors"]);
  for (const r of s.sources) rows.push([r.name, r.visitors]);
  rows.push([]);
  rows.push(["Top pages", "Page views"]);
  for (const r of s.topPages) rows.push([r.path, r.views]);
  if (x.app) {
    rows.push([]);
    rows.push(["Installed app", "People"]);
    rows.push(["New installs detected in the period", x.app.installsInPeriod]);
    rows.push(["People who opened the app in the period", x.app.activeInPeriod]);
    rows.push(["Installs detected (all time)", x.app.installsAllTime]);
    for (const r of x.app.byPlatform) rows.push([`Opened the app: ${r.label}`, r.people]);
  }
  rows.push([]);
  rows.push(["Note", "Anonymous aggregated counts. A visitor is a device or browser, not a named person. Revenue and patient counts are for admin only."]);
  // BOM so Excel reads the file as UTF-8
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ------------------------------------------------------------------ PNG (whole page)
const C = {
  bg: "#0e1b1c", card: "#132527", border: "#1f3b3c", text: "#eaf6f4", muted: "#9db9b5", accent: "#2dd4bf",
  accentDim: "#2a6a66", bar: "#35504f", area: "rgba(45,212,191,0.22)",
};
const FONT = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/** Draws the whole page as one tall dark image (1080 px wide) and returns it as a PNG blob. */
export async function renderPng(x: ExportInput): Promise<Blob> {
  const { stats: s, prev: p } = x;
  const W = 1080, PAD = 40, GAP = 20, SCALE = 2;
  const colW = (W - PAD * 2 - GAP) / 2;
  const tileW = (W - PAD * 2 - GAP * 2) / 3;
  const pl = prevLabel(s);

  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = 3000 * SCALE; // trimmed at the end
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, 3000);

  const text = (t: string, px: number, py: number, size: number, color = C.text, weight = 500, align: CanvasTextAlign = "left") => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(t, px, py);
  };
  const card = (cx: number, cy: number, w: number, h: number) => {
    rr(ctx, cx, cy, w, h, 22);
    ctx.fillStyle = C.card; ctx.fill();
    ctx.strokeStyle = C.border; ctx.lineWidth = 1.5; ctx.stroke();
  };

  let y = PAD;
  text("FAMILY MEDIC · ADMIN", PAD, y + 16, 18, C.accent, 800);
  text("Metrics", PAD, y + 66, 54, C.text, 800);
  text(`Site traffic, bookings and revenue · anonymous counts · ${rangeText(s.period)}`, PAD, y + 100, 20, C.muted, 500);
  y += 140;

  // six tiles
  const tiles: { v: string; label: string; sub: string }[] = [
    { v: s.uniqueVisitors.toLocaleString("en-US"), label: "unique visitors", sub: deltaText(s.uniqueVisitors, p.uniqueVisitors, pl) },
    { v: s.pageViews.toLocaleString("en-US"), label: "page views", sub: deltaText(s.pageViews, p.pageViews, pl) },
    { v: String(s.newFamilies), label: "new families", sub: x.totalFamilies !== null ? `${x.totalFamilies.toLocaleString("en-US")} in total` : "" },
    { v: String(s.bookingsStarted), label: "bookings started", sub: `${s.completed} completed (${ratioText(s.completed, s.bookingsStarted)})` },
    { v: compactPkr(s.revenue).replace("PKR ", "PKR "), label: "revenue collected", sub: "after refunds" },
    { v: compactPkr(s.refunded), label: "refunded", sub: `${s.refundCount} refund${s.refundCount === 1 ? "" : "s"}` },
  ];
  tiles.forEach((t, i) => {
    const cx = PAD + (i % 3) * (tileW + GAP);
    const cy = y + Math.floor(i / 3) * (150 + GAP);
    card(cx, cy, tileW, 150);
    text(t.v, cx + 22, cy + 62, 44, C.accent, 800);
    text(t.label, cx + 22, cy + 95, 20, C.text, 500);
    ctx.font = `600 17px ${FONT}`;
    const lines = wrapText(ctx, t.sub, tileW - 44).slice(0, 2);
    lines.forEach((l, k) => text(l, cx + 22, cy + 122 + k * 21, 17, C.accent, 600));
  });
  y += 150 * 2 + GAP + GAP;

  // line chart
  const lineChart = (cx: number, cy: number, w: number, h: number, title: string, sub: string, vals: number[], labels: string[], peakText: string | null) => {
    card(cx, cy, w, h);
    text(title, cx + 24, cy + 40, 24, C.text, 800);
    text(sub, cx + 24, cy + 66, 17, C.muted, 500);
    const gx = cx + 70, gy = cy + 96, gw = w - 70 - 30, gh = h - 96 - 52;
    const max = niceScale(Math.max(1, ...vals)).max;
    ctx.strokeStyle = C.border; ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const ly = gy + gh - (gh * i) / 3;
      ctx.beginPath(); ctx.moveTo(gx, ly); ctx.lineTo(gx + gw, ly); ctx.stroke();
      text(String(Math.round((max * i) / 3)), gx - 12, ly + 6, 16, C.muted, 500, "right");
    }
    const n = vals.length;
    const px = (i: number) => gx + (n <= 1 ? gw / 2 : (gw * i) / (n - 1));
    const py = (v: number) => gy + gh - (gh * v) / max;
    if (n > 0) {
      ctx.beginPath(); ctx.moveTo(px(0), gy + gh);
      vals.forEach((v, i) => ctx.lineTo(px(i), py(v)));
      ctx.lineTo(px(n - 1), gy + gh); ctx.closePath(); ctx.fillStyle = C.area; ctx.fill();
      ctx.beginPath(); vals.forEach((v, i) => (i === 0 ? ctx.moveTo(px(i), py(v)) : ctx.lineTo(px(i), py(v))));
      ctx.strokeStyle = C.accent; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke();
      ctx.beginPath(); ctx.arc(px(n - 1), py(vals[n - 1]), 5, 0, Math.PI * 2); ctx.fillStyle = C.accent; ctx.fill();
    }
    text(labels[0] ?? "", gx, cy + h - 18, 16, C.muted, 500, "left");
    text(labels[1] ?? "", gx + gw / 2, cy + h - 18, 16, C.muted, 500, "center");
    text(labels[2] ?? "", gx + gw, cy + h - 18, 16, C.muted, 500, "right");
    if (peakText) text(peakText, cx + w - 30, cy + 40, 17, C.accent, 700, "right");
  };
  const mid = (a: string[]) => a[Math.floor((a.length - 1) / 2)] ?? "";
  const dayLabels = s.series.map((d) => shortDate(d.day));
  lineChart(PAD, y, W - PAD * 2, 330, "Visitors per day", `Unique visitors, ${s.period.label}`, s.series.map((d) => d.visitors),
    [dayLabels[0] ?? "", mid(dayLabels), dayLabels[dayLabels.length - 1] ?? ""], s.peakVisitors ? `Peak ${s.peakVisitors.visitors}` : null);
  y += 330 + GAP;

  // bars chart (revenue)
  card(PAD, y, W - PAD * 2, 330);
  text("Revenue per day", PAD + 24, y + 40, 24, C.text, 800);
  text(`PKR collected after refunds, ${s.period.label}`, PAD + 24, y + 66, 17, C.muted, 500);
  if (s.bestRevenue) text(`Best day: ${compactPkr(s.bestRevenue.revenue).replace("PKR ", "")}`, W - PAD - 30, y + 40, 17, C.accent, 700, "right");
  {
    const gx = PAD + 90, gy = y + 96, gw = W - PAD * 2 - 90 - 30, gh = 330 - 96 - 52;
    const vals = s.series.map((d) => d.revenue);
    const max = niceScale(Math.max(1, ...vals)).max;
    ctx.strokeStyle = C.border; ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const ly = gy + gh - (gh * i) / 3;
      ctx.beginPath(); ctx.moveTo(gx, ly); ctx.lineTo(gx + gw, ly); ctx.stroke();
      text(compactPkr((max * i) / 3).replace("PKR ", ""), gx - 12, ly + 6, 16, C.muted, 500, "right");
    }
    const n = Math.max(1, vals.length), slot = gw / n, bw = Math.max(2, slot * 0.62);
    const bestIdx = s.bestRevenue ? s.series.findIndex((d) => d.day === s.bestRevenue!.day) : -1;
    vals.forEach((v, i) => {
      const bh = (gh * v) / max;
      ctx.fillStyle = i === bestIdx ? C.accent : C.accentDim;
      rr(ctx, gx + slot * i + (slot - bw) / 2, gy + gh - bh, bw, bh, Math.min(3, bw / 2)); ctx.fill();
    });
    text(dayLabels[0] ?? "", gx, y + 330 - 18, 16, C.muted, 500, "left");
    text(mid(dayLabels), gx + gw / 2, y + 330 - 18, 16, C.muted, 500, "center");
    text(dayLabels[dayLabels.length - 1] ?? "", gx + gw, y + 330 - 18, 16, C.muted, 500, "right");
  }
  y += 330 + GAP;

  // list card helper: rows of label + bar + value
  const listCard = (cx: number, cy: number, w: number, title: string, sub: string, rows: { label: string; value: number }[], note?: string) => {
    const rowH = 54;
    const noteLines = note ? (ctx.font = `500 17px ${FONT}`, wrapText(ctx, note, w - 48)) : [];
    const h = 92 + Math.max(1, rows.length) * rowH + (noteLines.length ? noteLines.length * 22 + 14 : 0) + 18;
    card(cx, cy, w, h);
    text(title, cx + 24, cy + 40, 24, C.text, 800);
    text(sub, cx + 24, cy + 66, 17, C.muted, 500);
    const top = Math.max(1, ...rows.map((r) => r.value));
    rows.forEach((r, i) => {
      const ry = cy + 92 + i * rowH;
      text(r.label, cx + 24, ry + 20, 19, C.text, 500);
      text(r.value.toLocaleString("en-US"), cx + w - 24, ry + 20, 19, C.text, 700, "right");
      rr(ctx, cx + 24, ry + 30, w - 48, 10, 5); ctx.fillStyle = "#0f2021"; ctx.fill();
      rr(ctx, cx + 24, ry + 30, Math.max(8, ((w - 48) * r.value) / top), 10, 5); ctx.fillStyle = i === 0 ? C.accent : C.bar; ctx.fill();
    });
    if (!rows.length) text("Nothing recorded yet.", cx + 24, cy + 118, 18, C.muted, 500);
    noteLines.forEach((l, i) => text(l, cx + 24, cy + 92 + Math.max(1, rows.length) * rowH + 22 + i * 22, 17, C.muted, 500));
    return h;
  };
  const h1 = listCard(PAD, y, colW, "Where visitors come from", s.period.label, s.sources.map((r) => ({ label: r.name, value: r.visitors })));
  const h2 = listCard(PAD + colW + GAP, y, colW, "From visit to consultation", "Visitors, bookings started, completed", [
    { label: "Visitors", value: s.uniqueVisitors }, { label: "Started a booking", value: s.bookingsStarted }, { label: "Completed a consultation", value: s.completed },
  ], `${ratioText(s.bookingsStarted, s.uniqueVisitors)} of visitors started a booking; ${ratioText(s.completed, s.bookingsStarted)} of those completed.`);
  y += Math.max(h1, h2) + GAP;
  const h3 = listCard(PAD, y, colW, "Top pages", s.period.label, s.topPages.map((r) => ({ label: r.path, value: r.views })));
  const h4 = listCard(PAD + colW + GAP, y, colW, "Installed app", "People using the app, by phone type",
    (x.app?.byPlatform ?? []).map((r) => ({ label: r.label, value: r.people })),
    x.app ? `${x.app.installsAllTime} installs detected in total · ${x.app.activeInPeriod} people opened the app in this period.` : "Not tracked yet.");
  y += Math.max(h3, h4) + GAP;

  // registered
  card(PAD, y, W - PAD * 2, 130);
  text("People registered", PAD + 24, y + 38, 24, C.text, 800);
  text("All time", PAD + 24, y + 62, 17, C.muted, 500);
  text(x.totalFamilies === null ? "–" : x.totalFamilies.toLocaleString("en-US"), PAD + 24, y + 112, 44, C.accent, 800);
  text("families", PAD + 24 + 130, y + 112, 20, C.text, 500);
  text(x.totalPatients === null ? "–" : x.totalPatients.toLocaleString("en-US"), PAD + 420, y + 112, 44, C.accent, 800);
  text("patients (family members)", PAD + 420 + 130, y + 112, 20, C.text, 500);
  y += 130 + GAP;

  ctx.font = `500 16px ${FONT}`;
  const foot = wrapText(ctx, 'Anonymous, aggregated counts. A "visitor" is a device or browser, not a named person. No names, phone numbers or exact locations. Revenue and patient counts are for admin only and are left out of the partner report.', W - PAD * 2);
  foot.forEach((l, i) => text(l, PAD, y + 18 + i * 22, 16, C.muted, 500));
  y += foot.length * 22 + PAD;

  const out = document.createElement("canvas");
  out.width = W * SCALE;
  out.height = Math.ceil(y * SCALE);
  out.getContext("2d")!.drawImage(canvas, 0, 0);
  return await new Promise<Blob>((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error("png failed"))), "image/png"));
}

// ------------------------------------------------------------------ Partner report (PDF)
export async function renderPartnerPdf(x: ExportInput): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const { stats: s, prev: p } = x;
  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const W = 595.28, H = 841.89, M = 48, CW = W - M * 2;
  const teal = rgb(0.04, 0.32, 0.29), tealLight = rgb(0.784, 0.929, 0.902), ink = rgb(0.06, 0.09, 0.09), grey = rgb(0.38, 0.43, 0.43), line = rgb(0.85, 0.87, 0.87), mint = rgb(0.18, 0.83, 0.75);
  const page = pdf.addPage([W, H]);
  const safe = (t: string) => t.replace(/[^\x20-\x7E]/g, "-");
  const draw = (t: string, px: number, py: number, size: number, font = reg, color = ink) => page.drawText(safe(t), { x: px, y: py, size, font, color });
  const right = (t: string, px: number, py: number, size: number, font = reg, color = ink) => draw(t, px - font.widthOfTextAtSize(safe(t), size), py, size, font, color);

  page.drawRectangle({ x: 0, y: H - 74, width: W, height: 74, color: teal });
  draw("Family Medic", M, H - 34, 22, bold, rgb(1, 1, 1));
  draw("Digital Family Clinic · thefamilymedic.com".replace("·", "-"), M, H - 54, 10, reg, rgb(0.85, 0.95, 0.93));

  let y = H - 74 - 34;
  draw("Traffic and growth report", M, y, 19, bold);
  y -= 20;
  draw(`${rangeText(s.period)} (${s.period.days} day${s.period.days === 1 ? "" : "s"}, Pakistan time)`, M, y, 11, reg, grey);
  y -= 14;
  draw(`Prepared ${longDate(`${x.generatedAt.toISOString().slice(0, 10)}`)}`, M, y, 10, reg, grey);
  y -= 22;

  const pl = prevLabel(s);
  const tiles = [
    { v: s.uniqueVisitors.toLocaleString("en-US"), l: "Unique visitors", d: deltaText(s.uniqueVisitors, p.uniqueVisitors, pl) },
    { v: s.pageViews.toLocaleString("en-US"), l: "Page views", d: deltaText(s.pageViews, p.pageViews, pl) },
    { v: x.app ? String(x.app.activeInPeriod) : "-", l: "People using the app", d: x.app ? `${x.app.installsAllTime} installs detected in total` : "" },
  ];
  const tw = (CW - 24) / 3;
  tiles.forEach((t, i) => {
    const tx = M + i * (tw + 12);
    page.drawRectangle({ x: tx, y: y - 74, width: tw, height: 74, color: rgb(0.96, 0.98, 0.98), borderColor: line, borderWidth: 0.75 });
    draw(t.v, tx + 12, y - 30, 22, bold, teal);
    draw(t.l, tx + 12, y - 46, 10, bold);
    draw(t.d.length > 34 ? t.d.slice(0, 33) + "." : t.d, tx + 12, y - 62, 8, reg, grey);
  });
  y -= 74 + 26;

  // visitors per day line chart
  draw("Visitors per day", M, y, 12, bold, teal);
  y -= 8;
  const gx = M + 34, gw = CW - 34, gh = 120, gy = y - gh - 6;
  const vals = s.series.map((d) => d.visitors);
  const max = niceScale(Math.max(1, ...vals)).max;
  for (let i = 0; i <= 3; i++) {
    const ly = gy + (gh * i) / 3;
    page.drawLine({ start: { x: gx, y: ly }, end: { x: gx + gw, y: ly }, thickness: 0.5, color: line });
    right(String(Math.round((max * i) / 3)), gx - 6, ly - 3, 8, reg, grey);
  }
  const n = vals.length;
  const px = (i: number) => gx + (n <= 1 ? gw / 2 : (gw * i) / (n - 1));
  const py = (v: number) => gy + (gh * v) / max;
  for (let i = 1; i < n; i++) page.drawLine({ start: { x: px(i - 1), y: py(vals[i - 1]) }, end: { x: px(i), y: py(vals[i]) }, thickness: 1.6, color: mint });
  if (n === 1) page.drawCircle({ x: px(0), y: py(vals[0]), size: 2.5, color: mint });
  const lab = s.series.map((d) => shortDate(d.day));
  draw(lab[0] ?? "", gx, gy - 14, 8, reg, grey);
  const midLab = lab[Math.floor((n - 1) / 2)] ?? "";
  draw(midLab, gx + gw / 2 - bold.widthOfTextAtSize(midLab, 8) / 2, gy - 14, 8, reg, grey);
  right(lab[n - 1] ?? "", gx + gw, gy - 14, 8, reg, grey);
  if (s.peakVisitors) right(`Peak ${s.peakVisitors.visitors} on ${shortDate(s.peakVisitors.day)}`, M + CW, y + 2, 9, bold, teal);
  y = gy - 34;

  const barList = (title: string, rows: { label: string; value: number }[]) => {
    draw(title, M, y, 12, bold, teal);
    y -= 16;
    const top = Math.max(1, ...rows.map((r) => r.value));
    if (!rows.length) { draw("Nothing recorded yet.", M, y, 10, reg, grey); y -= 18; }
    rows.forEach((r, i) => {
      draw(r.label.length > 44 ? r.label.slice(0, 43) + "." : r.label, M, y, 10);
      right(r.value.toLocaleString("en-US"), M + CW, y, 10, bold);
      page.drawRectangle({ x: M + 190, y: y - 1, width: CW - 190 - 50, height: 6, color: rgb(0.93, 0.95, 0.95) });
      page.drawRectangle({ x: M + 190, y: y - 1, width: Math.max(3, ((CW - 190 - 50) * r.value) / top), height: 6, color: i === 0 ? mint : rgb(0.55, 0.7, 0.68) });
      y -= 18;
    });
    y -= 12;
  };
  barList("Where visitors come from", s.sources.map((r) => ({ label: r.name, value: r.visitors })));
  barList("Top pages", s.topPages.map((r) => ({ label: r.path, value: r.views })));
  if (x.app) {
    barList("Installed app (people using the app, by phone type)", x.app.byPlatform.map((r) => ({ label: r.label, value: r.people })));
    void PLATFORM_LABELS; void pctChange; void previousPeriod;
  }

  page.drawRectangle({ x: 0, y: 0, width: W, height: 56, color: tealLight });
  draw("Anonymous, aggregated counts. A visitor is a device or browser, not a named person. No names, phone numbers or exact locations.", M, 33, 8, reg, teal);
  draw("This report covers traffic and growth only. It contains no revenue, patient or consultation figures.", M, 19, 8, bold, teal);
  return await pdf.save();
}
