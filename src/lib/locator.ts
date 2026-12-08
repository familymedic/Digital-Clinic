// Family Medic Locator (migrations 0095 to 0099).
//
// Shared by the public page, the "suggest a place" form, the API routes and the
// admin screen. Nothing here calls a paid map service: distance is worked out
// in the database from plain coordinates, and "Directions" is just a Google
// Maps search link.

export type LocatorCategory = "doctor" | "pharmacy" | "therapy" | "autism" | "vaccination";

export const CATEGORY_LABEL: Record<LocatorCategory, string> = {
  doctor: "Doctors & Clinics",
  pharmacy: "Pharmacies",
  therapy: "Therapy & Rehab",
  autism: "Autism-Aware Places",
  vaccination: "Vaccination Centres",
};

// The big tiles on the home screen, in the order the owner asked for.
export const TILES: { category: LocatorCategory; title: string; blurb: string }[] = [
  { category: "doctor", title: "Doctors & Clinics", blurb: "Clinics, hospitals and labs" },
  { category: "vaccination", title: "Vaccination Centres", blurb: "Where to get children's vaccines" },
  { category: "pharmacy", title: "Pharmacies", blurb: "Find a medicine shop near you, with opening hours" },
  { category: "therapy", title: "Therapy & Rehab", blurb: "Autism therapy, speech, physio and more" },
  { category: "autism", title: "Autism-Aware Places", blurb: "Barbers, restaurants, shops and parks that welcome autistic families" },
];

export const KINDS: Record<LocatorCategory, { value: string; label: string }[]> = {
  doctor: [
    { value: "clinic", label: "Clinic" },
    { value: "doctor", label: "Family doctor" },
    { value: "hospital", label: "Hospital" },
    { value: "lab", label: "Lab" },
  ],
  pharmacy: [{ value: "pharmacy", label: "Pharmacy" }],
  therapy: [
    { value: "autism_therapy", label: "Autism therapy centre" },
    { value: "speech", label: "Speech therapy" },
    { value: "occupational", label: "Occupational therapy" },
    { value: "physio", label: "Physiotherapy" },
    { value: "psychology", label: "Psychology / counselling" },
    { value: "rehab", label: "Rehab centre" },
  ],
  autism: [
    { value: "barber", label: "Barber shop" },
    { value: "salon", label: "Salon" },
    { value: "restaurant", label: "Restaurant" },
    { value: "cafe", label: "Cafe" },
    { value: "market", label: "Market / shop" },
    { value: "mall", label: "Mall" },
    { value: "park", label: "Park / play area" },
    { value: "school", label: "School" },
    { value: "other", label: "Other" },
  ],
  vaccination: [{ value: "vaccination", label: "Vaccination centre" }],
};

// Types an owner can register (kind -> which tab it lands in). Fees and "needs verification"
// come from the database (locator_fees, admin-editable); these are only the fallbacks.
export const OWNER_KINDS: { value: string; label: string; category: "doctor" | "pharmacy" | "therapy"; fee: number; verify: boolean }[] = [
  { value: "clinic", label: "Clinic", category: "doctor", fee: 1500, verify: true },
  { value: "doctor", label: "Family doctor / consultant", category: "doctor", fee: 1000, verify: true },
  { value: "hospital", label: "Hospital", category: "doctor", fee: 1500, verify: true },
  { value: "lab", label: "Lab", category: "doctor", fee: 1500, verify: true },
  { value: "pharmacy", label: "Pharmacy", category: "pharmacy", fee: 1000, verify: false },
  { value: "autism_therapy", label: "Autism therapy centre", category: "therapy", fee: 1500, verify: true },
  { value: "rehab", label: "Rehab centre", category: "therapy", fee: 1500, verify: true },
  { value: "physio", label: "Physiotherapist / clinic", category: "therapy", fee: 1000, verify: true },
  { value: "speech", label: "Speech therapist", category: "therapy", fee: 1000, verify: true },
  { value: "occupational", label: "Occupational therapist", category: "therapy", fee: 1000, verify: true },
  { value: "psychology", label: "Psychologist / counsellor", category: "therapy", fee: 1000, verify: true },
];

export function ownerKindCategory(kind: string): "doctor" | "pharmacy" | "therapy" | null {
  return OWNER_KINDS.find((k) => k.value === kind)?.category ?? null;
}

