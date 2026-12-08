-- Undo 0103: removes the five Punjab and Islamabad regions. Places saved in those cities keep their
-- rows but are no longer found by search (they sit outside every service area).
begin;
delete from public.locator_regions where city in ('Lahore', 'Islamabad & Rawalpindi', 'Faisalabad', 'Multan', 'Bahawalpur');
commit;
