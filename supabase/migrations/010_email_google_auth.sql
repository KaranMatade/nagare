begin;

create or replace function enroll_member_with_phone(
  p_slug text,
  p_name text,
  p_phone text,
  p_marketing boolean,
  p_lang text
) returns uuid
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  u uuid := auth.uid();
  verified_phone text;
  verified_email text;
  final_phone text;
  m uuid;
  s schemes;
  version_id uuid;
begin
  select
    case when au.phone_confirmed_at is not null then '+' || ltrim(au.phone, '+') else null end,
    case when au.email_confirmed_at is not null then au.email else null end
  into verified_phone, verified_email
  from auth.users au
  where au.id = u;

  if verified_phone is not null then
    final_phone := verified_phone;
  elsif verified_email is not null then
    if p_phone is null or p_phone !~ '^\+91[6-9][0-9]{9}$' then
      raise exception 'Enter a valid 10-digit Indian mobile number.';
    end if;
    final_phone := p_phone;
  else
    raise exception 'Verify your phone or email to join.';
  end if;

  select sc.* into strict s
  from schemes sc
  join stores st on st.id = sc.store_id
  where st.slug = p_slug and sc.active and st.status = 'active';

  perform pg_advisory_xact_lock(hashtextextended(u::text, 0));

  select id into m from memberships where customer_id = u and scheme_id = s.id;
  if m is not null then return m; end if;

  if exists (select 1 from profiles where phone_e164 = final_phone and id <> u) then
    raise exception 'This mobile number is already linked to another membership. Sign in with that account or contact the store.';
  end if;

  insert into profiles(id, full_name, phone_e164, preferred_language)
  values(u, trim(p_name), final_phone, case when p_lang = 'mr' then 'mr' else 'en' end)
  on conflict(id) do nothing;

  insert into memberships(customer_id, scheme_id) values(u, s.id) returning id into m;

  select id into strict version_id
  from scheme_versions
  where scheme_id = s.id and effective_at <= now()
  order by effective_at desc
  limit 1;

  insert into loyalty_cycles(membership_id, scheme_version_id, cycle_number) values(m, version_id, 1);

  insert into consents(customer_id, consent_type, policy_version)
  select u, t, '1'
  from unnest(case when p_marketing then array['terms', 'privacy', 'marketing'] else array['terms', 'privacy'] end) t
  on conflict do nothing;

  perform notify_member(u, 'membership_created', jsonb_build_object('membership_id', m));
  perform store_audit(s.store_id, 'enrolled', 'membership', m);
  return m;
end $$;

revoke all on function enroll_member_with_phone(text, text, text, boolean, text) from public, anon, authenticated;
grant execute on function enroll_member_with_phone(text, text, text, boolean, text) to authenticated;

create or replace function ops_set_staff(p_store uuid, p_user uuid, p_status text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not is_operator(p_store, true) then raise exception 'Owner access required.'; end if;
  if p_status not in ('active', 'inactive') or p_user = auth.uid() then raise exception 'Cannot change this account.'; end if;
  if not exists(select from auth.users where id = p_user and (phone_confirmed_at is not null or email_confirmed_at is not null)) then
    raise exception 'Enter a verified user ID.';
  end if;
  insert into staff_memberships(store_id, user_id, role, status) values(p_store, p_user, 'staff', p_status)
  on conflict(user_id, store_id) do update set status = excluded.status where staff_memberships.role = 'staff';
  if not found then raise exception 'Owner accounts are protected.'; end if;
  perform store_audit(p_store, 'staff_access_updated', 'user', p_user, jsonb_build_object('status', p_status));
end $$;

commit;
