import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { SITE_URL } from "@/lib/site";
import { centrePath, cityPath, groupCentres, isRichCentre, loadCentres, MIN_CENTRES_FOR_LIST_PAGE, townPath } from "@/lib/vaccinationSeo";

// sitemap.xml (SEO batch, 2026-10-07): the public static pages plus one URL
// per approved doctor profile, read from the same `public_doctor_directory`
// view the public /doctors page uses (so a doctor appears here only once
// they are approved/active — never a private profile). If the database
// can't be reached the sitemap simply lists the static pages; it never
// fails the build. Regenerated at most hourly.
export const revalidate = 3600;

const STATIC_PATHS = [
  "/",
  "/about",
  "/services",
  "/how-it-works",
  "/doctors",
  "/locator",
  "/locator/suggest",
  "/locator/list",
  "/vaccination-centres",
  "/faq",
  "/calculators",
  "/calculators/bmi",
  "/calculators/due-date",
  "/contact",
  "/privacy",
  "/terms",
  "/refund-policy",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((p) => ({
    url: `${SITE_URL}${p === "/" ? "" : p}`,
  }));

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const db = createClient(url, key);
      const { data } = await db.from("public_doctor_directory").select("id");
      for (const d of data ?? []) {
        entries.push({ url: `${SITE_URL}/doctors/${d.id}` });
      }
    } catch {
      // keep the static entries
    }
  }

  // Vaccination pages (migration 0104). Only pages with enough real information are offered to search
  // engines: a list page needs at least MIN_CENTRES_FOR_LIST_PAGE centres, a centre page needs an address,
  // vaccines and opening times. lastModified is the date the centre was last checked.
  try {
    const groups = groupCentres(await loadCentres());
    const day = (d: string | null | undefined) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00Z`) : undefined);
    const newest = (cs: { last_verified: string | null }[]) => day(cs.map((c) => c.last_verified ?? "").sort().pop() || null);
    for (const g of groups) {
      if (g.centres.length >= MIN_CENTRES_FOR_LIST_PAGE) entries.push({ url: `${SITE_URL}${cityPath(g.city)}`, lastModified: newest(g.centres) });
      for (const t of g.towns) {
        if (t.centres.length >= MIN_CENTRES_FOR_LIST_PAGE) entries.push({ url: `${SITE_URL}${townPath(g.city, t.area)}`, lastModified: newest(t.centres) });
        for (const c of t.centres) {
          if (isRichCentre(c)) entries.push({ url: `${SITE_URL}${centrePath(c)}`, lastModified: day(c.last_verified) });
        }
      }
    }
  } catch {
    // keep what we have
  }
  return entries;
}
