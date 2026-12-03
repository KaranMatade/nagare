begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
 id uuid primary key references auth.users on delete restrict,
 full_name text not null check(length(trim(full_name)) between 1 and 100),
 phone_e164 text not null unique check(phone_e164 ~ '^\+91[6-9][0-9]{9}$'),
 preferred_language text not null default 'en' check(preferred_language in ('en','mr')),
 status text not null default 'active' check(status in ('active','inactive')),
 created_at timestamptz not null default now()
);
create table stores(
 id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
 verified_contact_details jsonb not null default '{}', status text not null default 'active' check(status in ('active','inactive')),
 claim_ttl_minutes int not null default 10 check(claim_ttl_minutes between 2 and 30),
 require_owner_mfa boolean not null default true
);
create table staff_memberships(
 user_id uuid references auth.users(id), store_id uuid references stores, role text not null check(role in ('owner','staff')),
 status text not null default 'active' check(status in ('active','inactive')), primary key(user_id,store_id)
);
create table schemes(id uuid primary key default gen_random_uuid(),store_id uuid not null unique references stores,name text not null,active boolean not null default true);
create table scheme_versions(
 id uuid primary key default gen_random_uuid(),scheme_id uuid not null references schemes,
 minimum_gold_value_paise bigint not null check(minimum_gold_value_paise between 1 and 999999999999),
 milestone_rates int[] not null check(cardinality(milestone_rates)=5 and array_position(milestone_rates,null) is null and 0<=all(milestone_rates) and 100>=all(milestone_rates)),
 expiry_days int check(expiry_days between 1 and 3650), restart_enabled boolean not null default false,
 eligible_definition text not null, approved_by uuid references auth.users(id), effective_at timestamptz not null default now()
);
create table memberships(
 id uuid primary key default gen_random_uuid(),customer_id uuid not null references profiles, scheme_id uuid not null references schemes,
 membership_code text not null unique default ('NS-'||upper(replace(gen_random_uuid()::text,'-',''))),
 created_at timestamptz not null default now(),status text not null default 'active' check(status in ('active','inactive')),
 unique(customer_id,scheme_id)
);
create table loyalty_cycles(
 id uuid primary key default gen_random_uuid(),membership_id uuid not null references memberships,scheme_version_id uuid not null references scheme_versions,
 cycle_number int not null check(cycle_number>=1),started_at timestamptz not null default now(),completed_at timestamptz,
 status text not null default 'active' check(status in ('active','completed','expired')),unique(membership_id,cycle_number)
);
create unique index one_open_cycle on loyalty_cycles(membership_id) where status='active';
create table purchases(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references stores,membership_id uuid not null references memberships,
 invoice_number text not null check(length(invoice_number) between 1 and 64),cycle_id uuid not null references loyalty_cycles,
 eligible_gold_value_paise bigint not null check(eligible_gold_value_paise between 1 and 999999999999),
 making_charges_paise bigint not null check(making_charges_paise between 0 and 999999999999),
 discount_rate int not null check(discount_rate between 0 and 100), discount_amount_paise bigint not null check(discount_amount_paise>=0),
 final_making_charges_paise bigint not null check(final_making_charges_paise>=0 and final_making_charges_paise+discount_amount_paise=making_charges_paise),
 milestone_number int not null check(milestone_number between 1 and 5), scheme_version_id uuid not null references scheme_versions,
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),finalized_at timestamptz,
 status text not null default 'pending' check(status in ('pending','confirmed','completed','cancelled')),
 idempotency_key uuid not null, unique(store_id,idempotency_key)
);
create unique index one_live_invoice on purchases(store_id,upper(trim(invoice_number))) where status<>'cancelled';
create index purchase_member_date on purchases(membership_id,created_at desc);
create index purchase_store_date on purchases(store_id,finalized_at desc);
create table stamp_events(
 id uuid primary key default gen_random_uuid(),cycle_id uuid not null references loyalty_cycles,purchase_id uuid not null references purchases,
 milestone_number int not null check(milestone_number between 1 and 5),event_type text not null check(event_type in ('issued','reversed')),
 related_event_id uuid unique references stamp_events,created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 unique(purchase_id,event_type),check((event_type='issued')=(related_event_id is null))
);
create index stamp_cycle on stamp_events(cycle_id);
create table qr_claims(
 id uuid primary key default gen_random_uuid(), token_hash text not null unique,purchase_id uuid not null unique references purchases,
 membership_id uuid not null references memberships, expires_at timestamptz not null,
 status text not null default 'created' check(status in ('created','confirmed','consumed','expired','cancelled','revoked')),confirmed_at timestamptz, consumed_at timestamptz
);
create table refunds(id uuid primary key default gen_random_uuid(),purchase_id uuid not null references purchases,amount_paise bigint not null check(amount_paise>0),reason text not null,approved_by uuid references auth.users(id),created_at timestamptz not null default now());
create table notifications(
 id uuid primary key default gen_random_uuid(),customer_id uuid not null references profiles,template text not null,channel text not null default 'in_app',
 status text not null default 'delivered',provider_reference text,payload jsonb not null default '{}',created_at timestamptz not null default now(),sent_at timestamptz default now(),read_at timestamptz
);
create index notification_recipient on notifications(customer_id,created_at desc);
create table notification_outbox(
 id uuid primary key default gen_random_uuid(),notification_id uuid not null references notifications, channel text not null check(channel in ('sms','whatsapp','email')),
 destination text not null,attempts int not null default 0,available_at timestamptz not null default now(),provider_reference text,
 status text not null default 'queued' check(status in ('queued','sending','sent','failed','uncertain')),unique(notification_id,channel)
);
create table audit_logs(id uuid primary key default gen_random_uuid(), actor_id uuid references auth.users(id),store_id uuid not null references stores,action text not null,target_type text not null,target_id uuid,metadata jsonb not null default '{}',created_at timestamptz not null default now());
create table consents(id uuid primary key default gen_random_uuid(), customer_id uuid not null references profiles,consent_type text not null,policy_version text not null,granted_at timestamptz not null default now(),revoked_at timestamptz);
create unique index active_consent on consents(customer_id,consent_type) where revoked_at is null;
create table enrollment_scans(id uuid primary key default gen_random_uuid(),store_id uuid not null references stores,created_at timestamptz not null default now());
create index enrollment_scan_date on enrollment_scans(store_id,created_at);
create table private.signing_key(secret text not null);
insert into private.signing_key values(gen_random_uuid()::text||gen_random_uuid()::text);

