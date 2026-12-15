-- ==================================================================
-- 20261214000004_menu_content_and_admins.sql – The database owns the menu
-- ------------------------------------------------------------------
-- 1. MENU CONTENT: products and addons get every field the website shows
--    (descriptions, photos, tags, …), plus a reviews table. The website
--    now reads the menu from here (components/catalog-store), not from
--    data/catalog.js. catalog.js is only the file to IMPORT a menu from
--    (scripts/tools/build-menu-seed.js).
-- 2. ADMINS: people listed in public.admins may change the menu and the
--    orders' status (admin.html). Accounts are made in the dashboard
--    (Authentication -> Add user), then added to public.admins.
-- 3. RULES (Row Level Security):
--      everyone (public key)  read the menu: products, addons, product_addons, reviews
--      admins (logged in)     edit the menu; read orders; change an order's status
--      the backend            as before (service role)
-- 4. PHOTOS: storage bucket "menu-photos" (public to read, admins upload).
-- ==================================================================

-- ===== 1. MENU CONTENT =====
alter table public.products
  add column short_description text    not null default '' check (length(short_description) <= 300),
  add column description       text    not null default '' check (length(description) <= 3000),
  add column long_description  text[]  not null default '{}',   -- paragraphs
  add column price_label       text             check (price_label is null or length(price_label) between 1 and 40),
  add column photos            jsonb   not null default '[]'::jsonb  -- [{ "url": "...", "alt": "..." }]
                               check (jsonb_typeof(photos) = 'array'),
  add column category          text    not null default '' check (length(category) <= 40),
  add column tags              text[]  not null default '{}',
  add column ingredients       text[]  not null default '{}',
  add column is_featured       boolean not null default false,
  add column order_count       integer not null default 0 check (order_count >= 0),
  add column sort_order        integer not null default 0,
  add column created_at        timestamptz not null default now();

alter table public.addons
  add column description text  check (description is null or length(description) <= 500),
  add column photo       jsonb check (photo is null or jsonb_typeof(photo) = 'object'), -- { "url", "alt" }
  add column sort_order  integer not null default 0,
  add column created_at  timestamptz not null default now();

create table public.reviews (
  id          text primary key check (id ~ '^[a-z0-9-]{1,64}$'),
  product_id  text not null references public.products (id) on delete cascade,
  author_name text not null check (length(author_name) between 1 and 80),
  avatar_url  text not null default '',
  rating      integer not null check (rating between 1 and 5),
  text        text not null check (length(text) between 1 and 5000),
  date        date not null default current_date,
  created_at  timestamptz not null default now()
);
create index reviews_product_id_idx on public.reviews (product_id);

-- updated_at follows every edit
create trigger products_touch_updated_at before update on public.products
  for each row execute function public.touch_updated_at();
create trigger addons_touch_updated_at before update on public.addons
  for each row execute function public.touch_updated_at();


-- ===== 2. ADMINS =====
create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

-- true when the logged-in user is in public.admins
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- an admin can see their own row (the admin page checks it after log-in)
create policy "admins see themselves" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.admins to authenticated;


-- ===== 3. RULES =====
-- Menu: everyone may read
alter table public.reviews enable row level security;
create policy "menu is public" on public.products       for select to anon, authenticated using (true);
create policy "menu is public" on public.addons         for select to anon, authenticated using (true);
create policy "menu is public" on public.product_addons for select to anon, authenticated using (true);
create policy "menu is public" on public.reviews        for select to anon, authenticated using (true);
grant select on public.products, public.addons, public.product_addons, public.reviews to anon, authenticated;

