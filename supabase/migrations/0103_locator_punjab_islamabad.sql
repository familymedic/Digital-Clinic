-- 0103: phase 2 service areas for the Family Medic Locator (2026-12-08).
--
--   * Adds Lahore, Islamabad (with Rawalpindi), Faisalabad, Multan and Bahawalpur next to the
--     Sindh cities from 0098/0099. Islamabad and Rawalpindi are ONE region on purpose (they are
--     joined by road, and a Rawalpindi pin must not be refused as "outside our areas").
--   * Each new city is tagged "just opened" until it has 25 visible places (min_places).
--   * Existing places are re-labelled with the city their pin falls in (none should change).
--   * Nothing about fees or the free clinic rule changes: a doctor who has paid the access fee gets
--     ONE clinic free for 12 months in ANY of these cities (the rule never looked at the city).
--
-- Run AFTER 0099 (and 0100-0102 if you use vaccination). Safe to run more than once.
-- See ROLLBACK-0103.sql. The boxes are generous rectangles around each city, not borders: look at
-- Admin > Locator after running and change a row's numbers if a real place is on the wrong side.

insert into public.locator_regions (city, lat_min, lat_max, lng_min, lng_max, center_lat, center_lng, sort_order, min_places)
select v.* from (values
  ('Lahore',                  31.28, 31.72, 74.05, 74.60, 31.5497, 74.3436, 60, 25),
  ('Islamabad & Rawalpindi',  33.45, 33.82, 72.82, 73.30, 33.6844, 73.0479, 70, 25),
  ('Faisalabad',              31.30, 31.55, 72.95, 73.30, 31.4187, 73.0791, 80, 25),
  ('Multan',                  30.05, 30.30, 71.35, 71.65, 30.1978, 71.4697, 90, 25),
  ('Bahawalpur',              29.30, 29.50, 71.55, 71.82, 29.3956, 71.6836, 100, 25)
) v(city, lat_min, lat_max, lng_min, lng_max, center_lat, center_lng, sort_order, min_places)
where not exists (select 1 from public.locator_regions r where r.city = v.city);

-- Re-label existing places by pin (a no-op unless a saved pin lies inside a new box).
update public.locator_places set city = public.locator_city_for(lat::double precision, lng::double precision)
 where public.locator_city_for(lat::double precision, lng::double precision) is not null
   and city is distinct from public.locator_city_for(lat::double precision, lng::double precision);
