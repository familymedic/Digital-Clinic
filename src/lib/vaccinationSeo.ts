import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { cleanHours, DAY_KEYS, DAY_LABEL, hoursSummary, type OpenHours } from "@/lib/locator";

// Public pages for vaccination centres (SEO, migration 0104).
//   /vaccination-centres                       every city that has centres
//   /vaccination-centres/<city>                towns in the city + every centre
//   /vaccination-centres/<city>/<town>         the centres in one town, with timings
//   /vaccination-centres/<city>/<town>/<centre>  one centre
// Data comes from locator_seo_vaccination() (no coordinates, no internal notes). Pages are rebuilt at most hourly.

export interface VaccCentre {
  id: string;
  name: string;
  area: string;
  district: string | null;
  city: string;
  address: string | null;
  phone: string | null;
  notes: string | null;
  vaccines: string | null;
  vaccine_type: "government" | "private" | "both";
  service_fee: boolean;
  hours: OpenHours | null;
  last_verified: string | null;
}

// Set to the reviewing physician's name and credentials ONLY once he has actually read and approved the
// wording on these pages. While empty, no "reviewed by" line is shown anywhere.
export const VACC_PAGES_REVIEWED_BY = "";

// Minimum sizes before a list page is offered to search engines. Smaller lists stay reachable
// (and useful to visitors) but carry noindex and are left out of the sitemap, so Google is not
// handed thin pages.
export const MIN_CENTRES_FOR_LIST_PAGE = 3;

export const loadCentres = cache(async (): Promise<VaccCentre[]> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.rpc("locator_seo_vaccination");
    if (error || !Array.isArray(data)) return [];
    return (data as VaccCentre[])
      .filter((c) => c && c.id && c.name && c.area && c.city)
      .map((c) => ({ ...c, hours: cleanHours(c.hours) }));
  } catch {
    return [];
  }
});

export function slugify(s: string): string {
  const out = s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return out || "centre";
}

export const citySlug = (city: string) => slugify(city);
export const townSlug = (area: string) => slugify(area);
export const centreSlug = (c: Pick<VaccCentre, "id" | "name">) => `${slugify(c.name)}-${c.id.slice(0, 8)}`;

export function centrePath(c: VaccCentre): string {
  return `/vaccination-centres/${citySlug(c.city)}/${townSlug(c.area)}/${centreSlug(c)}`;
}
export const cityPath = (city: string) => `/vaccination-centres/${citySlug(city)}`;
export const townPath = (city: string, area: string) => `/vaccination-centres/${citySlug(city)}/${townSlug(area)}`;

// A centre page is only offered to search engines when it has real, specific information:
// an address, the vaccines given and opening times. (The date it was last checked is always set.)
export function isRichCentre(c: VaccCentre): boolean {
  return !!c.address && c.address.trim().length >= 5 && !!c.vaccines && c.vaccines.trim().length >= 2 && !!c.hours;
}

export interface TownGroup { slug: string; area: string; centres: VaccCentre[] }
export interface CityGroup { slug: string; city: string; centres: VaccCentre[]; towns: TownGroup[] }

export function groupCentres(all: VaccCentre[]): CityGroup[] {
  const cities = new Map<string, CityGroup>();
  for (const c of all) {
    const cs = citySlug(c.city);
    let g = cities.get(cs);
    if (!g) { g = { slug: cs, city: c.city, centres: [], towns: [] }; cities.set(cs, g); }
    g.centres.push(c);
    const ts = townSlug(c.area);
    let t = g.towns.find((x) => x.slug === ts);
    if (!t) { t = { slug: ts, area: c.area.trim(), centres: [] }; g.towns.push(t); }
    t.centres.push(c);
  }
  const out = [...cities.values()];
  for (const g of out) g.towns.sort((a, b) => b.centres.length - a.centres.length || a.area.localeCompare(b.area));
  return out.sort((a, b) => b.centres.length - a.centres.length || a.city.localeCompare(b.city));
}

export const vaccineTypeLabel = (t: VaccCentre["vaccine_type"]) =>
  t === "private" ? "Private vaccines (paid)" : t === "both" ? "Government and private vaccines" : "Government vaccines";

export function fmtCheckedDate(d: string | null | undefined): string | null {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const hoursText = (c: VaccCentre) => hoursSummary(c.hours);

// Safe to embed inside <script type="application/ld+json">.
export function jsonLd(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

export function openingSpec(h: OpenHours | null): Record<string, unknown>[] | undefined {
  if (!h) return undefined;
  if (h.always) {
    return [{ "@type": "OpeningHoursSpecification", dayOfWeek: DAY_KEYS.map((d) => DAY_LABEL[d]), opens: "00:00", closes: "23:59" }];
  }
  const out: Record<string, unknown>[] = [];
  for (const d of DAY_KEYS) {
    for (const [a, b] of h.days?.[d] ?? []) {
      out.push({ "@type": "OpeningHoursSpecification", dayOfWeek: DAY_LABEL[d], opens: a, closes: b });
    }
  }
  return out.length ? out : undefined;
}
