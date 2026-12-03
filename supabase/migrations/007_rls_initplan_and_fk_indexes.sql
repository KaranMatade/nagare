begin;

drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for select using (id = (select auth.uid()));

drop policy if exists staff_self on public.staff_memberships;
create policy staff_self on public.staff_memberships for select using (user_id = (select auth.uid()) or is_operator(store_id, true));

drop policy if exists member_reader on public.memberships;
create policy member_reader on public.memberships for select using (customer_id = (select auth.uid()) or is_operator(member_store(id)));

drop policy if exists consent_reader on public.consents;
create policy consent_reader on public.consents for select using (customer_id = (select auth.uid()));

drop policy if exists note_reader on public.notifications;
create policy note_reader on public.notifications for select using (customer_id = (select auth.uid()) or is_operator(member_store(membership_id), true));

create index if not exists purchase_cycle on public.purchases(cycle_id);
create index if not exists staff_membership_store on public.staff_memberships(store_id);

commit;
