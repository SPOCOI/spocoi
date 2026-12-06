-- Cum vrea persoana să i se adreseze spocoi: la feminin sau la masculin.
--
-- Opțional. NULL înseamnă că nu a ales: chatul folosește formulări neutre
-- și se ia după cum scrie persoana. Se alege la înregistrare sau din Cont
-- și se poate schimba ori șterge oricând.

alter table public.profiles
  add column if not exists address_form text
    check (address_form in ('feminine', 'masculine'));

-- Persoana își poate schimba singură alegerea, ca numele afișat.
grant update (address_form) on public.profiles to authenticated;
