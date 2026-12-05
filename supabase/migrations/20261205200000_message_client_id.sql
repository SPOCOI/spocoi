-- Un mesaj retrimis după o eroare de rețea nu mai apare de două ori.
-- Doar adaugă; se aplică ÎNAINTE de publicarea codului care o folosește.
--
-- Aplicația inventează un id pentru fiecare mesaj și îl trimite din nou
-- dacă reîncearcă. Dacă primul drum a ajuns totuși la server, a doua
-- încercare primește mesajul și răspunsul deja salvate, în loc să le
-- creeze încă o dată (și să mai consume un mesaj din limita zilnică).

alter table public.messages add column if not exists client_id uuid;

-- Un singur mesaj per utilizator cu același id. Mesajele vechi și
-- răspunsurile AI nu au id și nu sunt atinse de regulă.
create unique index if not exists messages_user_client_id_idx
  on public.messages(user_id, client_id)
  where client_id is not null;
