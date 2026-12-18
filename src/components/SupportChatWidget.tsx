"use client";

import { useRef, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";

type Message = { role: "user" | "assistant"; content: string };

const COPY = {
  ro: {
    bubbleLabel: "Deschide chat suport",
    closeLabel: "Închide",
    title: "Suport spocoi",
    subtitle: "Întreabă despre preț, cont sau produs",
    placeholder: "Scrie un mesaj...",
    send: "Trimite",
    greeting: "Salut! Sunt aici să răspund la întrebări despre spocoi — preț, cont, ce facem. Alege o categorie sau scrie direct întrebarea ta.",
    error: "A apărut o eroare. Încearcă din nou sau scrie-ne la hello@spocoi.com.",
    capExceeded: "Chat-ul e temporar indisponibil — scrie-ne direct la hello@spocoi.com.",
    back: "înapoi",
    menu: "meniu",
    contactHuman: "Vorbește cu un om",
    contactIntro: "Scrie-ne mesajul aici — răspundem direct pe email, la adresa ta.",
    contactEmailPlaceholder: "Emailul tău",
    contactMessagePlaceholder: "Mesajul tău...",
    contactSend: "Trimite mesajul",
    contactSending: "Se trimite...",
    contactSent: "Trimis! Îți răspundem cât de curând, pe email.",
    contactError: "Nu am putut trimite mesajul. Încearcă din nou sau scrie-ne la hello@spocoi.com.",
    contactRateLimited: "Ai trimis deja câteva mesaje — încearcă din nou peste puțin timp.",
    contactInvalid: "Verifică adresa de email și scrie un mesaj înainte de a trimite.",
  },
  en: {
    bubbleLabel: "Open support chat",
    closeLabel: "Close",
    title: "spocoi support",
    subtitle: "Ask about pricing, your account or the product",
    placeholder: "Type a message...",
    send: "Send",
    greeting: "Hi! I'm here to answer questions about spocoi — pricing, accounts, what we do. Pick a category or just type your question.",
    error: "Something went wrong. Try again or email hello@spocoi.com.",
    capExceeded: "Chat is temporarily unavailable — email us directly at hello@spocoi.com.",
    back: "back",
    menu: "menu",
    contactHuman: "Talk to a human",
    contactIntro: "Write your message here — we'll reply directly to your email.",
    contactEmailPlaceholder: "Your email",
    contactMessagePlaceholder: "Your message...",
    contactSend: "Send message",
    contactSending: "Sending...",
    contactSent: "Sent! We'll get back to you by email shortly.",
    contactError: "Couldn't send your message. Try again or email hello@spocoi.com.",
    contactRateLimited: "You've sent a few messages already — try again in a bit.",
    contactInvalid: "Check your email address and write a message before sending.",
  },
  fr: {
    bubbleLabel: "Ouvrir le chat d'assistance",
    closeLabel: "Fermer",
    title: "Assistance spocoi",
    subtitle: "Vos questions sur les tarifs, le compte ou le produit",
    placeholder: "Écrivez un message...",
    send: "Envoyer",
    greeting: "Bonjour ! Je suis là pour répondre à vos questions sur spocoi — tarifs, compte, ce que nous faisons. Choisissez une catégorie ou écrivez directement votre question.",
    error: "Une erreur s'est produite. Réessayez ou écrivez-nous à hello@spocoi.com.",
    capExceeded: "Le chat est momentanément indisponible — écrivez-nous directement à hello@spocoi.com.",
    back: "retour",
    menu: "menu",
    contactHuman: "Parler à une personne",
    contactIntro: "Écrivez votre message ici — nous vous répondrons directement par e-mail.",
    contactEmailPlaceholder: "Votre adresse e-mail",
    contactMessagePlaceholder: "Votre message...",
    contactSend: "Envoyer le message",
    contactSending: "Envoi en cours...",
    contactSent: "Envoyé ! Nous vous répondrons par e-mail dès que possible.",
    contactError: "Votre message n'a pas pu être envoyé. Réessayez ou écrivez-nous à hello@spocoi.com.",
    contactRateLimited: "Vous avez déjà envoyé plusieurs messages — réessayez dans un moment.",
    contactInvalid: "Vérifiez votre adresse e-mail et écrivez un message avant d'envoyer.",
  },
  de: {
    bubbleLabel: "Support-Chat öffnen",
    closeLabel: "Schließen",
    title: "spocoi Support",
    subtitle: "Fragen zu Preisen, Konto oder Produkt",
    placeholder: "Schreib eine Nachricht...",
    send: "Senden",
    greeting: "Hallo! Ich beantworte hier Fragen zu spocoi – Preise, Konto, was wir tun. Wähle eine Kategorie oder schreib einfach deine Frage.",
    error: "Etwas ist schiefgelaufen. Versuch es noch einmal oder schreib uns an hello@spocoi.com.",
    capExceeded: "Der Chat ist vorübergehend nicht verfügbar – schreib uns direkt an hello@spocoi.com.",
    back: "zurück",
    menu: "Menü",
    contactHuman: "Mit einem Menschen sprechen",
    contactIntro: "Schreib deine Nachricht hier – wir antworten dir direkt per E-Mail.",
    contactEmailPlaceholder: "Deine E-Mail-Adresse",
    contactMessagePlaceholder: "Deine Nachricht...",
    contactSend: "Nachricht senden",
    contactSending: "Wird gesendet...",
    contactSent: "Gesendet! Wir melden uns bald per E-Mail bei dir.",
    contactError: "Deine Nachricht konnte nicht gesendet werden. Versuch es noch einmal oder schreib uns an hello@spocoi.com.",
    contactRateLimited: "Du hast schon einige Nachrichten gesendet – versuch es in Kürze noch einmal.",
    contactInvalid: "Prüf deine E-Mail-Adresse und schreib eine Nachricht, bevor du sendest.",
  },
  it: {
    bubbleLabel: "Apri la chat di assistenza",
    closeLabel: "Chiudi",
    title: "Assistenza spocoi",
    subtitle: "Domande su prezzi, account o prodotto",
    placeholder: "Scrivi un messaggio...",
    send: "Invia",
    greeting: "Ciao! Sono qui per rispondere alle domande su spocoi — prezzi, account, cosa facciamo. Scegli una categoria o scrivi direttamente la tua domanda.",
    error: "Qualcosa è andato storto. Riprova o scrivici a hello@spocoi.com.",
    capExceeded: "La chat è temporaneamente non disponibile — scrivici direttamente a hello@spocoi.com.",
    back: "indietro",
    menu: "menu",
    contactHuman: "Parla con una persona",
    contactIntro: "Scrivi qui il tuo messaggio — ti rispondiamo direttamente via email.",
    contactEmailPlaceholder: "La tua email",
    contactMessagePlaceholder: "Il tuo messaggio...",
    contactSend: "Invia il messaggio",
    contactSending: "Invio in corso...",
    contactSent: "Inviato! Ti risponderemo via email al più presto.",
    contactError: "Non siamo riusciti a inviare il messaggio. Riprova o scrivici a hello@spocoi.com.",
    contactRateLimited: "Hai già inviato alcuni messaggi — riprova tra poco.",
    contactInvalid: "Controlla l'indirizzo email e scrivi un messaggio prima di inviare.",
  },
} as const;

// Answered instantly, client-side, with no API call — zero cost and zero
// latency for the questions visitors ask most often. Keep these in sync with
// the facts in support-chat.ts's system prompt; a free-text question still
// goes to the model. Grouped into categories (product, pricing, security,
// company, practical) rather than one flat list — 20 questions as separate
// chips would overflow the small widget panel.
const QUICK_REPLY_CATEGORIES = {
  ro: [
    {
      category: "Produs",
      items: [
        {
          question: "Ce este spocoi?",
          answer:
            "spocoi e o platformă AI de suport emoțional (voce/text) pentru Moldova, România și diaspora UE — o alternativă accesibilă, disponibilă 24/7, la terapia tradițională. Conversațiile în scris sunt disponibile acum; sesiunile de voce sunt încă în lucru.",
        },
        {
          question: "spocoi înlocuiește un psiholog licențiat?",
          answer:
            "Nu. spocoi e un instrument de suport, nu un terapeut licențiat — nu diagnostichează și nu prescrie tratament. E gândit ca o resursă complementară, accesibilă oricând, nu ca înlocuitor total.",
        },
        {
          question: "De ce spocoi și nu terapie tradițională?",
          answer:
            "Terapia tradițională poate fi scumpă și greu accesibilă (liste de așteptare, program fix). spocoi e disponibil 24/7, la un preț mult mai mic, ca prim pas sau completare.",
        },
        {
          question: "Cum va funcționa vocea?",
          answer:
            "Vei putea trimite mesaje vocale și primi răspunsul rostit, pe planurile plătite, în limita minutelor de voce din plan. E încă în lucru și nu e disponibilă acum.",
        },
        {
          question: "Este disponibil acum?",
          answer:
            "Da. Îți creezi un cont gratuit pe spocoi.com și poți începe imediat o conversație în scris, cu 30 de mesaje pe zi.",
        },
      ],
    },
    {
      category: "Preț & cont",
      items: [
        {
          question: "Cât costă?",
          answer:
            "Prețul pe lună e adaptat geografic (Moldova / România / restul UE): FREE $0; SIMPLU $2.99 / $4.99 / $6.99; PLUS $6.99 / $9.99 / $14.99; AVANSAT $17.99 / $24.99 / $34.99.",
        },
        {
          question: "Ce include fiecare plan?",
          answer:
            "Mesaje pe zi: FREE 30, SIMPLU 150, PLUS 400, AVANSAT 1.000. Minute de voce pe lună, când vocea va fi disponibilă: SIMPLU 5, PLUS 25, AVANSAT 75; FREE nu include voce.",
        },
        {
          question: "Cum intru pe lista de așteptare?",
          answer:
            "Conturile noi sunt oprite pentru moment. Lasă-ți adresa de e-mail pe pagina listei de așteptare: spocoi se deschide în ziua în care sunt 150 de oameni pe listă și îți scriem atunci.",
        },
        {
          question: "Cum încep?",
          answer:
            "Apeși „Începe gratuit”, îți creezi contul și scrii primul mesaj. Nu îți cerem cardul pentru planul gratuit.",
        },
      ],
    },
    {
      category: "Securitate & confidențialitate",
      items: [
        {
          question: "Datele mele sunt în siguranță?",
          answer:
            "Da — conversațiile sunt criptate, iar toată infrastructura (bază de date, găzduire) e în UE, conform GDPR.",
        },
        {
          question: "Unde sunt găzduite datele mele?",
          answer:
            "Integral în UE — baza de date rulează pe Supabase în Frankfurt, Germania, iar aplicația pe Vercel.",
        },
        {
          question: "Cine poate vedea conversațiile mele?",
          answer:
            "Conversațiile tale sunt private — nu sunt partajate cu terți. Doar tu ai acces la ele, prin contul tău.",
        },
        {
          question: "Pot cere ștergerea datelor mele?",
          answer:
            "Da, oricând — scrie-ne la hello@spocoi.com și îți ștergem datele, conform drepturilor GDPR.",
        },
      ],
    },
    {
      category: "Companie & legal",
      items: [
        {
          question: "Cine este în spatele spocoi?",
          answer:
            "Operatorul curent e SPOKOI SRL (Moldova); în paralel înregistrăm SPOCOI OÜ (Estonia) ca holding.",
        },
        {
          question: "Este spocoi o companie înregistrată legal?",
          answer:
            "Da, prin SPOKOI SRL în Moldova. Structura completă (inclusiv holding-ul din Estonia) e încă în curs de finalizare.",
        },
        {
          question: "Ce vârstă minimă am nevoie?",
          answer:
            "Vârsta minimă e încă în clarificare legală — paginile noastre de Termeni și Confidențialitate sunt marcate explicit ca draft, în așteptarea unei revizuiri juridice complete.",
        },
      ],
    },
    {
      category: "Practic & siguranță",
      items: [
        {
          question: "În ce limbi e disponibil?",
          answer: "Momentan spocoi funcționează live în română și engleză.",
        },
        {
          question: "Cum mă dezabonez de la email?",
          answer:
            "Fiecare email are un link de dezabonare în footer: îl deschizi, confirmi și nu mai primești nimic. Sau scrie-ne oricând la hello@spocoi.com.",
        },
        {
          question: "Ce fac dacă am o urgență emoțională?",
          answer:
            "spocoi nu e potrivit pentru urgențe. Dacă ești în pericol sau ai gânduri de auto-vătămare, sună la 112 sau contactează o linie de încredere pentru sănătate mintală imediat.",
        },
        {
          question: "Cum vă pot contacta?",
          answer: "Scrie-ne oricând la hello@spocoi.com — răspundem cât de repede putem.",
        },
      ],
    },
  ],
  en: [
    {
      category: "Product",
      items: [
        {
          question: "What is spocoi?",
          answer:
            "spocoi is an AI emotional-support platform (voice/text) for Moldova, Romania and the EU diaspora — an accessible, 24/7 alternative to traditional therapy. Written conversations are available now; voice sessions are still being built.",
        },
        {
          question: "Does spocoi replace a licensed psychologist?",
          answer:
            "No. spocoi is a support tool, not a licensed therapist — it doesn't diagnose or prescribe treatment. Think of it as an accessible, complementary resource, not a full replacement.",
        },
        {
          question: "Why spocoi instead of traditional therapy?",
          answer:
            "Traditional therapy can be expensive and hard to access (waitlists, fixed schedules). spocoi is available 24/7 at a much lower price, as a first step or complement.",
        },
        {
          question: "How will voice work?",
          answer:
            "You'll be able to send voice messages and hear the reply spoken, on paid plans, within the plan's voice minutes. It is still being built and isn't available yet.",
        },
        {
          question: "Is it available now?",
          answer:
            "Yes. Create a free account on spocoi.com and start a written conversation right away, with 30 messages a day.",
        },
      ],
    },
    {
      category: "Pricing & account",
      items: [
        {
          question: "How much does it cost?",
          answer:
            "The monthly price adapts to where you live (Moldova / Romania / rest of the EU): FREE $0; SIMPLE $2.99 / $4.99 / $6.99; PLUS $6.99 / $9.99 / $14.99; ADVANCED $17.99 / $24.99 / $34.99.",
        },
        {
          question: "What does each plan include?",
          answer:
            "Messages a day: FREE 30, SIMPLE 150, PLUS 400, ADVANCED 1,000. Voice minutes a month, once voice is available: SIMPLE 5, PLUS 25, ADVANCED 75; FREE has no voice.",
        },
        {
          question: "How do I join the waitlist?",
          answer:
            "New accounts are paused for now. Leave your email on the waitlist page: spocoi opens the day 150 people are on the list, and we will write to you that day.",
        },
        {
          question: "How do I start?",
          answer:
            "Tap “Start free”, create your account and write your first message. The free plan needs no card.",
        },
      ],
    },
    {
      category: "Security & privacy",
      items: [
        {
          question: "Is my data safe?",
          answer:
            "Yes — conversations are encrypted, and all infrastructure (database, hosting) is EU-based, in line with GDPR.",
        },
        {
          question: "Where is my data hosted?",
          answer:
            "Entirely in the EU — the database runs on Supabase in Frankfurt, Germany, and the app on Vercel.",
        },
        {
          question: "Who can see my conversations?",
          answer:
            "Your conversations are private — never shared with third parties. Only you have access, through your account.",
        },
        {
          question: "Can I request my data be deleted?",
          answer:
            "Yes, anytime — email hello@spocoi.com and we'll delete your data, per your GDPR rights.",
        },
      ],
    },
    {
      category: "Company & legal",
      items: [
        {
          question: "Who's behind spocoi?",
          answer:
            "The current operator is SPOKOI SRL (Moldova); we're also registering SPOCOI OÜ (Estonia) as a holding company.",
        },
        {
          question: "Is spocoi a legally registered company?",
          answer:
            "Yes, through SPOKOI SRL in Moldova. The full structure (including the Estonian holding) is still being finalized.",
        },
        {
          question: "What's the minimum age to use spocoi?",
          answer:
            "The minimum age is still under legal review — our Terms and Privacy pages are explicitly marked as drafts pending a full legal review.",
        },
      ],
    },
    {
      category: "Practical & safety",
      items: [
        {
          question: "What languages are supported?",
          answer: "spocoi currently runs live in Romanian and English.",
        },
        {
          question: "How do I unsubscribe from emails?",
          answer:
            "Every email has an unsubscribe link in the footer: open it, confirm, and you won't hear from us again. Or email us anytime at hello@spocoi.com.",
        },
        {
          question: "What if I'm having an emotional emergency?",
          answer:
            "spocoi isn't built for emergencies. If you're in danger or having thoughts of self-harm, call emergency services or a mental-health crisis line immediately.",
        },
        {
          question: "How can I contact you?",
          answer: "Email us anytime at hello@spocoi.com — we'll get back to you as soon as we can.",
        },
      ],
    },
  ],
  fr: [
    {
      category: "Produit",
      items: [
        {
          question: "Qu'est-ce que spocoi ?",
          answer:
            "spocoi est une plateforme de soutien émotionnel par IA (voix/texte), pensée pour l'Europe — elle a commencé avec les personnes de langue roumaine. Elle est disponible 24 h/24 et 7 j/7, y compris lorsque l'aide psychologique se fait attendre longtemps ou reste difficile d'accès. Les conversations écrites sont disponibles dès maintenant ; les sessions vocales sont encore en cours de développement.",
        },
        {
          question: "spocoi remplace-t-il un psychologue diplômé ?",
          answer:
            "Non. spocoi est un outil de soutien, pas un thérapeute diplômé — il ne pose pas de diagnostic et ne prescrit pas de traitement. Voyez-le comme une ressource complémentaire, accessible à tout moment, et non comme un remplacement.",
        },
        {
          question: "Pourquoi spocoi, si l'aide psychologique existe ?",
          answer:
            "L'aide psychologique se fait parfois attendre longtemps ou reste difficile d'accès (listes d'attente, horaires fixes). spocoi est disponible 24 h/24 et 7 j/7, à un prix bien plus bas, comme premier pas ou en complément.",
        },
        {
          question: "Comment fonctionnera la voix ?",
          answer:
            "Vous pourrez envoyer des messages vocaux et écouter la réponse à voix haute, avec les offres payantes, dans la limite des minutes de voix de votre offre. Cette fonction est encore en cours de développement et n'est pas disponible pour le moment.",
        },
        {
          question: "Est-ce disponible dès maintenant ?",
          answer:
            "Oui. Créez un compte gratuit sur spocoi.com et commencez tout de suite une conversation écrite, avec 30 messages par jour.",
        },
      ],
    },
    {
      category: "Tarifs et compte",
      items: [
        {
          question: "Combien ça coûte ?",
          answer:
            "Le prix mensuel s'adapte à l'endroit où vous vivez (Moldavie / Roumanie / reste de l'UE) : FREE $0 ; SIMPLE $2.99 / $4.99 / $6.99 ; PLUS $6.99 / $9.99 / $14.99 ; ADVANCED $17.99 / $24.99 / $34.99.",
        },
        {
          question: "Que comprend chaque offre ?",
          answer:
            "Messages par jour : FREE 30, SIMPLE 150, PLUS 400, ADVANCED 1 000. Minutes de voix par mois, lorsque la voix sera disponible : SIMPLE 5, PLUS 25, ADVANCED 75 ; FREE n'inclut pas la voix.",
        },
        {
          question: "Comment rejoindre la liste d'attente ?",
          answer:
            "La création de comptes est suspendue pour le moment. Laissez votre adresse e-mail sur la page de la liste d'attente : spocoi ouvrira le jour où 150 personnes seront sur la liste, et nous vous écrirons ce jour-là.",
        },
        {
          question: "Comment commencer ?",
          answer:
            "Appuyez sur « Commencer gratuitement », créez votre compte et écrivez votre premier message. L'offre gratuite ne demande pas de carte bancaire.",
        },
      ],
    },
    {
      category: "Sécurité et confidentialité",
      items: [
        {
          question: "Mes données sont-elles en sécurité ?",
          answer:
            "Oui — les conversations sont chiffrées et toute l'infrastructure (base de données, hébergement) se trouve dans l'UE, conformément au RGPD.",
        },
        {
          question: "Où mes données sont-elles hébergées ?",
          answer:
            "Entièrement dans l'UE — la base de données fonctionne sur Supabase à Francfort, en Allemagne, et l'application sur Vercel.",
        },
        {
          question: "Qui peut voir mes conversations ?",
          answer:
            "Vos conversations sont privées — elles ne sont jamais partagées avec des tiers. Vous êtes la seule personne à y avoir accès, par votre compte.",
        },
        {
          question: "Puis-je demander la suppression de mes données ?",
          answer:
            "Oui, à tout moment — écrivez à hello@spocoi.com et nous supprimerons vos données, conformément à vos droits prévus par le RGPD.",
        },
      ],
    },
    {
      category: "Société et mentions légales",
      items: [
        {
          question: "Qui est derrière spocoi ?",
          answer:
            "L'opérateur actuel est SPOKOI SRL (Moldavie) ; nous enregistrons également SPOCOI OÜ (Estonie) comme société holding.",
        },
        {
          question: "spocoi est-elle une société légalement enregistrée ?",
          answer:
            "Oui, par l'intermédiaire de SPOKOI SRL en Moldavie. La structure complète (y compris la holding estonienne) est encore en cours de finalisation.",
        },
        {
          question: "Quel est l'âge minimum pour utiliser spocoi ?",
          answer:
            "L'âge minimum fait encore l'objet d'un examen juridique — nos pages Conditions et Confidentialité sont explicitement signalées comme des projets, dans l'attente d'une révision juridique complète.",
        },
      ],
    },
    {
      category: "Pratique et sécurité",
      items: [
        {
          question: "Dans quelles langues spocoi est-il disponible ?",
          answer: "spocoi est actuellement disponible en roumain, anglais, français, allemand et italien.",
        },
        {
          question: "Comment me désabonner des e-mails ?",
          answer:
            "Chaque e-mail contient un lien de désabonnement en bas de page : ouvrez-le, confirmez, et vous ne recevrez plus rien de notre part. Vous pouvez aussi nous écrire à tout moment à hello@spocoi.com.",
        },
        {
          question: "Que faire en cas d'urgence émotionnelle ?",
          answer:
            "spocoi n'est pas conçu pour les urgences. Si vous êtes en danger ou si vous pensez à vous faire du mal, appelez immédiatement les services d'urgence ou une ligne d'écoute en santé mentale.",
        },
        {
          question: "Comment vous contacter ?",
          answer: "Écrivez-nous à tout moment à hello@spocoi.com — nous vous répondrons dès que possible.",
        },
      ],
    },
  ],
  de: [
    {
      category: "Produkt",
      items: [
        {
          question: "Was ist spocoi?",
          answer:
            "spocoi ist eine KI-Plattform für emotionale Unterstützung (Sprache/Text), für Europa gemacht – begonnen hat sie mit rumänischsprachigen Menschen. Sie ist rund um die Uhr erreichbar, auch dann, wenn psychologische Hilfe lange auf sich warten lässt oder schwer zu bekommen ist. Schriftliche Gespräche sind jetzt verfügbar; Sprachsitzungen sind noch in Arbeit.",
        },
        {
          question: "Ersetzt spocoi eine approbierte Psychologin oder einen approbierten Psychologen?",
          answer:
            "Nein. spocoi ist ein Werkzeug zur Unterstützung, kein approbierter Therapeut – es stellt keine Diagnosen und verordnet keine Behandlung. Sieh es als ergänzende Ressource, die jederzeit erreichbar ist, nicht als Ersatz.",
        },
        {
          question: "Warum spocoi, wenn es psychologische Hilfe gibt?",
          answer:
            "Auf psychologische Hilfe wartet man oft lange, und sie ist nicht immer leicht zu bekommen (Wartelisten, feste Termine). spocoi ist rund um die Uhr erreichbar, zu einem deutlich niedrigeren Preis, als erster Schritt oder als Ergänzung.",
        },
        {
          question: "Wie wird die Sprachfunktion funktionieren?",
          answer:
            "Du wirst Sprachnachrichten senden und die Antwort gesprochen hören können – in den bezahlten Plänen, im Rahmen der Sprachminuten deines Plans. Die Funktion ist noch in Arbeit und derzeit nicht verfügbar.",
        },
        {
          question: "Ist spocoi jetzt schon verfügbar?",
          answer:
            "Ja. Erstelle ein kostenloses Konto auf spocoi.com und beginne sofort ein schriftliches Gespräch, mit 30 Nachrichten pro Tag.",
        },
      ],
    },
    {
      category: "Preise & Konto",
      items: [
        {
          question: "Was kostet spocoi?",
          answer:
            "Der Monatspreis richtet sich danach, wo du lebst (Moldau / Rumänien / übrige EU): FREE $0; SIMPLE $2.99 / $4.99 / $6.99; PLUS $6.99 / $9.99 / $14.99; ADVANCED $17.99 / $24.99 / $34.99.",
        },
        {
          question: "Was enthält jeder Plan?",
          answer:
            "Nachrichten pro Tag: FREE 30, SIMPLE 150, PLUS 400, ADVANCED 1.000. Sprachminuten pro Monat, sobald die Sprachfunktion verfügbar ist: SIMPLE 5, PLUS 25, ADVANCED 75; FREE enthält keine Sprachfunktion.",
        },
        {
          question: "Wie komme ich auf die Warteliste?",
          answer:
            "Neue Konten sind im Moment pausiert. Hinterlass deine E-Mail-Adresse auf der Seite der Warteliste: spocoi öffnet an dem Tag, an dem 150 Menschen auf der Liste stehen, und dann schreiben wir dir.",
        },
        {
          question: "Wie fange ich an?",
          answer:
            "Tippe auf „Kostenlos starten“, erstelle dein Konto und schreib deine erste Nachricht. Für den kostenlosen Plan brauchst du keine Kreditkarte.",
        },
      ],
    },
    {
      category: "Sicherheit & Datenschutz",
      items: [
        {
          question: "Sind meine Daten sicher?",
          answer:
            "Ja – die Gespräche sind verschlüsselt, und die gesamte Infrastruktur (Datenbank, Hosting) liegt in der EU, im Einklang mit der DSGVO.",
        },
        {
          question: "Wo werden meine Daten gehostet?",
          answer:
            "Vollständig in der EU – die Datenbank läuft auf Supabase in Frankfurt, Deutschland, und die App auf Vercel.",
        },
        {
          question: "Wer kann meine Gespräche sehen?",
          answer:
            "Deine Gespräche sind privat – sie werden nie an Dritte weitergegeben. Nur du hast Zugriff darauf, über dein Konto.",
        },
        {
          question: "Kann ich die Löschung meiner Daten verlangen?",
          answer:
            "Ja, jederzeit – schreib an hello@spocoi.com, und wir löschen deine Daten, gemäß deinen Rechten nach der DSGVO.",
        },
      ],
    },
    {
      category: "Unternehmen & Rechtliches",
      items: [
        {
          question: "Wer steht hinter spocoi?",
          answer:
            "Der derzeitige Betreiber ist SPOKOI SRL (Moldau); außerdem lassen wir SPOCOI OÜ (Estland) als Holdinggesellschaft eintragen.",
        },
        {
          question: "Ist spocoi ein rechtlich eingetragenes Unternehmen?",
          answer:
            "Ja, über SPOKOI SRL in Moldau. Die vollständige Struktur (einschließlich der estnischen Holding) wird noch fertiggestellt.",
        },
        {
          question: "Wie alt muss ich mindestens sein, um spocoi zu nutzen?",
          answer:
            "Das Mindestalter wird noch rechtlich geprüft – unsere Seiten zu Nutzungsbedingungen und Datenschutz sind ausdrücklich als Entwürfe gekennzeichnet, bis eine vollständige rechtliche Prüfung abgeschlossen ist.",
        },
      ],
    },
    {
      category: "Praktisches & Sicherheit",
      items: [
        {
          question: "In welchen Sprachen gibt es spocoi?",
          answer: "spocoi ist derzeit auf Rumänisch, Englisch, Französisch, Deutsch und Italienisch verfügbar.",
        },
        {
          question: "Wie melde ich mich von E-Mails ab?",
          answer:
            "Jede E-Mail enthält unten einen Abmeldelink: Öffne ihn, bestätige, und du bekommst nichts mehr von uns. Oder schreib uns jederzeit an hello@spocoi.com.",
        },
        {
          question: "Was mache ich in einem emotionalen Notfall?",
          answer:
            "spocoi ist nicht für Notfälle gedacht. Wenn du in Gefahr bist oder daran denkst, dich selbst zu verletzen, ruf sofort den Notruf oder ein Krisentelefon für seelische Gesundheit an.",
        },
        {
          question: "Wie kann ich euch erreichen?",
          answer: "Schreib uns jederzeit an hello@spocoi.com – wir melden uns so schnell wie möglich.",
        },
      ],
    },
  ],
  it: [
    {
      category: "Prodotto",
      items: [
        {
          question: "Che cos'è spocoi?",
          answer:
            "spocoi è una piattaforma di supporto emotivo con IA (voce/testo), pensata per l'Europa — è nata con le persone di lingua romena. È disponibile 24 ore su 24, 7 giorni su 7, anche quando per un aiuto psicologico c'è da aspettare a lungo o è difficile accedervi. Le conversazioni scritte sono disponibili ora; le sessioni vocali sono ancora in fase di sviluppo.",
        },
        {
          question: "spocoi sostituisce uno psicologo abilitato?",
          answer:
            "No. spocoi è uno strumento di supporto, non un terapeuta abilitato — non fa diagnosi e non prescrive trattamenti. Consideralo una risorsa complementare, disponibile in qualsiasi momento, non un sostituto.",
        },
        {
          question: "Perché spocoi, se esiste l'aiuto psicologico?",
          answer:
            "Per un aiuto psicologico a volte c'è da aspettare a lungo, o è difficile accedervi (liste d'attesa, orari fissi). spocoi è disponibile 24 ore su 24, 7 giorni su 7, a un prezzo molto più basso, come primo passo o come complemento.",
        },
        {
          question: "Come funzionerà la voce?",
          answer:
            "Potrai inviare messaggi vocali e ascoltare la risposta a voce, nei piani a pagamento, entro i minuti di voce del tuo piano. È ancora in fase di sviluppo e per ora non è disponibile.",
        },
        {
          question: "È già disponibile?",
          answer:
            "Sì. Crea un account gratuito su spocoi.com e inizia subito una conversazione scritta, con 30 messaggi al giorno.",
        },
      ],
    },
    {
      category: "Prezzi e account",
      items: [
        {
          question: "Quanto costa?",
          answer:
            "Il prezzo mensile si adatta a dove vivi (Moldavia / Romania / resto dell'UE): FREE $0; SIMPLE $2.99 / $4.99 / $6.99; PLUS $6.99 / $9.99 / $14.99; ADVANCED $17.99 / $24.99 / $34.99.",
        },
        {
          question: "Che cosa include ogni piano?",
          answer:
            "Messaggi al giorno: FREE 30, SIMPLE 150, PLUS 400, ADVANCED 1.000. Minuti di voce al mese, quando la voce sarà disponibile: SIMPLE 5, PLUS 25, ADVANCED 75; FREE non include la voce.",
        },
        {
          question: "Come entro nella lista d'attesa?",
          answer:
            "I nuovi account sono in pausa per il momento. Lascia la tua e-mail nella pagina della lista d'attesa: spocoi apre il giorno in cui nella lista ci saranno 150 persone, e quel giorno ti scriviamo.",
        },
        {
          question: "Come inizio?",
          answer:
            "Tocca «Inizia gratis», crea il tuo account e scrivi il primo messaggio. Per il piano gratuito non serve la carta.",
        },
      ],
    },
    {
      category: "Sicurezza e privacy",
      items: [
        {
          question: "I miei dati sono al sicuro?",
          answer:
            "Sì — le conversazioni sono cifrate e tutta l'infrastruttura (database, hosting) si trova nell'UE, in linea con il GDPR.",
        },
        {
          question: "Dove sono ospitati i miei dati?",
          answer:
            "Interamente nell'UE — il database gira su Supabase a Francoforte, in Germania, e l'app su Vercel.",
        },
        {
          question: "Chi può vedere le mie conversazioni?",
          answer:
            "Le tue conversazioni sono private — non vengono mai condivise con terzi. Solo tu puoi accedervi, dal tuo account.",
        },
        {
          question: "Posso chiedere la cancellazione dei miei dati?",
          answer:
            "Sì, in qualsiasi momento — scrivi a hello@spocoi.com e cancelleremo i tuoi dati, come previsto dai tuoi diritti GDPR.",
        },
      ],
    },
    {
      category: "Azienda e note legali",
      items: [
        {
          question: "Chi c'è dietro spocoi?",
          answer:
            "L'operatore attuale è SPOKOI SRL (Moldavia); stiamo inoltre registrando SPOCOI OÜ (Estonia) come società holding.",
        },
        {
          question: "spocoi è una società legalmente registrata?",
          answer:
            "Sì, tramite SPOKOI SRL in Moldavia. La struttura completa (inclusa la holding estone) è ancora in via di definizione.",
        },
        {
          question: "Qual è l'età minima per usare spocoi?",
          answer:
            "L'età minima è ancora in fase di verifica legale — le nostre pagine Termini e Privacy sono indicate esplicitamente come bozze, in attesa di una revisione legale completa.",
        },
      ],
    },
    {
      category: "Informazioni pratiche e sicurezza",
      items: [
        {
          question: "In quali lingue è disponibile?",
          answer: "spocoi è attualmente disponibile in romeno, inglese, francese, tedesco e italiano.",
        },
        {
          question: "Come annullo l'iscrizione alle email?",
          answer:
            "Ogni email ha in fondo un link per annullare l'iscrizione: aprilo, conferma e non riceverai più nulla da noi. Oppure scrivici in qualsiasi momento a hello@spocoi.com.",
        },
        {
          question: "Che cosa faccio in caso di emergenza emotiva?",
          answer:
            "spocoi non è pensato per le emergenze. Se sei in pericolo o hai pensieri di autolesionismo, chiama subito i servizi di emergenza o una linea di ascolto per la salute mentale.",
        },
        {
          question: "Come posso contattarvi?",
          answer: "Scrivici in qualsiasi momento a hello@spocoi.com — ti rispondiamo appena possibile.",
        },
      ],
    },
  ],
} as const;

// Hidden on /chat (the actual product's AI conversation — a second chat
// bubble there is redundant and confusing) and /admin (internal tool, not
// visitor-facing).
const HIDDEN_PATH_SEGMENTS = ["/chat", "/home", "/admin", "/app/legal"];

export function SupportChatWidget({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const t = COPY[locale];
  const categories = QUICK_REPLY_CATEGORIES[locale];
  const [open, setOpen] = useState(false);
  const bubbleRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Opening the window puts the keyboard in its message field.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactStatus, setContactStatus] = useState<
    "idle" | "sending" | "sent" | "error" | "rate-limited" | "invalid"
  >("idle");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  const hidden = HIDDEN_PATH_SEGMENTS.some((segment) => pathname?.includes(segment));

  async function sendMessage() {
    const content = input.trim();
    if (!content || isSending) return;

    const nextHistory = [...messages, { role: "user" as const, content }];
    setMessages(nextHistory);
    setInput("");
    setIsSending(true);

    try {
      const response = await fetch("/api/support-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextHistory.slice(-12), locale }),
      });

      if (response.status === 503) {
        setMessages([...nextHistory, { role: "assistant", content: t.capExceeded }]);
        return;
      }
      if (!response.ok) throw new Error("request-failed");

      const data = (await response.json()) as { reply: string };
      setMessages([...nextHistory, { role: "assistant", content: data.reply }]);
    } catch {
      setMessages([...nextHistory, { role: "assistant", content: t.error }]);
    } finally {
      setIsSending(false);
    }
  }

  function sendQuickReply(question: string, answer: string) {
    setMessages((prev) => [
      ...prev,
      { role: "user", content: question },
      { role: "assistant", content: answer },
    ]);
    setActiveCategory(null);
  }

  // Once real messages exist, the category chips are gone for good with no
  // way back — this returns to the category list without losing the
  // conversation (closing/reopening the widget doesn't reset it either).
  function resetToMenu() {
    setMessages([]);
    setActiveCategory(null);
  }

  const selectedCategory = categories.find((c) => c.category === activeCategory) ?? null;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // A mailto: link silently does nothing on a system with no default mail
  // client configured (common — webmail-only setups), which reads as "the
  // button is broken". Collecting the message right here and emailing it
  // server-side (reply-to set to the visitor's address) means replying is
  // just hitting "Reply" in the team inbox — no dashboard, no new system.
  async function sendContactMessage() {
    if (!EMAIL_RE.test(contactEmail.trim()) || contactMessage.trim().length === 0) {
      setContactStatus("invalid");
      return;
    }
    setContactStatus("sending");
    try {
      const response = await fetch("/api/contact-human", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: contactEmail.trim(), message: contactMessage.trim() }),
      });
      const data = (await response.json()) as { status: string };
      if (data.status === "ok") {
        setContactStatus("sent");
        setContactMessage("");
      } else if (data.status === "rate-limited") {
        setContactStatus("rate-limited");
      } else if (data.status === "invalid") {
        setContactStatus("invalid");
      } else {
        setContactStatus("error");
      }
    } catch {
      setContactStatus("error");
    }
  }

  if (hidden) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50"
      onKeyDown={(e) => {
        // Escape closes the window and hands the keyboard back to the
        // button that opened it.
        if (e.key === "Escape" && open) {
          setOpen(false);
          bubbleRef.current?.focus();
        }
      }}
    >
      {open && (
        <div role="dialog" aria-labelledby="support-chat-title" className="mb-3 flex h-[28rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-xl">
          <div className="border-b border-line">
            <div className="flex items-center justify-between px-4 pt-3">
              <div className="min-w-0">
                <p id="support-chat-title" className="truncate text-sm font-semibold text-ink">{t.title}</p>
                <p className="truncate text-xs text-ink-faint">{t.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  bubbleRef.current?.focus();
                }}
                aria-label={t.closeLabel}
                className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-faint hover:text-ink"
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>
            <div className="flex items-center gap-3 px-4 pb-2 pt-1.5">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={resetToMenu}
                  className="whitespace-nowrap text-xs text-ink-faint hover:text-ink"
                >
                  <span aria-hidden="true">↺ </span>{t.menu}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setContactOpen(true);
                  setContactStatus("idle");
                }}
                className="whitespace-nowrap text-xs text-ink-faint hover:text-ink"
              >
                {t.contactHuman}
              </button>
            </div>
          </div>

          {contactOpen && (
            <div className="flex flex-1 flex-col overflow-y-auto px-4 py-3">
              <button
                type="button"
                onClick={() => setContactOpen(false)}
                className="mb-3 self-start text-xs text-ink-faint hover:text-ink"
              >
                <span aria-hidden="true">← </span>{t.back}
              </button>

              {contactStatus === "sent" ? (
                <div role="status" className="rounded-xl bg-paper px-3 py-3 text-sm text-ink">
                  {t.contactSent}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <p className="text-sm text-ink-soft">{t.contactIntro}</p>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder={t.contactEmailPlaceholder}
                    aria-label={t.contactEmailPlaceholder}
                    autoComplete="email"
                    className="rounded-full border border-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ink/30"
                  />
                  <textarea
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder={t.contactMessagePlaceholder}
                    aria-label={t.contactMessagePlaceholder}
                    maxLength={4000}
                    rows={4}
                    className="resize-none rounded-2xl border border-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ink/30"
                  />
                  {contactStatus === "invalid" && (
                    <p role="alert" className="text-xs text-red-600">{t.contactInvalid}</p>
                  )}
                  {contactStatus === "error" && (
                    <p role="alert" className="text-xs text-red-600">{t.contactError}</p>
                  )}
                  {contactStatus === "rate-limited" && (
                    <p role="alert" className="text-xs text-red-600">{t.contactRateLimited}</p>
                  )}
                  <button
                    type="button"
                    onClick={sendContactMessage}
                    disabled={contactStatus === "sending"}
                    className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-on-brand disabled:opacity-50"
                  >
                    {contactStatus === "sending" ? t.contactSending : t.contactSend}
                  </button>
                </div>
              )}
            </div>
          )}

          {!contactOpen && (
          <div ref={scrollRef} role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            <div className="max-w-[85%] rounded-xl bg-paper px-3 py-2 text-sm text-ink">
              {t.greeting}
            </div>
            {messages.length === 0 && !selectedCategory && (
              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => (
                  <button
                    key={c.category}
                    type="button"
                    onClick={() => setActiveCategory(c.category)}
                    className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-brand"
                  >
                    {c.category}
                  </button>
                ))}
              </div>
            )}
            {messages.length === 0 && selectedCategory && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setActiveCategory(null)}
                  className="text-xs text-ink-faint hover:text-ink"
                >
                  <span aria-hidden="true">← </span>{t.back}
                </button>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCategory.items.map((qr) => (
                    <button
                      key={qr.question}
                      type="button"
                      onClick={() => sendQuickReply(qr.question, qr.answer)}
                      className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs text-ink-soft hover:border-brand hover:text-ink"
                    >
                      {qr.question}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                  m.role === "user"
                    ? "ml-auto bg-brand text-on-brand"
                    : "bg-paper text-ink"
                }`}
              >
                {m.content}
              </div>
            ))}
            {isSending && (
              <div className="max-w-[85%] rounded-xl bg-paper px-3 py-2 text-sm text-ink-faint">
                ...
              </div>
            )}
          </div>
          )}

          {!contactOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-line p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              ref={inputRef}
              placeholder={t.placeholder}
              aria-label={t.placeholder}
              maxLength={1000}
              className="min-w-0 flex-1 rounded-full border border-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ink/30"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-on-brand disabled:opacity-50"
            >
              {t.send}
            </button>
          </form>
          )}
        </div>
      )}

      <button
        type="button"
        ref={bubbleRef}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? t.closeLabel : t.bubbleLabel}
        aria-expanded={open}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-brand text-2xl shadow-lg transition-transform hover:scale-105"
      >
        <span aria-hidden="true">{open ? "✕" : "💬"}</span>
      </button>
    </div>
  );
}
