-- French, German and Italian join Romanian and English as account and
-- waitlist languages. Only widens what is allowed; no row changes.
alter table public.profiles drop constraint if exists profiles_locale_check;
alter table public.profiles add constraint profiles_locale_check
  check (locale in ('ro', 'en', 'fr', 'de', 'it'));

alter table public.waitlist_signups drop constraint if exists waitlist_signups_locale_check;
alter table public.waitlist_signups add constraint waitlist_signups_locale_check
  check (locale in ('ro', 'en', 'fr', 'de', 'it'));