export const PROOF_MAX_BYTES = 3_500_000;
export const PROOF_MAX_FILES = 6;
export const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

export function kindLabel(kind: string): string {
  for (const list of Object.values(KINDS)) {
    const hit = list.find((k) => k.value === kind);
    if (hit) return hit.label;
  }
  return kind;
}

export const RADII = [3, 5, 10, 20, 30] as const;
// The search starts at the first step and widens by itself while there are fewer than
// AUTO_WIDEN_MIN results (it never goes past the last step).
export const AUTO_WIDEN_MIN = 3;

// Service areas (cities). The database holds the same list (table locator_regions, migration 0098)
// and enforces it; this copy lets the website check a pin before it is sent. To open another Sindh
// city: add a row to locator_regions AND one line here.
export interface Region {
  city: string;
  latMin: number;
  latMax: number;
  lngMin: number;
  lngMax: number;
  lat: number;
  lng: number;
}
export const REGIONS: Region[] = [
  // All of Karachi, including Bahria Town Karachi, Gadap, Bin Qasim and the Hub / Gharo edges.
  { city: "Karachi", latMin: 24.75, latMax: 25.45, lngMin: 66.6, lngMax: 67.65, lat: 24.8607, lng: 67.01 },
  // Jamshoro is listed before Hyderabad so it wins where the two boxes overlap. Kotri stays Hyderabad.
  { city: "Jamshoro", latMin: 25.38, latMax: 25.6, lngMin: 68.1, lngMax: 68.32, lat: 25.4296, lng: 68.28 },
  { city: "Hyderabad", latMin: 25.28, latMax: 25.52, lngMin: 68.18, lngMax: 68.5, lat: 25.3792, lng: 68.3683 },
  { city: "Sukkur", latMin: 27.62, latMax: 27.82, lngMin: 68.75, lngMax: 68.98, lat: 27.7052, lng: 68.8574 },
  { city: "Khairpur", latMin: 27.4, latMax: 27.62, lngMin: 68.65, lngMax: 68.9, lat: 27.5295, lng: 68.7592 },
  { city: "Larkana", latMin: 27.35, latMax: 27.68, lngMin: 68.05, lngMax: 68.35, lat: 27.557, lng: 68.2141 },
  // Phase 2 (migration 0103). Islamabad and Rawalpindi are one region on purpose.
  { city: "Lahore", latMin: 31.28, latMax: 31.72, lngMin: 74.05, lngMax: 74.6, lat: 31.5497, lng: 74.3436 },
  { city: "Islamabad & Rawalpindi", latMin: 33.45, latMax: 33.82, lngMin: 72.82, lngMax: 73.3, lat: 33.6844, lng: 73.0479 },
  { city: "Faisalabad", latMin: 31.3, latMax: 31.55, lngMin: 72.95, lngMax: 73.3, lat: 31.4187, lng: 73.0791 },
  { city: "Multan", latMin: 30.05, latMax: 30.3, lngMin: 71.35, lngMax: 71.65, lat: 30.1978, lng: 71.4697 },
  { city: "Bahawalpur", latMin: 29.3, latMax: 29.5, lngMin: 71.55, lngMax: 71.82, lat: 29.3956, lng: 71.6836 },
];
// Display order for people ("Karachi, Hyderabad, ... and Bahawalpur").
export const SERVICE_CITIES: string[] = ["Karachi", "Lahore", "Islamabad & Rawalpindi", "Faisalabad", "Multan", "Bahawalpur", "Hyderabad", "Jamshoro", "Sukkur", "Khairpur", "Larkana"].filter((c) => REGIONS.some((r) => r.city === c));
// "Karachi", "Karachi and Hyderabad", "Karachi, Hyderabad and Sukkur"
export const SERVICE_AREA_TEXT: string =
  SERVICE_CITIES.length <= 1 ? (SERVICE_CITIES[0] ?? "") : `${SERVICE_CITIES.slice(0, -1).join(", ")} and ${SERVICE_CITIES[SERVICE_CITIES.length - 1]}`;
export const OUTSIDE_MESSAGE = `That location is outside our areas for now. The locator covers ${SERVICE_AREA_TEXT}.`;

// The service city a point belongs to, or null when it is outside every service area.
export function cityFor(lat: number, lng: number): string | null {
  for (const r of REGIONS) {
    if (lat >= r.latMin && lat <= r.latMax && lng >= r.lngMin && lng <= r.lngMax) return r.city;
  }
  return null;
}

