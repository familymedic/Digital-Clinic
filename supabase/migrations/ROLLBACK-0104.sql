-- Undo 0104: removes the public-pages read function. The site then lists no vaccination pages in the sitemap
-- (the pages return "not found"); the Locator itself is not affected.
drop function if exists public.locator_seo_vaccination();
