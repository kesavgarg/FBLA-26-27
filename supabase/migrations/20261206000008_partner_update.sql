-- =====================================================================
-- Partner update (December 2026), after our call with Goodson Drug Co.
--   1. Doctors join the "back office": they can manage products, stock
--      and orders like staff (is_staff() now includes doctors).
--   2. Team chat: staff, doctors and owners can message each other
--      directly (team_messages).
--   3. Dose check-ins: customers mark today's medicine doses as taken
--      (dose_checkins), which drives the dashboard schedule and chart.
--   4. New catalog sections for Goodson's real departments: home medical
--      equipment and old-time remedies.
-- All products and people remain FICTIONAL demo data.
-- =====================================================================

-- ---------- 1. Doctors in the back office ------------------------------
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.current_user_role() in ('staff', 'doctor', 'owner'), false); $$;

-- ---------- 2. Team chat ---------------------------------------------------
create table public.team_messages (
  id            uuid primary key default gen_random_uuid(),
  sender_id     uuid not null references public.profiles (id) on delete cascade,
  recipient_id  uuid not null references public.profiles (id) on delete cascade,
  body          text not null check (char_length(body) between 1 and 1000),
  read_at       timestamptz,
  created_at    timestamptz not null default now(),
  constraint team_messages_not_self check (sender_id <> recipient_id)
);
create index team_messages_pair_idx on public.team_messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at);
create index team_messages_recipient_idx on public.team_messages (recipient_id, read_at);
comment on table public.team_messages is 'Direct messages between team members (staff, doctors, owners).';

-- True when the given profile is on the team (not a customer).
create or replace function public.is_team_member(p_profile uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles where id = p_profile and role in ('staff', 'doctor', 'owner')); $$;

alter table public.team_messages enable row level security;

create policy "team messages: participants read" on public.team_messages
  for select to authenticated using (
    public.is_care_team() and (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()))
  );

