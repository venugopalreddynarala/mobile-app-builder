
create type public.staff_role as enum ('owner','manager','cashier','kitchen','waiter');
create type public.order_status as enum ('placed','accepted','preparing','ready','served','completed','cancelled');
create type public.station as enum ('kitchen','beverage','dessert');
create type public.request_type as enum ('waiter','water','bill');
create type public.request_status as enum ('pending','acknowledged','completed');
create type public.session_status as enum ('open','closed');
create type public.bill_status as enum ('open','paid');
create type public.payment_method as enum ('cash','card');

create or replace function public._random_token() returns text language sql volatile set search_path = public as $$
  select replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','')
$$;
create or replace function public._random_pin() returns text language sql volatile set search_path = public as $$
  select lpad((floor(random()*10000))::int::text, 4, '0')
$$;

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  logo_url text,
  gstin text not null default '',
  tax_rate numeric(5,2) not null default 5 check (tax_rate >= 0 and tax_rate <= 100),
  currency text not null default 'INR',
  business_hours text not null default '',
  created_by uuid,
  created_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null default 'Main branch',
  address text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index branches_restaurant_idx on public.branches(restaurant_id);

create table public.restaurant_memberships (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.staff_role not null,
  created_at timestamptz not null default now(),
  unique (restaurant_id, user_id)
);
create index memberships_user_idx on public.restaurant_memberships(user_id, restaurant_id);

create table public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  email text not null,
  role public.staff_role not null check (role <> 'owner' or true),
  invited_by uuid,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (restaurant_id, email)
);
create index staff_invites_email_idx on public.staff_invites(lower(email));

create table public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  label text not null,
  seats integer not null default 4 check (seats > 0),
  ordering_enabled boolean not null default true,
  pin text not null default public._random_pin(),
  created_at timestamptz not null default now(),
  unique (restaurant_id, label)
);
create index dining_tables_branch_idx on public.dining_tables(branch_id);

create table public.qr_tokens (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid not null references public.dining_tables(id) on delete cascade,
  token text not null unique default public._random_token(),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index qr_tokens_one_active on public.qr_tokens(table_id) where active;
create index qr_tokens_restaurant_idx on public.qr_tokens(restaurant_id);

create table public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  table_id uuid not null references public.dining_tables(id) on delete cascade,
  status public.session_status not null default 'open',
  opened_by_staff boolean not null default false,
  opened_by uuid,
  diner_token text not null default public._random_token(),
  opened_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '8 hours'),
  closed_at timestamptz
);
create unique index table_sessions_one_open on public.table_sessions(table_id) where status = 'open';
create index table_sessions_restaurant_idx on public.table_sessions(restaurant_id, status);
create index table_sessions_branch_idx on public.table_sessions(branch_id);

create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  station public.station not null default 'kitchen',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index menu_categories_restaurant_idx on public.menu_categories(restaurant_id, sort_order);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid not null references public.menu_categories(id) on delete cascade,
  name text not null,
  description text not null default '',
  price_paise integer not null check (price_paise >= 0),
  image_url text,
  is_veg boolean not null default true,
  is_available boolean not null default true,
  is_popular boolean not null default false,
  is_recommended boolean not null default false,
  archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index menu_items_restaurant_idx on public.menu_items(restaurant_id, sort_order);
create index menu_items_category_idx on public.menu_items(category_id);

create table public.menu_item_variants (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id uuid not null references public.menu_items(id) on delete cascade,
  name text not null,
  price_paise integer not null check (price_paise >= 0),
  sort_order integer not null default 0
);
create index menu_item_variants_item_idx on public.menu_item_variants(item_id);
create index menu_item_variants_restaurant_idx on public.menu_item_variants(restaurant_id);

