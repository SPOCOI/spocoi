-- Limite care nu mai pot fi ocolite (auditul de securitate, punctele 3–5).
-- Partea 1 din 2: doar adaugă. Se aplică ÎNAINTE de publicarea codului nou.

-- 1. Jurnal de mesaje trimise, separat de conversații.
--
-- Limita zilnică număra rândurile din `messages`, pe care utilizatorul și
-- le poate șterge (ștergerea unei conversații e o funcție legitimă), deci
-- își putea reseta singur limita. Jurnalul acesta e scris doar de server
-- și nu poate fi citit sau șters de utilizator: fără nicio policy, accesul
-- prin cheia publică e zero.

create table if not exists public.message_send_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists message_send_events_user_created_idx
  on public.message_send_events(user_id, created_at);

alter table public.message_send_events enable row level security;

select cron.schedule(
  'delete-old-message-send-events',
  '30 3 * * *',
  $$ delete from public.message_send_events where created_at < now() - interval '2 days'; $$
);

-- 2. Suma costului AI se calculează în baza de date.
--
-- Înainte se aduceau rândurile în cod și se adunau acolo, iar API-ul
-- întoarce cel mult 1000 de rânduri, deci plafonul putea să nu se
-- declanșeze niciodată.

create or replace function public.ai_cost_since(since timestamptz, only_tier text default null)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(cost_usd), 0)
  from public.ai_usage_events
  where created_at >= since
    and (only_tier is null or tier = only_tier);
$$;

revoke execute on function public.ai_cost_since(timestamptz, text) from public, anon, authenticated;
grant execute on function public.ai_cost_since(timestamptz, text) to service_role;

-- 3. Limită pe IP/dispozitiv pentru chatul de suport de pe site.

alter table public.rate_limit_events drop constraint rate_limit_events_kind_check;
alter table public.rate_limit_events add constraint rate_limit_events_kind_check
  check (kind in ('signup', 'waitlist', 'pricing_test', 'contact', 'support_chat'));
