-- 1. Daily and burst message limits, counted and recorded in one step.
--    Counting first and inserting afterwards let parallel requests all see
--    the same count and all pass. The advisory lock makes one person's
--    messages take turns; other people are not held up.
create or replace function public.record_message_send_if_allowed(
  p_user_id uuid,
  p_daily_cap integer,
  p_day_start timestamptz,
  p_burst_max integer,
  p_burst_seconds integer
) returns table (event_id bigint, refused text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_daily integer;
  v_burst integer;
  v_id bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  select count(*) into v_burst from public.message_send_events
   where user_id = p_user_id and created_at >= now() - make_interval(secs => p_burst_seconds);
  if v_burst >= p_burst_max then
    return query select null::bigint, 'burst'::text; return;
  end if;

  select count(*) into v_daily from public.message_send_events
   where user_id = p_user_id and created_at >= p_day_start;
  if v_daily >= p_daily_cap then
    return query select null::bigint, 'daily'::text; return;
  end if;

  insert into public.message_send_events (user_id) values (p_user_id) returning id into v_id;
  return query select v_id, null::text;
end;
$$;

revoke all on function public.record_message_send_if_allowed(uuid, integer, timestamptz, integer, integer) from public, anon, authenticated;
grant execute on function public.record_message_send_if_allowed(uuid, integer, timestamptz, integer, integer) to service_role;

-- 2. Our own limits on sign-in, e-mail codes and password resets.
alter table public.rate_limit_events drop constraint rate_limit_events_kind_check;
alter table public.rate_limit_events add constraint rate_limit_events_kind_check
  check (kind in ('signup', 'waitlist', 'pricing_test', 'contact', 'support_chat',
                  'signin', 'email_code', 'password_reset'));