export function inPilot(lat: number, lng: number): boolean {
  return cityFor(lat, lng) !== null;
}

// Rough centre of each area, for people who would rather pick an area than share
// their location. These are approximate on purpose: the result list says "near
// <area>" and the distances are from that centre point.
export const KARACHI_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Saddar", lat: 24.8607, lng: 67.0100 },
  { name: "Clifton", lat: 24.8138, lng: 67.03 },
  { name: "DHA (Defence)", lat: 24.8, lng: 67.06 },
  { name: "Karachi Cantt", lat: 24.862, lng: 67.0355 },
  { name: "PECHS", lat: 24.867, lng: 67.0556 },
  { name: "Tariq Road", lat: 24.871, lng: 67.064 },
  { name: "Bahadurabad", lat: 24.883, lng: 67.068 },
  { name: "Shahrah-e-Faisal / Karsaz", lat: 24.868, lng: 67.087 },
  { name: "Gulshan-e-Iqbal", lat: 24.9215, lng: 67.092 },
  { name: "Gulistan-e-Johar", lat: 24.918, lng: 67.128 },
  { name: "Nazimabad", lat: 24.912, lng: 67.031 },
  { name: "North Nazimabad", lat: 24.94, lng: 67.04 },
  { name: "Liaquatabad", lat: 24.91, lng: 67.048 },
  { name: "Federal B Area", lat: 24.938, lng: 67.089 },
  { name: "North Karachi", lat: 24.98, lng: 67.07 },
  { name: "Surjani Town", lat: 25.03, lng: 67.03 },
  { name: "Orangi Town", lat: 24.95, lng: 66.99 },
  { name: "Lyari", lat: 24.86, lng: 66.99 },
  { name: "Korangi", lat: 24.83, lng: 67.12 },
  { name: "Landhi", lat: 24.853, lng: 67.202 },
  { name: "Malir", lat: 24.894, lng: 67.206 },
  { name: "Model Colony", lat: 24.898, lng: 67.186 },
  { name: "Scheme 33", lat: 24.99, lng: 67.135 },
  { name: "Gulshan-e-Maymar", lat: 25.02, lng: 67.14 },
  { name: "Gadap / Super Highway", lat: 25.0, lng: 67.18 },
  { name: "Bahria Town Karachi", lat: 25.0, lng: 67.317 },
  { name: "DHA City Karachi", lat: 25.06, lng: 67.29 },
];

// Approximate centres, like the Karachi list above (the result list says "near <area>").
export const HYDERABAD_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Hyderabad City / Saddar", lat: 25.3792, lng: 68.3683 },
  { name: "Latifabad", lat: 25.398, lng: 68.356 },
  { name: "Qasimabad", lat: 25.415, lng: 68.31 },
  { name: "Hirabad", lat: 25.393, lng: 68.375 },
  { name: "Kotri", lat: 25.3667, lng: 68.3167 },
];

export const JAMSHORO_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Jamshoro City", lat: 25.4296, lng: 68.28 },
  { name: "University area (LUMHS / Sindh University)", lat: 25.4205, lng: 68.2655 },
];

export const SUKKUR_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Sukkur City", lat: 27.7052, lng: 68.8574 },
  { name: "Rohri", lat: 27.6921, lng: 68.8944 },
  { name: "Sukkur Airport side", lat: 27.722, lng: 68.7917 },
];

export const KHAIRPUR_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Khairpur City", lat: 27.5295, lng: 68.7592 },
];

export const LARKANA_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Larkana City", lat: 27.558, lng: 68.212 },
  { name: "Dokri", lat: 27.3733, lng: 68.0997 },
];

// Phase 2 cities. Centres are approximate on purpose (the list says "near <area>"); check them on a
// real map before relying on them, and add or move areas freely.
export const LAHORE_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Lahore City / Mall Road", lat: 31.5497, lng: 74.3436 },
  { name: "Gulberg", lat: 31.51, lng: 74.343 },
  { name: "Model Town", lat: 31.482, lng: 74.322 },
  { name: "Johar Town", lat: 31.4697, lng: 74.2728 },
  { name: "DHA Lahore", lat: 31.4725, lng: 74.4075 },
  { name: "Bahria Town Lahore", lat: 31.365, lng: 74.18 },
  { name: "Shalimar / Baghbanpura", lat: 31.58, lng: 74.38 },
];

