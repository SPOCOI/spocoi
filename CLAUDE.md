# SPOCOI — context de proiect

SPOCOI e o platformă AI de suport emoțional (conversații voce/text) pentru Moldova, România și diaspora UE — alternativă accesibilă 24/7 la terapie tradițională. Suport emoțional larg e identitatea de bază; detectarea manipulării/relațiilor toxice e o funcționalitate secundară, nu focusul. Public țintă: vârstă medie 38.6 ani → ton matur, autentic. **Explicit NOT Gen Z, NOT superficial.**

## Limbi — decizie 12 septembrie 2026, folosește ASTA, nu planul vechi RO/RU/EN

Live acum: **română + engleză**. **Rusa a fost exclusă explicit** (decizie Daniel) — nu o reintroduce în copy, chiar dacă apare în materiale vechi/memorie ca parte din planul original RO/RU/EN. Candidați pentru extindere ulterioară, doar ca plan, neconstruit încă: **franceză și spaniolă** ("probabil", nu confirmat ferm). Poloneză și italiană au fost discutate și lăsate deoparte.

**Decizie Daniel, 7 decembrie 2026 — înlocuiește lista de candidați de mai sus**: produsul se poziționează „pentru toată Europa", nu doar pentru vorbitorii de română. Se construiesc **franceză, germană și italiană** (spaniola rămâne pentru mai târziu; rusa rămâne exclusă). Până sunt construite și pornite, textele publice spun cinstit că merge în română și engleză. Limbile noi stau în spatele unui comutator; dacă se pornesc fără verificare de vorbitor nativ e decizia lui Daniel, încă neluată. Liniile de criză pentru țările noi se adaugă doar cu număr și program verificate pe sursa oficială.

**Decizie Daniel, 7 decembrie 2026 (seara) — înlocuiește cerința de vorbitor nativ de mai jos pentru franceză, germană și italiană**: textele, inclusiv ecranele sensibile (mesajul de criză, consimțământul, pagina principală, autentificarea), se verifică „virtual, din surse publice": formulările se compară cu cele folosite de surse oficiale și servicii consacrate în limba respectivă (linii de criză naționale, instituții, aplicații mari). Limită acceptată conștient: asta confirmă gramatica și expresiile uzuale, nu felul în care simte textul un om în criză. Pornirea comutatorului de limbi rămâne tot decizia lui Daniel. Fișierele din `marketing/verificare-nativi/` rămân utile dacă apare totuși un cititor nativ.

Proces de traducere, dacă/când se construiește o limbă nouă: Claude generează traducerea ca punct de plecare, dar **un vorbitor nativ verifică tonul înainte de publicare** — mai ales pentru un produs de suport emoțional, unde tonul contează la fel de mult ca acuratețea gramaticală. Nu publica traduceri automate neverificate.

Fondator & CEO: Daniel Graur. Lead developer/CTO: Nicolae.

## Entitate legală — folosește ASTA, nu alta

Operator actual: **SPOKOI SRL** (Moldova) — firmă **înregistrată și activă**, IDNO 1026023029962, înregistrată 29 aprilie 2026, administrator și fondator unic Daniel Graur (verificat în registru, 5 decembrie 2026). În textele publice se scrie „SPOKOI SRL" (cu K — e numele din registru, diferit de brandul „spocoi").

Planificat, **încă neînregistrat**: **SPOCOI OÜ** (Estonia, holding). Când se deschide, operatorul din textele legale și din footer se schimbă pe OÜ.

**Nu folosi niciodată**: „Delgra SRL" (nume vechi din plan, firma nu există — a apărut greșit în site până la 5 decembrie 2026) și „Spocoi Inc., a Delaware C Corporation" (din site-ul vechi, pierdut).

Consecințe:
- Apple Developer: Daniel începuse înscrierea ca Individual când credeam că nu există firmă. Cu SPOKOI SRL existentă, contul poate fi **Organization** (cere număr D-U-N-S pentru SRL) — asta deblochează și publicarea publică în App Store (ghidul Apple 5.1.1(ix) cere entitate legală pentru aplicații cu date sensibile). De decis cu Daniel.
- Textul juridic rămâne draft, pending legal review; nu-l modifica fără confirmarea lui Daniel.

## Reguli de conținut / ce NU includem fără confirmare explicită

