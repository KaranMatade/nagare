begin;

create or replace function ops_members(
  p_store uuid, p_query text default '', p_status text default '',
  p_progress integer default null, p_page integer default 1, p_member uuid default null
)
returns table(
  id uuid, customer_id uuid, full_name text, masked_phone text, membership_code text,
  status text, joined timestamptz, stamps integer, purchases bigint, savings bigint, next_rate integer, total bigint
)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  v_q text := trim(coalesce(p_query, ''));
  v_digits text := regexp_replace(v_q, '[^0-9]', '', 'g');
  v_phone text := case
    when length(v_digits) = 10 and left(v_digits, 1) between '6' and '9' then '+91' || v_digits
    when length(v_digits) = 12 and left(v_digits, 2) = '91' then '+' || v_digits
    else null
  end;
  v_code text := upper(v_q);
  v_like text := '%' || replace(replace(replace(lower(v_q), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_scheme uuid;
  v_rates int[];
  v_restart boolean;
begin
  if not is_operator(p_store) then raise exception 'Store access required.'; end if;
  if p_page not between 1 and 1000000 or length(coalesce(p_query, '')) > 100 then raise exception 'Invalid search.'; end if;

  select sc.id, sv.milestone_rates, sv.restart_enabled
  into v_scheme, v_rates, v_restart
  from schemes sc
  join lateral (
    select v.milestone_rates, v.restart_enabled
    from scheme_versions v
    where v.scheme_id = sc.id and v.effective_at <= now()
    order by v.effective_at desc
    limit 1
  ) sv on true
  where sc.store_id = p_store;

  if p_member is not null then
    return query
    select m.id, m.customer_id, pr.full_name, ('•••• ' || right(pr.phone_e164, 4)),
      m.membership_code, m.status, m.created_at,
      coalesce(private.progress(c.id), 0),
      coalesce(ledger.purchases, 0), coalesce(ledger.savings, 0)::bigint,
      case when c.status = 'completed' and v_restart then v_rates[1]
           when c.status in ('completed', 'expired') then null
           else v_rates[coalesce(private.progress(c.id), 0) + 1] end,
      1::bigint
    from memberships m
    join profiles pr on pr.id = m.customer_id
    left join lateral (select lv.id, lv.status from loyalty_cycles lv where lv.membership_id = m.id order by lv.cycle_number desc limit 1) c on true
    left join lateral (select count(*) as purchases, sum(p.discount_amount_paise) as savings from purchases p where p.membership_id = m.id and p.status = 'completed') ledger on true
    where m.id = p_member and m.scheme_id = v_scheme
      and (p_status = '' or m.status = p_status)
      and (p_progress is null or coalesce(private.progress(c.id), 0) = p_progress);
    return;
  end if;

  if v_phone is not null then
    return query
    select m.id, m.customer_id, pr.full_name, ('•••• ' || right(pr.phone_e164, 4)),
      m.membership_code, m.status, m.created_at,
      coalesce(private.progress(c.id), 0),
      coalesce(ledger.purchases, 0), coalesce(ledger.savings, 0)::bigint,
      case when c.status = 'completed' and v_restart then v_rates[1]
           when c.status in ('completed', 'expired') then null
           else v_rates[coalesce(private.progress(c.id), 0) + 1] end,
      1::bigint
    from profiles pr
    join memberships m on m.customer_id = pr.id and m.scheme_id = v_scheme
    left join lateral (select lv.id, lv.status from loyalty_cycles lv where lv.membership_id = m.id order by lv.cycle_number desc limit 1) c on true
    left join lateral (select count(*) as purchases, sum(p.discount_amount_paise) as savings from purchases p where p.membership_id = m.id and p.status = 'completed') ledger on true
    where pr.phone_e164 = v_phone
      and (p_status = '' or m.status = p_status)
      and (p_progress is null or coalesce(private.progress(c.id), 0) = p_progress)
    limit 25 offset (p_page - 1) * 25;
    return;
  end if;

  if v_code like 'NS-%' then
    return query
    select m.id, m.customer_id, pr.full_name, ('•••• ' || right(pr.phone_e164, 4)),
      m.membership_code, m.status, m.created_at,
      coalesce(private.progress(c.id), 0),
      coalesce(ledger.purchases, 0), coalesce(ledger.savings, 0)::bigint,
      case when c.status = 'completed' and v_restart then v_rates[1]
           when c.status in ('completed', 'expired') then null
           else v_rates[coalesce(private.progress(c.id), 0) + 1] end,
      1::bigint
    from memberships m
    join profiles pr on pr.id = m.customer_id
    left join lateral (select lv.id, lv.status from loyalty_cycles lv where lv.membership_id = m.id order by lv.cycle_number desc limit 1) c on true
    left join lateral (select count(*) as purchases, sum(p.discount_amount_paise) as savings from purchases p where p.membership_id = m.id and p.status = 'completed') ledger on true
    where m.membership_code = v_code and m.scheme_id = v_scheme
      and (p_status = '' or m.status = p_status)
      and (p_progress is null or coalesce(private.progress(c.id), 0) = p_progress)
    limit 25 offset (p_page - 1) * 25;
    return;
  end if;

  return query
  with matched as (
    select m.id, m.customer_id, m.membership_code, m.status, m.created_at as joined,
      pr.full_name, pr.phone_e164
    from memberships m
    join profiles pr on pr.id = m.customer_id
    where m.scheme_id = v_scheme
      and (p_status = '' or m.status = p_status)
      and (v_q = '' or lower(pr.full_name) like v_like escape '\')
      and (
        p_progress is null
        or coalesce((
          select private.progress(lv.id)
          from loyalty_cycles lv
          where lv.membership_id = m.id
          order by lv.cycle_number desc
          limit 1
        ), 0) = p_progress
      )
  ),
  counted as (
    select count(*)::bigint as total_count from matched
  ),
  page_rows as (
    select mt.*
    from matched mt
    order by mt.joined desc, mt.id
    limit 25 offset (p_page - 1) * 25
  )
  select
    r.id, r.customer_id, r.full_name, ('•••• ' || right(r.phone_e164, 4)),
    r.membership_code, r.status, r.joined,
    coalesce(private.progress(c.id), 0),
    coalesce(ledger.purchases, 0), coalesce(ledger.savings, 0)::bigint,
    case when c.status = 'completed' and v_restart then v_rates[1]
         when c.status in ('completed', 'expired') then null
         else v_rates[coalesce(private.progress(c.id), 0) + 1] end,
    counted.total_count
  from page_rows r
  cross join counted
  left join lateral (select lv.id, lv.status from loyalty_cycles lv where lv.membership_id = r.id order by lv.cycle_number desc limit 1) c on true
  left join lateral (select count(*) as purchases, sum(p.discount_amount_paise) as savings from purchases p where p.membership_id = r.id and p.status = 'completed') ledger on true
  order by r.joined desc, r.id;
end $$;

commit;
