---
slug: sito-personale-ai-spec-driven
lang: it
status: pubblicato
date: 2026-11-28
category: AI
tags: [Spec-Driven, Copilot, Claude, Tailwind]
card_tags: [Spec-Driven, Tailwind]
title: "Come ho realizzato il mio sito personale in 4 ore con AI e approccio Spec-Driven"
title_seo: "Sito personale in 4 ore con AI e Spec-Driven"
description: "Specifiche prima del codice, 21 task generati dalle specs e un agente AI a eseguirli: come ho costruito francescodidio.com in poco più di 4 ore."
social_description: "Specifiche prima del codice, 21 task generati dalle specs e un agente AI a eseguirli: diario di bordo, con numeri e passi falsi."
card_abstract: "Prima le specifiche, poi 21 task generati da quelle specifiche, poi un agente AI a eseguirli uno per uno. Diario di bordo, con numeri e passi falsi."
keywords: "Spec-Driven, Copilot, Claude, Tailwind CSS, GenAI"
reading_time: 6
word_count: 1162
og_image: assets/img/og-image.png
abstract: |
  Prima le specifiche, poi 21 task generati da quelle specifiche, poi un agente AI a
  eseguirli uno per uno. Questo è il diario di bordo di `francescodidio.com`: cosa ha
  funzionato, cosa no, e quanto è costato davvero.
---

Avevo un vecchio sito personale che non guardavo da anni: contenuti sparsi, nessuna versione mobile decente, un CV che non corrispondeva più a niente. Il piano era rifarlo da zero in una serata. L'ho fatto in due sessioni, per un totale di poco più di quattro ore — ma la parte interessante non è il numero: è **come** quelle quattro ore sono state spese.

La regola che mi sono dato era una sola: **non scrivere codice prima di aver scritto le specifiche**. Niente framework, niente CMS, niente dipendenze a runtime. Solo HTML statico, Tailwind CSS con un build step locale, e due file di JavaScript vanilla.

## Che cosa intendo per Spec-Driven

"Spec-driven" con un agente AI non vuol dire scrivere un prompt lungo. Vuol dire costruire due artefatti che l'agente possa leggere ad ogni turno, e che restino veri anche quando la conversazione viene compattata e l'agente perde la memoria di quello che si era detto mezz'ora prima.

Il flusso è stato questo:

```
1. SPECS.md     ← il "cosa", con criteri di accettazione
2. BACKLOG      ← 21 task generati dalle specs, uno per file .md
3. ESECUZIONE   ← task in sequenza, un commit atomico per ognuno
4. CONTENT SYNC ← aggiornamenti da content.md propagati all'HTML
```

`SPECS.md` ha definito la struttura delle pagine, i requisiti di design (minimal, WCAG AA, dark/light), quelli di SEO e performance, e i requisiti legali — GDPR e linee guida del Garante italiano, che sul cookie banner sono più severe della prassi comune.

Il backlog è la parte che sottovaluterei se dovessi rifarlo in fretta, ed è invece quella che ha pagato di più. Ogni task è un file markdown con area, dipendenze, descrizione e una checklist di criteri di accettazione. L'agente non deve dedurre quando ha finito: glielo dice la checklist.

### Un contenuto, una fonte di verità

Il secondo artefatto è `content.md`: tutti i testi del sito — bio, esperienze, portfolio, competenze — in un unico file strutturato, generato consolidando il vecchio sito e il CV esistente. Da lì in poi l'HTML non si tocca più a mano:

- nuovo progetto nel portfolio → modifico la sezione Portfolio in `content.md` e chiedo di aggiornare le card in `index.html`;
- nuova esperienza o competenza → modifico la sezione corrispondente e chiedo di propagarla in `cv.html` *e* nella preview del CV in homepage;
- bio o hero → stessa cosa, sulla sezione About.

Il vantaggio non è la velocità: è che il contenuto resta separato dalla presentazione, e un aggiornamento di testo non diventa mai un rischio di regressione sul layout.

## Gli strumenti

| Strumento | Ruolo |
|---|---|
| GitHub Copilot CLI | Agente principale: esecuzione task, refactoring, comandi di shell |
| Claude Sonnet 4.6 | Modello sottostante all'agente |
| Visual Studio Code | Editor, preview HTML, gestione file |
| Node.js / npm | Solo per il build di Tailwind (`npm run build`) |
| Git | Un commit atomico per task |

Node serve esclusivamente in fase di build: il CSS compilato è un file statico, e quello che finisce sull'hosting non ha nessuna dipendenza da installare.

## I 21 task, in quattro ondate