create table public.menu_item_addons (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  item_id uuid not null references public.menu_items(id) on delete cascade,
  name text not null,
  price_paise integer not null check (price_paise >= 0),
  sort_order integer not null default 0
);
create index menu_item_addons_item_idx on public.menu_item_addons(item_id);
create index menu_item_addons_restaurant_idx on public.menu_item_addons(restaurant_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  session_id uuid not null references public.table_sessions(id) on delete cascade,
  table_id uuid not null references public.dining_tables(id) on delete cascade,
  order_number integer not null,
  status public.order_status not null default 'placed',
  source text not null default 'diner' check (source in ('diner','staff')),
  created_by uuid,
  note text not null default '',
  idempotency_key text not null,
  subtotal_paise integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, idempotency_key),
  unique (restaurant_id, order_number)
);
create index orders_restaurant_status_idx on public.orders(restaurant_id, status, created_at);
create index orders_restaurant_created_idx on public.orders(restaurant_id, created_at desc);
create index orders_table_idx on public.orders(table_id);
create index orders_branch_idx on public.orders(branch_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  name text not null,
  variant_name text,
  addons jsonb not null default '[]'::jsonb,
  unit_price_paise integer not null,
  quantity integer not null check (quantity > 0),
  line_total_paise integer not null,
  instructions text not null default '',
  station public.station not null default 'kitchen',
  is_ready boolean not null default false
);
create index order_items_order_idx on public.order_items(order_id);
create index order_items_restaurant_idx on public.order_items(restaurant_id);
create index order_items_menu_item_idx on public.order_items(menu_item_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid,
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history(order_id, created_at);
create index order_status_history_restaurant_idx on public.order_status_history(restaurant_id);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  session_id uuid not null references public.table_sessions(id) on delete cascade,
  table_id uuid not null references public.dining_tables(id) on delete cascade,
  type public.request_type not null,
  status public.request_status not null default 'pending',
  created_at timestamptz not null default now(),
  acknowledged_by uuid,
  acknowledged_at timestamptz,
  completed_at timestamptz
);
create unique index service_requests_one_pending on public.service_requests(session_id, type) where status <> 'completed';
create index service_requests_restaurant_idx on public.service_requests(restaurant_id, status, created_at);
create index service_requests_table_idx on public.service_requests(table_id);

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  session_id uuid not null unique references public.table_sessions(id) on delete cascade,
  table_id uuid not null references public.dining_tables(id) on delete cascade,
  bill_number integer not null,
  status public.bill_status not null default 'open',
  subtotal_paise integer not null default 0,
  tax_rate numeric(5,2) not null default 0,
  tax_paise integer not null default 0,
  total_paise integer not null default 0,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, bill_number)
);
create index bills_restaurant_status_idx on public.bills(restaurant_id, status, created_at desc);
create index bills_table_idx on public.bills(table_id);

create table public.bill_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  bill_id uuid not null references public.bills(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  name text not null,
  quantity integer not null,
  unit_price_paise integer not null,
  line_total_paise integer not null
);
create index bill_items_bill_idx on public.bill_items(bill_id);
create index bill_items_order_idx on public.bill_items(order_id);
create index bill_items_restaurant_idx on public.bill_items(restaurant_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  bill_id uuid not null references public.bills(id) on delete cascade,
  amount_paise integer not null check (amount_paise >= 0),
  method public.payment_method not null,
  status text not null default 'captured',
  recorded_by uuid,
  created_at timestamptz not null default now()
);
create index payments_restaurant_idx on public.payments(restaurant_id, created_at desc);
create index payments_bill_idx on public.payments(bill_id);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_restaurant_idx on public.audit_logs(restaurant_id, created_at desc);

-- ---------- grants ----------
grant select, update on public.profiles to authenticated;
grant select, update on public.restaurants to authenticated;
grant select, insert, update, delete on public.branches, public.dining_tables, public.menu_categories, public.menu_items, public.menu_item_variants, public.menu_item_addons, public.staff_invites to authenticated;
grant select, update, delete on public.restaurant_memberships to authenticated;
grant select on public.qr_tokens, public.table_sessions, public.orders, public.order_items, public.order_status_history, public.service_requests, public.bills, public.bill_items, public.payments, public.audit_logs to authenticated;
grant all on public.profiles, public.restaurants, public.branches, public.restaurant_memberships, public.staff_invites, public.dining_tables, public.qr_tokens, public.table_sessions, public.menu_categories, public.menu_items, public.menu_item_variants, public.menu_item_addons, public.orders, public.order_items, public.order_status_history, public.service_requests, public.bills, public.bill_items, public.payments, public.audit_logs to service_role;

-- ---------- membership helpers ----------
create or replace function public.my_restaurant_ids(_roles public.staff_role[] default null)
returns setof uuid language sql stable security definer set search_path = public as $$
  select restaurant_id from public.restaurant_memberships
  where user_id = auth.uid() and (_roles is null or role = any(_roles))
$$;
revoke execute on function public.my_restaurant_ids(public.staff_role[]) from public, anon;
grant execute on function public.my_restaurant_ids(public.staff_role[]) to authenticated, service_role;

create or replace function public._require_role(_restaurant uuid, _roles public.staff_role[])
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.restaurant_memberships
    where restaurant_id = _restaurant and user_id = auth.uid() and role = any(_roles)
  ) then
    raise exception 'FORBIDDEN';
  end if;
end $$;
revoke execute on function public._require_role(uuid, public.staff_role[]) from public, anon, authenticated;

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.restaurants enable row level security;
alter table public.branches enable row level security;
alter table public.restaurant_memberships enable row level security;
alter table public.staff_invites enable row level security;
alter table public.dining_tables enable row level security;
alter table public.qr_tokens enable row level security;
alter table public.table_sessions enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.menu_item_variants enable row level security;
alter table public.menu_item_addons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.service_requests enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;
alter table public.payments enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles read own and teammates" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (
    select m.user_id from public.restaurant_memberships m where m.restaurant_id in (select public.my_restaurant_ids())));
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "restaurants read members" on public.restaurants for select to authenticated
  using (id in (select public.my_restaurant_ids()));
create policy "restaurants update managers" on public.restaurants for update to authenticated
  using (id in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])))
  with check (id in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])));