create function is_operator(p_store uuid,owner_only boolean default false) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from staff_memberships sm join stores s on s.id=sm.store_id where sm.store_id=p_store and sm.user_id=auth.uid() and sm.status='active' and s.status='active'
 and (not owner_only or sm.role='owner') and (sm.role<>'owner' or not s.require_owner_mfa or auth.jwt()->>'aal'='aal2'))
$$;
create function member_store(p_member uuid) returns uuid language sql stable security definer set search_path=public,pg_temp as $$
 select s.store_id from memberships m join schemes s on s.id=m.scheme_id where m.id=p_member
$$;
create function owns_member(p_member uuid) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from memberships where id=p_member and customer_id=auth.uid())
$$;
create function can_read_member(p_member uuid) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select owns_member(p_member) or is_operator(member_store(p_member))
$$;
create function store_audit(p_store uuid,p_action text,p_type text,p_id uuid,p_meta jsonb default '{}') returns void language sql security definer set search_path=public,pg_temp as $$
 insert into audit_logs(actor_id,store_id,action,target_type,target_id,metadata) values(auth.uid(),p_store,p_action,p_type,p_id,p_meta)
$$;
create function notify_member(p_customer uuid,p_template text,p_payload jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare n uuid;
begin
 insert into notifications(customer_id,template,payload) values(p_customer,p_template,p_payload) returning id into n;
 insert into notification_outbox(notification_id,channel,destination)
 select n,c.consent_type,case when c.consent_type='email' then u.email else pr.phone_e164 end
 from consents c join profiles pr on pr.id=c.customer_id join auth.users u on u.id=pr.id
 where c.customer_id=p_customer and c.revoked_at is null and (c.consent_type in ('sms','whatsapp') or (c.consent_type='email' and u.email_confirmed_at is not null));
end $$;

create function public_scheme(p_slug text) returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('minimumPaise',v.minimum_gold_value_paise,'rates',v.milestone_rates,'slug',st.slug,'active',s.active,'contact',st.verified_contact_details)
 from stores st join schemes s on s.store_id=st.id join scheme_versions v on v.scheme_id=s.id where st.slug=p_slug and st.status='active' and v.effective_at<=now() order by v.effective_at desc limit 1
$$;
create function enroll_member(p_slug text,p_name text,p_marketing boolean,p_lang text) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); phone text; m uuid; s schemes; version_id uuid;
begin
 select '+'||ltrim(au.phone,'+') into phone from auth.users au where au.id=u and au.phone_confirmed_at is not null;
 if phone is null then raise exception 'Verify your phone to join.'; end if;
 select sc.* into strict s from schemes sc join stores st on st.id=sc.store_id where st.slug=p_slug and sc.active and st.status='active';
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 select id into m from memberships where customer_id=u and scheme_id=s.id;
 if m is not null then return m; end if;
 insert into profiles(id,full_name,phone_e164,preferred_language) values(u,trim(p_name),phone,p_lang) on conflict(id) do nothing;
 insert into memberships(customer_id,scheme_id) values(u,s.id) returning id into m;
 select id into strict version_id from scheme_versions where scheme_id=s.id and effective_at<=now() order by effective_at desc limit 1;
 insert into loyalty_cycles(membership_id,scheme_version_id,cycle_number) values(m,version_id,1);
 insert into consents(customer_id,consent_type,policy_version) select u,t,'1' from unnest(case when p_marketing then array['terms','privacy','marketing'] else array['terms','privacy'] end) t on conflict do nothing;
 perform notify_member(u,'membership_created',jsonb_build_object('membership_id',m)); perform store_audit(s.store_id,'enrolled','membership',m); return m;
