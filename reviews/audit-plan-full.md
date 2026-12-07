# Audit complet spocoi: web, iOS, Android

**Data**: 7 decembrie 2026
**Mod**: sănătatea generală a codului (fără diff), doar citire — nimic nu a fost modificat
**Sursă**: ramura `main`, commit `f62abf4`
**Unelte**: `audit-suite` (10 unghiuri) pentru web; `HIG Compliance Auditor` pentru iOS; pentru Android nu există skill dedicat, s-au aplicat patru unghiuri din `audit-suite` plus regulile Google Play
**Unghiuri rulate**: 10/10 pe web, plus iOS și Android

**Cum se citește „Confirmat"**: „da, de două ori" = găsit de auditor și recitit separat în cod; „da" = auditorul a citit codul citat; „bănuit" = depinde de ceva ce nu se vede în cod (setări Vercel, Stripe, Supabase, politica magazinului). Nimic nu a fost rulat pe un dispozitiv real în acest audit.

Acest document e forma condensată: fiecare constatare e pe un rând. Rapoartele complete ale celor patru auditori sunt în istoricul sesiunii.

---

## Verdict general: NECESITĂ MODIFICĂRI înainte de lansare

Temelia e solidă: un utilizator nu poate citi datele altuia pe nicio rută urmărită, toate cele 17 tabele au RLS, niciun secret în cod, niciun conținut de mesaj în loguri, tokenuri criptate pe ambele telefoane, plăți verificate criptografic. Problemele grave sunt puține și concentrate: calea de criză (cost nelimitat și eroare generică la o pană de bază de date), plafonul zilnic de cost care poate fi doborât din afară, chatul web care nu coboară la ultimul mesaj, și patru puncte care pot aduce respingere în App Store.

## Verdict pe unghi

| # | Unghi | Verdict | Critice | Recomandări |
|---|---|---|---|---|
| 1 | Design (web) | Aprobat cu modificări | 0 | 6 |
| 2 | UX (web) | Aprobat cu modificări | 1 | 6 |
| 3 | Frontend (web) | Aprobat cu modificări | 0 | 5 |
| 4 | Backend (server) | De refăcut | 3 | 5 |
| 5 | Structură | Aprobat cu modificări | 0 | 4 |
| 6 | Întreținere repo | Aprobat cu modificări | 0 | 4 |
| 7 | Pregătire de producție | De refăcut | 2 (aceleași ca la 4) | 5 |
| 8 | DX | Aprobat cu modificări | 0 | 4 |
| 9 | Performanță | Aprobat cu modificări | 0 | 4 |
| 10 | Accesibilitate (web) | De refăcut pentru chat și widgetul de suport | 3 | 4 |
| — | iOS | Nu e gata de trimis | 4 | 13 |
| — | Android | Necesită modificări | 2 | 13 |

## Toate problemele critice

