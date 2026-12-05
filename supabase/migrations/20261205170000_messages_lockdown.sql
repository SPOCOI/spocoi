-- Partea 2 din 2: restrânge. Se aplică DUPĂ ce codul nou e în producție,
-- altfel versiunea veche a site-ului nu mai poate salva mesaje.

-- 1. Mesajele se scriu doar de pe server.
--
-- Politica "for all" îi lăsa pe utilizatori să insereze direct rânduri cu
-- role = 'assistant' sau cu altă dată. De acum pot doar să-și citească și
-- să-și șteargă propriile mesaje.

drop policy if exists "users manage their own messages" on public.messages;

create policy "users read their own messages"
  on public.messages for select
  using (auth.uid() = user_id);

create policy "users delete their own messages"
  on public.messages for delete
  using (auth.uid() = user_id);

revoke insert, update on public.messages from authenticated;

-- Plasă de siguranță pentru lungime; limita reală (4000 de caractere
-- pentru mesajul utilizatorului) e în cod. NOT VALID: nu verifică rândurile
-- vechi, doar pe cele noi.
alter table public.messages
  add constraint messages_content_length_check check (char_length(content) <= 20000) not valid;

-- 2. Drepturi de care rolurile publice nu au nevoie pe nicio tabelă.

revoke truncate, references, trigger on all tables in schema public from authenticated, anon;
