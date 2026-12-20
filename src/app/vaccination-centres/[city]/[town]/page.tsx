import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { breadcrumbJsonLd, BeforeYouGo, CentreCard, FindNearestCta, PageBody, PageTop } from "../../_parts";
import { centrePath, cityPath, groupCentres, jsonLd, loadCentres, MIN_CENTRES_FOR_LIST_PAGE, townPath } from "@/lib/vaccinationSeo";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

async function find(cs: string, ts: string) {
  const g = groupCentres(await loadCentres()).find((x) => x.slug === cs);
  const t = g?.towns.find((x) => x.slug === ts);
  return g && t ? { g, t } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ city: string; town: string }> }): Promise<Metadata> {
  const p = await params;
  const f = await find(p.city, p.town);
  if (!f) return { title: "Vaccination centres", robots: { index: false, follow: false } };
  const { g, t } = f;
  return {
    title: `Vaccination Centres in ${t.area}, ${g.city}`,
    description: `${t.centres.length} vaccination ${t.centres.length === 1 ? "centre" : "centres"} in ${t.area}, ${g.city}: opening times, vaccines and phone numbers, dated when last checked. ${t.area} mein bachon ke tike ke markaz.`,
    alternates: { canonical: townPath(g.city, t.area) },
    robots: t.centres.length >= MIN_CENTRES_FOR_LIST_PAGE ? undefined : { index: false, follow: true },
  };
}

export default async function TownPage({ params }: { params: Promise<{ city: string; town: string }> }) {
  const p = await params;
  const f = await find(p.city, p.town);
  if (!f) notFound();
  const { g, t } = f;
  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Vaccination centres", href: "/vaccination-centres" },
    { name: g.city, href: cityPath(g.city) },
    { name: t.area, href: townPath(g.city, t.area) },
  ];
  const others = g.towns.filter((x) => x.slug !== t.slug).slice(0, 12);
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd(crumbs) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "ItemList", name: `Vaccination centres in ${t.area}, ${g.city}`, itemListElement: t.centres.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, url: `${SITE_URL}${centrePath(c)}` })) }) }}
      />
      <PageTop
        crumbs={crumbs}
        title={`Vaccination centres in ${t.area}, ${g.city}`}
        english={`${t.centres.length} children's vaccination ${t.centres.length === 1 ? "centre" : "centres"} in ${t.area}. See timings, the vaccines given and a phone number for each, with the date we last checked it.`}
        urdu={`${t.area}, ${g.city} mein bachon ke tike ke markaz: waqt, tike aur phone number.`}
      />
      <PageBody>
        <div className="grid gap-4">
          {t.centres.map((c) => <CentreCard key={c.id} c={c} />)}
        </div>
        <FindNearestCta />
        {others.length > 0 && (
          <section className="mt-10" aria-labelledby="other-areas">
            <h2 id="other-areas" className="text-xs font-extrabold tracking-[0.18em] text-teal-700">OTHER AREAS IN {g.city.toUpperCase()}</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {others.map((o) => (
                <li key={o.slug}><Link href={townPath(g.city, o.area)} className="inline-flex rounded-full border border-[#cfe3dd] bg-white px-3 py-1.5 text-sm font-bold text-teal-800 hover:bg-teal-50">{o.area}</Link></li>
              ))}
            </ul>
          </section>
        )}
        <BeforeYouGo />
      </PageBody>
    </div>
  );
}