- **Fără toggle "Gen Z mode"** — contrazice poziționarea oficială (vârstă medie 38.6, ton matur). A existat în prototipul vechi, dar nu-l reintroducem fără OK explicit de la Daniel.
- **Fără "Adult mode (18+)" ca feature de plan** — neclar ce înseamnă pentru un produs de suport emoțional, nu-l reintroducem fără clarificare de produs.
- **Vârsta minimă: 18 ani** (decizie Daniel, 5 decembrie 2026). Prototipul vechi avea 13 ani în Terms și 18 în Privacy Policy; orice text care mai spune 13 e depășit și trebuie aliniat la 18, cu confirmarea lui Daniel pentru textele legale. Verificarea vârstei trebuie să păstreze anonimitatea (fără act de identitate). Paginile legale rămân **draft, pending legal review**, cu mențiune vizibilă — nu prezenta text legal ca fiind final/gata de lansare.
- **Prețuri**: folosește modelul curent geo-adaptiv (vezi tabelul de mai jos), NU prețurile vechi din prototipul bolt.new (€0/€2.50/€5/€7 flat, fără adaptare geografică) — acelea sunt perimate.

## Identitate de brand (din brandbook-ul real, 28 pagini)

- **Logo**: lună crescentă galbenă + wordmark "spocoi" (minusculă, bold). Variantă secundară: crescenta înlocuiește "o"-ul din "spocoi".
- **Font**: Poppins — singurul typeface din brand, folosit la toate weight-urile (Light/Regular/SemiBold). Suportă chirilică + latină.
- **Culori**: primar `#FFC700` (galben), secundar `#FDE882`, terțiar `#FFFABF`, ink navy `#202836` (light theme) / aproape-alb `#FAFAFC` (dark theme).
- Brandbook-ul complet: `~/Downloads/Telegram Desktop/spocoi brandbook 1.pdf` (doar imagini, fără text extractibil).

## Model de venituri (curent, documentat — folosește acesta)

Freemium, geo-adaptiv (Moldova / România / UE):

| Tier | MD | RO | UE | Cost unitar (estimat) | Marja (MD/RO/UE, estimat) | Voce pe lună | Mesaje pe zi |
|---|---|---|---|---|---|---|---|
| FREE | $0 | $0 | $0 | $0.02 | — (nu generează venit) | — | 30 |
| SIMPLU | $2.99 | $4.99 | $6.99 | ~$0.46 | ~85% / ~91% / ~93% | 5 min | 150 |
| PLUS | $6.99 | $9.99 | $14.99 | ~$2.10 | ~70% / ~79% / ~86% | 25 min | 400 |
| AVANSAT | $17.99 | $24.99 | $34.99 | ~$8.36 | ~54% / ~67% / ~76% | 75 min | 1000 |

**Tabel recalculat 5 decembrie 2026** pentru cele două decizii din aceeași zi: vocea Clara `eleven_v4` pe toate tier-urile plătite și chatul pe Sonnet 5. Calcul: voce ~$0.072/min (preț terț, neverificat) × minutele tier-ului, plus costul de text vechi dublat (Sonnet 5 e listat în cod la preț dublu față de Haiku): SIMPLU $0.36 + $0.10, PLUS $1.80 + $0.30, AVANSAT $5.40 + $2.96. Toate sunt estimări; nu includ transcrierea, comisionul Apple/Stripe și TVA. Marja AVANSAT în Moldova a coborât la ~54% — de urmărit. În textele publice vocea se descrie ca „minute de voce pe lună" (5 / 25 / 75), nu ca „sesiuni × 5 min", fiindcă se construiește ca mesaje vocale, nu ca apel; e marcată „în curând" până e disponibilă. Notele de mai jos sunt istoricul calculelor anterioare.

**AVANSAT redus de la 20×5 la 15×5 minute (decizie Daniel, 5 decembrie 2026)**, ca marja să rămână aproape de cea veche după trecerea vocii pe Clara `eleven_v4` (mai scump decât Flash). Cifrele AVANSAT din tabel sunt estimări: voce ~$0.072/min (preț v4 din surse terțe, neverificat pe pagina oficială) × 75 min + $1.48 text; fără transcriere, comision Apple/Stripe și TVA. Istoric: costul pe Flash la 100 min era $6.48 (nu $3.99 — cifră veche, corectată 14 septembrie 2026), cu marja 64.0% / 74.1% / 81.5%. Cu Clara v4 pe toate tier-urile plătite, estimările pentru celelalte sunt: SIMPLU ~$0.41 (~86/92/94%), PLUS ~$1.95 (~72/80/87%) — rândurile lor din tabel sunt încă pe planul vechi.

