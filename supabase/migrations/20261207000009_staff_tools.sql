-- =====================================================================
-- Back-office tools for the doctor and admins (and pharmacy staff):
--   1. Edit a product's details (names, descriptions, category,
--      ingredient, featured) — not just stock and price.
--   2. Change pickup availability: open/close a single pickup time or a
--      whole day, or set how many orders a time can take.
--   3. Change an open order: change an item's quantity, remove an item,
--      add an item, or move a pickup to another time. Totals, stock and
--      pickup slots stay correct, the customer gets a message, and
--      everything is written to the audit log.
-- Every function re-checks is_staff() (staff, doctor, owner) itself.
-- =====================================================================

-- ---------- 1. Product details -----------------------------------------
create or replace function public.staff_edit_product(
  p_product uuid,
  p_name text,
  p_name_es text,
  p_description text,
  p_description_es text,
  p_category public.product_category,
  p_active_ingredient text default null,
  p_is_featured boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff uuid := (select auth.uid());
  old_p public.products%rowtype;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  select * into old_p from public.products where id = p_product for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then raise exception 'NAME_REQUIRED'; end if;
  if char_length(trim(coalesce(p_description, ''))) < 5 then raise exception 'DESCRIPTION_REQUIRED'; end if;
  -- Prescription items stay prescription items, and OTC items can't become one.
  if (old_p.category = 'prescription') <> (p_category = 'prescription') then raise exception 'RX_CATEGORY_LOCKED'; end if;

  update public.products set
    name = left(trim(p_name), 80),
    name_es = left(coalesce(nullif(trim(p_name_es), ''), trim(p_name)), 80),
    description = left(trim(p_description), 600),
    description_es = left(coalesce(nullif(trim(p_description_es), ''), trim(p_description)), 600),
    category = p_category,
    active_ingredient = nullif(lower(trim(coalesce(p_active_ingredient, ''))), ''),
    image_alt = left(trim(p_name), 80),
    is_featured = coalesce(p_is_featured, false)
  where id = p_product;

  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, details)
  values (v_staff, public.current_user_role(), 'product.edited', 'product', p_product::text,
          jsonb_build_object('slug', old_p.slug,
            'name', jsonb_build_object('from', old_p.name, 'to', left(trim(p_name), 80)),
            'category', jsonb_build_object('from', old_p.category, 'to', p_category),
            'featured', jsonb_build_object('from', old_p.is_featured, 'to', coalesce(p_is_featured, false))));
end;
$$;

-- ---------- 2. Pickup availability --------------------------------------
-- Capacity 0 closes a time. It can never drop below what is already booked.
create or replace function public.staff_set_slot_capacity(p_slot uuid, p_capacity int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot public.pickup_slots%rowtype;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  if p_capacity < 0 or p_capacity > 20 then raise exception 'CAPACITY_RANGE'; end if;
  select * into v_slot from public.pickup_slots where id = p_slot for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_capacity < v_slot.booked_count then raise exception 'CAPACITY_BELOW_BOOKED:%', v_slot.booked_count; end if;

  update public.pickup_slots set capacity = p_capacity where id = p_slot;
  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, details)
  values ((select auth.uid()), public.current_user_role(), 'pickup.capacity_changed', 'pickup_slot', p_slot::text,
          jsonb_build_object('starts_at', v_slot.starts_at, 'from', v_slot.capacity, 'to', p_capacity));
end;
$$;

-- Open or close every pickup time on one store day (America/New_York).
-- Closing keeps times that already have bookings at exactly their bookings,
-- so nobody's order is dropped. Returns how many times changed.
create or replace function public.staff_set_day_open(p_day date, p_open boolean)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_default int;
  v_changed int;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  select slot_capacity into v_default from public.store_settings where id = 1;

  update public.pickup_slots s
  set capacity = case when p_open then greatest(v_default, s.booked_count) else s.booked_count end
  where (s.starts_at at time zone 'America/New_York')::date = p_day
    and s.starts_at > now();
  get diagnostics v_changed = row_count;

  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, details)
  values ((select auth.uid()), public.current_user_role(),
          case when p_open then 'pickup.day_opened' else 'pickup.day_closed' end,
          'pickup_day', p_day::text, jsonb_build_object('times', v_changed));
  return v_changed;
end;
$$;