-- Sending goes through send_team_message() so length and roles are checked
-- in one place; there is no direct insert, update or delete policy.
create or replace function public.send_team_message(p_recipient uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_id uuid;
begin
  if not public.is_care_team() then raise exception 'NOT_ALLOWED'; end if;
  if p_recipient = v_me then raise exception 'NOT_ALLOWED'; end if;
  if not public.is_team_member(p_recipient) then raise exception 'NOT_FOUND'; end if;
  if char_length(trim(coalesce(p_body, ''))) not between 1 and 1000 then raise exception 'BODY_LENGTH'; end if;
  insert into public.team_messages (sender_id, recipient_id, body)
  values (v_me, p_recipient, trim(p_body))
  returning id into v_id;
  return v_id;
end;
$$;

-- Mark every message from one teammate as read.
create or replace function public.mark_team_read(p_from uuid)
returns void language sql security definer set search_path = ''
as $$
  update public.team_messages set read_at = now()
  where recipient_id = (select auth.uid()) and sender_id = p_from and read_at is null;
$$;

revoke execute on function public.send_team_message(uuid, text) from public, anon;
grant execute on function public.send_team_message(uuid, text) to authenticated;
revoke execute on function public.mark_team_read(uuid) from public, anon;
grant execute on function public.mark_team_read(uuid) to authenticated;
revoke execute on function public.is_team_member(uuid) from public, anon;
grant execute on function public.is_team_member(uuid) to authenticated;

-- ---------- 3. Dose check-ins ---------------------------------------------
create table public.dose_checkins (
  id               uuid primary key default gen_random_uuid(),
  patient_id       uuid not null references public.profiles (id) on delete cascade,
  prescription_id  uuid not null references public.prescriptions (id) on delete cascade,
  dose_date        date not null,
  dose_time        text not null check (dose_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  taken_at         timestamptz not null default now(),
  unique (prescription_id, dose_date, dose_time)
);
create index dose_checkins_patient_idx on public.dose_checkins (patient_id, dose_date);
comment on table public.dose_checkins is 'One row per medicine dose the patient marked as taken.';

alter table public.dose_checkins enable row level security;

create policy "doses: patient reads own" on public.dose_checkins
  for select to authenticated using (patient_id = (select auth.uid()));
create policy "doses: care team reads" on public.dose_checkins
  for select to authenticated using (public.is_care_team());

-- Mark (or unmark) a dose. Only for the caller's own, active prescription,
-- and only for today or yesterday (store time zone).
create or replace function public.set_dose_taken(p_rx uuid, p_date date, p_time text, p_taken boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_today date := (now() at time zone 'America/New_York')::date;
begin
  if not exists (
    select 1 from public.prescriptions
    where id = p_rx and patient_id = v_me and status = 'active' and expires_on >= v_today
  ) then
    raise exception 'NOT_FOUND';
  end if;
  if p_date not between v_today - 1 and v_today then raise exception 'DATE_RANGE'; end if;
  if p_time !~ '^([01]\d|2[0-3]):[0-5]\d$' then raise exception 'TIME_FORMAT'; end if;

  if p_taken then
    insert into public.dose_checkins (patient_id, prescription_id, dose_date, dose_time)
    values (v_me, p_rx, p_date, p_time)
    on conflict (prescription_id, dose_date, dose_time) do nothing;
  else
    delete from public.dose_checkins
    where patient_id = v_me and prescription_id = p_rx and dose_date = p_date and dose_time = p_time;
  end if;
end;
$$;
revoke execute on function public.set_dose_taken(uuid, date, text, boolean) from public, anon;
grant execute on function public.set_dose_taken(uuid, date, text, boolean) to authenticated;

-- ---------- 4. New catalog sections ---------------------------------------
alter type public.product_category add value if not exists 'home_medical';
alter type public.product_category add value if not exists 'remedies';

-- ---------- Demo reset extension ------------------------------------------
alter function public.reset_demo_data() rename to reset_demo_data_v7;
revoke execute on function public.reset_demo_data_v7() from public, anon, authenticated;
grant execute on function public.reset_demo_data_v7() to service_role;

create or replace function public.reset_demo_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  result jsonb;
  v_owner    uuid := public.demo_user_id('owner');
  v_doctor   uuid := public.demo_user_id('doctor');
  v_staff    uuid := public.demo_user_id('staff');
  v_margaret uuid := public.demo_user_id('margaret');
  v_admin    record;
  v_rx       record;
  v_day      int;
begin
  -- The owner check happens inside the earlier reset.
  delete from public.team_messages where true; -- "where true": Supabase blocks DELETE without WHERE via the API
  result := public.reset_demo_data_v7();

  -- Goodson's home medical equipment and old-time remedies (fictional brands).
  insert into public.products
    (slug, name, name_es, description, description_es, category, price_cents, requires_rx, active_ingredient, is_featured, image_alt)
  values
    ('wheelchair-folding', 'Goodson Comfort Folding Wheelchair, 18 in. seat', 'Silla de ruedas plegable Goodson Comfort, asiento de 18 in',
     'Lightweight steel frame, swing-away footrests and a padded seat. Larger chairs can be ordered in with a short wait.',
     'Marco de acero ligero, reposapiés giratorios y asiento acolchado. Sillas más grandes se pueden pedir con poca espera.',
     'home_medical', 24999, false, null, true, 'Folding wheelchair'),
    ('rollator-walker', 'StrideEase Rollator Walker with Seat', 'Andadera con asiento StrideEase',
     'Four wheels, hand brakes, a fold-down seat and a storage pouch.',
     'Cuatro ruedas, frenos de mano, asiento abatible y bolsa de almacenamiento.',
     'home_medical', 12999, false, null, false, 'Rollator walker with seat'),
    ('folding-walker', 'StrideEase Folding Walker, adjustable height', 'Andadera plegable StrideEase, altura ajustable',
     'Folds flat for the car. Height adjusts in one-inch steps.',
     'Se pliega para el auto. La altura se ajusta en pasos de una pulgada.',
     'home_medical', 5999, false, null, false, 'Folding walker'),
    ('shower-chair', 'SafeStep Shower Stool with Back', 'Banco para ducha con respaldo SafeStep',
     'Non-slip feet and drainage holes for a safer shower.',
     'Patas antideslizantes y orificios de drenaje para una ducha más segura.',
     'home_medical', 3999, false, null, false, 'Shower stool'),
    ('knee-brace-hinged', 'FlexGuard Hinged Knee Brace', 'Rodillera con bisagras FlexGuard',
     'Side hinges and adjustable straps for knee support. Ask our pharmacist about sizing.',
     'Bisagras laterales y correas ajustables para apoyar la rodilla. Pregunte al farmacéutico por la talla.',
     'home_medical', 3499, false, null, false, 'Knee brace'),
    ('wrist-brace', 'FlexGuard Wrist Support Brace', 'Muñequera FlexGuard',
     'Breathable wrist support with a removable splint.',
     'Muñequera transpirable con férula removible.',
     'home_medical', 2199, false, null, false, 'Wrist brace'),
    ('compression-socks', 'SteadyStep Compression Socks, 15-20 mmHg', 'Calcetines de compresión SteadyStep, 15-20 mmHg',
     'Light-compression dress socks for travel and long days on your feet.',
     'Calcetines de compresión ligera para viajes y días largos de pie.',
     'home_medical', 1899, false, null, false, 'Compression socks'),
    ('gel-insoles', 'SteadyStep Gel Comfort Insoles', 'Plantillas de gel SteadyStep',
     'Cushioned insoles, soft to firm. Trim to fit.',
     'Plantillas acolchadas, de suaves a firmes. Se recortan a la medida.',
     'home_medical', 1599, false, null, false, 'Gel insoles'),
    ('walking-cane', 'StrideEase Adjustable Walking Cane', 'Bastón ajustable StrideEase',
     'Aluminum cane with a comfort grip and a rubber tip.',
     'Bastón de aluminio con mango cómodo y punta de goma.',
     'home_medical', 2499, false, null, false, 'Walking cane'),
    ('clove-oil', 'Old Square Clove Oil, 1 fl oz', 'Aceite de clavo Old Square, 1 oz',
     'An old-fashioned remedy kept in stock at the counter. For external use; ask the pharmacist.',
     'Un remedio tradicional disponible en el mostrador. Uso externo; consulte al farmacéutico.',
     'remedies', 799, false, null, false, 'Whole cloves'),
    ('peppermint-spirits', 'Old Square Spirits of Peppermint, 1 fl oz', 'Espíritu de menta Old Square, 1 oz',
     'A classic peppermint preparation from the old apothecary shelf.',
     'Una preparación clásica de menta de la antigua botica.',
     'remedies', 899, false, 'menthol', false, 'Peppermint leaves'),
    ('camphor-blocks', 'Old Square Camphor Blocks, 4 count', 'Bloques de alcanfor Old Square, 4 unidades',
     'Traditional camphor blocks for the linen closet. Not for eating; keep away from children.',
     'Bloques de alcanfor tradicionales para el armario. No comestible; mantener fuera del alcance de los niños.',
     'remedies', 599, false, null, false, 'Camphor'),
    ('raw-catnip', 'Old Square Raw Catnip, 1 oz', 'Hierba gatera Old Square, 1 oz',
     'Dried catnip for your cat. Our pharmacists also compound pet medicines.',
     'Hierba gatera seca para su gato. Nuestros farmacéuticos también preparan medicinas para mascotas.',
     'remedies', 499, false, null, false, 'Dried catnip'),
    ('epsom-salt', 'Goodson Select Epsom Salt, 4 lb', 'Sal de Epsom Goodson Select, 4 lb',
     'Magnesium sulfate soaking salt for tired muscles.',
     'Sal de sulfato de magnesio para remojar músculos cansados.',
     'remedies', 699, false, null, false, 'Epsom salt');

  insert into public.inventory (product_id, quantity, low_stock_threshold)
  select id, case slug when 'wheelchair-folding' then 4 when 'rollator-walker' then 3 else 12 + (abs(hashtext(slug)) % 30) end, 2
  from public.products
  where category in ('home_medical', 'remedies')
  on conflict (product_id) do nothing;

  -- Margaret's last six days of dose check-ins, for the dashboard chart
  -- (deterministic: the same few doses are missed every reset).
  for v_rx in
    select id from public.prescriptions
    where patient_id = v_margaret and status = 'active' and expires_on >= current_date
  loop
    for v_day in 1 .. 6 loop
      continue when (v_day = 2 and v_rx.id = (select id from public.prescriptions where rx_number = 'RX-100231'))
                 or (v_day = 4);
      insert into public.dose_checkins (patient_id, prescription_id, dose_date, dose_time, taken_at)
      select v_margaret, v_rx.id, (now() at time zone 'America/New_York')::date - v_day,
             case when p.rx_number = 'RX-100233' then '08:00' else '09:00' end,
             now() - make_interval(days => v_day)
      from public.prescriptions p where p.id = v_rx.id;
    end loop;
  end loop;

  -- Team chat: the demo doctor writes to every owner, and one owner reply.
  for v_admin in select id from public.profiles where role = 'owner' loop
    insert into public.team_messages (sender_id, recipient_id, body, created_at, read_at) values
      (v_doctor, v_admin.id, 'Morning! Daniel Ortiz asked for an antibiotic for a 2-day cough. I''m reviewing it now.',
       now() - interval '50 minutes', now() - interval '45 minutes'),
      (v_admin.id, v_doctor, 'Thanks. The Benzonatate shelf is full if you approve that instead.',
       now() - interval '44 minutes', now() - interval '40 minutes'),
      (v_doctor, v_admin.id, 'Could we add a larger knee brace size to the shop? Two patients asked this week.',
       now() - interval '12 minutes', null);
  end loop;
  insert into public.team_messages (sender_id, recipient_id, body, created_at) values
    (v_staff, v_doctor, 'Margaret Ellis''s atorvastatin prescription has expired. Can you take a look when she asks?',
     now() - interval '2 hours');

  return result || jsonb_build_object('products', (select count(*) from public.products));
end;
$$;

revoke execute on function public.reset_demo_data() from public, anon;
grant execute on function public.reset_demo_data() to authenticated, service_role;

-- Reads go through RLS (the policies above); writes only through the
-- security-definer functions, so authenticated users get SELECT and nothing else.
grant select on public.team_messages to authenticated;
grant select on public.dose_checkins to authenticated;
revoke insert, update, delete on public.team_messages from authenticated, anon;
revoke insert, update, delete on public.dose_checkins from authenticated, anon;
grant select, insert, update, delete on public.team_messages to service_role;
grant select, insert, update, delete on public.dose_checkins to service_role;