| # | Problemă | Unde | Fișier | Efect | Reparație | Confirmat |
|---|---|---|---|---|---|---|
| C1 | Un mesaj cu un cuvânt de criză ocolește toate limitele și plafonul de cost, apoi face un apel complet la model | server | `src/lib/chat/send-message.ts:94-99` | Un singur cont gratuit poate genera cost nelimitat și poate bloca chatul pentru toți ceilalți în ziua respectivă | Mesajul de criză primește mereu răspuns, dar peste limită răspunsul e textul fix cu numerele de urgență, fără apel la model | da, de două ori |
| C2 | Dacă baza de date dă eroare în timpul unui mesaj de criză, omul vede doar „mesajul nu a putut fi trimis" | server + web | `send-message.ts:67-74, 123-127, 171-176`; `ChatConversation.tsx:89-114` | Exact persoana care are nevoie de 112 primește o eroare generică; răspunsul deja generat se aruncă | La orice eșec pe un mesaj marcat, se întoarce textul de criză nesalvat și clienții îl afișează | da, de două ori |
| C3 | Plafonul de 25 $/zi e comun, iar chatul public de suport îl poate consuma; limita pe IP se înregistrează abia după apelul la model | server | `src/app/api/support-chat/route.ts:49-59`; `usage-cap.ts:89-100`; `actions/recap.ts:45-71` | Trafic anonim poate opri chatul pentru abonații plătitori până la miezul nopții UTC | Buget separat pentru suport; înregistrarea limitei înainte de apel; limită pe rezumat | da, de două ori (pentru suport); da (pentru rezumat) |
| C4 | Chatul web nu coboară niciodată la ultimul mesaj | web | `src/components/ChatConversation.tsx` (tot fișierul) | Cine revine vede începutul conversației; răspunsul nou apare sub ecran | Derulare la ultimul mesaj la deschidere și la fiecare mesaj nou | da, de două ori |
| C5 | Răspunsurile din chat nu sunt anunțate cititorului de ecran; câmpul de scris nu are nume și nici focus vizibil | web | `ChatConversation.tsx:130-173, 227-235` | Un utilizator nevăzător trimite un mesaj și nu aude nimic | `role="log"`, etichete „Tu / spocoi", etichetă și inel de focus | da |
| C6 | Widgetul de suport nu e utilizabil cu tastatura sau cititorul de ecran | web | `SupportChatWidget.tsx:873-1063` | E pe fiecare pagină publică; câmpuri fără nume, fără Escape, fără anunț | Dialog cu nume, focus, etichete | da |
| C7 | Fereastra cu Termenii din iOS încarcă pagina întreagă a site-ului, cu meniul spre Prețuri și Creare cont | iOS | `Views/LegalWebView.swift:11-17` | Risc de respingere 3.1.1 (cale de plată în afara App Store) | Pagină legală fără meniu pentru aplicație + blocarea navigării în afară | da, de două ori (navigarea); bănuit (că plata se poate finaliza acolo) |
| C8 | Termenii și Politica apar ca „document în lucru" | iOS + web | `src/components/LegalPage.tsx:48,70-74` | Risc de respingere 5.1.1(i); consimțământ dat pe un text care se poate schimba | Nu e de cod: tu și avocatul | da |
| C9 | Aplicația nu spune nicăieri că e un AI și nu cere acord pentru trimiterea conversației către furnizorul de AI | iOS (și Android) | `Views/AgeAndConsentFields.swift:46-51`; `Views/ChatView.swift:304` | Risc de respingere 5.1.2(i); „Rămâne între noi" e inexact | Text de consimțământ și o linie în chat — text legal, are nevoie de acordul tău | da |
| C10 | Dacă încărcarea conversației eșuează, butonul de trimitere nu face nimic | iOS (la fel pe Android, fără reîncercare) | `Views/ChatView.swift:425-441, 494`; Android `ui/ChatScreen.kt:72,111` | Omul scrie, apasă, nu se întâmplă nimic | Buton „Încearcă din nou"; `send()` reîncarcă întâi | da, de două ori (iOS); da (Android) |
| C11 | Conversația rămâne în memorie după o delogare forțată | Android | `Session.kt:218,224`; `ChatModel.kt:15-18` | Pe un telefon împărțit, următorul cont vede conversația celui dinainte | Golirea stării de chat ori de câte ori sesiunea se încheie | da, de două ori |
| C12 | Nu există raportarea unui răspuns al AI-ului din aplicație | Android (și iOS) | `ui/ChatScreen.kt:183-192` | Posibilă respingere Google Play (politica pentru conținut generat de AI) | Acțiune „Raportează răspunsul" pe fiecare mesaj | lipsa: da; riscul de respingere: bănuit, neverificat pe pagina Google |

## Probleme care apar la mai multe unghiuri