1. **Setup** (task 01–03): struttura cartelle, `package.json`, configurazione Tailwind con palette brand custom e `darkMode: 'class'`, raccolta asset.
2. **Layout e homepage** (04–11): skeleton semantico, navbar sticky con hamburger, hero, about, social, portfolio, preview CV, contatti.
3. **CV e tema** (12–14): `cv.html` con sette esperienze in ordine cronologico inverso, ottimizzazione per la stampa con `@media print`, e il toggle dark/light.
4. **SEO, performance, accessibilità, legale** (15–21): meta tag e Open Graph, structured data JSON-LD, sitemap e `robots.txt`, Core Web Vitals, ARIA e contrasto WCAG AA, cookie banner GDPR con Google Consent Mode v2.

Sul tema vale la pena di spendere una riga tecnica. Il toggle è una IIFE in `<head>` che legge `localStorage` e applica la classe `dark` all'elemento `<html>` *prima* del primo paint. Senza quella precauzione si vede il classico lampo bianco a ogni caricamento, e nessuna quantità di CSS lo risolve dopo.

### Il cookie banner è stato il task più lungo

230 righe di JavaScript, zero dipendenze, e la maggior parte del tempo spesa non sul codice ma sui requisiti: tre pulsanti con parità visiva (*Accetta tutti* / *Rifiuta tutti* / *Personalizza*), una ✕ in alto a destra che equivale al rifiuto — richiesta esplicita del Garante — e Google Analytics iniettato dinamicamente **solo** dopo consenso, mai in pre-caricamento.

I default di Consent Mode v2, presenti nell'`<head>` di ogni pagina:

```
analytics_storage:     denied
ad_storage:            denied
ad_user_data:          denied
ad_personalization:    denied
functionality_storage: granted
security_storage:      granted
```

## I numeri, per quanto valgono

| Metrica | Valore |
|---|---|
| Tempo totale | ~4h 07min, in due sessioni |
| Task completati | 21 su 21, più la privacy policy |
| Commit git | 24 |
| Righe di codice (stima) | ~2.500 |
| Dipendenze a runtime | 0 |
| Token consumati (stima) | ~1,6 milioni |
| Costo in token (stima) | ~6,30 $ |

Due avvertenze sull'onestà di questi numeri. La prima: delle quattro ore, circa due **non sono deducibili dai commit** — sono la scrittura delle specifiche, la definizione e la revisione dei task, e le iterazioni sui contenuti. Chi misura un progetto AI contando solo il tempo in cui l'agente scrive codice si sta raccontando una favola.

La seconda: il conteggio dei token è una stima. Copilot CLI non mi ha dato un contatore esatto, e l'ho ricostruito dal numero di turni e dalla dimensione media del contesto. Che il contesto fosse vicino al limite me l'ha detto la sessione stessa, compattando automaticamente la cronologia a metà progetto.

> Stima equivalente senza assistenza AI: 3–5 giornate di lavoro. Rapporto stimato: circa 20 a 1 — con l'avvertenza che il moltiplicatore vale per *questo* tipo di progetto: superficie ampia, logica quasi nulla, requisiti scrivibili per intero prima di iniziare.

## Cosa rifarei, cosa no

Le tre cose che hanno fatto la differenza:

- **I criteri di accettazione per ogni task.** Sono il contratto che chiude il task. Senza, l'agente si ferma dove gli sembra ragionevole, e "ragionevole" cambia ad ogni turno.
- **Un commit per task.** Rende ogni passo reversibile da solo, e a fine progetto la cronologia git è la documentazione di cosa è stato fatto e quando.
- **La fonte unica dei contenuti.** Il sito è vivo dopo il rilascio solo se aggiornarlo non richiede di aprire l'HTML.

E quello che non rifarei allo stesso modo:

- **Fidarsi del QA "a occhio".** Il task 20 — Lighthouse e cross-browser — è l'unico che non si automatizza con un agente, ed è l'unico che ho rinviato.
- **Rimandare il deploy a dopo.** La pubblicazione è arrivata molto più tardi e si è portata dietro una giornata intera di diagnosi FTP. Se l'avessi fatta al task 01, con una pagina vuota, l'avrei scoperto quando non costava niente.

## La conclusione, se ce n'è una

Il risultato non è notevole perché è veloce. È notevole perché è **riproducibile**: le specifiche, il backlog e la fonte dei contenuti sono ancora nel repository, e un anno da oggi questo sito si potrà estendere senza ricostruire il contesto nella testa di nessuno — nemmeno nella mia.

Questo articolo, per esempio, è il task 22. Era già nel backlog da marzo.