create policy "memberships read team" on public.restaurant_memberships for select to authenticated
  using (restaurant_id in (select public.my_restaurant_ids()));
create policy "memberships owner changes role" on public.restaurant_memberships for update to authenticated
  using (role <> 'owner' and restaurant_id in (select public.my_restaurant_ids(array['owner']::public.staff_role[])))
  with check (role <> 'owner' and restaurant_id in (select public.my_restaurant_ids(array['owner']::public.staff_role[])));
create policy "memberships managers remove" on public.restaurant_memberships for delete to authenticated
  using (role <> 'owner' and restaurant_id in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])));

do $$
declare t text;
begin
  -- settings tables: every member reads, owners and managers write
  foreach t in array array['branches','dining_tables','menu_categories','menu_items','menu_item_variants','menu_item_addons'] loop
    execute format('create policy "%1$s read members" on public.%1$I for select to authenticated using (restaurant_id in (select public.my_restaurant_ids()))', t);
    execute format('create policy "%1$s insert managers" on public.%1$I for insert to authenticated with check (restaurant_id in (select public.my_restaurant_ids(array[''owner'',''manager'']::public.staff_role[])))', t);
    execute format('create policy "%1$s update managers" on public.%1$I for update to authenticated using (restaurant_id in (select public.my_restaurant_ids(array[''owner'',''manager'']::public.staff_role[]))) with check (restaurant_id in (select public.my_restaurant_ids(array[''owner'',''manager'']::public.staff_role[])))', t);
    execute format('create policy "%1$s delete managers" on public.%1$I for delete to authenticated using (restaurant_id in (select public.my_restaurant_ids(array[''owner'',''manager'']::public.staff_role[])))', t);
  end loop;
  -- operational tables: members read; all writes go through checked functions
  foreach t in array array['qr_tokens','table_sessions','orders','order_items','order_status_history','service_requests','bills','bill_items','payments'] loop
    execute format('create policy "%1$s read members" on public.%1$I for select to authenticated using (restaurant_id in (select public.my_restaurant_ids()))', t);
  end loop;
end $$;

create policy "staff_invites read managers" on public.staff_invites for select to authenticated
  using (restaurant_id in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])));
create policy "staff_invites insert managers" on public.staff_invites for insert to authenticated
  with check (role <> 'owner' and restaurant_id in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])));
create policy "staff_invites delete managers" on public.staff_invites for delete to authenticated
  using (restaurant_id in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])));
create policy "audit_logs read managers" on public.audit_logs for select to authenticated
  using (restaurant_id in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])));

-- storage: logos and food photos, one folder per restaurant
create policy "restaurant media insert managers" on storage.objects for insert to authenticated
  with check (bucket_id = 'restaurant-media' and (storage.foldername(name))[1] in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])::text));
create policy "restaurant media update managers" on storage.objects for update to authenticated
  using (bucket_id = 'restaurant-media' and (storage.foldername(name))[1] in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])::text));
create policy "restaurant media delete managers" on storage.objects for delete to authenticated
  using (bucket_id = 'restaurant-media' and (storage.foldername(name))[1] in (select public.my_restaurant_ids(array['owner','manager']::public.staff_role[])::text));

-- ---------- triggers ----------
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public._table_qr_token() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.qr_tokens (restaurant_id, table_id) values (new.restaurant_id, new.id);
  return new;
end $$;
revoke execute on function public._table_qr_token() from public, anon, authenticated;
create trigger dining_tables_qr after insert on public.dining_tables for each row execute function public._table_qr_token();

-- ---------- rules ----------
create or replace function public.order_transition_allowed(_from public.order_status, _to public.order_status)
returns boolean language sql immutable set search_path = public as $$
  select case _from
    when 'placed' then _to in ('accepted','cancelled')
    when 'accepted' then _to in ('preparing','cancelled')
    when 'preparing' then _to in ('ready','cancelled')
    when 'ready' then _to = 'served'
    when 'served' then _to = 'completed'
    else false end
$$;

