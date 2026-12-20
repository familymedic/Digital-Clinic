import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { breadcrumbJsonLd, BeforeYouGo, FindNearestCta, PageBody, PageTop } from "../../../_parts";
import { directionsHref, hoursLines, telHref } from "@/lib/locator";
import {
  centrePath, cityPath, fmtCheckedDate, hoursText, isRichCentre, jsonLd, loadCentres, openingSpec, townPath, vaccineTypeLabel,
} from "@/lib/vaccinationSeo";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

async function find(slug: string) {
  const m = /-([0-9a-f]{8})$/.exec(slug);
  if (!m) return null;
  const all = await loadCentres();
  return all.find((c) => c.id.startsWith(m[1])) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ city: string; town: string; centre: string }> }): Promise<Metadata> {
  const c = await find((await params).centre);
  if (!c) return { title: "Vaccination centre", robots: { index: false, follow: false } };
  const hrs = hoursText(c);
  return {
    title: `${c.name}, ${c.area}: Vaccination Timings`,
    description: `${c.name} in ${c.area}, ${c.city}. ${vaccineTypeLabel(c.vaccine_type)}${hrs ? `. ${hrs}` : ""}. Address, phone and directions. ${c.area} mein bachon ke tike ka markaz.`.slice(0, 300),
    alternates: { canonical: centrePath(c) },
    robots: isRichCentre(c) ? undefined : { index: false, follow: true },
  };
}

export default async function CentrePage({ params }: { params: Promise<{ city: string; town: string; centre: string }> }) {
  const p = await params;
  const c = await find(p.centre);
  if (!c) notFound();
  // An old or mistyped link (changed name, area or city) goes to the current address.
  if (centrePath(c) !== `/vaccination-centres/${p.city}/${p.town}/${p.centre}`) permanentRedirect(centrePath(c));

  const checked = fmtCheckedDate(c.last_verified);
  const lines = hoursLines(c.hours);
  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Vaccination centres", href: "/vaccination-centres" },
    { name: c.city, href: cityPath(c.city) },
    { name: c.area, href: townPath(c.city, c.area) },
    { name: c.name, href: centrePath(c) },
  ];
  const clinic = {
    "@context": "https://schema.org",
    "@type": "MedicalClinic",
    name: c.name,
    url: `${SITE_URL}${centrePath(c)}`,
    ...(c.phone ? { telephone: c.phone } : {}),
    address: { "@type": "PostalAddress", ...(c.address ? { streetAddress: c.address } : {}), addressLocality: c.area, addressRegion: c.city, addressCountry: "PK" },
    ...(openingSpec(c.hours) ? { openingHoursSpecification: openingSpec(c.hours) } : {}),
    availableService: { "@type": "MedicalProcedure", name: "Childhood vaccination" },
  };

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd(crumbs) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(clinic) }} />
      <PageTop
        crumbs={crumbs}
        title={c.name}
        english={`Vaccination centre in ${c.area}, ${c.city}. ${vaccineTypeLabel(c.vaccine_type)}.`}
        urdu={`${c.area}, ${c.city} mein bachon ke tike ka markaz. Jane se pehle call kar ke tasdeeq kar lein.`}
      />
      <PageBody>
        <div className="rounded-3xl border border-[#d7e7e2] bg-white p-5 sm:p-6">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            {c.address && <div><dt className="text-xs font-extrabold tracking-[0.14em] text-teal-700">ADDRESS</dt><dd className="mt-1 text-ink-900">{c.address}</dd></div>}
            <div><dt className="text-xs font-extrabold tracking-[0.14em] text-teal-700">AREA</dt><dd className="mt-1 text-ink-900">{c.area}, {c.city}</dd></div>
            {c.phone && <div><dt className="text-xs font-extrabold tracking-[0.14em] text-teal-700">PHONE</dt><dd className="mt-1"><a href={telHref(c.phone)} className="font-bold text-teal-800 underline-offset-2 hover:underline">{c.phone}</a></dd></div>}
            <div><dt className="text-xs font-extrabold tracking-[0.14em] text-teal-700">VACCINES</dt><dd className="mt-1 text-ink-900">{vaccineTypeLabel(c.vaccine_type)}{c.service_fee ? ". A small service fee may apply." : ""}</dd></div>
            {c.vaccines && <div className="sm:col-span-2"><dt className="text-xs font-extrabold tracking-[0.14em] text-teal-700">WHAT IS GIVEN / AGE GROUPS</dt><dd className="mt-1 text-ink-900">{c.vaccines}</dd></div>}
            {c.notes && <div className="sm:col-span-2"><dt className="text-xs font-extrabold tracking-[0.14em] text-teal-700">NOTE</dt><dd className="mt-1 text-ink-900">{c.notes}</dd></div>}
          </dl>

          <div className="mt-5">
            <h2 className="text-xs font-extrabold tracking-[0.14em] text-teal-700">OPENING TIMES</h2>
            {lines.length ? (
              <table className="mt-2 w-full max-w-sm text-sm">
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.day} className="border-b border-[#e8f1ee] last:border-0"><th scope="row" className="py-1.5 pr-4 text-left font-bold text-ink-900">{l.day}</th><td className="py-1.5 text-ink-700">{l.text}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-2 text-sm text-ink-700">Timings are not confirmed yet. Please call the centre first.</p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 text-sm font-bold">
            <a href={directionsHref(c.id)} rel="nofollow" className="rounded-full bg-teal-700 px-5 py-2.5 text-white hover:bg-teal-800">Directions</a>
            {c.phone && <a href={telHref(c.phone)} className="rounded-full border border-teal-700 px-5 py-2.5 text-teal-800 hover:bg-teal-50">Call</a>}
            <Link href="/locator?tab=vaccination" className="rounded-full border border-teal-700 px-5 py-2.5 text-teal-800 hover:bg-teal-50">More centres near me</Link>
          </div>
          {checked && <p className="mt-4 text-xs text-ink-500">Details last checked: {checked}. Something wrong or changed? Please <Link href="/contact" className="underline">tell us</Link> and we will correct it.</p>}
        </div>

        <FindNearestCta />
        <BeforeYouGo />

        <p className="mt-8 text-sm">
          <Link href={townPath(c.city, c.area)} className="font-bold text-teal-800 underline-offset-2 hover:underline">All vaccination centres in {c.area}</Link>
          {" · "}
          <Link href={cityPath(c.city)} className="font-bold text-teal-800 underline-offset-2 hover:underline">All centres in {c.city}</Link>
        </p>
      </PageBody>
    </div>
  );
}
