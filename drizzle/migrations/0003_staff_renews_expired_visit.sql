create or replace function public.staff_open_table(p_table uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_table public.dining_tables; v_id uuid;
begin
  select * into v_table from public.dining_tables where id = p_table for update;
  if not found then raise exception 'TABLE_NOT_FOUND'; end if;
  perform public._require_role(v_table.restaurant_id, array['owner','manager','waiter','cashier']::public.staff_role[]);
  select id into v_id from public.table_sessions where table_id = p_table and status = 'open';
  if found then
    -- A visit left open past its time limit is renewed by staff rather than blocking the table.
    update public.table_sessions set expires_at = now() + interval '8 hours'
      where id = v_id and expires_at < now() + interval '1 hour';
    return v_id;
  end if;
  insert into public.table_sessions (restaurant_id, branch_id, table_id, opened_by_staff, opened_by)
  values (v_table.restaurant_id, v_table.branch_id, p_table, true, auth.uid()) returning id into v_id;
  return v_id;
end $$;