| Problemă | Semnalată de | Cauză comună | Reparație unică |
|---|---|---|---|
| Calea de criză și controlul costului | Backend, Producție, Structură, Întreținere | Patru mecanisme de limitare fără un singur responsabil; testul actual afirmă ocolirea ca fiind dorită | O singură poartă „are voie acest apel să coste bani" |
| Starea abonamentului | Backend, Structură, Producție | Nivelul vine din metadatele Stripe, scris în doi pași de trei căi diferite; webhookuri care eșuează la nesfârșit pentru conturi șterse | O funcție SQL unică, nivel derivat din prețul Stripe |
| Eșecuri tăcute | UX, Frontend, Producție, DX | Fiecare formular tratează singur răspunsul serverului; nouă nu tratează excepția | Un singur ajutor comun; alertare |
| Widgetul de suport | Design, UX, Frontend, Accesibilitate | 1066 de linii, pe fiecare pagină, cu texte depășite (vârsta minimă) | Rescriere țintită |
| Chatul web | UX, Accesibilitate, Frontend | Lista de mesaje fără derulare, fără anunț, fără titlu | O singură trecere prin `ChatConversation.tsx` |
| Limbă necunoscută → română în aplicații | iOS, Android | Rezerva e „ro" în ambele | Engleza, ca pe site |
| Contrastul textului gri în tema deschisă | iOS, Android, web (erori roșii în tema închisă) | Lipsa unui ton de „pericol" și un gri prea transparent | Un token nou și un alfa mai mare |
| Regiunea funcțiilor Vercel nefixată în UE | Producție, Performanță | `vercel.json` nu are `regions` | De confirmat în Vercel și de fixat pe `fra1` — bănuit |

## Toate recomandările

### Server și plăți
| # | Recomandare | Fișier | Confirmat |
|---|---|---|---|
| S1 | Nivelul abonamentului să vină din prețul Stripe, nu din metadate; o schimbare de plan din portal nu se vede acum | `api/stripe/webhook/route.ts:11-14,128-151` | cod: da; efect: depinde de setările portalului |
| S2 | Webhookurile pentru conturi șterse să întoarcă 200, nu 500 la nesfârșit; ștergerea contului să nu se blocheze dacă Stripe refuză anularea | `stripe/webhook/route.ts:52-69`; `apple/app-store.ts:208-229`; `actions/account.ts:119-130` | da / bănuit pentru blocaj |
| S3 | Limită proprie pe intrare, cod prin e-mail, resetare parolă: acum limitele Supabase văd adresele Vercel, nu ale atacatorului | `api/ios/auth/*`; `actions/auth.ts:108-133` | bănuit |
| S4 | Conversațiile de peste 20 de schimburi pot începe cererea cu un mesaj al asistentului; de testat cu 41 de mesaje | `send-message.ts:250-259`; `ai/reply.ts:151-155` | bănuit, ieftin de verificat |
| S5 | Limitele numără apoi inserează, deci cereri paralele trec toate; limba primită de la client nu e validată; un model necunoscut costă 0 $ și dezactivează plafonul | `rate-limit.ts:91-104`; `actions/conversations.ts:163-183`; `usage-cap.ts:32-35` | da |
| S6 | Ștergerea contului nu șterge clientul Stripe, rândurile pe e-mail din trei tabele și nu oprește abonamentul App Store; `memory_entries` nu are termen de păstrare | `actions/account.ts`; migrări | da |
| S7 | Fără `maxDuration` pe ruta de chat; fără alertare, fără urmărire de erori; joburile de curățare nu sunt supravegheate | `api/ios/conversation/[id]/messages/route.ts`; `actions/admin.ts` | da / bănuit pentru durată |
| S8 | Politici „for all" rămase pe `conversations`, `voice_sessions`, `mood_checkins`, `daily_recaps` | migrările inițiale | da |

