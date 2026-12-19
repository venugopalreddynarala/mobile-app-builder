alter type public.payment_method add value if not exists 'online';

alter table public.bills add column online_paid_at timestamptz, add column online_channel text;

create table public.online_payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  bill_id uuid not null unique references public.bills(id) on delete cascade,
  session_id uuid not null references public.table_sessions(id) on delete cascade,
  amount_paise integer not null,
  channel text not null check (channel in ('upi','card','netbanking','wallet')),
  code text not null,
  status text not null default 'awaiting' check (status in ('awaiting','verified')),
  is_demo boolean not null default true,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  verified_by uuid
);
create index online_payments_restaurant_idx on public.online_payments (restaurant_id);
create index online_payments_session_idx on public.online_payments (session_id);
alter table public.online_payments enable row level security;
revoke all on public.online_payments from anon, authenticated;
grant all on public.online_payments to service_role;
comment on table public.online_payments is 'Private: holds the diner''s verification code. Read and written only by diner_pay_online and staff_verify_online_payment.';

create or replace function public.diner_pay_online(p_session uuid, p_channel text)
returns text language plpgsql security definer set search_path to 'public' as $$
declare v_sess public.table_sessions; v_bill public.bills; v_code text;
begin
  select * into v_sess from public.table_sessions where id = p_session;
  if not found or v_sess.status <> 'open' then raise exception 'SESSION_CLOSED'; end if;
  if p_channel is null or p_channel not in ('upi','card','netbanking','wallet') then raise exception 'INVALID_METHOD'; end if;
  perform public._refresh_bill(p_session);
  select * into v_bill from public.bills where session_id = p_session for update;
  if v_bill.status = 'paid' then raise exception 'ALREADY_PAID'; end if;
  select code into v_code from public.online_payments where bill_id = v_bill.id;
  if found then return v_code; end if;
  if v_bill.total_paise <= 0 then raise exception 'EMPTY_BILL'; end if;
  if exists (select 1 from public.orders where session_id = p_session and status in ('placed','accepted','preparing','ready')) then
    raise exception 'ORDERS_NOT_SERVED';
  end if;
  v_code := lpad(floor(random() * 10000)::int::text, 4, '0');
  insert into public.online_payments (restaurant_id, bill_id, session_id, amount_paise, channel, code)
  values (v_bill.restaurant_id, v_bill.id, p_session, v_bill.total_paise, p_channel, v_code);
  update public.bills set online_paid_at = now(), online_channel = p_channel, updated_at = now() where id = v_bill.id;
  insert into public.audit_logs (restaurant_id, actor_id, action, entity, entity_id, details)
  values (v_bill.restaurant_id, null, 'online_payment_received', 'bill', v_bill.id, jsonb_build_object('channel', p_channel, 'amount_paise', v_bill.total_paise, 'demo', true));
  return v_code;
end $$;
revoke execute on function public.diner_pay_online(uuid, text) from public, anon, authenticated;
grant execute on function public.diner_pay_online(uuid, text) to service_role;

create or replace function public._block_orders_after_online_payment()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if exists (select 1 from public.online_payments where session_id = new.session_id and status = 'awaiting') then
    raise exception 'BILL_PAID_ONLINE';
  end if;
  return new;
end $$;
revoke execute on function public._block_orders_after_online_payment() from public, anon, authenticated;
create trigger orders_block_after_online_payment before insert on public.orders
for each row execute function public._block_orders_after_online_payment();

create or replace function public.staff_verify_online_payment(p_bill uuid, p_code text)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v_bill public.bills; v_op public.online_payments; v_payment uuid; r record;
begin
  select * into v_bill from public.bills where id = p_bill for update;
  if not found then raise exception 'BILL_NOT_FOUND'; end if;
  perform public._require_role(v_bill.restaurant_id, array['owner','manager','cashier']::public.staff_role[]);
  if v_bill.status = 'paid' then raise exception 'ALREADY_PAID'; end if;
  select * into v_op from public.online_payments where bill_id = p_bill and status = 'awaiting';
  if not found then raise exception 'NO_ONLINE_PAYMENT'; end if;
  if v_op.code <> btrim(coalesce(p_code, '')) then raise exception 'INVALID_CODE'; end if;
  if exists (select 1 from public.orders where session_id = v_bill.session_id and status in ('placed','accepted','preparing','ready')) then
    raise exception 'ORDERS_IN_PROGRESS';
  end if;
  perform public._refresh_bill(v_bill.session_id);
  select * into v_bill from public.bills where id = p_bill;
  if v_bill.total_paise <> v_op.amount_paise then raise exception 'BILL_CHANGED'; end if;
  insert into public.payments (restaurant_id, bill_id, amount_paise, method, recorded_by)
  values (v_bill.restaurant_id, p_bill, v_op.amount_paise, 'online', auth.uid()) returning id into v_payment;
  update public.online_payments set status = 'verified', verified_at = now(), verified_by = auth.uid() where id = v_op.id;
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
  values (v_bill.restaurant_id, auth.uid(), 'online_payment_verified', 'bill', p_bill, jsonb_build_object('channel', v_op.channel, 'amount_paise', v_op.amount_paise));
  return v_payment;
end $$;
revoke execute on function public.staff_verify_online_payment(uuid, text) from public, anon;
grant execute on function public.staff_verify_online_payment(uuid, text) to authenticated, service_role;