create or replace function public.create_restaurant(p_name text, p_address text default '', p_phone text default '', p_gstin text default '', p_tax_rate numeric default 5)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_slug text; v_base text;
begin
  if auth.uid() is null then raise exception 'FORBIDDEN'; end if;
  if p_name is null or length(trim(p_name)) < 2 or length(p_name) > 120 then raise exception 'INVALID_NAME'; end if;
  if p_tax_rate is null or p_tax_rate < 0 or p_tax_rate > 100 then raise exception 'INVALID_TAX'; end if;
  v_base := trim(both '-' from regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g'));
  if v_base = '' then v_base := 'restaurant'; end if;
  v_slug := v_base;
  while exists (select 1 from public.restaurants where slug = v_slug) loop
    v_slug := v_base || '-' || substr(public._random_token(), 1, 4);
  end loop;
  insert into public.restaurants (name, slug, address, phone, gstin, tax_rate, created_by)
  values (trim(p_name), v_slug, coalesce(p_address,''), coalesce(p_phone,''), coalesce(p_gstin,''), p_tax_rate, auth.uid())
  returning id into v_id;
  insert into public.branches (restaurant_id, name, address, is_default) values (v_id, 'Main branch', coalesce(p_address,''), true);
  insert into public.restaurant_memberships (restaurant_id, user_id, role) values (v_id, auth.uid(), 'owner');
  return v_id;
end $$;

create or replace function public.accept_invites() returns integer language plpgsql security definer set search_path = public as $$
declare v_email text := lower(coalesce(auth.jwt()->>'email','')); v_count integer := 0; r record;
begin
  if auth.uid() is null or v_email = '' then return 0; end if;
  for r in select * from public.staff_invites where lower(email) = v_email and accepted_at is null loop
    insert into public.restaurant_memberships (restaurant_id, user_id, role)
    values (r.restaurant_id, auth.uid(), r.role) on conflict (restaurant_id, user_id) do nothing;
    update public.staff_invites set accepted_at = now() where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

create or replace function public._refresh_bill(p_session uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare v_sess public.table_sessions; v_bill public.bills; v_sub integer; v_rate numeric; v_tax integer; v_num integer;
begin
  select * into v_sess from public.table_sessions where id = p_session;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  select * into v_bill from public.bills where session_id = p_session for update;
  if v_bill.id is not null and v_bill.status = 'paid' then return v_bill.id; end if;
  select coalesce(sum(oi.line_total_paise),0) into v_sub
    from public.order_items oi join public.orders o on o.id = oi.order_id
    where o.session_id = p_session and o.status <> 'cancelled';
  select tax_rate into v_rate from public.restaurants where id = v_sess.restaurant_id;
  v_tax := round(v_sub * v_rate / 100.0)::integer;
  if v_bill.id is null then
    perform pg_advisory_xact_lock(hashtext('bill' || v_sess.restaurant_id::text));
    select coalesce(max(bill_number),0)+1 into v_num from public.bills where restaurant_id = v_sess.restaurant_id;
    insert into public.bills (restaurant_id, session_id, table_id, bill_number, subtotal_paise, tax_rate, tax_paise, total_paise)
    values (v_sess.restaurant_id, p_session, v_sess.table_id, v_num, v_sub, v_rate, v_tax, v_sub + v_tax)
    returning * into v_bill;
  else
    update public.bills set subtotal_paise = v_sub, tax_rate = v_rate, tax_paise = v_tax, total_paise = v_sub + v_tax, updated_at = now()
    where id = v_bill.id;
  end if;
  delete from public.bill_items where bill_id = v_bill.id;
  insert into public.bill_items (restaurant_id, bill_id, order_id, name, quantity, unit_price_paise, line_total_paise)
  select oi.restaurant_id, v_bill.id, oi.order_id,
         oi.name || coalesce(' (' || oi.variant_name || ')', ''), oi.quantity, oi.unit_price_paise, oi.line_total_paise
  from public.order_items oi join public.orders o on o.id = oi.order_id
  where o.session_id = p_session and o.status <> 'cancelled'
  order by o.order_number;
  return v_bill.id;
end $$;

create or replace function public._create_order(p_session uuid, p_items jsonb, p_key text, p_source text, p_actor uuid, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_sess public.table_sessions; v_order uuid; v_num integer; v_item jsonb; v_mi public.menu_items;
  v_var public.menu_item_variants; v_unit integer; v_variant_name text; v_addons jsonb; v_addon_total integer;
  v_qty integer; v_subtotal integer := 0; v_station public.station;
begin
  select * into v_sess from public.table_sessions where id = p_session for update;
  if not found or v_sess.status <> 'open' or v_sess.expires_at < now() then raise exception 'SESSION_CLOSED'; end if;
  if p_key is null or length(p_key) < 8 or length(p_key) > 100 then raise exception 'INVALID_KEY'; end if;
  select id into v_order from public.orders where session_id = p_session and idempotency_key = p_key;
  if found then return v_order; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'EMPTY_ORDER';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_sess.restaurant_id::text));
  select coalesce(max(order_number),0)+1 into v_num from public.orders where restaurant_id = v_sess.restaurant_id;
  insert into public.orders (restaurant_id, branch_id, session_id, table_id, order_number, source, created_by, note, idempotency_key)
  values (v_sess.restaurant_id, v_sess.branch_id, p_session, v_sess.table_id, v_num, p_source, p_actor, left(coalesce(p_note,''), 500), p_key)
  returning id into v_order;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'INVALID_QUANTITY'; end if;
    select * into v_mi from public.menu_items where id = (v_item->>'menu_item_id')::uuid and restaurant_id = v_sess.restaurant_id;
    if not found or v_mi.archived then raise exception 'ITEM_NOT_FOUND'; end if;
    if not v_mi.is_available then raise exception 'ITEM_UNAVAILABLE:%', v_mi.name; end if;
    v_unit := v_mi.price_paise; v_variant_name := null;
    if nullif(v_item->>'variant_id','') is not null then
      select * into v_var from public.menu_item_variants where id = (v_item->>'variant_id')::uuid and item_id = v_mi.id;
      if not found then raise exception 'ITEM_NOT_FOUND'; end if;
      v_unit := v_var.price_paise; v_variant_name := v_var.name;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('name', a.name, 'price_paise', a.price_paise) order by a.name), '[]'::jsonb),
           coalesce(sum(a.price_paise),0)::integer
      into v_addons, v_addon_total
      from public.menu_item_addons a
      where a.item_id = v_mi.id
        and a.id::text in (select jsonb_array_elements_text(coalesce(v_item->'addon_ids','[]'::jsonb)));
    v_unit := v_unit + v_addon_total;
    select station into v_station from public.menu_categories where id = v_mi.category_id;
    insert into public.order_items (restaurant_id, order_id, menu_item_id, name, variant_name, addons, unit_price_paise, quantity, line_total_paise, instructions, station)
    values (v_sess.restaurant_id, v_order, v_mi.id, v_mi.name, v_variant_name, v_addons, v_unit, v_qty, v_unit * v_qty,
            left(coalesce(v_item->>'instructions',''), 300), coalesce(v_station, 'kitchen'));
    v_subtotal := v_subtotal + v_unit * v_qty;
  end loop;
  update public.orders set subtotal_paise = v_subtotal where id = v_order;
  insert into public.order_status_history (restaurant_id, order_id, from_status, to_status, changed_by)
  values (v_sess.restaurant_id, v_order, null, 'placed', p_actor);
  perform public._refresh_bill(p_session);
  return v_order;