*Costurile SIMPLU/PLUS au un interval pentru că includ standardizarea de model de mai jos (14 septembrie 2026) — nu mai sunt calculate pe mixul vechi de providere.

**De reținut**: costul unitar e dominat de minutele de voce (80–95% din cost pe fiecare tier plătit), nu de modelul de text folosit — verificat cu prețuri reale de API în septembrie 2026 (GPT-4o-mini $0.15/$0.60 per 1M token, Claude Haiku 4.5 $1/$5, ElevenLabs Flash ~$0.05/min).

**Preț AVANSAT majorat 22 septembrie 2026** (de la $14.99/$19.99/$29.99 la $17.99/$24.99/$34.99) — decizie bazată pe benchmarking competitori, verificare de affordability pe venit mediu MD/RO/UE și îmbunătățirea marjei (56.8%→64.0% MD). Testat acum fiindcă sunt aproape zero abonați AVANSAT existenți de perturbat; reversibil oricând (Stripe Price nou, fără impact pentru abonații deja existenți). Price ID-urile Stripe pentru toate 3 tier-uri (SIMPLU/PLUS/AVANSAT × MD/RO/UE) au fost recreate în contul de test `spocoi sandbox`, care nu avea niciun produs configurat anterior.

**Listă de așteptare redeschisă — decizie Daniel, 18 decembrie 2026** (înlocuiește nivelurile de mai jos cât timp e activă): pe durata promovării, conturile noi de pe site sunt oprite (`SIGNUPS_OPEN` în `src/lib/signups.ts`) și toate butoanele duc la `/waitlist`. Regula publică: spocoi se deschide în ziua în care sunt 150 de oameni pe listă. Bonus la deschidere, după poziție: locurile 1–50 primesc 3 luni de PLUS gratuit, 51–100 două luni, 101–150 o lună (`src/lib/waitlist-bonus.ts`); acordarea se face manual din admin. La fiecare înscriere pleacă un anunț la `hello@spocoi.com`. Textele publice spun „se deschide", nu „lansăm aplicațiile iOS și Android în aceeași zi" — publicarea în magazine depinde de Apple și Google.

Istoric — waitlist pe 3 niveluri: Fondator (primii 100), Pioneer (101–500), Early Adopter (501–1000). Peste poziția 1000, înscrierile rămân deschise, doar fără etichetă de tier (decizie 14 septembrie 2026).

## Tech stack (produs, nu neapărat site-ul de marketing)

Infrastructură: Supabase (Frankfurt, GDPR), Vercel, Railway — totul găzduit UE, non-negociabil.

AI — decizie de rutare (14 septembrie 2026): tier-ul **FREE** rămâne pe GPT-4o-mini (text) — cel mai ieftin, relevant la scară mare de utilizatori care nu generează venit. Tier-urile **plătite (SIMPLU/PLUS/AVANSAT) sunt standardizate pe un singur model de text (Claude Haiku)**, ca personalitatea/tonul AI-ului să fie consistent pentru orice utilizator plătitor — planul vechi de rutare pe două providere diferite (OpenAI pe SIMPLU, mix Anthropic pe PLUS/AVANSAT) a fost abandonat după calcul: economisea nesemnificativ, dat fiind că vocea domină costul, nu textul. Voce: GPT-4o-mini Realtime (SIMPLU/PLUS), ElevenLabs (AVANSAT).

**Model de chat — decizie Daniel, 5 decembrie 2026** (înlocuiește rutarea de mai sus pentru răspunsurile din chat): **toate tier-urile, inclusiv FREE, rulează pe Claude Sonnet 5** (`claude-sonnet-5`). Motiv: pe cinci cazuri de test în română (amenințare, pastile strânse, gânduri de suicid confirmate, ceartă, doliu), Haiku 4.5 a făcut greșeli de gramatică chiar cu instrucțiune explicită de limbă și a ratat întrebarea directă despre suicid la semnalul cu pastilele; Sonnet 5 a răspuns corect în toate. Cost text estimat ~$0.008/mesaj față de ~$0.004 (prețuri din `usage-cap.ts`: $2/$10 per 1M token, neverificate pe pagina oficială) — costurile unitare din tabelul de prețuri nu includ încă această schimbare. FREE pe GPT-4o-mini nu a fost construit niciodată; extragerea memoriei și chatul de suport rămân pe modelele lor.