-- Menu: admins may add, change and remove
create policy "admins add dishes"    on public.products for insert to authenticated with check (public.is_admin());
create policy "admins change dishes" on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins remove dishes" on public.products for delete to authenticated using (public.is_admin());
create policy "admins add add-ons"    on public.addons for insert to authenticated with check (public.is_admin());
create policy "admins change add-ons" on public.addons for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins remove add-ons" on public.addons for delete to authenticated using (public.is_admin());
create policy "admins link add-ons"   on public.product_addons for insert to authenticated with check (public.is_admin());
create policy "admins unlink add-ons" on public.product_addons for delete to authenticated using (public.is_admin());
grant insert, update, delete on public.products, public.addons to authenticated;
grant insert, delete on public.product_addons to authenticated;

-- Orders: admins may read them and change ONLY the status
create policy "admins read orders"        on public.orders            for select to authenticated using (public.is_admin());
create policy "admins read order items"   on public.order_items       for select to authenticated using (public.is_admin());
create policy "admins read order add-ons" on public.order_item_addons for select to authenticated using (public.is_admin());
create policy "admins change order status" on public.orders for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.orders, public.order_items, public.order_item_addons, public.order_overview to authenticated;
grant update (status) on public.orders to authenticated;

-- The backend reads the new menu columns and reviews too
grant select on public.reviews to service_role;


-- Save a dish and the add-ons it offers in one step (admin page).
-- security invoker: the rules above apply, so only admins succeed.
--   p_dish: { id, name, short_description, description, long_description[],
--             price_cents, price_label, photos[], category, tags[], ingredients[],
--             is_available, is_featured, sort_order }
--   p_addon_ids: add-ons offered, in display order
create function public.save_dish(p_dish jsonb, p_addon_ids text[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id text := p_dish ->> 'id';
begin
  insert into public.products (
    id, name, short_description, description, long_description, price_cents, price_label,
    photos, category, tags, ingredients, is_available, is_featured, sort_order
  ) values (
    v_id,
    p_dish ->> 'name',
    coalesce(p_dish ->> 'short_description', ''),
    coalesce(p_dish ->> 'description', ''),
    coalesce(array(select jsonb_array_elements_text(p_dish -> 'long_description')), '{}'),
    (p_dish ->> 'price_cents')::integer,
    nullif(p_dish ->> 'price_label', ''),
    coalesce(p_dish -> 'photos', '[]'::jsonb),
    coalesce(p_dish ->> 'category', ''),
    coalesce(array(select jsonb_array_elements_text(p_dish -> 'tags')), '{}'),
    coalesce(array(select jsonb_array_elements_text(p_dish -> 'ingredients')), '{}'),
    coalesce((p_dish ->> 'is_available')::boolean, true),
    coalesce((p_dish ->> 'is_featured')::boolean, false),
    coalesce((p_dish ->> 'sort_order')::integer, 0)
  )
  on conflict (id) do update set
    name = excluded.name,
    short_description = excluded.short_description,
    description = excluded.description,
    long_description = excluded.long_description,
    price_cents = excluded.price_cents,
    price_label = excluded.price_label,
    photos = excluded.photos,
    category = excluded.category,
    tags = excluded.tags,
    ingredients = excluded.ingredients,
    is_available = excluded.is_available,
    is_featured = excluded.is_featured,
    sort_order = excluded.sort_order;

  delete from public.product_addons where product_id = v_id;
  insert into public.product_addons (product_id, addon_id, sort_order)
  select v_id, addon_id, ord::integer
  from unnest(coalesce(p_addon_ids, '{}')) with ordinality as a (addon_id, ord);
end $$;
revoke all on function public.save_dish(jsonb, text[]) from public, anon;
grant execute on function public.save_dish(jsonb, text[]) to authenticated;


-- ===== 4. PHOTOS =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-photos', 'menu-photos', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])
on conflict (id) do nothing;

create policy "admins upload menu photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'menu-photos' and public.is_admin());
create policy "admins replace menu photos" on storage.objects for update to authenticated
  using (bucket_id = 'menu-photos' and public.is_admin());
create policy "admins delete menu photos" on storage.objects for delete to authenticated
  using (bucket_id = 'menu-photos' and public.is_admin());