-- ---------- 3. Changing an open order -----------------------------------
-- Recalculate subtotal, tax and delivery fee from the order's lines,
-- with the same rules place_order() uses.
create or replace function public.recalculate_order_totals(p_order uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.store_settings%rowtype;
  o public.orders%rowtype;
  v_sub int;
  v_taxable int;
  v_tax int;
  v_fee int := 0;
begin
  select * into s from public.store_settings where id = 1;
  select * into o from public.orders where id = p_order;
  select coalesce(sum(quantity * unit_price_cents), 0),
         coalesce(sum(quantity * unit_price_cents) filter (where is_taxable), 0)
    into v_sub, v_taxable
  from public.order_items where order_id = p_order;
  v_tax := round(v_taxable * s.tax_rate_bps / 10000.0);
  if o.fulfillment = 'delivery' and v_sub < s.free_delivery_threshold_cents then v_fee := s.delivery_fee_cents; end if;
  update public.orders
  set subtotal_cents = v_sub, tax_cents = v_tax, delivery_fee_cents = v_fee, total_cents = v_sub + v_tax + v_fee
  where id = p_order;
end;
$$;
revoke execute on function public.recalculate_order_totals(uuid) from public, anon, authenticated;

-- Shared guard: the order exists and hasn't left the pharmacy yet.
create or replace function public.lock_editable_order(p_order uuid)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders%rowtype;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status not in ('received', 'preparing') then raise exception 'ORDER_LOCKED'; end if;
  return o;
end;
$$;
revoke execute on function public.lock_editable_order(uuid) from public, anon, authenticated;

-- Change how many of one product are on the order. 0 removes the line
-- (but the last line can't be removed — cancel the order instead).
create or replace function public.staff_set_order_item_quantity(p_order uuid, p_product uuid, p_quantity int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff uuid := (select auth.uid());
  o public.orders%rowtype;
  line public.order_items%rowtype;
  v_stock int;
  v_name text;
  v_lines int;
  v_delta int;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  if p_quantity < 0 or p_quantity > 20 then raise exception 'LINE_QUANTITY_RANGE'; end if;
  o := public.lock_editable_order(p_order);
  select * into line from public.order_items where order_id = p_order and product_id = p_product for update;
  if not found then raise exception 'ITEM_NOT_FOUND'; end if;
  if line.quantity = p_quantity then return; end if;
  select name into v_name from public.products where id = p_product;

  if p_quantity = 0 then
    select count(*) into v_lines from public.order_items where order_id = p_order;
    if v_lines <= 1 then raise exception 'LAST_ITEM'; end if;
  end if;

  v_delta := p_quantity - line.quantity;  -- > 0 takes more stock, < 0 gives some back
  select quantity into v_stock from public.inventory where product_id = p_product for update;
  if v_delta > coalesce(v_stock, 0) then raise exception 'NOT_ENOUGH_STOCK:%|%', v_name, coalesce(v_stock, 0); end if;
  update public.inventory set quantity = quantity - v_delta, updated_at = now(), updated_by = v_staff where product_id = p_product;

  if p_quantity = 0 then
    delete from public.order_items where id = line.id;
    if line.prescription_id is not null then
      update public.prescriptions set first_filled_at = null where id = line.prescription_id;
    end if;
  else
    update public.order_items set quantity = p_quantity where id = line.id;
  end if;
  perform public.recalculate_order_totals(p_order);

  insert into public.messages (order_id, sender_id, kind, body)
  values (p_order, v_staff, 'status_update',
          case when p_quantity = 0 then 'The pharmacy removed ' || v_name || ' from your order. Your total was updated.'
               else 'The pharmacy changed ' || v_name || ' to ' || p_quantity || ' on your order. Your total was updated.' end);
  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, details)
  values (v_staff, public.current_user_role(), 'order.item_changed', 'order', p_order::text,
          jsonb_build_object('order_number', o.order_number, 'product', v_name, 'from', line.quantity, 'to', p_quantity));
end;
$$;

-- Add an over-the-counter product to an open order (prescription items
-- need a prescription, so they only come in through checkout).
create or replace function public.staff_add_order_item(p_order uuid, p_product uuid, p_quantity int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff uuid := (select auth.uid());
  o public.orders%rowtype;
  p public.products%rowtype;
  v_stock int;
  v_allergen text;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  if p_quantity < 1 or p_quantity > 20 then raise exception 'LINE_QUANTITY_RANGE'; end if;
  o := public.lock_editable_order(p_order);
  select * into p from public.products where id = p_product;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p.requires_rx then raise exception 'RX_ITEM_NOT_ADDABLE'; end if;
  if not p.is_active then raise exception 'PRODUCT_UNAVAILABLE:%', p.name; end if;
  if exists (select 1 from public.order_items where order_id = p_order and product_id = p_product) then
    raise exception 'ALREADY_ON_ORDER';
  end if;
  v_allergen := public.allergy_conflict(o.customer_id, p_product);
  if v_allergen is not null then raise exception 'ALLERGY_BLOCK:%', v_allergen; end if;

  select quantity into v_stock from public.inventory where product_id = p_product for update;
  if p_quantity > coalesce(v_stock, 0) then raise exception 'NOT_ENOUGH_STOCK:%|%', p.name, coalesce(v_stock, 0); end if;
  update public.inventory set quantity = quantity - p_quantity, updated_at = now(), updated_by = v_staff where product_id = p_product;

  insert into public.order_items (order_id, product_id, quantity, unit_price_cents, is_taxable)
  values (p_order, p_product, p_quantity, p.price_cents, true);
  perform public.recalculate_order_totals(p_order);

  insert into public.messages (order_id, sender_id, kind, body)
  values (p_order, v_staff, 'status_update', 'The pharmacy added ' || p_quantity || ' × ' || p.name || ' to your order. Your total was updated.');
  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, details)
  values (v_staff, public.current_user_role(), 'order.item_added', 'order', p_order::text,
          jsonb_build_object('order_number', o.order_number, 'product', p.name, 'quantity', p_quantity));
end;
$$;

-- Move a pickup order to another time that still has room.
create or replace function public.staff_reschedule_pickup(p_order uuid, p_slot uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff uuid := (select auth.uid());
  o public.orders%rowtype;
  v_new public.pickup_slots%rowtype;
begin
  if not public.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status in ('completed', 'cancelled') then raise exception 'ORDER_LOCKED'; end if;
  if o.fulfillment <> 'pickup' then raise exception 'NOT_PICKUP'; end if;
  if o.pickup_slot_id = p_slot then return; end if;

  select * into v_new from public.pickup_slots where id = p_slot for update;
  if not found or v_new.starts_at < now() then raise exception 'SLOT_UNAVAILABLE'; end if;
  if v_new.booked_count >= v_new.capacity then raise exception 'SLOT_FULL'; end if;

  update public.pickup_slots set booked_count = booked_count + 1 where id = p_slot;
  update public.pickup_slots set booked_count = greatest(booked_count - 1, 0) where id = o.pickup_slot_id;
  update public.orders set pickup_slot_id = p_slot where id = p_order;

  insert into public.messages (order_id, sender_id, kind, body)
  values (p_order, v_staff, 'status_update',
          'The pharmacy moved your pickup to ' ||
          to_char(v_new.starts_at at time zone 'America/New_York', 'Dy, Mon FMDD at FMHH12:MI AM') || '.');
  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, details)
  values (v_staff, public.current_user_role(), 'order.pickup_moved', 'order', p_order::text,
          jsonb_build_object('order_number', o.order_number, 'to', v_new.starts_at));
end;
$$;

-- ---------- Grants -------------------------------------------------------
revoke execute on function public.staff_edit_product(uuid, text, text, text, text, public.product_category, text, boolean) from public, anon;
revoke execute on function public.staff_set_slot_capacity(uuid, int) from public, anon;
revoke execute on function public.staff_set_day_open(date, boolean) from public, anon;
revoke execute on function public.staff_set_order_item_quantity(uuid, uuid, int) from public, anon;
revoke execute on function public.staff_add_order_item(uuid, uuid, int) from public, anon;
revoke execute on function public.staff_reschedule_pickup(uuid, uuid) from public, anon;

grant execute on function public.staff_edit_product(uuid, text, text, text, text, public.product_category, text, boolean) to authenticated, service_role;
grant execute on function public.staff_set_slot_capacity(uuid, int) to authenticated, service_role;
grant execute on function public.staff_set_day_open(date, boolean) to authenticated, service_role;
grant execute on function public.staff_set_order_item_quantity(uuid, uuid, int) to authenticated, service_role;
grant execute on function public.staff_add_order_item(uuid, uuid, int) to authenticated, service_role;
grant execute on function public.staff_reschedule_pickup(uuid, uuid) to authenticated, service_role;
grant execute on function public.recalculate_order_totals(uuid) to service_role;
grant execute on function public.lock_editable_order(uuid) to service_role;
