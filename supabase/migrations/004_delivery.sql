begin;
create table private.rate_limits(key text primary key,hits int not null,window_end timestamptz not null);
create function take_limit(p_key text,p_count int,p_seconds int) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare n int; begin
 delete from private.rate_limits where window_end<now()-interval '1 day';
 insert into private.rate_limits as l values(p_key,1,now()+make_interval(secs=>p_seconds))
 on conflict(key) do update set hits=case when l.window_end<=now() then 1 else l.hits+1 end,
 window_end=case when l.window_end<=now() then excluded.window_end else l.window_end end returning hits into n;
 return n<=p_count; end $$;
create function take_delivery(p_channels text[]) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o notification_outbox; n notifications; begin
 update notification_outbox set status='uncertain' where status='sending' and available_at<now();
 select * into o from notification_outbox where status='queued' and available_at<=now() and channel=any(p_channels) order by available_at limit 1 for update skip locked;
 if o.id is null then return null; end if;
 update notification_outbox set status='sending',attempts=attempts+1,available_at=now()+interval '5 minutes' where id=o.id returning * into o;
 if not exists(select from consents c join notifications m on m.customer_id=c.customer_id where m.id=o.notification_id and c.consent_type=o.channel and c.revoked_at is null) then
 update notification_outbox set status='failed' where id=o.id;return null; end if;
 select * into strict n from notifications where id=o.notification_id;
 return to_jsonb(o)||jsonb_build_object('template',n.template,'payload',n.payload);
end $$;
revoke all on function take_limit(text,int,int),take_delivery(text[]) from public,anon,authenticated;
grant execute on function take_limit(text,int,int),take_delivery(text[]) to service_role;
grant select,update on notification_outbox to service_role;
commit;
