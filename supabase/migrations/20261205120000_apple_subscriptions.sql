-- App Store (StoreKit 2) subscriptions share the subscriptions row and
-- profiles.tier with Stripe and admin grants, so every existing tier gate
-- applies unchanged. Writes come only from the service role:
-- /api/ios/subscription/apple and /api/apple/notifications.

-- The original check was declared inline, so its generated name isn't
-- guaranteed — find it by definition rather than assuming the name.
do $$
declare
  existing text;
begin
  select conname into existing
  from pg_constraint
  where conrelid = 'public.subscriptions'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%source%';
  if existing is not null then
    execute format('alter table public.subscriptions drop constraint %I', existing);
  end if;
end $$;

alter table public.subscriptions
  add constraint subscriptions_source_check check (source in ('stripe', 'admin', 'apple'));

alter table public.subscriptions
  add column if not exists apple_original_transaction_id text unique,
  add column if not exists apple_environment text;

-- Safety net for a lost App Store notification: an Apple subscription a day
-- past its expiry drops back to free. Renewals extend expires_at long before.
select cron.schedule(
  'expire-apple-subscriptions',
  '45 3 * * *',
  $$
  with expired as (
    update public.subscriptions
    set status = 'canceled', tier = 'free'
    where source = 'apple'
      and expires_at is not null
      and expires_at < now() - interval '1 day'
      and status in ('active', 'past_due')
    returning user_id
  )
  update public.profiles set tier = 'free' where id in (select user_id from expired);
  $$
);
