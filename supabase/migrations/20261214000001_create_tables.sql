-- ==================================================================
-- 20261214000001_create_tables.sql – Menu + order tables
-- ------------------------------------------------------------------
-- MENU (the trusted prices; filled from data/catalog.js by
--       scripts/tools/build-menu-seed.js -> supabase/seed.sql)
--   products, addons, product_addons
-- ORDERS (written ONLY by the place-order Edge Function)
--   orders -> order_items -> order_item_addons
--
-- Money is stored in whole CENTS (1299 = $12.99), like data/catalog.js.
-- Names and prices are COPIED into the order when it is placed, so a
-- later menu change never rewrites an old order.
--
-- Security: Row Level Security is on for every table and there are no
-- policies, so the public (anon) key can read or write NOTHING. The Edge
-- Function uses the service-role key, which only lives on the server.
-- ==================================================================

-- ===== MENU =====
create table public.products (
  id           text primary key check (id ~ '^[a-z0-9-]{1,64}$'),
  name         text not null check (length(name) between 1 and 200),
  price_cents  integer not null check (price_cents >= 0),
  is_available boolean not null default true,
  updated_at   timestamptz not null default now()
);

create table public.addons (
  id           text primary key check (id ~ '^[a-z0-9-]{1,64}$'),
  name         text not null check (length(name) between 1 and 200),
  price_cents  integer not null check (price_cents >= 0),
  is_available boolean not null default true,
  updated_at   timestamptz not null default now()
);

-- Which add-ons each dish offers, in display order
create table public.product_addons (
  product_id text not null references public.products (id) on delete cascade,
  addon_id   text not null references public.addons (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (product_id, addon_id)
);


-- ===== ORDERS =====
create table public.orders (
  id             uuid primary key default gen_random_uuid(),
  order_code     text not null check (order_code ~ '^AFB-[A-HJ-NP-Z2-9]{5}$'),
  request_id     uuid not null, -- sent by the browser; a repeat returns the same order
  first_name     text not null check (length(first_name) between 1 and 60),
  last_name      text not null check (length(last_name) between 1 and 60),
  country        text not null check (length(country) between 1 and 60),
  state_town     text not null check (length(state_town) between 1 and 80),
  email          text not null check (length(email) between 3 and 254),
  phone          text not null check (phone ~ '^\+?[0-9]{7,15}$'),
  status         text not null default 'new'
                   check (status in ('new', 'preparing', 'ready', 'collected', 'cancelled')),
  currency       text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  subtotal_cents integer not null check (subtotal_cents >= 0),
  shipping_cents integer not null default 0 check (shipping_cents >= 0),
  total_cents    integer not null check (total_cents >= 0),
  item_count     integer not null check (item_count >= 1),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint orders_order_code_key unique (order_code),
  constraint orders_request_id_key unique (request_id),
  constraint orders_total_adds_up check (total_cents = subtotal_cents + shipping_cents)
);
create index orders_created_at_idx on public.orders (created_at desc);
create index orders_status_idx on public.orders (status);

-- One row per dish in the order
create table public.order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders (id) on delete cascade,
  position         integer not null check (position >= 1), -- order on the receipt
  product_id       text not null, -- not a foreign key: the dish may leave the menu later
  product_name     text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity         integer not null check (quantity between 1 and 20),
  line_total_cents integer not null check (line_total_cents >= 0)
);
create index order_items_order_id_idx on public.order_items (order_id);

-- One row per chosen add-on (per dish, so it is multiplied by the dish's quantity)
create table public.order_item_addons (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  position      integer not null check (position >= 1),
  addon_id      text not null,
  addon_name    text not null,
  price_cents   integer not null check (price_cents >= 0)
);
create index order_item_addons_item_idx on public.order_item_addons (order_item_id);

-- Keep orders.updated_at current when staff change the status
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger orders_touch_updated_at before update on public.orders
  for each row execute function public.touch_updated_at();


-- ===== SECURITY: no public access at all =====
alter table public.products          enable row level security;
alter table public.addons            enable row level security;
alter table public.product_addons    enable row level security;
alter table public.orders            enable row level security;
alter table public.order_items       enable row level security;
alter table public.order_item_addons enable row level security;

revoke all on public.products, public.addons, public.product_addons,
              public.orders, public.order_items, public.order_item_addons
  from anon, authenticated;


-- ===== STAFF VIEW (dashboard / SQL editor) =====
-- One row per order with its dishes and add-ons written out, e.g.
--   "1 × Jollof rice (+ Shito, Boiled egg); 2 × Banku & tilapia"
-- security_invoker: the view obeys the same rules as the tables, so the
-- public key cannot read it either.
create view public.order_overview with (security_invoker = true) as
select
  o.order_code,
  o.status,
  o.first_name || ' ' || o.last_name as customer,
  o.phone,
  right(o.phone, 4) as phone_last4,
  o.email,
  o.item_count,
  o.total_cents,
  to_char(o.total_cents / 100.0, 'FM999999990.00') as total,
  (
    select string_agg(
      i.quantity || ' × ' || i.product_name ||
      coalesce(' (+ ' || (
        select string_agg(a.addon_name, ', ' order by a.position)
        from public.order_item_addons a where a.order_item_id = i.id
      ) || ')', ''),
      '; ' order by i.position)
    from public.order_items i where i.order_id = o.id
  ) as items,
  o.created_at,
  o.id
from public.orders o;

revoke all on public.order_overview from anon, authenticated;
