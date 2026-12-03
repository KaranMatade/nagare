begin;

-- Enable trigram indexing for fast member name search at 10L+ scale when available.
do $$ begin
  create extension if not exists pg_trgm with schema extensions;
exception when others then
  null;
end $$;

-- Scale indexes for 10 lakh members and 50 lakh purchases.
create index if not exists membership_scheme_joined on memberships(scheme_id, created_at desc, id);
create index if not exists purchase_store_created on purchases(store_id, created_at desc, id);
create index if not exists purchase_store_status_created on purchases(store_id, status, created_at desc);
create index if not exists audit_store_created on audit_logs(store_id, created_at desc, id);
create index if not exists qr_claim_membership_status on qr_claims(membership_id, status);

do $$ begin
  if exists (select 1 from pg_opclass where opcname = 'gin_trgm_ops') then
    execute 'create index if not exists profile_name_trgm on profiles using gin (lower(full_name) extensions.gin_trgm_ops)';
  end if;
exception when others then
  null;
end $$;

-- Jewellery photo and brand media metadata stored in PostgreSQL, files in object storage.
create table if not exists public.store_media (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores,
  slot text not null check (slot in ('hero', 'showcase')),
  title_en text not null,
  title_mr text not null,
  alt_en text not null,
  alt_mr text not null,
  caption_en text not null default '',
  caption_mr text not null default '',
  desktop_path text not null,
  mobile_path text not null,
  desktop_width int not null check (desktop_width > 0),
  desktop_height int not null check (desktop_height > 0),
  mobile_width int not null check (mobile_width > 0),
  mobile_height int not null check (mobile_height > 0),
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists store_media_active on public.store_media(store_id, active, sort_order, created_at);

alter table public.store_media enable row level security;
revoke all on table public.store_media from public, anon, authenticated;
grant select on table public.store_media to anon, authenticated;
drop policy if exists store_media_public_read on public.store_media;
create policy store_media_public_read on public.store_media
  for select to anon, authenticated
  using (active or is_operator(store_id, true));

do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public)
    values ('brand-media', 'brand-media', true)
    on conflict (id) do update set public = true;
  end if;
  if to_regclass('storage.objects') is not null then
    drop policy if exists brand_media_public_read on storage.objects;
    create policy brand_media_public_read on storage.objects
      for select to public using (bucket_id = 'brand-media');
  end if;
end $$;

insert into public.store_media (
  store_id, slot, title_en, title_mr, alt_en, alt_mr, caption_en, caption_mr,
  desktop_path, mobile_path, desktop_width, desktop_height, mobile_width, mobile_height, sort_order
)
select
  '00000000-0000-4000-8000-000000000001',
  'hero',
  'Handcrafted gold bangles',
  'नक्षीदार सोन्याच्या बांगड्या',
  'Engraved gold bangles resting on dark satin',
  'गडद रेशमावर नक्षीदार सोन्याच्या बांगड्या',
  'Traditional Maharashtrian craftsmanship from Nagare Saraf & Sons.',
  'नागरे सराफ अँड सन्सची पारंपरिक सुवर्ण कलाकुसर.',
  'brand-media/hero-bangles-desktop.webp',
  'brand-media/hero-bangles-mobile.webp',
  1600, 1067, 960, 720, 1
where not exists (
  select 1 from public.store_media
  where store_id = '00000000-0000-4000-8000-000000000001' and slot = 'hero'
);

-- Extend public_scheme with published eligible gold definition, expiry, restart, and media metadata.
create or replace function public_scheme(p_slug text) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
  select jsonb_build_object(
    'minimumPaise', v.minimum_gold_value_paise,
    'rates', v.milestone_rates,
    'slug', st.slug,
    'active', s.active,
    'contact', st.verified_contact_details,
    'eligibleDefinition', v.eligible_definition,
    'expiryDays', v.expiry_days,
    'restartEnabled', v.restart_enabled,
    'approved', (v.approved_by is not null),
    'media', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slot', sm.slot,
        'titleEn', sm.title_en,
        'titleMr', sm.title_mr,
        'altEn', sm.alt_en,
        'altMr', sm.alt_mr,
        'captionEn', sm.caption_en,
        'captionMr', sm.caption_mr,
        'desktopPath', sm.desktop_path,
        'mobilePath', sm.mobile_path,
        'desktopWidth', sm.desktop_width,
        'desktopHeight', sm.desktop_height,
        'mobileWidth', sm.mobile_width,
        'mobileHeight', sm.mobile_height
      ) order by sm.sort_order, sm.created_at)
      from public.store_media sm
      where sm.store_id = st.id and sm.active
    ), '[]'::jsonb)
  )
  from stores st
  join schemes s on s.store_id = st.id
  join scheme_versions v on v.scheme_id = s.id
  where st.slug = p_slug and st.status = 'active' and v.effective_at <= now()
  order by v.effective_at desc
  limit 1
$$;

