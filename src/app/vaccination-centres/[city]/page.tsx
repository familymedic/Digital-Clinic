import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { breadcrumbJsonLd, BeforeYouGo, FindNearestCta, PageBody, PageTop } from "../_parts";
import { centrePath, groupCentres, loadCentres, MIN_CENTRES_FOR_LIST_PAGE, townPath } from "@/lib/vaccinationSeo";

export const revalidate = 3600;

async function find(citySlugParam: string) {
  return groupCentres(await loadCentres()).find((g) => g.slug === citySlugParam) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const g = await find((await params).city);
  if (!g) return { title: "Vaccination centres", robots: { index: false, follow: false } };
  return {
    title: `Vaccination Centres in ${g.city} (Bachon ke Tike)`,
    description: `${g.centres.length} children's vaccination centres in ${g.city} with opening times, vaccines and phone numbers, each dated when last checked. ${g.city} mein bachon ke tike ke markaz.`,
    alternates: { canonical: `/vaccination-centres/${g.slug}` },
    robots: g.centres.length >= MIN_CENTRES_FOR_LIST_PAGE ? undefined : { index: false, follow: true },
  };
}

export default async function CityPage({ params }: { params: Promise<{ city: string }> }) {
  const g = await find((await params).city);
  if (!g) notFound();
  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Vaccination centres", href: "/vaccination-centres" },
    { name: g.city, href: `/vaccination-centres/${g.slug}` },
  ];
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd(crumbs) }} />
      <PageTop
        crumbs={crumbs}
        title={`Vaccination centres in ${g.city}`}
        english={`${g.centres.length} children's vaccination centres in ${g.towns.length} ${g.towns.length === 1 ? "area" : "areas"} of ${g.city}. Choose your area to see timings, the vaccines given and phone numbers, each with the date we last checked it.`}
        urdu={`${g.city} mein bachon ke tike ke ${g.centres.length} markaz. Apna ilaqa chunein aur waqt aur phone number dekhein.`}
      />
      <PageBody>
        <h2 className="text-xs font-extrabold tracking-[0.18em] text-teal-700">CHOOSE YOUR AREA</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {g.towns.map((t) => (
            <li key={t.slug}>
              <Link href={townPath(g.city, t.area)} className="inline-flex items-center gap-2 rounded-full border border-[#cfe3dd] bg-white px-4 py-2 text-sm font-bold text-teal-800 hover:bg-teal-50">
                {t.area} <span className="rounded-full bg-teal-700 px-2 py-0.5 text-xs text-white">{t.centres.length}</span>
              </Link>
            </li>
          ))}
        </ul>

        <FindNearestCta />

        <h2 className="mt-12 text-xs font-extrabold tracking-[0.18em] text-teal-700">ALL CENTRES IN {g.city.toUpperCase()}</h2>
        <div className="mt-4 space-y-8">
          {g.towns.map((t) => (
            <section key={t.slug} aria-labelledby={`t-${t.slug}`}>
              <h3 id={`t-${t.slug}`} className="text-base font-extrabold text-ink-900">
                <Link href={townPath(g.city, t.area)} className="hover:underline">{t.area}</Link>
              </h3>
              <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                {t.centres.map((c) => (
                  <li key={c.id}><Link href={centrePath(c)} className="text-teal-800 underline-offset-2 hover:underline">{c.name}</Link></li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <BeforeYouGo />
      </PageBody>
    </div>
  );
}
