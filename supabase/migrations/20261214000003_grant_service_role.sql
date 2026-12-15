-- ==================================================================
-- 20261214000003_grant_service_role.sql – Let the backend use the tables
-- ------------------------------------------------------------------
-- New Supabase projects no longer grant table access to any API role
-- automatically, so the place-order Edge Function (service_role) needs
-- these grants. Only what it uses:
--   menu tables   read
--   order tables  read + add (place_order inserts; replays read)
-- The public key (anon) still gets nothing.
-- ==================================================================

grant usage on schema public to service_role;

grant select on public.products, public.addons, public.product_addons to service_role;

grant select, insert on public.orders, public.order_items, public.order_item_addons to service_role;

grant select on public.order_overview to service_role;
