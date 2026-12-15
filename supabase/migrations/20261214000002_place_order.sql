-- ==================================================================
-- 20261214000002_place_order.sql – Save one order, all or nothing
-- ------------------------------------------------------------------
-- Called ONLY by the place-order Edge Function (service-role key), after
-- it has checked, cleaned and priced the order. The whole call is one
-- transaction: if any insert fails, nothing is saved.
--
-- p_order (jsonb), built by supabase/functions/place-order/index.ts:
--   { request_id, order_code, first_name, last_name, country, state_town,
--     email, phone, currency, subtotal_cents, shipping_cents, total_cents,
--     item_count,
--     items: [ { product_id, product_name, unit_price_cents, quantity,
--                line_total_cents,
--                addons: [ { addon_id, addon_name, price_cents } ] } ] }
--
-- Returns jsonb:
--   { status: "created" | "replayed", order_code, currency,
--     subtotal_cents, shipping_cents, total_cents, item_count, phone }
--   { status: "code_taken" }  -> the function picks a new code and retries
--
-- "replayed": an order with this request_id already exists (double click,
-- network retry). That order is returned and nothing new is saved.
-- ==================================================================

create function public.place_order(p_order jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_request_id uuid := (p_order ->> 'request_id')::uuid;
  v_order      public.orders%rowtype;
  v_item       jsonb;
  v_item_id    uuid;
  v_addon      jsonb;
  v_item_pos   integer := 0;
  v_addon_pos  integer;
  v_constraint text;
begin
  -- Already placed? Return it.
  select * into v_order from public.orders where request_id = v_request_id;
  if found then
    return public.order_result(v_order, 'replayed');
  end if;

  begin
    insert into public.orders (
      order_code, request_id, first_name, last_name, country, state_town,
      email, phone, currency, subtotal_cents, shipping_cents, total_cents, item_count
    ) values (
      p_order ->> 'order_code', v_request_id,
      p_order ->> 'first_name', p_order ->> 'last_name',
      p_order ->> 'country',    p_order ->> 'state_town',
      p_order ->> 'email',      p_order ->> 'phone',
      p_order ->> 'currency',
      (p_order ->> 'subtotal_cents')::integer,
      (p_order ->> 'shipping_cents')::integer,
      (p_order ->> 'total_cents')::integer,
      (p_order ->> 'item_count')::integer
    )
    returning * into v_order;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'orders_order_code_key' then
      return jsonb_build_object('status', 'code_taken');
    end if;
    -- the same request arrived twice at the same moment: return the first
    select * into v_order from public.orders where request_id = v_request_id;
    if found then
      return public.order_result(v_order, 'replayed');
    end if;
    raise;
  end;

  for v_item in select value from jsonb_array_elements(p_order -> 'items') loop
    v_item_pos := v_item_pos + 1;
    insert into public.order_items (
      order_id, position, product_id, product_name, unit_price_cents, quantity, line_total_cents
    ) values (
      v_order.id, v_item_pos,
      v_item ->> 'product_id', v_item ->> 'product_name',
      (v_item ->> 'unit_price_cents')::integer,
      (v_item ->> 'quantity')::integer,
      (v_item ->> 'line_total_cents')::integer
    )
    returning id into v_item_id;

    v_addon_pos := 0;
    for v_addon in select value from jsonb_array_elements(coalesce(v_item -> 'addons', '[]'::jsonb)) loop
      v_addon_pos := v_addon_pos + 1;
      insert into public.order_item_addons (order_item_id, position, addon_id, addon_name, price_cents)
      values (v_item_id, v_addon_pos, v_addon ->> 'addon_id', v_addon ->> 'addon_name',
              (v_addon ->> 'price_cents')::integer);
    end loop;
  end loop;

  if v_item_pos = 0 then
    raise exception 'order has no items';
  end if;

  return public.order_result(v_order, 'created');
end $$;

-- The reply sent back to the Edge Function
create function public.order_result(o public.orders, p_status text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'status', p_status,
    'order_code', o.order_code,
    'currency', o.currency,
    'subtotal_cents', o.subtotal_cents,
    'shipping_cents', o.shipping_cents,
    'total_cents', o.total_cents,
    'item_count', o.item_count,
    'phone', o.phone
  )
$$;

-- Only the server (service role) may call these
revoke all on function public.place_order(jsonb) from public, anon, authenticated;
revoke all on function public.order_result(public.orders, text) from public, anon, authenticated;
grant execute on function public.place_order(jsonb) to service_role;
grant execute on function public.order_result(public.orders, text) to service_role;