end $$;

-- diner actions: only the server may call these, after it has checked the diner's session token
create or replace function public.diner_join_session(p_slug text, p_qr_token text, p_pin text)
returns table (session_id uuid, diner_token text) language plpgsql security definer set search_path = public as $$
declare v_table public.dining_tables; v_sess public.table_sessions;
begin
  select t.* into v_table from public.qr_tokens q
    join public.dining_tables t on t.id = q.table_id
    join public.restaurants r on r.id = t.restaurant_id
    where q.token = p_qr_token and q.active and r.slug = p_slug
    for update of t;
  if not found then raise exception 'INVALID_QR'; end if;
  if not v_table.ordering_enabled then raise exception 'ORDERING_DISABLED'; end if;
  select * into v_sess from public.table_sessions s where s.table_id = v_table.id and s.status = 'open';
  if found and v_sess.expires_at < now() then raise exception 'SESSION_EXPIRED'; end if;
  if found and v_sess.opened_by_staff then
    return query select v_sess.id, v_sess.diner_token; return;
  end if;
  if p_pin is null or p_pin <> v_table.pin then raise exception 'INVALID_PIN'; end if;
  if v_sess.id is null then
    insert into public.table_sessions (restaurant_id, branch_id, table_id)
    values (v_table.restaurant_id, v_table.branch_id, v_table.id) returning * into v_sess;
  end if;
  return query select v_sess.id, v_sess.diner_token;
end $$;

