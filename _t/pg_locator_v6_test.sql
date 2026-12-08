-- Test for migration 0103 (Lahore, Islamabad & Rawalpindi, Faisalabad, Multan, Bahawalpur).
-- Run: psql -f _t/pg_locator_setup.sql, then this file (from the repo root).
\set ON_ERROR_STOP off
\set VERBOSITY terse
\pset tuples_only on
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-00000000d001','paid@x.com'),
 ('00000000-0000-0000-0000-00000000b002','pat@x.com') on conflict do nothing;
create table if not exists public.doctor_profiles (
  id uuid primary key, full_name text not null, verification_status text not null default 'approved',
  is_active boolean not null default true, subscription_status text not null default 'unpaid',
  subscription_current_period_end timestamptz);
grant select on public.doctor_profiles to authenticated, service_role;
insert into public.doctor_profiles (id, full_name, subscription_status) values ('00000000-0000-0000-0000-00000000d001','Dr. Paid Lahore Doctor','active');
\i supabase/migrations/0095_locator.sql
\i supabase/migrations/0096_locator_listings.sql
\i supabase/migrations/0097_locator_pharmacy_hours_doctor_clinics.sql
\i supabase/migrations/0098_locator_service_areas.sql
\i supabase/migrations/0099_locator_sindh_cities.sql
insert into locator_places(category,kind,name,area,lat,lng,status,paid_until) values
 ('doctor','clinic','Karachi Clinic','Clifton',24.8138,67.03,'approved', now() + interval '6 months');
\i supabase/migrations/0103_locator_punjab_islamabad.sql
\i supabase/migrations/0103_locator_punjab_islamabad.sql

\echo == regions
select 'A1 eleven cities (expect 11)', count(*) from locator_regions;
select 'A2 rerun added no duplicates (expect 11)', count(distinct city) from locator_regions;
select 'A3 Lahore centre (expect Lahore)', locator_city_for(31.5497, 74.3436);
select 'A4 DHA Lahore (expect Lahore)', locator_city_for(31.4725, 74.4075);
select 'A5 Bahria Town Lahore (expect Lahore)', locator_city_for(31.365, 74.18);
select 'A6 Islamabad Blue Area (expect Islamabad & Rawalpindi)', locator_city_for(33.71, 73.05);
select 'A7 Rawalpindi Saddar is the same region (expect Islamabad & Rawalpindi)', locator_city_for(33.595, 73.048);
select 'A8 Faisalabad Clock Tower (expect Faisalabad)', locator_city_for(31.4187, 73.0791);
select 'A9 Multan (expect Multan)', locator_city_for(30.1978, 71.4697);
select 'A10 Bahawalpur (expect Bahawalpur)', locator_city_for(29.3956, 71.6836);
select 'A11 Karachi, Hyderabad, Sukkur unchanged (expect Karachi,Hyderabad,Sukkur)', locator_city_for(24.8607, 67.01), locator_city_for(25.3792, 68.3683), locator_city_for(27.7052, 68.8574);
select 'A12 Peshawar outside (expect t)', locator_city_for(34.0151, 71.5249) is null;
select 'A13 Sargodha outside (expect t)', locator_city_for(32.0836, 72.6711) is null;
select 'A14 Karachi clinic unchanged by relabel (expect Karachi)', city from locator_places where name='Karachi Clinic';
select 'A15 new boxes overlap no other box (expect 0)', count(*) from locator_regions a join locator_regions b on a.id < b.id
  where a.lat_min < b.lat_max and a.lat_max > b.lat_min and a.lng_min < b.lng_max and a.lng_max > b.lng_min
    and not ((a.city = 'Jamshoro' and b.city = 'Hyderabad') or (a.city = 'Hyderabad' and b.city = 'Jamshoro'));
select 'A16 every new city centre lies inside its own box (expect 5)', count(*) from locator_regions
  where city in ('Lahore','Islamabad & Rawalpindi','Faisalabad','Multan','Bahawalpur')
    and center_lat between lat_min and lat_max and center_lng between lng_min and lng_max;

\echo == just opened
select 'B1 Lahore just-opened until 25 places (expect t)', (e->>'just_opened')::boolean from jsonb_array_elements(locator_regions_public()) e where e->>'city' = 'Lahore';
select 'B2 Karachi never just-opened (expect f)', (e->>'just_opened')::boolean from jsonb_array_elements(locator_regions_public()) e where e->>'city' = 'Karachi';
select 'B3 regions_public lists 11 (expect 11)', jsonb_array_length(locator_regions_public());
insert into locator_places(category,kind,name,area,lat,lng,status,paid_until)
select 'doctor','clinic','Lahore Filler '||g,'Gulberg',31.51+g*0.0003,74.343,'approved', now() + interval '6 months' from generate_series(1,25) g;
select 'B4 Lahore with 25 visible places is no longer just-opened (expect f)', (e->>'just_opened')::boolean from jsonb_array_elements(locator_regions_public()) e where e->>'city' = 'Lahore';