export const ISLAMABAD_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Islamabad (Blue Area)", lat: 33.7100, lng: 73.0500 },
  { name: "F-6 / F-7", lat: 33.7255, lng: 73.0670 },
  { name: "G-9 / G-10", lat: 33.690, lng: 73.015 },
  { name: "I-8 / I-10", lat: 33.655, lng: 73.045 },
  { name: "Rawalpindi Saddar", lat: 33.595, lng: 73.048 },
  { name: "Satellite Town (Rawalpindi)", lat: 33.634, lng: 73.062 },
  { name: "Bahria Town / DHA (Rawalpindi side)", lat: 33.525, lng: 73.12 },
];

export const FAISALABAD_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Faisalabad City / Clock Tower", lat: 31.4187, lng: 73.0791 },
  { name: "D Ground", lat: 31.4310, lng: 73.0970 },
  { name: "Madina Town", lat: 31.4300, lng: 73.0600 },
];

export const MULTAN_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Multan City", lat: 30.1978, lng: 71.4697 },
  { name: "Multan Cantt", lat: 30.1900, lng: 71.4500 },
  { name: "Bosan Road", lat: 30.2400, lng: 71.5000 },
];

export const BAHAWALPUR_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Bahawalpur City", lat: 29.3956, lng: 71.6836 },
  { name: "Model Town A", lat: 29.3900, lng: 71.7000 },
];

export const AREA_GROUPS: { city: string; areas: { name: string; lat: number; lng: number }[] }[] = [
  { city: "Karachi", areas: KARACHI_AREAS },
  { city: "Lahore", areas: LAHORE_AREAS },
  { city: "Islamabad & Rawalpindi", areas: ISLAMABAD_AREAS },
  { city: "Faisalabad", areas: FAISALABAD_AREAS },
  { city: "Multan", areas: MULTAN_AREAS },
  { city: "Bahawalpur", areas: BAHAWALPUR_AREAS },
  { city: "Hyderabad", areas: HYDERABAD_AREAS },
  { city: "Jamshoro", areas: JAMSHORO_AREAS },
  { city: "Sukkur", areas: SUKKUR_AREAS },
  { city: "Khairpur", areas: KHAIRPUR_AREAS },
  { city: "Larkana", areas: LARKANA_AREAS },
];
export const ALL_AREAS = AREA_GROUPS.flatMap((g) => g.areas);

export interface LocatorResult {
  id: string;
  category: LocatorCategory;
  kind: string;
  name: string;
  area: string;
  address: string | null;
  phone: string | null;
  notes: string | null;
  doctor_id: string | null;
  orientation_date: string | null;
  distance_km: number;
  // Position rounded to about 100 m: enough to draw the numbered pins, never the exact door.
  map_lat: number | null;
  map_lng: number | null;
  verified: boolean;
  verified_on: string | null;
  featured: boolean;
  hours: OpenHours | null;
  // vaccination centres only
  vaccines?: string | null;
  source_note?: string | null;
  last_verified?: string | null;
  vaccine_type?: "government" | "private" | "both" | null;
  service_fee?: boolean;
}

// What the listing tells a visitor about checking: only claims we actually made.
export function trustLabel(r: Pick<LocatorResult, "category" | "verified">): string {
  if (r.category === "autism") return "Autism-Aware Place";
  if (r.category === "vaccination") return "Vaccination centre";
  return r.verified ? "Documents checked by Family Medic" : "Listed";
}

// The counted Directions link: our server counts the tap, then forwards to Google Maps with
// the exact pin. Falls back to a plain Google Maps search when we have no id.
export function directionsHref(id: string): string {
  return `/api/locator/go/${encodeURIComponent(id)}`;
}

