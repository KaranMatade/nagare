begin;

-- Associate each in-app notice with the membership that generated it. A shared
-- customer profile must never make one store's activity visible at another.
alter table notifications add column membership_id uuid references memberships;
create index member_notifications_created on notifications(membership_id,created_at desc);
create function private.scope_notification() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.payload ? 'purchase_id' then
  select m.id into strict new.membership_id from purchases p join memberships m on m.id=p.membership_id
  where p.id=(new.payload->>'purchase_id')::uuid and m.customer_id=new.customer_id;
 elsif new.payload ? 'membership_id' then
  select id into strict new.membership_id from memberships
  where id=(new.payload->>'membership_id')::uuid and customer_id=new.customer_id;
 end if;
 return new;
end $$;
create trigger scope_notification before insert on notifications for each row execute function private.scope_notification();
drop policy note_reader on notifications;
create policy note_reader on notifications for select using(customer_id=auth.uid() or is_operator(member_store(membership_id),true));

create view ops_claim_status with (security_invoker=true) as
 select q.purchase_id,p.store_id,p.invoice_number,q.expires_at,
 case when q.status in ('confirmed','created') and q.expires_at<=now() then 'expired' else q.status end as status
 from qr_claims q join purchases p on p.id=q.purchase_id
 where is_operator(p.store_id);
revoke all on ops_claim_status from public,anon,authenticated;
grant select on ops_claim_status to authenticated;

create function ops_member_export(p_store uuid,p_member uuid) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare record jsonb;
begin
 if not is_operator(p_store,true) or member_store(p_member) is distinct from p_store then raise exception 'Owner access required.'; end if;
 select jsonb_build_object('generated_at',now(),'membership_code',m.membership_code,'name',pr.full_name,
 'verified_phone',pr.phone_e164,'preferred_language',pr.preferred_language,'joined',m.created_at,'status',m.status,
 'invoices',coalesce((select jsonb_agg(to_jsonb(details) order by details.created_at) from
 (select invoice_number,eligible_gold_value_paise,making_charges_paise,discount_rate,discount_amount_paise,
 final_making_charges_paise,milestone_number,created_at,finalized_at,status from purchases where membership_id=m.id) details),'[]'),
 'stamp_events',coalesce((select jsonb_agg(jsonb_build_object('invoice',p.invoice_number,'event',e.event_type,'milestone',e.milestone_number,'date',e.created_at) order by e.created_at)
 from stamp_events e join purchases p on p.id=e.purchase_id where p.membership_id=m.id),'[]'),
 'refunds',coalesce((select jsonb_agg(jsonb_build_object('invoice',p.invoice_number,'amount_paise',r.amount_paise,'reason',r.reason,'date',r.created_at) order by r.created_at)
 from refunds r join purchases p on p.id=r.purchase_id where p.membership_id=m.id),'[]'),
 'notifications',coalesce((select jsonb_agg(jsonb_build_object('message',n.template,'date',n.created_at,'details',n.payload) order by n.created_at)
 from notifications n where n.membership_id=m.id),'[]'))
 into strict record from memberships m join profiles pr on pr.id=m.customer_id where m.id=p_member;
 perform store_audit(p_store,'member_exported','membership',p_member);
 return record;
end $$;
revoke all on function ops_member_export(uuid,uuid) from public,anon,authenticated;
grant execute on function ops_member_export(uuid,uuid) to authenticated;

