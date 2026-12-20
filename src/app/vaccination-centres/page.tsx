import type { Metadata } from "next";
import Link from "next/link";
import { breadcrumbJsonLd, BeforeYouGo, FindNearestCta, PageBody, PageTop } from "./_parts";
import { cityPath, groupCentres, jsonLd, loadCentres, MIN_CENTRES_FOR_LIST_PAGE } from "@/lib/vaccinationSeo";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const groups = groupCentres(await loadCentres());
  const listed = groups.filter((g) => g.centres.length >= MIN_CENTRES_FOR_LIST_PAGE);
  return {
    title: "Vaccination Centres Near You (Bachon ke Tike)",
    description:
      "Children's vaccination centres in Pakistan with opening times, the vaccines given and phone numbers, each dated when it was last checked. Bachon ke tike ke markaz dhoondein.",
    alternates: { canonical: "/vaccination-centres" },
    robots: listed.length ? undefined : { index: false, follow: true },
  };
}

export default async function VaccinationHub() {
  const groups = groupCentres(await loadCentres());
  const crumbs = [{ name: "Home", href: "/" }, { name: "Vaccination centres", href: "/vaccination-centres" }];
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd(crumbs) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "ItemList", name: "Cities with vaccination centres", itemListElement: groups.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: g.city, url: `${process.env.NEXT_PUBLIC_SITE_URL || "https://thefamilymedic.com"}${cityPath(g.city)}` })) }) }}
      />
      <PageTop
        crumbs={crumbs}
        title="Vaccination centres near you"
        english="Find children's vaccination centres with opening times, the vaccines given and a phone number, each with the date we last checked it. Free to use, no sign-up."
        urdu="Bachon ke tike ke markaz: waqt, tike aur phone number. Jane se pehle call kar ke tasdeeq kar lein."
      />
      <PageBody>
        {groups.length === 0 ? (
          <p className="text-sm text-ink-700">We are adding centres now. In the meantime you can <Link href="/locator?tab=vaccination" className="font-bold text-teal-700 underline">search by your location</Link>.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {groups.map((g) => (
              <li key={g.slug} className="rounded-3xl border border-[#d7e7e2] bg-white p-5">
                <h2 className="text-lg font-extrabold text-ink-900"><Link href={cityPath(g.city)} className="hover:underline">{g.city}</Link></h2>
                <p className="mt-1 text-sm text-ink-500">{g.centres.length} {g.centres.length === 1 ? "centre" : "centres"} in {g.towns.length} {g.towns.length === 1 ? "area" : "areas"}</p>
                <Link href={cityPath(g.city)} className="mt-3 inline-flex rounded-full bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800">See centres in {g.city}</Link>
              </li>
            ))}
          </ul>
        )}
        <FindNearestCta />
        <BeforeYouGo />
      </PageBody>
    </div>
  );
}