### Structură, întreținere, DX, performanță
| # | Recomandare | Fișier | Confirmat |
|---|---|---|---|
| T1 | Nu există CI și nici script de verificare a tipurilor; testele acoperă doar funcții pure | `package.json`; lipsă `.github` | da |
| T2 | Logica dublată între web și iOS (conversația activă, starea, ștergerea contului, reluarea) | `actions/*` față de `api/ios/*` | da |
| T3 | `.env.local.example` listează 7 variabile din circa 29; README e șablonul implicit | rădăcină | da |
| T4 | Forma erorilor din `/api/ios` e inconsistentă; mesaje brute Supabase ajung în aplicații | `api/ios/auth/*` | da |
| T5 | Cod mort: `waitlist-email.ts`, cinci componente de admin, tabelul `waitlist_signups` fără scriitor; comentarii care contrazic deciziile actuale | `src/lib`, `src/components` | da |
| T6 | O conversație se încarcă întreagă; peste 1000 de mesaje cele mai noi dispar tăcut | `actions/conversations.ts:149-159` | da |
| T7 | Circa 13 drumuri la baza de date pe mesaj, unul după altul; promptul de sistem se retrimite întreg, fără cache; răspunsul nu e transmis treptat | `send-message.ts:67-178`; `ai/reply.ts:143-171` | da |
| T8 | Lipsesc indecși pe `user_id` la `messages`, `memory_entries`, `voice_sessions` | migrări | da |

### Web, interfață
| # | Recomandare | Fișier | Confirmat |
|---|---|---|---|
| W1 | Comutatorul de memorie și ștergerea unei amintiri arată reușită fără să verifice serverul | `PersonalizationSection.tsx:27-36` | da, de două ori |
| W2 | Formularele rămân blocate pe „Se conectează…" dacă acțiunea aruncă o eroare | nouă formulare, ex. `LoginForm.tsx:19-20` | da |
| W3 | Butonul cu microfon nu face nimic | `ChatConversation.tsx:237-267` | da |
| W4 | Butonul de creare cont e dezactivat fără explicație | `SignupForm.tsx:132` | da |
| W5 | Niciun ton de „pericol": erori roșii greu de citit în tema închisă; text selectat ilizibil în tema închisă; inel de focus galben aproape invizibil în tema deschisă | `globals.css:142-145`; formulare | da (calcul de mână) |
| W6 | Trei feluri de bulă de utilizator; widgetul de suport folosește emoji și alt stil de câmpuri | `page.tsx:127`; `ChatConversation.tsx:138`; `SupportChatWidget.tsx` | da |
| W7 | Ora mesajelor diferă între server și browser (eroare de hidratare) | `ChatConversation.tsx:13-18` | cod: da; nereprodus |
| W8 | Toate cele cinci dicționare ajung în browser | `i18n/dictionaries.ts:1-4` | lanț de import: da; mărime: nemăsurată |
| W9 | Animații care ignoră „reducere mișcare"; ținte de atingere mici; lipsă `<main>` și titlu în zona de cont | `MoodIndicator.tsx:22`; `ChatHistory.tsx:100` | da |
| W10 | Widgetul de suport răspunde că vârsta minimă e „încă în revizuire"; „meniu" șterge conversația | `SupportChatWidget.tsx:226,351,827-830` | da |

