-- Mesaje vocale (Clara, ElevenLabs): evidența minutelor și a costului.
-- Doar adaugă; nu schimbă și nu șterge nimic existent. Se poate aplica
-- înainte de codul de voce, care rămâne oricum oprit în producție.

-- 1. Jurnalul de minute de voce.
--
-- Un rând pentru fiecare răspuns vocal generat: câte secunde de audio a
-- primit utilizatorul și câte caractere au fost trimise la sinteză. Fără
-- text și fără audio — doar cifrele din care se calculează minutele
-- rămase în luna curentă. Scris doar de server: fără nicio policy,
-- accesul prin cheia publică e zero, deci utilizatorul nu își poate
-- șterge consumul.

create table if not exists public.voice_usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  seconds numeric(8, 2) not null check (seconds >= 0),
  characters integer not null check (characters >= 0),
  created_at timestamptz not null default now()
);

create index if not exists voice_usage_events_user_created_idx
  on public.voice_usage_events(user_id, created_at);

alter table public.voice_usage_events enable row level security;

-- Minutele se numără pe lună calendaristică (UTC), deci rândurile mai
-- vechi de două luni nu mai sunt folosite la nimic.
select cron.schedule(
  'delete-old-voice-usage-events',
  '40 3 * * *',
  $$ delete from public.voice_usage_events where created_at < now() - interval '62 days'; $$
);

-- 2. Secundele consumate de un utilizator de la o dată încoace, adunate
--    în baza de date (API-ul întoarce cel mult 1000 de rânduri).

create or replace function public.voice_seconds_since(uid uuid, since timestamptz)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(seconds), 0)
  from public.voice_usage_events
  where user_id = uid
    and created_at >= since;
$$;

revoke execute on function public.voice_seconds_since(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.voice_seconds_since(uuid, timestamptz) to service_role;

-- 3. Costul vocii intră în același plafon zilnic de cost AI ca textul:
--    două feluri noi de apel, sinteză (tts) și transcriere (stt).

alter table public.ai_usage_events drop constraint ai_usage_events_kind_check;
alter table public.ai_usage_events add constraint ai_usage_events_kind_check
  check (kind in ('reply', 'memory_extraction', 'recap', 'support_chat', 'voice_tts', 'voice_stt'));