-- A single SQL snapshot avoids duplicate or missing rows while another till issues invoices.
create function ops_invoice_export(p_store uuid,p_query text,p_status text,p_from timestamptz,p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if not is_operator(p_store,true) then raise exception 'Owner access required.'; end if;
 if length(p_query)>64 or p_status not in ('','pending','confirmed','completed','cancelled') then raise exception 'Invalid export filters.'; end if;
 select coalesce(jsonb_agg(jsonb_build_array(p.invoice_number,m.membership_code,
 to_char(p.created_at at time zone 'Asia/Kolkata','YYYY-MM-DD HH24:MI:SS'),
 to_char(p.finalized_at at time zone 'Asia/Kolkata','YYYY-MM-DD HH24:MI:SS'),
 p.eligible_gold_value_paise,p.making_charges_paise,p.milestone_number,p.discount_rate,p.discount_amount_paise,p.final_making_charges_paise,p.status)
 order by p.created_at desc,p.id),'[]') into result
 from purchases p join memberships m on m.id=p.membership_id
 where p.store_id=p_store and (p_status='' or p.status=p_status) and strpos(lower(p.invoice_number),lower(p_query))>0
 and (p_from is null or p.created_at>=p_from) and (p_to is null or p.created_at<p_to);
 return result;
end $$;
revoke all on function ops_invoice_export(uuid,text,text,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function ops_invoice_export(uuid,text,text,timestamptz,timestamptz) to authenticated;

-- Store-facing reads return the fields needed at the counter, including a masked mobile.
create function ops_members(p_store uuid, p_query text default '', p_status text default '',
 p_progress integer default null, p_page integer default 1, p_member uuid default null)
returns table(id uuid, customer_id uuid, full_name text, masked_phone text, membership_code text,
 status text, joined timestamptz, stamps integer, purchases bigint, savings bigint, next_rate integer, total bigint)
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if not is_operator(p_store) then raise exception 'Store access required.'; end if;
 if p_page not between 1 and 1000000 or length(p_query)>100 then raise exception 'Invalid search.'; end if;
 return query
 with candidates as (
 select m.id,m.customer_id,pr.full_name,('•••• '||right(pr.phone_e164,4)) as masked_phone,
 m.membership_code,m.status,m.created_at as joined,coalesce(private.progress(c.id),0) as stamps,
 coalesce(ledger.purchases,0) as purchases,coalesce(ledger.savings,0)::bigint as savings,
 case when c.status='completed' and ver.restart_enabled then ver.milestone_rates[1]
 when c.status='completed' or c.status='expired' then null
 else ver.milestone_rates[coalesce(private.progress(c.id),0)+1] end as next_rate
 from memberships m join profiles pr on pr.id=m.customer_id join schemes sc on sc.id=m.scheme_id
 left join lateral (select lv.id,lv.status from loyalty_cycles lv where lv.membership_id=m.id order by lv.cycle_number desc limit 1) c on true
 left join lateral (select v.milestone_rates,v.restart_enabled from scheme_versions v where v.scheme_id=sc.id and v.effective_at<=now() order by effective_at desc limit 1) ver on true
 left join lateral (select count(*) as purchases,sum(p.discount_amount_paise) as savings from purchases p where p.membership_id=m.id and p.status='completed') ledger on true
 where sc.store_id=p_store and (p_member is null or m.id=p_member) and (p_status='' or m.status=p_status)
 and (p_query='' or strpos(lower(pr.full_name),lower(trim(p_query)))>0
 or upper(m.membership_code)=upper(trim(p_query))
 or replace(pr.phone_e164,'+','')=case when length(regexp_replace(p_query,'[^0-9]','','g'))=10 then '91'||regexp_replace(p_query,'[^0-9]','','g') else regexp_replace(p_query,'[^0-9]','','g') end))
 select b.*,count(*) over() from candidates b where p_progress is null or b.stamps=p_progress
 order by b.joined desc,b.id limit 25 offset (p_page-1)*25;
end $$;

create function ops_report(p_store uuid,p_from timestamptz,p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if not is_operator(p_store,true) then raise exception 'Owner access required.'; end if;
 if p_from is null or p_to is null or p_from>=p_to or p_to-p_from>interval '10 years' then raise exception 'Choose a date range of up to ten years.'; end if;
 with ledger as (select * from purchases where store_id=p_store and status='completed' and finalized_at>=p_from and finalized_at<p_to),
 members as (select m.* from memberships m join schemes s on s.id=m.scheme_id where s.store_id=p_store),
 buyers as (select membership_id,count(*) as n from ledger group by membership_id),
 monthly as (select date_trunc('month',finalized_at at time zone 'Asia/Kolkata') as month,count(*) as purchases,sum(discount_amount_paise)::bigint as savings from ledger group by 1),
 events as (select e.* from stamp_events e join purchases p on p.id=e.purchase_id where p.store_id=p_store and e.created_at>=p_from and e.created_at<p_to)
 select jsonb_build_object('customers',(select count(*) from members),'registrations',(select count(*) from members where created_at>=p_from and created_at<p_to),
 'active',(select count(*) from members where status='active'),'purchases',(select count(*) from ledger),
 'gold',coalesce((select sum(eligible_gold_value_paise) from ledger),0),'savings',coalesce((select sum(discount_amount_paise) from ledger),0),
 'issued',(select count(*) from events where event_type='issued'),'reversed',(select count(*) from events where event_type='reversed'),
 'completed',(select count(*) from events where event_type='issued' and milestone_number=5),
 'buyers',(select count(*) from buyers),'repeatBuyers',(select count(*) from buyers where n>1),
 'average',coalesce((select round(avg(eligible_gold_value_paise)) from ledger),0),
 'months',coalesce((select jsonb_agg(to_jsonb(x) order by x.month) from
 (select to_char(calendar.month,'YYYY-MM') as month,coalesce(m.purchases,0) as purchases,coalesce(m.savings,0) as savings
 from generate_series(date_trunc('month',p_from at time zone 'Asia/Kolkata'),date_trunc('month',(p_to-interval '1 microsecond') at time zone 'Asia/Kolkata'),interval '1 month') calendar(month)
 left join monthly m on m.month=calendar.month) x),'[]'),
 'milestones',(select jsonb_agg((select count(*) from ledger where milestone_number=n) order by n) from generate_series(1,5) n)) into result;
 return result;
end $$;

create function ops_edit_member(p_store uuid,p_member uuid,p_name text,p_status text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare m memberships;
begin
 if not is_operator(p_store,true) or member_store(p_member) is distinct from p_store then raise exception 'Owner access required.'; end if;
 if length(trim(p_name)) not between 1 and 100 or p_status not in ('active','inactive') then raise exception 'Invalid customer details.'; end if;
 select * into strict m from memberships where id=p_member for update;
 if exists(select from memberships where customer_id=m.customer_id and id<>m.id) and p_name<>(select full_name from profiles where id=m.customer_id) then raise exception 'Shared profiles must be corrected by the customer.'; end if;
 update profiles set full_name=trim(p_name) where id=m.customer_id;
 update memberships set status=p_status where id=p_member;
 perform store_audit(p_store,'member_updated','membership',p_member,jsonb_build_object('status',p_status));
end $$;

create function ops_set_scheme(p_store uuid,p_min bigint,p_rates integer[],p_days integer,p_restart boolean,p_active boolean,p_definition text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare sc schemes; prior scheme_versions; v uuid;
begin
 if not is_operator(p_store,true) then raise exception 'Owner access required.'; end if;
 if length(trim(p_definition)) not between 10 and 1000 then raise exception 'Describe the eligible invoiced gold.'; end if;
 select * into strict sc from schemes where store_id=p_store for update;
 select * into prior from scheme_versions where scheme_id=sc.id and effective_at<=now() order by effective_at desc limit 1;
 if prior.approved_by is not null and
 (sc.active,prior.minimum_gold_value_paise,prior.milestone_rates,prior.expiry_days,prior.restart_enabled,prior.eligible_definition)
 is not distinct from (p_active,p_min,p_rates,p_days,p_restart,trim(p_definition)) then return; end if;
 insert into scheme_versions(scheme_id,minimum_gold_value_paise,milestone_rates,expiry_days,restart_enabled,eligible_definition,approved_by)
 values(sc.id,p_min,p_rates,p_days,p_restart,trim(p_definition),auth.uid()) returning id into v;
 update schemes set active=p_active where id=sc.id;
 perform store_audit(p_store,'scheme_version_approved','scheme_version',v);
end $$;

create function ops_set_store(p_store uuid,p_contact jsonb,p_ttl integer)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not is_operator(p_store,true) then raise exception 'Owner access required.'; end if;
 if jsonb_typeof(p_contact)<>'object' or length(p_contact::text)>1600 or exists(select from jsonb_object_keys(p_contact) k where k not in ('phone','email','hours','address')) then raise exception 'Invalid contact settings.'; end if;
 if exists(select from jsonb_each(p_contact) item where jsonb_typeof(item.value)<>'string') then raise exception 'Invalid contact details.'; end if;
 update stores set verified_contact_details=p_contact,claim_ttl_minutes=p_ttl where id=p_store and (verified_contact_details,claim_ttl_minutes) is distinct from (p_contact,p_ttl);
 if not found then return; end if;
 perform store_audit(p_store,'settings_updated','store',p_store);
end $$;

create function ops_set_staff(p_store uuid,p_user uuid,p_status text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not is_operator(p_store,true) then raise exception 'Owner access required.'; end if;
 if p_status not in ('active','inactive') or p_user=auth.uid() then raise exception 'Cannot change this account.'; end if;
 if not exists(select from auth.users where id=p_user and phone_confirmed_at is not null) then raise exception 'Enter a verified user ID.'; end if;
 insert into staff_memberships(store_id,user_id,role,status) values(p_store,p_user,'staff',p_status)
 on conflict(user_id,store_id) do update set status=excluded.status where staff_memberships.role='staff';
 if not found then raise exception 'Owner accounts are protected.'; end if;
 perform store_audit(p_store,'staff_access_updated','user',p_user,jsonb_build_object('status',p_status));
end $$;

alter table refunds add column outcome text not null default 'recorded' check(outcome in ('recorded','adjusted','review','retained'));
alter table refunds add column request_key uuid;
alter table refunds add column review_note text;
alter table refunds add column reviewed_by uuid references auth.users(id);
alter table refunds add column reviewed_at timestamptz;
create unique index refund_key on refunds(purchase_id,request_key);
create index refund_purchase_created on refunds(purchase_id,created_at);

create function refund_purchase(p_store uuid,p_purchase uuid,p_amount bigint,p_reason text,p_key uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare p purchases; mem memberships; cy loyalty_cycles; original_event stamp_events; previous refunds;
 remaining bigint; threshold bigint; outcome text:='recorded'; rid uuid;
begin
 if not is_operator(p_store,true) then raise exception 'Owner approval required.'; end if;
 select * into strict p from purchases where id=p_purchase and store_id=p_store and status='completed';
 select * into strict mem from memberships where id=p.membership_id for update;
 select * into strict cy from loyalty_cycles where id=p.cycle_id for update;
 select * into strict p from purchases where id=p_purchase for update;
 select * into previous from refunds where purchase_id=p.id and request_key=p_key;
 if found then
  if (previous.amount_paise,previous.reason) is distinct from (p_amount,trim(p_reason)) then raise exception 'This request key was already used.'; end if;
  return jsonb_build_object('id',previous.id,'outcome',previous.outcome);
 end if;
 select p.eligible_gold_value_paise-coalesce(sum(amount_paise),0) into remaining from refunds where purchase_id=p.id;
 if p_key is null or p_amount is null or p_amount not between 1 and remaining or length(trim(p_reason)) not between 5 and 500 then raise exception 'Check the refund amount and reason.'; end if;
 select minimum_gold_value_paise into strict threshold from scheme_versions where id=p.scheme_version_id;
 if remaining>=threshold and remaining-p_amount<threshold then
  select * into strict original_event from stamp_events where purchase_id=p.id and event_type='issued';
  if exists(select from loyalty_cycles where membership_id=mem.id and cycle_number>cy.cycle_number)
     or exists(select from stamp_events e where e.cycle_id=cy.id and e.event_type='issued' and e.milestone_number>original_event.milestone_number and not exists(select from stamp_events r where r.related_event_id=e.id)) then
   outcome:='review';
  else
   insert into stamp_events(cycle_id,purchase_id,milestone_number,event_type,related_event_id,created_by)
   values(cy.id,p.id,p.milestone_number,'reversed',original_event.id,auth.uid());
   if cy.status='completed' then update loyalty_cycles set status='active',completed_at=null where id=cy.id; end if;
   outcome:='adjusted';
  end if;
 end if;
 insert into refunds(purchase_id,amount_paise,reason,approved_by,request_key,outcome)
 values(p.id,p_amount,trim(p_reason),auth.uid(),p_key,outcome) returning id into rid;
 perform store_audit(p_store,'refund_'||outcome,'refund',rid,jsonb_build_object('purchase_id',p.id,'amount_paise',p_amount));
 perform notify_member(mem.customer_id,'refund_recorded',jsonb_build_object('invoice',p.invoice_number,'purchase_id',p.id,'outcome',outcome,'amount_paise',p_amount));
 return jsonb_build_object('id',rid,'outcome',outcome);
end $$;

-- With later earned discounts, an owner may explicitly retain those benefits.
-- Other settlements are handled by the shop separately and never rewrite invoices.
create function ops_review_refund(p_store uuid,p_refund uuid,p_note text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare target refunds;
begin
 if not is_operator(p_store,true) then raise exception 'Owner access required.'; end if;
 select r.* into strict target from refunds r join purchases p on p.id=r.purchase_id where r.id=p_refund and p.store_id=p_store for update of r;
 if target.outcome='retained' and target.review_note=trim(p_note) then return; end if;
 if target.outcome<>'review' or p_note is null or length(trim(p_note)) not between 5 and 500 then raise exception 'Enter a review decision for an open case.'; end if;
 update refunds set outcome='retained',review_note=trim(p_note),reviewed_by=auth.uid(),reviewed_at=now() where id=target.id;
 perform store_audit(p_store,'prior_rewards_retained','refund',target.id);
end $$;

create function ops_claim_link(p_store uuid,p_purchase uuid)
returns text language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if not is_operator(p_store) then raise exception 'Staff access required.'; end if;
 if not exists(select from purchases p join qr_claims q on q.purchase_id=p.id where p.store_id=p_store and p.id=p_purchase and q.status='created' and q.expires_at>now()) then return null; end if;
 return private.claim_secret(p_purchase);
end $$;

do $$ declare f regprocedure; begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('ops_members','ops_report','ops_edit_member','ops_set_scheme','ops_set_staff','ops_set_store','refund_purchase','ops_review_refund','ops_claim_link') loop
 execute format('revoke all on function %s from public, anon, authenticated',f);
 execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
commit;