### iOS
| # | Recomandare | Fișier | Confirmat |
|---|---|---|---|
| I1 | Versiunea minimă e iOS 26.5; aplicația e declarată și pentru iPad, Mac, Vision Pro | `project.pbxproj:276,286,292` | da, de două ori |
| I2 | La ștergerea contului nu se revocă autentificarea Apple (regula 5.1.1(v)) | `api/ios/account/delete/route.ts`; `LoginView.swift:87-92` | da, de două ori |
| I3 | Lansarea așteaptă rețeaua până la 60 s pe logo | `ContentView.swift:49-50`; `APIClient.swift:69` | da |
| I4 | Linkul „Termeni și Politică" deschide doar Termenii | `SignupView.swift:73-75` | da |
| I5 | Ajutorul de criză nu e accesibil din ecranul de chat | `ChatView.swift:108-129` | da |
| I6 | Conversația se vede în comutatorul de aplicații; nu există blocare | `SpocoiApp.swift:23-25` | da |
| I7 | Ținte sub 44 pt; planul selectat marcat doar prin culoare; machete care se pot tăia la text mare | `PaywallView.swift:80-88,165-168` | da / bănuit pentru tăiere |
| I8 | Erori de server afișate brut, în engleză | `APIClient.swift:91-92` | da |
| I9 | Franceza, germana și italiana sunt pornite în aplicație fără comutator | `LanguageStore.swift:13` | da |
| I10 | Igienă: Keychain fără clasă de acces, elementele supraviețuiesc dezinstalării; amintirile continuă după delogare; ștergerea contului inaccesibilă înainte de pasul de vârstă | `KeychainStore.swift:11-19`; `AuthStore.swift:259-267` | da |

### Android
| # | Recomandare | Fișier | Confirmat |
|---|---|---|---|
| A1 | Numerele de criză din Cont apar doar dacă merge rețeaua | `ui/AccountScreen.kt:143-205` | da |
| A2 | Un mesaj în curs de trimitere apare ca eșuat dacă schimbi fila sau limba | `ui/ChatScreen.kt:68,135`; `ChatModel.kt:171-182` | da |
| A3 | Varianta de lansare nu e semnată, nu e micșorată, `versionCode = 1` | `app/build.gradle.kts:17,26-36` | da |
| A4 | Amintirea zilnică se oprește după fiecare actualizare | `AndroidManifest.xml:33-39` | da |
| A5 | Ecran gol la pornire cât se reînnoiește sesiunea (până la 15 s + 90 s) | `MainActivity.kt:59-64` | da |
| A6 | Cititorul de ecran: starea selectată neexpusă, erori și răspunsuri neanunțate, câmpuri fără etichetă | `ui/AccountScreen.kt:123,320,360`; `ui/Parts.kt:97-175` | da |
| A7 | Text gri sub pragul de contrast în tema deschisă (3,8:1) | `ui/Theme.kt:41` | da (calcul) |
| A8 | Telefon într-o limbă necunoscută → română | `Settings.kt:46-53` | da, de două ori |
| A9 | Ecranul pentru minori promite 116 111 „în majoritatea țărilor UE" | `values-en/strings.xml:19` și fr/de/it | text: da; faptul: bănuit |
| A10 | Decodarea fotografiei de fundal pe firul principal; fără `FLAG_SECURE`; fără reguli de extragere a datelor | `ui/ChatBackdrop.kt:111-145`; `MainActivity.kt:44-51` | da |

## Ce a ieșit curat

- Un utilizator nu poate citi sau scrie datele altuia pe nicio rută urmărită; RLS pe toate cele 17 tabele; funcțiile de admin sunt închise.
- Webhookul Stripe, cel Resend și tranzacțiile Apple sunt verificate criptografic; mediul de test Xcode e refuzat în producție.
- Niciun conținut de mesaj în loguri; niciun secret în fișierele urmărite.
- Tokenuri în Keychain (iOS) și criptate cu Keystore (Android); fără excepții de transport nesigur; fără backup pe Android.
- Niciun link de plată pe web în aplicația Android; ștergerea contului există în ambele aplicații.
- Toate cele 165 de texte Android și cele 216 iOS există în toate cele cinci limbi.

## Ce nu acoperă auditul

- Nimic rulat pe telefon real, cu VoiceOver, TalkBack sau la text mărit.
- Setările din Vercel, Stripe, Supabase Auth, App Store Connect și Play Console.
- Un test de penetrare propriu-zis: auditul a citit codul, nu a atacat serviciul.
- Securitatea specifică de mobil după OWASP MASVS în profunzime (există skilluri pe GitHub pentru asta, necitite încă).
