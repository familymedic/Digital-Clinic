-- 0104: public pages for vaccination centres (SEO, 2026-12-20). Run AFTER 0100 to 0103.
--
-- What this adds: ONE read-only function that the website's server uses to build the public pages
--   /vaccination-centres, /vaccination-centres/<city>, .../<town> and .../<centre>.
-- It returns only what the Locator already shows the public for a vaccination centre. It NEVER returns
-- coordinates (exact pins still leave the server only through the counted Directions link), the
-- internal source note, or anything about owners or reporters. Nothing else changes.
-- Respects the Locator on/off switch: when the Locator is switched off, the function returns no rows.
--
-- Safe to run more than once. Undo: ROLLBACK-0104.sql.

create or replace function public.locator_seo_vaccination()
returns table (
  id uuid,
  name text,
  area text,
  district text,
  city text,
  address text,
  phone text,
  notes text,
  vaccines text,
  vaccine_type text,
  service_fee boolean,
  hours jsonb,
  last_verified date
)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.area, p.district, p.city, p.address, p.phone, p.notes, p.vaccines,
         coalesce(p.vaccine_type, 'government'), coalesce(p.service_fee, false), p.hours, p.last_verified
  from public.locator_places p
  where p.status = 'approved'
    and p.category = 'vaccination'
    and p.city is not null
    and coalesce((select s.is_live from public.locator_settings s where s.id = 1), true)
  order by p.city, p.area, p.name
  limit 5000;
$$;
revoke all on function public.locator_seo_vaccination() from public;
grant execute on function public.locator_seo_vaccination() to anon, authenticated, service_role;
