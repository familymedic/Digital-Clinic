import Link from "next/link";
import type { ReactNode } from "react";
import { directionsHref, telHref, VACCINATION_DISCLAIMER, VACCINATION_FEE_NOTE, VACCINATION_PRIVATE_NOTE } from "@/lib/locator";
import { SITE_URL } from "@/lib/site";
import {
  centrePath, fmtCheckedDate, hoursText, jsonLd, vaccineTypeLabel, VACC_PAGES_REVIEWED_BY, type VaccCentre,
} from "@/lib/vaccinationSeo";

export interface Crumb { name: string; href: string }

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return jsonLd({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `${SITE_URL}${c.href}` })),
  });
}

export function PageTop({ crumbs, title, english, urdu }: { crumbs: Crumb[]; title: ReactNode; english: ReactNode; urdu?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-b-[40px] bg-[linear-gradient(180deg,#0a3733,#072927)]">
      <div className="mx-auto max-w-4xl px-4 pb-12 pt-8 sm:px-6 sm:pb-14 sm:pt-12">
        <nav aria-label="Breadcrumb" className="text-xs text-teal-100/80">
          <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {crumbs.map((c, i) => (
              <li key={c.href} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden="true">/</span>}
                {i === crumbs.length - 1 ? <span className="text-white">{c.name}</span> : <Link href={c.href} className="underline-offset-2 hover:underline">{c.name}</Link>}
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-[40px]">{title}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-teal-100/90">{english}</p>
        {urdu && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-teal-100/75">{urdu}</p>}
      </div>
    </div>
  );
}

export function PageBody({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6">{children}</div>;
}

export function FindNearestCta() {
  return (
    <div className="mt-10 flex flex-col items-start gap-4 rounded-[28px] bg-[#fff6e8] p-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-lg font-extrabold text-ink-900">Not sure which one is closest?</p>
        <p className="mt-1 text-sm text-ink-700">Share your location (we do not save it) or pick your area, and we sort the centres by distance. Sab se qareeb markaz dhoondein.</p>
      </div>
      <Link href="/locator?tab=vaccination" className="inline-flex flex-none items-center justify-center rounded-full bg-teal-700 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-teal-800">
        Find the nearest centre
      </Link>
    </div>
  );
}

export function BeforeYouGo() {
  return (
    <section className="mt-10 rounded-3xl border border-[#d7e7e2] bg-white p-5 sm:p-6" aria-labelledby="before-you-go">
      <h2 id="before-you-go" className="text-lg font-extrabold text-ink-900">Before you go (jane se pehle)</h2>
      <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-700">
        <li>Take your child&apos;s vaccination (EPI) card. <span className="text-ink-500">Bachay ka tika card saath le jayein.</span></li>
        <li>Call or ask first: timings, days and vaccine stock can change. <span className="text-ink-500">Jane se pehle call kar ke pooch lein.</span></li>
        <li>If your child is unwell on the day, ask the vaccinator or your doctor before going ahead. <span className="text-ink-500">Bachay ki tabiyat theek na ho to doctor ya vaccinator se poochein.</span></li>
        <li>For an emergency, call 1122 or go to the nearest hospital.</li>
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-ink-500">{VACCINATION_DISCLAIMER}</p>
      <p className="mt-2 text-xs leading-relaxed text-ink-500">{VACCINATION_FEE_NOTE} {VACCINATION_PRIVATE_NOTE}</p>
      {VACC_PAGES_REVIEWED_BY ? <p className="mt-3 text-xs font-bold text-ink-700">Medically reviewed by {VACC_PAGES_REVIEWED_BY}.</p> : null}
    </section>
  );
}

export function CentreCard({ c, showArea = false }: { c: VaccCentre; showArea?: boolean }) {
  const hrs = hoursText(c);
  const checked = fmtCheckedDate(c.last_verified);
  return (
    <article className="rounded-3xl border border-[#d7e7e2] bg-white p-5">
      <h3 className="text-base font-extrabold text-ink-900">
        <Link href={centrePath(c)} className="hover:underline">{c.name}</Link>
      </h3>
      {showArea && <p className="text-xs text-ink-500">{c.area}</p>}
      <dl className="mt-2 space-y-1 text-sm text-ink-700">
        {c.address && <div><dt className="sr-only">Address</dt><dd>{c.address}</dd></div>}
        <div><dt className="sr-only">Timings</dt><dd>{hrs ?? "Timings not confirmed. Please call first."}</dd></div>
        <div><dt className="sr-only">Vaccines</dt><dd>{vaccineTypeLabel(c.vaccine_type)}{c.service_fee ? " · small service fee may apply" : ""}</dd></div>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold">
        <Link href={centrePath(c)} className="rounded-full bg-teal-700 px-4 py-2 text-white hover:bg-teal-800">Details</Link>
        {c.phone && <a href={telHref(c.phone)} className="rounded-full border border-teal-700 px-4 py-2 text-teal-800 hover:bg-teal-50">Call</a>}
        <a href={directionsHref(c.id)} rel="nofollow" className="rounded-full border border-teal-700 px-4 py-2 text-teal-800 hover:bg-teal-50">Directions</a>
        {checked && <span className="ml-auto text-xs font-normal text-ink-500">Checked {checked}</span>}
      </div>
    </article>
  );
}