export function mapsDirectionsUrl(p: { name: string; area: string; address?: string | null; city?: string | null }): string {
  const q = [p.name, p.address || p.area, p.city ?? "Karachi"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

// Pakistani numbers -> tel: digits (keeps a leading +).
export function telHref(phone: string): string {
  const d = phone.replace(/[^\d+]/g, "");
  return `tel:${d}`;
}

// Admin convenience: paste a Google Maps link and pull the coordinates out of it.
// Handles ".../@24.8138,67.0300,17z", "...?q=24.8138,67.0300" and "!3d24.8138!4d67.0300".
// Short links (maps.app.goo.gl) cannot be read without opening them, so those return null here;
// resolveMapsInput() below asks our server to open them.
export function coordsFromMapsLink(text: string): { lat: number; lng: number } | null {
  const s = text.trim();
  const pats = [
    /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/,
    /[?&](?:q|query|ll|center)=(-?\d{1,2}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/,
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    /^\s*(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)\s*$/,
  ];
  for (const re of pats) {
    const m = s.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }
  }
  return null;
}

// ------------------------------------------------------------------ opening hours
// Stored as jsonb on the place (the database checks the shape: locator_hours_ok):
//   { always: true }                                  open 24 hours
//   { days: { mon: [["09:00","13:00"],["17:00","21:00"]], ... } }   missing day = closed
export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const DAY_KEYS: DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const DAY_LABEL: Record<DayKey, string> = {
  mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday",
};
export type TimeRange = [string, string];
export interface OpenHours {
  always?: boolean;
  days?: Partial<Record<DayKey, TimeRange[]>>;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// Cleans whatever the editor produced into the exact shape the database accepts (or null).
export function cleanHours(h: OpenHours | null | undefined): OpenHours | null {
  if (!h) return null;
  if (h.always) return { always: true };
  const days: Partial<Record<DayKey, TimeRange[]>> = {};
  for (const d of DAY_KEYS) {
    const ranges = (h.days?.[d] ?? []).filter((r) => r && TIME_RE.test(r[0]) && TIME_RE.test(r[1]) && r[0] !== r[1]).slice(0, 2);
    if (ranges.length) days[d] = ranges.map((r) => [r[0], r[1]] as TimeRange);
  }
  return Object.keys(days).length ? { days } : null;
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export function fmtTime(t: string): string {
  const m = toMin(t);
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const ap = h24 >= 12 ? "pm" : "am";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return mm ? `${h12}:${String(mm).padStart(2, "0")} ${ap}` : `${h12} ${ap}`;
}

// Day of week and minutes since midnight in Karachi time, whatever the visitor's own clock says.
export function pktNow(now: Date = new Date()): { day: DayKey; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Karachi", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const wd = (parts.find((p) => p.type === "weekday")?.value ?? "Mon").slice(0, 3).toLowerCase() as DayKey;
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return { day: DAY_KEYS.includes(wd) ? wd : "mon", minutes: h * 60 + m };
}

// "Open now · until 9 pm" / "Closed now · opens 9 am" / "Open 24 hours". Null when no hours given.
export function hoursStatus(h: OpenHours | null | undefined, now: Date = new Date()): { open: boolean; text: string } | null {
  if (!h) return null;
  if (h.always) return { open: true, text: "Open 24 hours" };
  const { day, minutes } = pktNow(now);
  const idx = DAY_KEYS.indexOf(day);
  const today = h.days?.[day] ?? [];
  for (const [a, b] of today) {
    const s = toMin(a);
    const e = toMin(b);
    const overnight = e <= s;
    if (!overnight && minutes >= s && minutes < e) return { open: true, text: `Open now · until ${fmtTime(b)}` };
    if (overnight && minutes >= s) return { open: true, text: `Open now · until ${fmtTime(b)}` };
  }
  // an overnight range from yesterday that is still running
  const prev = h.days?.[DAY_KEYS[(idx + 6) % 7]] ?? [];
  for (const [a, b] of prev) {
    if (toMin(b) <= toMin(a) && minutes < toMin(b)) return { open: true, text: `Open now · until ${fmtTime(b)}` };
  }
  const later = today.filter(([a]) => toMin(a) > minutes).sort((x, y) => toMin(x[0]) - toMin(y[0]))[0];
  if (later) return { open: false, text: `Closed now · opens ${fmtTime(later[0])}` };
  for (let i = 1; i <= 7; i++) {
    const nextRanges = h.days?.[DAY_KEYS[(idx + i) % 7]] ?? [];
    if (nextRanges.length) {
      const first = [...nextRanges].sort((x, y) => toMin(x[0]) - toMin(y[0]))[0];
      return { open: false, text: `Closed now · opens ${i === 1 ? "tomorrow" : DAY_LABEL[DAY_KEYS[(idx + i) % 7]]} ${fmtTime(first[0])}` };
    }
  }
  return { open: false, text: "Closed" };
}

// "Mon to Sat · 9 am to 2 pm": the short line shown on a card. Falls back to the first range when days differ.
export function hoursSummary(h: OpenHours | null | undefined): string | null {
  if (!h) return null;
  if (h.always) return "Open 24 hours";
  const open = DAY_KEYS.filter((d) => (h.days?.[d] ?? []).length);
  if (!open.length) return null;
  const key = (d: DayKey) => (h.days?.[d] ?? []).map(([a, b]) => `${fmtTime(a)} to ${fmtTime(b)}`).join(", ");
  const first = key(open[0]);
  const same = open.every((d) => key(d) === first);
  const short = (d: DayKey) => DAY_LABEL[d].slice(0, 3);
  let span: string;
  const contiguous = open.every((d, i) => i === 0 || DAY_KEYS.indexOf(d) === DAY_KEYS.indexOf(open[i - 1]) + 1);
  if (open.length === 7) span = "Every day";
  else if (open.length === 1) span = short(open[0]);
  else if (contiguous) span = `${short(open[0])} to ${short(open[open.length - 1])}`;
  else span = open.map(short).join(", ");
  return same ? `${span} · ${first}` : `${span} · ${first} (times differ by day)`;
}

// One line per day, for the "full hours" view.
export function hoursLines(h: OpenHours | null | undefined): { day: string; text: string }[] {
  if (!h) return [];
  if (h.always) return [{ day: "Every day", text: "Open 24 hours" }];
  return DAY_KEYS.map((d) => {
    const r = h.days?.[d] ?? [];
    return { day: DAY_LABEL[d], text: r.length ? r.map(([a, b]) => `${fmtTime(a)} to ${fmtTime(b)}`).join(", ") : "Closed" };
  });
}

// Pin from a Google Maps link or "lat, lng". Long links and plain numbers are read in the browser;
// the short "Share" links (maps.app.goo.gl/...) are opened by our server, which only ever follows
// Google Maps addresses. Returns null when nothing usable was found.
export async function resolveMapsInput(text: string): Promise<{ lat: number; lng: number } | null> {
  const direct = coordsFromMapsLink(text);
  if (direct) return direct;
  const t = text.trim();
  if (!/^https?:\/\//i.test(t) || t.length > 400) return null;
  try {
    const res = await fetch("/api/locator/resolve-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: t }),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; lat?: number; lng?: number };
    if (j.ok && typeof j.lat === "number" && typeof j.lng === "number") return { lat: j.lat, lng: j.lng };
  } catch {
    /* fall through */
  }
  return null;
}

// Where a person is asking from, in plain words for the results line.
export type Origin =
  | { kind: "gps"; lat: number; lng: number }
  | { kind: "area"; lat: number; lng: number; area: string };

export const AUTISM_DISCLAIMER =
  "Autism-aware means the team has received a short orientation from volunteers of the Vulnerable Women and Children Organization (VWCO). It is not a medical certification or a guarantee. Every family and every day is different, so please call ahead if you need a quiet time or specific help.";

export const VACCINATION_DISCLAIMER =
  "Centres that give government vaccines are listed from health department records, and the date each list was last checked is shown. Family Medic does not run these centres. Timings, days and vaccines can change, so please call or ask at the centre first. Take your child's vaccination card (EPI card) with you.";

// Shown under the list. Only a general line: the small-fee badge appears only on centres we have marked.
export const VACCINATION_FEE_NOTE =
  "Some centres that give government vaccines may charge a small service fee. Please ask at the centre.";
export const VACCINATION_PRIVATE_NOTE =
  "Private vaccines are paid, and the centre sets the price. Please confirm which vaccines are in stock and the price before you go.";

// The message people send each other. Plain text, so it works in WhatsApp, SMS and anywhere else.
export function shareText(r: Pick<LocatorResult, "name" | "area" | "phone" | "hours" | "category">, url: string): string {
  const hrs = hoursSummary(r.hours);
  const head = r.category === "vaccination" ? `${r.name} (vaccination centre), ${r.area}` : `${r.name}, ${r.area}`;
  return [head, hrs, r.phone ? `Phone: ${r.phone}` : null, `Directions: ${url}`, "Found on Family Medic Locator"].filter(Boolean).join("\n");
}

export const DOCTOR_DISCLAIMER =
  "Listings are for finding a place near you, not a recommendation or endorsement. In an emergency, go to the nearest hospital or call 1122.";