**Voce ElevenLabs — decizie Daniel, 5 decembrie 2026** (după teste de ascultare): vocea **„Clara – Reassuring Care Coordinator"** (voice_id `cuTixVvCOWFxeH3oGE9m`), pe modelul **`eleven_v4`**. Flash v2.5 și v4 Turbo au fost ascultate și respinse; la fel vocile gratuite/open-source (macOS, Piper, XTTS) și vocile românești din biblioteca ElevenLabs. Nimic nu e construit încă. Rămâne deschis, de rezolvat înainte de integrare:
- **Cost**: v4 e listat la ~$0.08/1000 caractere (surse terțe, noiembrie 2026 — de verificat pe pagina oficială), adică estimat ~$0.07/min, nu ~$0.05/min ca Flash. La 100 min costul unitar AVANSAT ar fi fost ~$8.7 (marja ~52% / ~65% / ~75%), de aceea minutele au fost reduse la 75 — vezi nota de sub tabelul de prețuri.
- **Latență**: v4 nu e pentru timp real (~0.6 s până la primul sunet, măsurătoare terță) → potrivit pentru mesaje vocale, nu apel live.
- **Găzduire UE**: rezidența datelor în UE la ElevenLabs e doar pe Enterprise — conflict cu regula „totul găzduit UE"; decizie Daniel + avocat.
- **Licență**: Clara e voce din biblioteca publică (autor terț, „notice period" afișat 2 ani); termenii de folosire comercială neverificați.

**Arhitectura vocii — decizii Daniel, 5 decembrie 2026** (înlocuiesc planul vechi „GPT-4o-mini Realtime pe SIMPLU/PLUS"):
- **Un singur sistem de voce pe toate tier-urile plătite** (SIMPLU/PLUS/AVANSAT): Clara pe `eleven_v4`, diferențiate doar prin minute. Costurile SIMPLU/PLUS din tabel sunt calculate pe planul vechi și trebuie refăcute.
- **Mesaje vocale, nu apel live**: voce → transcriere → același flux de text (criză, limite, memorie) → sinteză.
- **Transcrierea tot prin ElevenLabs** — vocea utilizatorului merge la un singur furnizor.
- **Nu stocăm audio**: se păstrează doar textul (transcrierea și răspunsul); audio-ul se generează și se aruncă.
- **Construim și testăm local, nu publicăm** până nu e clarificată găzduirea UE. Codul de voce stă în spatele unui comutator oprit în producție.

## Acest repo

Next.js (App Router) + TypeScript + Tailwind v4. Site de marketing/prezentare construit de la zero (site-ul vechi a fost pierdut din cauza echipei IT anterioare — nu există cod vechi de recuperat, doar documentele de mai sus).

- `src/components/` — Logo, NavBar, Footer și alte componente de brand comune. Reutilizează-le, nu duplica markup.
- Design tokens (culori, fonturi) sunt în `src/app/globals.css` — folosește variabilele, nu hexuri hardcodate.
- Aplicația de chat (auth, sesiuni, integrare AI) e **Faza 2**, neînceput încă — vezi `NEXT_STEPS.md`.

## Cum scriem cod — reguli preluate din skill-ul „ponytail" (decizie Daniel, 7 decembrie 2026)

Doar regulile, nu pluginul (pluginul nu e instalat):

- Cea mai mică schimbare care rezolvă complet problema. Înainte de a scrie: citește codul atins și notează tot ce trebuie să ajungă schimbarea (apelanți, teste, texte în cele cinci limbi, aplicațiile iOS și Android).
- Ordinea: chiar trebuie să existe? → există deja în proiect (componentă, funcție, tipar)? → o face platforma sau o dependență deja instalată? → abia apoi cod nou, cât mai puțin. Nicio dependență nouă pentru câteva rânduri.
- Fără abstracții, opțiuni, configurări sau cod „pentru mai târziu" pe care nu le-a cerut nimeni. Ștergerea bate adăugarea.
- Logica nouă netrivială (o ramură, bani, securitate, limite) lasă un test mic. Reparațiile se fac o dată, la rădăcină, după ce ai căutat toți apelanții.
- Nu se taie niciodată: validarea la intrări, tratarea erorilor care previne pierderea de date, securitatea, accesibilitatea, textele de siguranță și orice a cerut Daniel.
- La final, un rând-două: ce s-a sărit sau nu s-a verificat și ce risc trebuie știut.

## Stil de lucru Daniel

Lucrează iterativ, sesiuni lungi; apreciază etichetarea nivelului de certitudine; preferă workflow structurat cu urmărire de task-uri; lucrează în principal în română. Corectează direct mischaracterizările — dacă ceva de mai sus pare depășit, corectează direct în acest fișier.