create or replace function public.diner_place_order(p_session uuid, p_items jsonb, p_key text, p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
begin
  return public._create_order(p_session, p_items, p_key, 'diner', null, p_note);
end $$;

create or replace function public.diner_create_request(p_session uuid, p_type public.request_type)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_sess public.table_sessions; v_id uuid;
begin
  select * into v_sess from public.table_sessions where id = p_session;
  if not found or v_sess.status <> 'open' or v_sess.expires_at < now() then raise exception 'SESSION_CLOSED'; end if;
  begin
    insert into public.service_requests (restaurant_id, session_id, table_id, type)
    values (v_sess.restaurant_id, p_session, v_sess.table_id, p_type) returning id into v_id;
  exception when unique_violation then
    raise exception 'REQUEST_PENDING';
  end;
  return v_id;
end $$;

-- staff actions
create or replace function public.staff_open_table(p_table uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare v_table public.dining_tables; v_id uuid;
begin
  select * into v_table from public.dining_tables where id = p_table for update;
  if not found then raise exception 'TABLE_NOT_FOUND'; end if;
  perform public._require_role(v_table.restaurant_id, array['owner','manager','waiter','cashier']::public.staff_role[]);
  select id into v_id from public.table_sessions where table_id = p_table and status = 'open';
  if found then return v_id; end if;
  insert into public.table_sessions (restaurant_id, branch_id, table_id, opened_by_staff, opened_by)
  values (v_table.restaurant_id, v_table.branch_id, p_table, true, auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.staff_close_session(p_session uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_sess public.table_sessions;
begin
  select * into v_sess from public.table_sessions where id = p_session for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  perform public._require_role(v_sess.restaurant_id, array['owner','manager','waiter','cashier']::public.staff_role[]);
  if v_sess.status <> 'open' then return; end if;
  if exists (select 1 from public.orders where session_id = p_session and status <> 'cancelled') then
    raise exception 'SESSION_HAS_ORDERS';
  end if;
  update public.table_sessions set status = 'closed', closed_at = now() where id = p_session;
  update public.service_requests set status = 'completed', completed_at = now() where session_id = p_session and status <> 'completed';
  update public.dining_tables set pin = public._random_pin() where id = v_sess.table_id;
end $$;

create or replace function public.staff_place_order(p_table uuid, p_items jsonb, p_key text, p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_table public.dining_tables; v_session uuid;
begin
  select * into v_table from public.dining_tables where id = p_table;
  if not found then raise exception 'TABLE_NOT_FOUND'; end if;
  perform public._require_role(v_table.restaurant_id, array['owner','manager','waiter']::public.staff_role[]);
  v_session := public.staff_open_table(p_table);
  return public._create_order(v_session, p_items, p_key, 'staff', auth.uid(), p_note);
end $$;

create or replace function public.staff_update_order_status(p_order uuid, p_status public.order_status)
returns void language plpgsql security definer set search_path = public as $$
declare v_order public.orders; v_roles public.staff_role[];
begin
  select * into v_order from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  v_roles := case p_status
    when 'accepted' then array['owner','manager','kitchen']
    when 'preparing' then array['owner','manager','kitchen']
    when 'ready' then array['owner','manager','kitchen']
    when 'cancelled' then array['owner','manager','kitchen']
    when 'served' then array['owner','manager','waiter']
    when 'completed' then array['owner','manager','cashier']
    else array[]::text[] end::public.staff_role[];
  perform public._require_role(v_order.restaurant_id, v_roles);
  if not public.order_transition_allowed(v_order.status, p_status) then
    raise exception 'INVALID_TRANSITION:% to %', v_order.status, p_status;
  end if;
  update public.orders set status = p_status, updated_at = now() where id = p_order;
  insert into public.order_status_history (restaurant_id, order_id, from_status, to_status, changed_by)
  values (v_order.restaurant_id, p_order, v_order.status, p_status, auth.uid());
  if p_status = 'ready' then
    update public.order_items set is_ready = true where order_id = p_order;
  end if;
  if p_status = 'cancelled' then
    perform public._refresh_bill(v_order.session_id);
  end if;
end $$;

create or replace function public.staff_set_item_ready(p_item uuid, p_ready boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_item public.order_items; v_order public.orders;
begin
  select * into v_item from public.order_items where id = p_item;
  if not found then raise exception 'ITEM_NOT_FOUND'; end if;
  perform public._require_role(v_item.restaurant_id, array['owner','manager','kitchen']::public.staff_role[]);
  select * into v_order from public.orders where id = v_item.order_id for update;
  if v_order.status not in ('accepted','preparing') then raise exception 'INVALID_TRANSITION'; end if;
  update public.order_items set is_ready = p_ready where id = p_item;
  if v_order.status = 'preparing' and not exists (select 1 from public.order_items where order_id = v_order.id and not is_ready) then
    update public.orders set status = 'ready', updated_at = now() where id = v_order.id;
    insert into public.order_status_history (restaurant_id, order_id, from_status, to_status, changed_by)
    values (v_order.restaurant_id, v_order.id, 'preparing', 'ready', auth.uid());
  end if;
end $$;

create or replace function public.staff_update_request(p_request uuid, p_status public.request_status)
returns void language plpgsql security definer set search_path = public as $$
declare v_req public.service_requests;
begin
  select * into v_req from public.service_requests where id = p_request for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  perform public._require_role(v_req.restaurant_id, array['owner','manager','waiter','cashier']::public.staff_role[]);
  if v_req.status = 'completed' or p_status = 'pending' or (v_req.status = 'acknowledged' and p_status = 'acknowledged') then
    raise exception 'INVALID_TRANSITION';
  end if;
  if p_status = 'acknowledged' then
    update public.service_requests set status = 'acknowledged', acknowledged_by = auth.uid(), acknowledged_at = now() where id = p_request;
  else
    update public.service_requests set status = 'completed', completed_at = now(),
      acknowledged_by = coalesce(acknowledged_by, auth.uid()), acknowledged_at = coalesce(acknowledged_at, now()) where id = p_request;
  end if;
end $$;

create or replace function public.staff_record_payment(p_bill uuid, p_method public.payment_method)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_bill public.bills; v_payment uuid; r record;
begin
  select * into v_bill from public.bills where id = p_bill for update;
  if not found then raise exception 'BILL_NOT_FOUND'; end if;
  perform public._require_role(v_bill.restaurant_id, array['owner','manager','cashier']::public.staff_role[]);
  if v_bill.status = 'paid' then raise exception 'ALREADY_PAID'; end if;
  if exists (select 1 from public.orders where session_id = v_bill.session_id and status in ('placed','accepted','preparing','ready')) then
    raise exception 'ORDERS_IN_PROGRESS';
  end if;
  perform public._refresh_bill(v_bill.session_id);
  select * into v_bill from public.bills where id = p_bill;
  if v_bill.total_paise <= 0 then raise exception 'EMPTY_BILL'; end if;
  insert into public.payments (restaurant_id, bill_id, amount_paise, method, recorded_by)
  values (v_bill.restaurant_id, p_bill, v_bill.total_paise, p_method, auth.uid()) returning id into v_payment;
  update public.bills set status = 'paid', paid_at = now(), updated_at = now() where id = p_bill;
  for r in select id from public.orders where session_id = v_bill.session_id and status = 'served' loop
    update public.orders set status = 'completed', updated_at = now() where id = r.id;
    insert into public.order_status_history (restaurant_id, order_id, from_status, to_status, changed_by)
    values (v_bill.restaurant_id, r.id, 'served', 'completed', auth.uid());
  end loop;
  update public.service_requests set status = 'completed', completed_at = now() where session_id = v_bill.session_id and status <> 'completed';
  update public.table_sessions set status = 'closed', closed_at = now() where id = v_bill.session_id;
  update public.dining_tables set pin = public._random_pin() where id = v_bill.table_id;
  insert into public.audit_logs (restaurant_id, actor_id, action, entity, entity_id, details)
  values (v_bill.restaurant_id, auth.uid(), 'payment_recorded', 'bill', p_bill, jsonb_build_object('method', p_method, 'amount_paise', v_bill.total_paise));
  return v_payment;
end $$;

create or replace function public.staff_regenerate_qr(p_table uuid) returns text language plpgsql security definer set search_path = public as $$
declare v_table public.dining_tables; v_token text;
begin
  select * into v_table from public.dining_tables where id = p_table for update;
  if not found then raise exception 'TABLE_NOT_FOUND'; end if;
  perform public._require_role(v_table.restaurant_id, array['owner','manager']::public.staff_role[]);
  update public.qr_tokens set active = false, revoked_at = now() where table_id = p_table and active;
  insert into public.qr_tokens (restaurant_id, table_id) values (v_table.restaurant_id, p_table) returning token into v_token;
  insert into public.audit_logs (restaurant_id, actor_id, action, entity, entity_id)
  values (v_table.restaurant_id, auth.uid(), 'qr_regenerated', 'dining_table', p_table);
  return v_token;
end $$;

create or replace function public.staff_set_item_availability(p_item uuid, p_available boolean) returns void language plpgsql security definer set search_path = public as $$
declare v_restaurant uuid;
begin
  select restaurant_id into v_restaurant from public.menu_items where id = p_item;
  if not found then raise exception 'ITEM_NOT_FOUND'; end if;
  perform public._require_role(v_restaurant, array['owner','manager','kitchen']::public.staff_role[]);
  update public.menu_items set is_available = p_available where id = p_item;
end $$;

create or replace function public.restaurant_overview(p_restaurant uuid) returns jsonb language sql stable security invoker set search_path = public as $$
  with day_start as (select (date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata') as ts)
  select jsonb_build_object(
    'revenue_paise', (select coalesce(sum(p.amount_paise),0) from public.payments p, day_start d where p.restaurant_id = p_restaurant and p.created_at >= d.ts),
    'orders_today', (select count(*) from public.orders o, day_start d where o.restaurant_id = p_restaurant and o.created_at >= d.ts and o.status <> 'cancelled'),
    'active_orders', (select count(*) from public.orders o where o.restaurant_id = p_restaurant and o.status in ('placed','accepted','preparing','ready')),
    'occupied_tables', (select count(*) from public.table_sessions s where s.restaurant_id = p_restaurant and s.status = 'open'),
    'total_tables', (select count(*) from public.dining_tables t where t.restaurant_id = p_restaurant),
    'pending_bills', (select count(*) from public.bills b where b.restaurant_id = p_restaurant and b.status = 'open' and b.total_paise > 0),
    'pending_paise', (select coalesce(sum(b.total_paise),0) from public.bills b where b.restaurant_id = p_restaurant and b.status = 'open'),
    'avg_order_paise', (select coalesce(round(avg(o.subtotal_paise)),0) from public.orders o, day_start d where o.restaurant_id = p_restaurant and o.created_at >= d.ts and o.status <> 'cancelled')
  )
$$;

-- who may run what
revoke execute on function public._random_token(), public._random_pin() from public, anon;
revoke execute on function public._refresh_bill(uuid), public._create_order(uuid, jsonb, text, text, uuid, text) from public, anon, authenticated;
revoke execute on function public.diner_join_session(text, text, text), public.diner_place_order(uuid, jsonb, text, text), public.diner_create_request(uuid, public.request_type) from public, anon, authenticated;
grant execute on function public.diner_join_session(text, text, text), public.diner_place_order(uuid, jsonb, text, text), public.diner_create_request(uuid, public.request_type) to service_role;
revoke execute on function public.create_restaurant(text, text, text, text, numeric), public.accept_invites(), public.staff_open_table(uuid), public.staff_close_session(uuid),
  public.staff_place_order(uuid, jsonb, text, text), public.staff_update_order_status(uuid, public.order_status), public.staff_set_item_ready(uuid, boolean),
  public.staff_update_request(uuid, public.request_status), public.staff_record_payment(uuid, public.payment_method), public.staff_regenerate_qr(uuid),
  public.staff_set_item_availability(uuid, boolean), public.restaurant_overview(uuid) from public, anon;
grant execute on function public.create_restaurant(text, text, text, text, numeric), public.accept_invites(), public.staff_open_table(uuid), public.staff_close_session(uuid),
  public.staff_place_order(uuid, jsonb, text, text), public.staff_update_order_status(uuid, public.order_status), public.staff_set_item_ready(uuid, boolean),
  public.staff_update_request(uuid, public.request_status), public.staff_record_payment(uuid, public.payment_method), public.staff_regenerate_qr(uuid),
  public.staff_set_item_availability(uuid, boolean), public.restaurant_overview(uuid) to authenticated, service_role;

-- live updates for staff screens
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.service_requests;
alter publication supabase_realtime add table public.table_sessions;

-- ---------- demo café ----------
insert into public.restaurants (id, name, slug, address, phone, email, gstin, tax_rate, business_hours) values
  ('11111111-1111-4111-8111-111111111111', 'Chai & Crumb Café', 'chai-and-crumb', '14 Church Street, Bengaluru 560001', '+91 80 5550 0142', 'hello@chaiandcrumb.example', '29ABCDE1234F1Z5', 5, 'Daily 8:00 am – 11:00 pm');
insert into public.branches (id, restaurant_id, name, address, is_default) values
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Church Street', '14 Church Street, Bengaluru 560001', true);
insert into public.menu_categories (id, restaurant_id, name, station, sort_order) values
  ('33333333-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Coffee', 'beverage', 1),
  ('33333333-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Tea', 'beverage', 2),
  ('33333333-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Snacks', 'kitchen', 3),
  ('33333333-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'Pizza & Burgers', 'kitchen', 4),
  ('33333333-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'Desserts', 'dessert', 5);
insert into public.menu_items (id, restaurant_id, category_id, name, description, price_paise, is_veg, is_popular, is_recommended, sort_order) values
  ('44444444-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000001', 'Cappuccino', 'Double espresso under a thick cap of steamed milk foam.', 18000, true, true, false, 1),
  ('44444444-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000001', 'Cold Brew', 'Steeped for 18 hours, served over ice.', 21000, true, false, true, 2),
  ('44444444-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000002', 'Masala Chai', 'Assam tea simmered with ginger, cardamom and clove.', 9000, true, true, false, 3),
  ('44444444-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000003', 'Croissant', 'All-butter croissant, baked every morning.', 15000, true, false, true, 4),
  ('44444444-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000003', 'Punjabi Samosa', 'Two crisp samosas with mint and tamarind chutney.', 8000, true, true, false, 5),
  ('44444444-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000004', 'Margherita Pizza', 'Wood-fired base, tomato, fresh mozzarella and basil.', 29900, true, true, true, 6),
  ('44444444-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000004', 'Paneer Tikka Burger', 'Char-grilled paneer, pickled onion and mint mayo.', 24900, true, false, false, 7),
  ('44444444-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000004', 'Crispy Chicken Burger', 'Buttermilk fried chicken with slaw in a brioche bun.', 26900, false, false, false, 8),
  ('44444444-0000-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000005', 'Chocolate Brownie', 'Warm dark chocolate brownie with walnuts.', 16000, true, true, false, 9),
  ('44444444-0000-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', '33333333-0000-4000-8000-000000000005', 'Gulab Jamun', 'Two warm gulab jamuns in saffron syrup.', 12000, true, false, false, 10);
insert into public.menu_item_variants (restaurant_id, item_id, name, price_paise, sort_order) values
  ('11111111-1111-4111-8111-111111111111', '44444444-0000-4000-8000-000000000001', 'Regular', 18000, 1),
  ('11111111-1111-4111-8111-111111111111', '44444444-0000-4000-8000-000000000001', 'Large', 22000, 2);
insert into public.menu_item_addons (restaurant_id, item_id, name, price_paise, sort_order) values
  ('11111111-1111-4111-8111-111111111111', '44444444-0000-4000-8000-000000000001', 'Extra shot', 4000, 1),
  ('11111111-1111-4111-8111-111111111111', '44444444-0000-4000-8000-000000000001', 'Oat milk', 5000, 2),
  ('11111111-1111-4111-8111-111111111111', '44444444-0000-4000-8000-000000000006', 'Extra cheese', 6000, 1),
  ('11111111-1111-4111-8111-111111111111', '44444444-0000-4000-8000-000000000009', 'Vanilla ice cream', 6000, 1);
insert into public.dining_tables (restaurant_id, branch_id, label, seats) values
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'T1', 2),
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'T2', 2),
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'T3', 4),
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'T4', 4),
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'T5', 6),
  ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', 'T6', 8);