\echo == search in the new cities
insert into locator_places(category,kind,name,area,lat,lng,status,paid_until) values
 ('doctor','clinic','Pindi Clinic','Saddar',33.5951,73.0481,'approved', now() + interval '6 months'),
 ('doctor','clinic','Isb Clinic','Blue Area',33.7100,73.0500,'approved', now() + interval '6 months'),
 ('pharmacy','pharmacy','Multan Pharmacy','Cantt',30.19,71.45,'approved', now() + interval '6 months'),
 ('doctor','clinic','Karachi Far Clinic','Gadap',25.0,67.18,'approved', now() + interval '6 months');
select 'C1 Lahore search finds Gulberg clinics (expect >0 t)', count(*) > 0 from locator_search(31.51, 74.343, 3, 'doctor', 'clinic');
select 'C2 Islamabad search finds both Islamabad and Rawalpindi clinics at 10 km (expect 2)', count(*) from locator_search(33.65, 73.05, 10, 'doctor', 'clinic') where name in ('Pindi Clinic','Isb Clinic');
select 'C3 Multan pharmacy found (expect 1)', count(*) from locator_search(30.19, 71.45, 3, 'pharmacy', 'pharmacy');
select 'C4 Lahore search never returns a Karachi clinic (expect 0)', count(*) from locator_search(31.51, 74.343, 30, 'doctor', null) where name like 'Karachi%';
select 'C5 search in Sargodha (outside) returns nothing (expect 0)', count(*) from locator_search(32.0836, 72.6711, 30, 'doctor', null);

\echo == suggest and apply accept new-city pins
select 'D1 public suggestion in Faisalabad accepted (expect uuid t)', locator_submit_place('autism','barber','Calm Cuts','Clock Tower','x',null,null,31.4187,73.0791,'Vol','0300',true) is not null;
select 'D2 suggestion city is Faisalabad (expect Faisalabad)', city from locator_places where name='Calm Cuts';
select 'D3 suggestion outside all cities refused (expect error)'; select locator_submit_place('autism','barber','Out Cuts','Sargodha','x',null,null,32.0836,72.6711,'Vol','0300',true);

\echo == free clinic rule for a paid doctor outside Karachi
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000d001',false);
select 'E1 paid doctor eligible (expect true)', locator_doctor_status()->>'eligible';
select 'E2 free clinic available (expect true)', locator_doctor_status()->>'free_available';
select 'E3 first clinic in Lahore is free (expect true)', (locator_doctor_save_place(null,'Dr Paid Lahore Clinic','DHA Lahore',null,null,null,31.4725,74.4075,null,true))->>'free';
select 'E6 second clinic in Multan is NOT free (expect false)', (locator_doctor_save_place(null,'Dr Paid Multan Clinic','Multan Cantt',null,null,null,30.19,71.45,null,true))->>'free';
select 'E8 same doctor can still add in Islamabad paid (expect false)', (locator_doctor_save_place(null,'Dr Paid Isb Clinic','F-7',null,null,null,33.7215,73.056,null,true))->>'free';
select 'E9 pin outside every city refused (expect error)'; select locator_doctor_save_place(null,'Out Clinic','Sargodha',null,null,null,32.0836,72.6711,null,true);
reset role;
select 'E4 it is public for 12 months (expect t)', paid_until > now() + interval '11 months' from locator_places where name='Dr Paid Lahore Clinic';
select 'E5 its city is Lahore (expect Lahore)', city from locator_places where name='Dr Paid Lahore Clinic';
select 'E7 second clinic awaits payment, not public (expect t)', paid_until is null from locator_places where name='Dr Paid Multan Clinic';
select 'E10 exactly one complimentary payment (expect 1)', count(*) from locator_payments where method='complimentary' and note like 'Free first year:%';

\echo == rollback
\i supabase/migrations/ROLLBACK-0103.sql
select 'R1 regions back to 6 (expect 6)', count(*) from locator_regions;
select 'R2 Lahore search finds nothing now (expect 0)', count(*) from locator_search(31.51, 74.343, 3, 'doctor', 'clinic');
select 'R3 Karachi search still works (expect >0 t)', count(*) > 0 from locator_search(24.8138, 67.03, 5, 'doctor', 'clinic');
\i supabase/migrations/0103_locator_punjab_islamabad.sql
select 'R4 reapply works (expect 11)', count(*) from locator_regions;
select 'R5 Lahore searchable again (expect t)', count(*) > 0 from locator_search(31.51, 74.343, 3, 'doctor', 'clinic');