-- Replace ops_members to use direct B-tree / trigram indexes and evaluate lateral joins ONLY on the 25 paginated rows.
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
    when length(v_digits) = 10 then '+91' || v_digits
    when length(v_digits) = 12 and v_digits like '91%' then '+' || v_digits
    else null
  end;
  v_code text := upper(v_q);
  v_like text := '%' || replace(replace(replace(lower(v_q), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not is_operator(p_store) then raise exception 'Store access required.'; end if;
  if p_page not between 1 and 1000000 or length(coalesce(p_query, '')) > 100 then raise exception 'Invalid search.'; end if;
  return query
  with ver as (
    select sc.id as scheme_id, v.milestone_rates, v.restart_enabled
    from schemes sc
    join lateral (
      select sv.milestone_rates, sv.restart_enabled
      from scheme_versions sv
      where sv.scheme_id = sc.id and sv.effective_at <= now()
      order by sv.effective_at desc
      limit 1
    ) v on true
    where sc.store_id = p_store
  ),
  matched as (
    select m.id, m.customer_id, m.scheme_id, m.membership_code, m.status, m.created_at as joined,
      pr.full_name, pr.phone_e164
    from memberships m
    join schemes sc on sc.id = m.scheme_id
    join profiles pr on pr.id = m.customer_id
    where sc.store_id = p_store
      and (p_member is null or m.id = p_member)
      and (p_status = '' or m.status = p_status)
      and (
        v_q = ''
        or (v_phone is not null and pr.phone_e164 = v_phone)
        or m.membership_code = v_code
        or lower(pr.full_name) like v_like escape '\'
      )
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
    r.id,
    r.customer_id,
    r.full_name,
    ('•••• ' || right(r.phone_e164, 4)) as masked_phone,
    r.membership_code,
    r.status,
    r.joined,
    coalesce(private.progress(c.id), 0) as stamps,
    coalesce(ledger.purchases, 0) as purchases,
    coalesce(ledger.savings, 0)::bigint as savings,
    case
      when c.status = 'completed' and ver.restart_enabled then ver.milestone_rates[1]
      when c.status = 'completed' or c.status = 'expired' then null
      else ver.milestone_rates[coalesce(private.progress(c.id), 0) + 1]
    end as next_rate,
    counted.total_count as total
  from page_rows r
  cross join counted
  left join ver on ver.scheme_id = r.scheme_id
  left join lateral (
    select lv.id, lv.status
    from loyalty_cycles lv
    where lv.membership_id = r.id
    order by lv.cycle_number desc
    limit 1
  ) c on true
  left join lateral (
    select count(*) as purchases, sum(p.discount_amount_paise) as savings
    from purchases p
    where p.membership_id = r.id and p.status = 'completed'
  ) ledger on true
  order by r.joined desc, r.id;
end $$;

-- Keyset-batched invoice export for 50L+ purchase scale without memory exhaustion.
create or replace function ops_invoice_export_batch(
  p_store uuid,
  p_query text default '',
  p_status text default '',
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_cursor_created timestamptz default null,
  p_cursor_id uuid default null,
  p_limit integer default 1000
)
returns table(
  created_at timestamptz,
  id uuid,
  invoice_number text,
  membership_code text,
  created_ist text,
  finalized_ist text,
  eligible_gold_value_paise bigint,
  making_charges_paise bigint,
  milestone_number int,
  discount_rate int,
  discount_amount_paise bigint,
  final_making_charges_paise bigint,
  status text
)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  v_q text := coalesce(p_query, '');
  v_status text := coalesce(p_status, '');
  v_limit int := least(5000, greatest(1, coalesce(p_limit, 1000)));
begin
  if not is_operator(p_store, true) then raise exception 'Owner access required.'; end if;
  if length(v_q) > 64 or v_status not in ('', 'pending', 'confirmed', 'completed', 'cancelled') then
    raise exception 'Invalid export filters.';
  end if;
  return query
  select
    p.created_at,
    p.id,
    p.invoice_number,
    m.membership_code,
    to_char(p.created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI:SS') as created_ist,
    to_char(p.finalized_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI:SS') as finalized_ist,
    p.eligible_gold_value_paise,
    p.making_charges_paise,
    p.milestone_number,
    p.discount_rate,
    p.discount_amount_paise,
    p.final_making_charges_paise,
    p.status
  from purchases p
  join memberships m on m.id = p.membership_id
  where p.store_id = p_store
    and (v_status = '' or p.status = v_status)
    and (v_q = '' or strpos(lower(p.invoice_number), lower(v_q)) > 0)
    and (p_from is null or p.created_at >= p_from)
    and (p_to is null or p.created_at < p_to)
    and (
      p_cursor_created is null
      or p.created_at < p_cursor_created
      or (p.created_at = p_cursor_created and p.id < p_cursor_id)
    )
  order by p.created_at desc, p.id desc
  limit v_limit;
end $$;

revoke all on function ops_invoice_export_batch(uuid,text,text,timestamptz,timestamptz,timestamptz,uuid,integer) from public,anon,authenticated;
grant execute on function ops_invoice_export_batch(uuid,text,text,timestamptz,timestamptz,timestamptz,uuid,integer) to authenticated;

-- Sanitized server-only diagnostic recorder when SMS setup is incomplete.
create or replace function record_auth_diagnostic(p_slug text, p_kind text, p_code text, p_detail text)
returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_store uuid;
begin
  select id into v_store from stores where slug = p_slug limit 1;
  if v_store is null then
    select id into v_store from stores where status = 'active' order by name limit 1;
  end if;
  if v_store is null then return; end if;
  insert into audit_logs(actor_id, store_id, action, target_type, target_id, metadata)
  values (
    null,
    v_store,
    'auth_sms_diagnostic',
    'auth',
    null,
    jsonb_build_object(
      'kind', left(coalesce(p_kind, 'unknown'), 40),
      'code', left(coalesce(p_code, 'unknown'), 64),
      'detail', left(coalesce(p_detail, ''), 200)
    )
  );
end $$;

revoke all on function record_auth_diagnostic(text,text,text,text) from public,anon,authenticated;
grant execute on function record_auth_diagnostic(text,text,text,text) to service_role;

commit;