end $$;

-- Exact integer paise arithmetic. Adding 50 before integer division implements half-up rounding.
create function calculate_reward(p_gold bigint,p_making bigint,p_count int,p_min bigint,p_rates int[]) returns table(milestone int,rate int,discount bigint,final bigint) language plpgsql immutable set search_path=public,pg_temp as $$
begin
 if p_gold is null or p_making is null or p_gold not between 1 and 999999999999 or p_making not between 0 and 999999999999 then raise exception 'Enter valid eligible amounts.'; end if;
 if p_gold<p_min then raise exception 'Gold purchase is below the qualifying minimum.'; end if;
 if p_count is null or p_count not between 0 and 4 then raise exception 'Reward card is complete.'; end if;
 milestone:=p_count+1; rate:=p_rates[milestone]; discount:=(p_making*rate+50)/100; final:=p_making-discount; return next;
end $$;
create function private.claim_secret(p_id uuid) returns text language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select encode(sha256(convert_to(secret||p_id::text,'UTF8')),'hex') from private.signing_key
$$;
create function private.progress(p_cycle uuid) returns int language sql stable set search_path=public,pg_temp as $$
 select coalesce(sum(case event_type when 'issued' then 1 else -1 end),0)::int from stamp_events where cycle_id=p_cycle
$$;

create function prepare_purchase(p_store uuid,p_member uuid,p_invoice text,p_gold bigint,p_making bigint,p_key uuid) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare mem memberships; sc schemes; v scheme_versions; cy loyalty_cycles; p purchases; reward record; token text; ttl int;
begin
 if not is_operator(p_store) then raise exception 'Staff access required.'; end if;
 select * into strict mem from memberships where id=p_member for update;
 select * into strict sc from schemes where id=mem.scheme_id and store_id=p_store;
 if not sc.active or mem.status<>'active' then raise exception 'Membership or scheme is inactive.'; end if;
 select * into p from purchases where store_id=p_store and idempotency_key=p_key;
 if found then
  if (p.membership_id,p.invoice_number,p.eligible_gold_value_paise,p.making_charges_paise) is distinct from (p_member,upper(trim(p_invoice)),p_gold,p_making) then raise exception 'This request key was already used.'; end if;
 else
  select * into strict v from scheme_versions where scheme_id=sc.id and effective_at<=now() order by effective_at desc limit 1;
  if v.approved_by is null then raise exception 'Owner must approve the eligible gold definition before billing.'; end if;
  select * into cy from loyalty_cycles where membership_id=p_member order by cycle_number desc limit 1 for update;
  if cy.status='active' and v.expiry_days is not null and cy.started_at+make_interval(days=>v.expiry_days)<=now() then
    if not v.restart_enabled then raise exception 'This reward cycle has expired. Contact the owner.'; end if;
    update loyalty_cycles set status='expired' where id=cy.id returning * into cy;
  end if;
  if cy.id is null or cy.status<>'active' then
   if cy.id is not null and not v.restart_enabled then raise exception 'Reward card is complete or expired.'; end if;
   insert into loyalty_cycles(membership_id,scheme_version_id,cycle_number) values(p_member,v.id,coalesce(cy.cycle_number,0)+1) returning * into cy;
  end if;
  select * into reward from calculate_reward(p_gold,p_making,private.progress(cy.id),v.minimum_gold_value_paise,v.milestone_rates);
  if p_invoice is null or upper(trim(p_invoice)) !~ '^[A-Z0-9][A-Z0-9_./-]{0,63}$' then raise exception 'Enter a valid invoice reference.'; end if;
  insert into purchases(store_id,membership_id,invoice_number,cycle_id,eligible_gold_value_paise,making_charges_paise,discount_rate,discount_amount_paise,final_making_charges_paise,milestone_number,scheme_version_id,created_by,idempotency_key)
  values(p_store,p_member,upper(trim(p_invoice)),cy.id,p_gold,p_making,reward.rate,reward.discount,reward.final,reward.milestone,v.id,auth.uid(),p_key) returning * into p;
  token:=private.claim_secret(p.id);
  select claim_ttl_minutes into ttl from stores where id=p_store;
  insert into qr_claims(token_hash,purchase_id,membership_id,expires_at) values(encode(sha256(convert_to(token,'UTF8')),'hex'),p.id,p_member,now()+make_interval(mins=>ttl));
  perform store_audit(p_store,'draft_created','purchase',p.id);
 end if;
 return jsonb_build_object('id',p.id,'token',private.claim_secret(p.id),'milestone',p.milestone_number,'rate',p.discount_rate,'discount',p.discount_amount_paise,'final',p.final_making_charges_paise,'status',p.status);
