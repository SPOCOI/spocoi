-- 1. Închide gaura din politica de pe profiles.
--
-- Politica inițială era "for all": utilizatorul își putea modifica orice
-- coloană din propriul rând, inclusiv `tier` (plan plătit gratuit) și data
-- nașterii (ocolirea verificării de vârstă). De acum poate doar să-și
-- citească rândul și să modifice câteva coloane inofensive. Tot restul
-- (tier, region, vârstă) se scrie doar de pe server, cu service_role.

drop policy if exists "users manage their own profile" on public.profiles;

create policy "users read their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "users update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

revoke insert, update, delete on public.profiles from authenticated;

grant update (display_name, locale, theme, personalization_enabled, mood_phase)
  on public.profiles to authenticated;

-- 2. Vârsta minimă 18 ani, cu cât mai puține date păstrate.
--
-- Data nașterii se verifică o singură dată. Păstrăm doar anul și momentul
-- confirmării, nu data completă. Un cont fără adult_confirmed_at (creat cu
-- Apple/Google sau înainte de regula 18+) confirmă înainte să poată scrie.

alter table public.profiles
  add column if not exists birth_year smallint check (birth_year between 1900 and 2100),
  add column if not exists adult_confirmed_at timestamptz;

-- birth_date (migrarea 20260927120000) nu a fost aplicată niciodată în
-- producție, deci nu există date de mutat. O ștergem acolo unde există,
-- ca schema să fie aceeași peste tot.
alter table public.profiles drop column if exists birth_date;
