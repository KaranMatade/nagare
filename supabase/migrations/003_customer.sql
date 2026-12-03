begin;

-- Reads are membership-scoped even when an authenticated user also operates a store.
create function member_wallet(p_member uuid, p_cycle integer default null)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  card loyalty_cycles;
  version scheme_versions;
  stamps jsonb;
  savings text;
  cycle_savings text;
  purchase_count bigint;
  latest jsonb;
  active_scheme boolean;
begin
  if not owns_member(p_member) then raise exception 'Membership unavailable.'; end if;
  select * into strict card from loyalty_cycles where membership_id=p_member
    and (p_cycle is null or cycle_number=p_cycle) order by cycle_number desc limit 1;
  select s.active and st.status='active' into active_scheme from memberships m join schemes s on s.id=m.scheme_id
    join stores st on st.id=s.store_id where m.id=p_member;
  if card.status='active' then
    select v.* into strict version from scheme_versions v join memberships m on m.scheme_id=v.scheme_id
      where m.id=p_member and v.effective_at<=now() order by v.effective_at desc limit 1;
  else
    select * into strict version from scheme_versions where id=card.scheme_version_id;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('milestone',e.milestone_number,'rate',p.discount_rate,
    'purchase',p.id,'invoice',p.invoice_number,'earned',e.created_at) order by e.milestone_number),'[]'::jsonb)
    into stamps from stamp_events e join purchases p on p.id=e.purchase_id
    where e.cycle_id=card.id and e.event_type='issued' and not exists
      (select from stamp_events v where v.related_event_id=e.id and v.event_type='reversed');
  -- Savings represent discounts actually invoiced. Reversals are separate historical events.
  select coalesce(sum(discount_amount_paise),0)::text, count(*),
    coalesce(sum(discount_amount_paise) filter(where cycle_id=card.id),0)::text
    into savings,purchase_count,cycle_savings from purchases where membership_id=p_member and status='completed';
  select jsonb_build_object('id',id,'invoice_number',invoice_number,'finalized_at',finalized_at,
    'discount_amount_paise',discount_amount_paise,'discount_rate',discount_rate)
    into latest from purchases where membership_id=p_member and status='completed' order by finalized_at desc,id desc limit 1;
  return jsonb_build_object('cycle',card.cycle_number,'state',case
    when card.status='active' and version.expiry_days is not null and card.started_at+make_interval(days=>version.expiry_days)<=now() then 'expired'
    when card.status='active' and not active_scheme then 'paused' else card.status end,
    'rates',version.milestone_rates,'minimum',version.minimum_gold_value_paise,'restart',version.restart_enabled,
    'earned',stamps,'totalSavings',savings,'cycleSavings',cycle_savings,'totalPurchases',purchase_count,'last',latest);
end $$;

create function update_member_settings(p_member uuid,p_name text,p_language text,p_channels text[])
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare choice text;
begin
  if not owns_member(p_member) or p_name is null or length(trim(p_name)) not between 1 and 100
    or p_language is null or p_language not in ('en','mr') or p_channels is null
    or cardinality(p_channels)>4 or array_position(p_channels,null) is not null
    or not(p_channels <@ array['marketing','sms','whatsapp','email']::text[]) then raise exception 'Invalid profile settings.'; end if;
  if 'email'=any(p_channels) and not exists(select from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'Verify your email first.'; end if;
  perform 1 from profiles where id=auth.uid() and status='active' for update;
  if not found then raise exception 'Inactive profile.'; end if;
  update profiles set full_name=trim(p_name),preferred_language=p_language where id=auth.uid();
  foreach choice in array array['marketing','sms','whatsapp','email'] loop
    if choice=any(p_channels) then
      insert into consents(customer_id,consent_type,policy_version) values(auth.uid(),choice,'1') on conflict do nothing;
    else
      update consents set revoked_at=now() where customer_id=auth.uid() and consent_type=choice and revoked_at is null;
    end if;
  end loop;
  perform store_audit(member_store(p_member),'profile_preferences_updated','membership',p_member);
end $$;

create function read_member_notices(p_ids uuid[]) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if p_ids is null or cardinality(p_ids)>50 then raise exception 'Invalid notices.'; end if;
  update notifications set read_at=now() where customer_id=auth.uid() and channel='in_app' and id=any(p_ids) and read_at is null;
end $$;

create function set_member_language(p_language text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if p_language is null or p_language not in ('en','mr') then raise exception 'Unsupported language.'; end if;
 update profiles set preferred_language=p_language where id=auth.uid() and status='active';
 if not found then raise exception 'Member profile unavailable.'; end if;
end $$;
revoke all on function set_member_language(text) from public,anon,authenticated;
grant execute on function set_member_language(text) to authenticated;

create table member_data_requests(
 id uuid primary key default gen_random_uuid(),membership_id uuid not null references memberships(id),
 kind text not null check(kind in ('export','deletion')),status text not null default 'pending' check(status in ('pending','resolved')),
 created_at timestamptz not null default now(),resolved_at timestamptz,resolved_by uuid references auth.users(id)
);
create unique index one_pending_member_request on member_data_requests(membership_id,kind) where status='pending';
alter table member_data_requests enable row level security;
revoke all on member_data_requests from public,anon,authenticated;
grant select on member_data_requests to authenticated;
create policy member_request_reader on member_data_requests for select using(owns_member(membership_id) or is_operator(member_store(membership_id),true));
create function request_member_data(p_member uuid,p_kind text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare ref uuid;
begin
 if not owns_member(p_member) or p_kind is null or p_kind not in ('export','deletion') then raise exception 'Invalid request.'; end if;
 insert into member_data_requests(membership_id,kind) values(p_member,p_kind) on conflict do nothing returning id into ref;
 if ref is not null then perform store_audit(member_store(p_member),'data_request_created','member_data_request',ref,jsonb_build_object('kind',p_kind)); end if;
end $$;
create function resolve_member_request(p_id uuid,p_store uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare ref uuid;
begin
 if not is_operator(p_store,true) then raise exception 'Owner access required.'; end if;
 update member_data_requests set status='resolved',resolved_at=now(),resolved_by=auth.uid()
 where id=p_id and status='pending' and member_store(membership_id)=p_store returning id into ref;
 if ref is null then raise exception 'Request unavailable.'; end if;
 perform store_audit(p_store,'data_request_resolved','member_data_request',ref);
end $$;

revoke all on function member_wallet(uuid,integer),update_member_settings(uuid,text,text,text[]),read_member_notices(uuid[]),
 request_member_data(uuid,text),resolve_member_request(uuid,uuid) from public,anon,authenticated;
grant execute on function member_wallet(uuid,integer),update_member_settings(uuid,text,text,text[]),read_member_notices(uuid[]),
 request_member_data(uuid,text),resolve_member_request(uuid,uuid) to authenticated;
commit;