end $$;

create function preview_claim(p_token text) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid claim code.'; end if;
 select jsonb_build_object('id',p.id,'invoice_number',p.invoice_number,'gold',p.eligible_gold_value_paise,'making',p.making_charges_paise,'rate',p.discount_rate,'discount',p.discount_amount_paise,'final',p.final_making_charges_paise,'milestone',p.milestone_number,'status',q.status,'expires_at',q.expires_at) into result
 from qr_claims q join purchases p on p.id=q.purchase_id join memberships m on m.id=q.membership_id join schemes s on s.id=m.scheme_id join stores st on st.id=s.store_id
 where q.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and m.customer_id=auth.uid() and m.status='active' and s.active and st.status='active' and q.expires_at>now() and q.status in ('created','confirmed');
 if result is null then raise exception 'Claim unavailable. It may be expired, used, or assigned to another member.'; end if;
 return result;
end $$;
create function confirm_claim(p_token text) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare data jsonb; p purchases; q qr_claims;
begin
 data:=preview_claim(p_token);
 select * into strict p from purchases where id=(data->>'id')::uuid for update;
 select * into strict q from qr_claims where purchase_id=p.id for update;
 data:=preview_claim(p_token);
 if q.status='created' then
  update qr_claims set status='confirmed',confirmed_at=now() where id=q.id;
  update purchases set status='confirmed' where id=p.id;
  perform store_audit(p.store_id,'customer_confirmed','purchase',p.id);
 end if;
 return data||jsonb_build_object('status','confirmed');
end $$;
create function finalize_purchase(p_purchase uuid) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare p purchases; mem memberships; cy loyalty_cycles; q qr_claims; v scheme_versions; r record;
begin
 select * into strict p from purchases where id=p_purchase;
 if not is_operator(p.store_id) then raise exception 'Staff access required.'; end if;
 select * into strict mem from memberships where id=p.membership_id for update;
 select * into strict cy from loyalty_cycles where id=p.cycle_id for update;
 select * into strict p from purchases where id=p_purchase for update;
 if p.status='completed' then return jsonb_build_object('id',p.id,'status',p.status); end if;
 select * into strict q from qr_claims where purchase_id=p.id for update;
 if p.status<>'confirmed' or q.status<>'confirmed' or q.expires_at<=clock_timestamp() then raise exception 'A current customer-confirmed claim is required.'; end if;
 if mem.status<>'active' or cy.status<>'active' or not exists(select from schemes where id=mem.scheme_id and active) then raise exception 'Inactive card or scheme.'; end if;
 select * into strict v from scheme_versions where scheme_id=mem.scheme_id and effective_at<=now() order by effective_at desc limit 1;
 if v.id<>p.scheme_version_id or v.approved_by is null or (v.expiry_days is not null and cy.started_at+make_interval(days=>v.expiry_days)<=now()) then raise exception 'Quote expired or scheme changed. Cancel and prepare a new draft.'; end if;
 select * into r from calculate_reward(p.eligible_gold_value_paise,p.making_charges_paise,private.progress(cy.id),v.minimum_gold_value_paise,v.milestone_rates);
 if (r.milestone,r.rate,r.discount,r.final) is distinct from (p.milestone_number,p.discount_rate,p.discount_amount_paise,p.final_making_charges_paise) then raise exception 'Milestone changed. Cancel and prepare a new draft for confirmation.'; end if;
 update purchases set status='completed',finalized_at=now() where id=p.id;
 update qr_claims set status='consumed',consumed_at=now() where id=q.id;
 insert into stamp_events(cycle_id,purchase_id,milestone_number,event_type,created_by) values(cy.id,p.id,r.milestone,'issued',auth.uid());
 perform notify_member(mem.customer_id,'purchase_finalized',jsonb_build_object('invoice',p.invoice_number,'milestone',r.milestone,'rate',r.rate,'discount',r.discount,'purchase_id',p.id));
 if r.milestone=5 then
  update loyalty_cycles set status='completed',completed_at=now(),scheme_version_id=v.id where id=cy.id;
  perform notify_member(mem.customer_id,'cycle_completed',jsonb_build_object('cycle',cy.cycle_number,'membership_id',mem.id));
 end if;
 perform store_audit(p.store_id,'purchase_finalized','purchase',p.id);
 return jsonb_build_object('id',p.id,'status','completed');
