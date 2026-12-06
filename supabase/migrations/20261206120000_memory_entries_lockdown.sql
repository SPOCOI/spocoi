-- Ce ține minte spocoi despre cineva se scrie doar de pe server.
--
-- Politica "for all" îi lăsa pe utilizatori să insereze sau să modifice
-- direct rânduri în memory_entries. Rândurile acestea ajung în
-- instrucțiunile modelului la fiecare răspuns, deci cineva putea să-și
-- scrie singur instrucțiuni pentru AI sau să umfle costul fiecărui mesaj.
-- De acum utilizatorii pot doar să-și citească și să-și șteargă propriile
-- amintiri (pagina de cont); extragerea le scrie cu service_role.
--
-- Nu depinde de o versiune nouă a codului: site-ul și aplicația iOS nu
-- inserează și nu modifică niciodată aceste rânduri din partea
-- utilizatorului.

drop policy if exists "users manage their own memory entries" on public.memory_entries;

create policy "users read their own memory entries"
  on public.memory_entries for select
  using (auth.uid() = user_id);

create policy "users delete their own memory entries"
  on public.memory_entries for delete
  using (auth.uid() = user_id);

revoke insert, update on public.memory_entries from authenticated;