end $$;
create function cancel_purchase(p_purchase uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare p purchases;
begin
 select * into strict p from purchases where id=p_purchase for update;
 if not is_operator(p.store_id) or p.status='completed' then raise exception 'Cannot cancel this invoice.'; end if;
 if p.status='cancelled' then return; end if;
 update purchases set status='cancelled' where id=p.id; update qr_claims set status='revoked' where purchase_id=p.id;
 perform store_audit(p.store_id,'draft_revoked','purchase',p.id);
end $$;

-- All client writes go through explicit, scoped RPCs. Private helpers have no client EXECUTE.
do $$ declare t text; begin
 foreach t in array array['profiles','stores','staff_memberships','schemes','scheme_versions','memberships','loyalty_cycles','purchases','stamp_events','qr_claims','refunds','notifications','notification_outbox','audit_logs','consents','enrollment_scans'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on table public.%I from public, anon, authenticated',t);
 if t<>'notification_outbox' then execute format('grant select on table public.%I to authenticated',t); end if;
 end loop;
end $$;
create policy own_profile on profiles for select using(id=auth.uid());
create policy staff_self on staff_memberships for select using(user_id=auth.uid() or is_operator(store_id,true));
create policy store_reader on stores for select using(status='active' or is_operator(id));
create policy scheme_reader on schemes for select using(true);
create policy versions_reader on scheme_versions for select using(true);
create policy member_reader on memberships for select using(customer_id=auth.uid() or is_operator(member_store(id)));
create policy cycle_reader on loyalty_cycles for select using(can_read_member(membership_id));
create policy purchase_reader on purchases for select using(can_read_member(membership_id));
create policy event_reader on stamp_events for select using(exists(select from purchases p where p.id=purchase_id));
create policy claim_reader on qr_claims for select using(is_operator(member_store(membership_id)));
create policy refund_reader on refunds for select using(exists(select from purchases p where p.id=purchase_id));
create policy note_reader on notifications for select using(customer_id=auth.uid() or exists(select from memberships m where m.customer_id=notifications.customer_id and is_operator(member_store(m.id),true)));
create policy consent_reader on consents for select using(customer_id=auth.uid());
create policy audit_reader on audit_logs for select using(is_operator(store_id,true));
create policy scan_reader on enrollment_scans for select using(is_operator(store_id,true));

do $$ declare f regprocedure; begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname=any(array['is_operator','member_store','owns_member','can_read_member','store_audit','notify_member','calculate_reward','public_scheme','enroll_member','prepare_purchase','preview_claim','confirm_claim','finalize_purchase','cancel_purchase']) loop
 execute format('revoke all on function %s from public, anon, authenticated',f);
 end loop;
end $$;
grant execute on function public_scheme(text) to anon,authenticated;
grant execute on function is_operator(uuid,boolean),member_store(uuid),owns_member(uuid),can_read_member(uuid),enroll_member(text,text,boolean,text),prepare_purchase(uuid,uuid,text,bigint,bigint,uuid),preview_claim(text),confirm_claim(text),finalize_purchase(uuid),cancel_purchase(uuid) to authenticated;
insert into stores(id,name,slug) values('00000000-0000-4000-8000-000000000001','Nagare Saraf & Sons','nagare-saraf');
insert into schemes(id,store_id,name) values('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','Suvarn Labh');
insert into scheme_versions(scheme_id,minimum_gold_value_paise,milestone_rates,eligible_definition) values('00000000-0000-4000-8000-000000000002',2500000,array[5,10,15,20,25],'Eligible invoiced gold value excluding stones, taxes and making charges. Pending owner approval.');
commit;

