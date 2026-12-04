---
slug: memoria-condivisa-agenti-mcp
lang: it
status: pubblicato
date: 2026-11-28
category: AI
tags: [MCP, Homelab, Tailscale, Spec-Driven]
card_tags: [MCP, Homelab]
title: "Una memoria condivisa per i miei agenti: homelab, MemServer e `/reflect`"
title_seo: "Una memoria condivisa per i miei agenti"
description: "Un server MCP di memoria su un portatile del 2012, raggiungibile da ogni macchina via Tailscale Funnel, e una skill che decide cosa ricordare."
card_abstract: "Tre macchine, un telefono e un'unica memoria che vive in casa mia: un server MCP su un portatile del 2012, l'accesso via Tailscale e una skill che decide cosa ricordare."
keywords: "MCP, Model Context Protocol, homelab, Tailscale, SQLite, Claude Code, Spec-Driven"
reading_time: 10
word_count: 1844
og_image: assets/img/og-image.png
abstract: |
  Tre macchine, un telefono e un'unica memoria che vive in casa mia e non su un servizio
  esterno. Come l'ho costruita: un server MCP su un portatile del 2012, l'accesso via
  Tailscale e una skill che decide cosa vale la pena ricordare.
---

In casa ho tre macchine con Claude Code e un telefono con l'app Claude. Fino a qualche mese fa ognuno aveva la sua memoria: quello che spiegavo a un agente sul MacBook, l'agente sul server non lo sapeva, e dal telefono ripartivo ogni volta da zero.

L'obiettivo era semplice da dire: **una sola memoria, che vive su una mia macchina e non su un servizio esterno, raggiungibile via MCP da tutte le macchine della rete e anche dall'app Claude sul telefono.** In questo articolo descrivo come l'ho costruita: un server MCP di memoria su un vecchio portatile riconvertito, l'accesso tramite Tailscale e una skill, `/reflect`, che decide cosa entra in memoria e cosa no.

Il codice della skill è pubblico su GitHub: [tabuto/fact-reflect](https://github.com/tabuto/fact-reflect).

## Tre macchine, tre ruoli

Ogni macchina ha uno scopo preciso, e su tutte gira Claude Code con gli stessi agenti.

| Macchina | Ruolo | Note |
|---|---|---|
| **ASUS PN61** (mini PC) | Postazione d'ufficio e host del modello locale (Ollama) | Linux, collegato via cavo allo switch di casa |
| **HP 650** (portatile del 2012 riconvertito) | Server dei servizi di casa: memoria MCP, file, media, pagine web interne | Ubuntu 24.04, Pentium B980 a 2 core senza AVX, 7,6 GB di RAM, Docker |
| **MacBook Pro** | Sviluppo dei progetti personali | macOS, Homebrew |

La scelta di mettere la memoria sull'HP 650 è di comodo: è sempre acceso, consuma poco e ospita già gli altri servizi. Il prezzo è un hardware modesto, che ha condizionato parecchie scelte successive.

## MemServer: la memoria sull'HP 650

Come base ho scelto [mcp-local-memory](https://github.com/Beledarian/mcp-local-memory), un server MCP open source che salva tutto in un unico file SQLite. Dentro lo stesso file convivono le memorie in testo, un indice full-text (FTS5), i vettori per la ricerca semantica (sqlite-vec) e un piccolo knowledge graph di entità e relazioni. La ricerca è ibrida: parole chiave e similarità semantica insieme.

Per un Pentium senza AVX e con meno di 8 GB di RAM questa architettura è quasi obbligata: niente database separato, niente servizio vettoriale esterno, un container Docker che occupa circa 150 MB di RAM e un file che si copia per fare il backup. In casa lo chiamo **MemServer**.

Il server espone agli agenti strumenti come `remember_fact`, `remember_facts`, `recall` e `reinforce_memory`. Una memoria superata non si cancella: si marca come *outdated* e sparisce dalle ricerche, ma resta nello storico.

### Le modifiche che ho fatto

Ho lavorato su un branch locale, `it-optimization`, perché la mia memoria è quasi tutta in italiano e perché dopo qualche settimana d'uso il database cominciava a sporcarsi.

| Intervento | Problema | Soluzione |
|---|---|---|
| Embedding multilingue | Il modello di default è pensato per l'inglese | `paraphrase-multilingual-MiniLM-L12-v2` quantizzato (q8, 384 dimensioni), più stopword e riconoscimento delle date in italiano |
| MEM-001 Normalizzazione dei tag | Lo stesso concetto finiva sotto tag diversi, insieme a tag inutili | Ogni tag viene riallineato alla grafia più usata nel DB; scartati stopword, numeri, frammenti di frase, tag oltre 3 parole o in blocklist; massimo 5 tag per memoria |
| MEM-002 Deduplica | Agenti diversi salvavano lo stesso fatto più volte | Un testo identico non viene salvato (si uniscono solo i tag); sopra una similarità di 0,95 il salvataggio viene bloccato. Per aggiornare un fatto: *outdated* sul vecchio, poi salvataggio forzato del nuovo |
| MEM-003 Archivista in coda | Volevo aggiungere l'estrazione di entità e relazioni con un LLM; avendo tutto in locale non volevo un'elaborazione remota, ma l'elaborazione in tempo reale su un modello locale, con una macchina poco performante, avrebbe rallentato tutto il processo | `remember_fact` risponde subito e mette la memoria in coda; un worker chiama il modello locale sul PN61 (Ollama, Qwen 3.5 4B quantizzato) in circa un minuto per memoria. Le rielaborazioni di massa girano solo di notte, tra l'1 e le 6 |

Il risultato è una divisione del lavoro tra le macchine: l'HP 650 conserva e cerca, il PN61 fa il lavoro pesante quando nessuno lo usa.

Per guardare dentro il database senza rischi ho aggiunto [Datasette](https://datasette.io/) in sola lettura, raggiungibile solo dalla VPN. Prima di ogni intervento di massa faccio una copia del file SQLite.

## Raggiungere la memoria da ovunque

Le tre macchine e i telefoni sono in una rete privata [Tailscale](https://tailscale.com/), con MagicDNS e certificati HTTPS. Per SSH, Git e le pagine interne questo basta: nulla di tutto ciò è esposto su internet.

Per la memoria non bastava. Un connettore MCP aggiunto su claude.ai non viene chiamato direttamente dal mio telefono o dal mio portatile, ma dai server di Anthropic. Un indirizzo raggiungibile solo dalla VPN, per loro, non esiste. Serviva un endpoint pubblico, e senza aprire porte sul router.

La soluzione è [Tailscale Funnel](https://tailscale.com/kb/1223/funnel): pubblica su internet, in HTTPS, una singola porta di un nodo della rete privata. Sull'HP 650 il Funnel espone solo il MemServer sulla porta 443, protetto da un token obbligatorio. Tutto il resto (file, Datasette, SSH, repository Git) resta raggiungibile solo dalla VPN o dalla LAN.

<!-- figura: SVG inline, da copiare verbatim nella pagina HTML.
     I testi dentro <title>, <desc>, <text> e <figcaption> vanno tradotti. -->
```html
<figure class="my-8">
  <svg viewBox="0 0 680 362" class="w-full h-auto font-sans" role="img"
       aria-labelledby="arch-title arch-desc">
    <title id="arch-title">Architettura dell'accesso alla memoria condivisa</title>
    <desc id="arch-desc">
      I client — Claude Code sulle tre macchine, l'app Claude sul telefono e altri client
      MCP — chiamano un unico connettore MCP configurato nell'account Claude. Il connettore
      raggiunge su internet, in HTTPS sulla porta 443 e con token, il Tailscale Funnel
      attivo sull'HP 650, che inoltra al solo MemServer. Gli altri servizi dell'HP 650 —
      file, Datasette, SSH e Git — restano raggiungibili soltanto dalla rete privata.
    </desc>

    <!-- Fila 1: i client -->
    <g class="fill-gray-50 dark:fill-gray-900 stroke-gray-300 dark:stroke-gray-700">
      <rect x="8"   y="8" width="204" height="58" rx="8" stroke-width="1.5"/>
      <rect x="238" y="8" width="204" height="58" rx="8" stroke-width="1.5"/>
      <rect x="468" y="8" width="204" height="58" rx="8" stroke-width="1.5"/>
    </g>
    <g class="fill-gray-900 dark:fill-gray-100" font-size="13" font-weight="600" text-anchor="middle">
      <text x="110" y="30">Claude Code</text>
      <text x="340" y="30">App Claude</text>
      <text x="570" y="30">Altri client MCP</text>
    </g>
    <g class="fill-gray-500 dark:fill-gray-400" font-size="11" text-anchor="middle">
      <text x="110" y="48">PN61 · HP 650 · MacBook</text>
      <text x="340" y="48">telefono, anche in remoto</text>
      <text x="570" y="48">stesso URL</text>
    </g>

    <!-- Frecce dai client al connettore -->
    <g class="stroke-gray-400 dark:stroke-gray-600" stroke-width="1.5" fill="none">
      <path d="M110 66 L110 86 Q110 94 118 94 L332 94" />
      <path d="M340 66 L340 94" />
      <path d="M570 66 L570 86 Q570 94 562 94 L348 94" />
    </g>
    <polygon points="340,106 335,94 345,94" class="fill-gray-400 dark:fill-gray-600"/>

    <!-- Fila 2: il connettore -->
    <rect x="170" y="110" width="340" height="52" rx="8"
          class="fill-brand-50 dark:fill-brand-950 stroke-brand-400 dark:stroke-brand-600" stroke-width="1.5"/>
    <text x="340" y="132" font-size="13" font-weight="600" text-anchor="middle"
          class="fill-brand-800 dark:fill-brand-300">Connettore MCP</text>
    <text x="340" y="150" font-size="11" text-anchor="middle"
          class="fill-brand-700 dark:fill-brand-400">configurato una volta sola nell'account Claude</text>

    <!-- Freccia verso il Funnel, con etichetta -->
    <path d="M340 162 L340 206" class="stroke-gray-400 dark:stroke-gray-600" stroke-width="1.5" fill="none"/>
    <polygon points="340,218 335,206 345,206" class="fill-gray-400 dark:fill-gray-600"/>
    <text x="352" y="188" font-size="11" class="fill-gray-500 dark:fill-gray-400">
      internet · HTTPS :443 · token
    </text>

    <!-- Fila 3: l'HP 650, rete privata -->
    <rect x="8" y="222" width="664" height="132" rx="10"
          class="fill-transparent stroke-gray-300 dark:stroke-gray-700"
          stroke-width="1.5" stroke-dasharray="6 4"/>
    <text x="24" y="243" font-size="11" font-weight="600"
          class="fill-gray-500 dark:fill-gray-400">HP 650 · rete privata Tailscale</text>

    <rect x="170" y="254" width="150" height="48" rx="8"
          class="fill-gray-50 dark:fill-gray-900 stroke-gray-300 dark:stroke-gray-700" stroke-width="1.5"/>
    <text x="245" y="274" font-size="12" font-weight="600" text-anchor="middle"
          class="fill-gray-900 dark:fill-gray-100">Tailscale Funnel</text>
    <text x="245" y="290" font-size="10.5" text-anchor="middle"
          class="fill-gray-500 dark:fill-gray-400">una sola porta</text>

    <path d="M320 278 L352 278" class="stroke-gray-400 dark:stroke-gray-600" stroke-width="1.5" fill="none"/>
    <polygon points="364,278 352,273 352,283" class="fill-gray-400 dark:fill-gray-600"/>

    <rect x="364" y="254" width="150" height="48" rx="8"
          class="fill-brand-50 dark:fill-brand-950 stroke-brand-400 dark:stroke-brand-600" stroke-width="1.5"/>
    <text x="439" y="274" font-size="12" font-weight="600" text-anchor="middle"
          class="fill-brand-800 dark:fill-brand-300">MemServer</text>
    <text x="439" y="290" font-size="10.5" text-anchor="middle"
          class="fill-brand-700 dark:fill-brand-400">SQLite · FTS5 · vettori</text>

    <text x="340" y="330" font-size="11" text-anchor="middle"
          class="fill-gray-500 dark:fill-gray-400">
      file · Datasette · SSH · Git — fuori dal Funnel, solo VPN o LAN
    </text>
  </svg>
  <figcaption class="mt-3 text-sm text-gray-500 dark:text-gray-400">
    Tutti i client passano dallo stesso connettore; il Funnel apre su internet solo la
    porta del MemServer, il resto resta dentro la VPN.
  </figcaption>
</figure>
```

Il vantaggio pratico è che configuro il connettore **una volta sola**, nell'account Claude. Da quel momento la stessa memoria è disponibile:

- in Claude Code su PN61, HP 650 e MacBook, come strumenti `mcp-memory`;
- nell'app Claude sul telefono, in chat o nelle sessioni remote con cui controllo gli agenti;
- anche in altri client MCP, che usano lo stesso URL.

Un dettaglio che mi ha fatto perdere tempo: claude.ai si collega correttamente solo sulla porta 443, non sulle altre porte che il Funnel supporta.

## `/reflect`: decidere cosa ricordare

Avere una memoria condivisa crea subito un secondo problema: chi decide cosa ci finisce dentro. Se ogni agente salva quello che ritiene utile, in poche settimane la memoria si riempie di doppioni, di fatti dedotti e mai confermati, di dettagli che tra un mese non serviranno a nessuno.

Per questo ho scritto **fact-reflect**, un plugin per Claude ispirato a [claude-reflect](https://github.com/BayramAnnakov/claude-reflect). L'idea è mettere una coda tra la conversazione e la memoria a lungo termine: i fatti vengono prima proposti, poi sono io ad approvarli. Il plugin contiene il comando `/reflect`, il comando `/fact-queue` per gestire la coda e una skill, `fact-capture`, con i criteri di estrazione.

### Come funziona

1. **Estrazione.** `/reflect` rilegge la conversazione corrente e ne ricava i fatti candidati: preferenze, progetti, decisioni, persone, convenzioni, correzioni. Prende solo ciò che ho detto o confermato io; le risposte dell'agente sono contesto, non fonte. Con `--history 7` include anche le sessioni Claude Code degli ultimi sette giorni.
2. **Controllo.** Ogni candidato viene cercato nel MemServer con `recall`. I doppioni vengono scartati; un fatto che contraddice quello salvato viene marcato come *update*, con il riferimento al vecchio.
3. **Coda.** I candidati finiscono in coda insieme a quelli ancora in sospeso dalle sessioni precedenti.
4. **Revisione.** Vedo una tabella numerata con fatto, categoria, destinazione proposta, etichetta (*new*, *dup*, *update*) e confidenza, e rispondo in una riga.
5. **Applicazione.** Solo i fatti approvati vengono scritti, con una sola chiamata `remember_facts` per destinazione. Per gli *update* il fatto vecchio viene marcato come *outdated*.

La risposta alla revisione ha una sintassi compatta:

```
all              applica tutto alla destinazione proposta
1,3              applica solo i fatti 1 e 3, gli altri restano in coda
2>copilot        manda il fatto 2 a un'altra destinazione
4="testo nuovo"  correggi il fatto 4 e applicalo
-6               scarta il fatto 6
x7               elimina il fatto 7 dalla coda
none             non cambiare nulla
```

### Le destinazioni

Il MemServer è la destinazione predefinita, ma non l'unica. Alcune cose che imparo in una conversazione sono regole per gli agenti, e il loro posto è nei file di istruzioni del progetto.

| Destinazione | Dove scrive | Usata per |
|---|---|---|
| `memserver` | Server MCP, con `remember_facts` | Preferenze, progetti, decisioni, persone, fatti |
| `claude-global` | `~/.claude/CLAUDE.md` | Correzioni al comportamento dell'agente |
| `claude-project` | `./CLAUDE.md` del repository | Convenzioni di un progetto |
| `agents` | `./AGENTS.md` | Agenti di altri strumenti (Codex, Cursor, …) |
| `copilot` | `.github/copilot-instructions.md` | GitHub Copilot |

Nei file il plugin scrive solo dentro un blocco delimitato da `<!-- fact-reflect:start -->` e `<!-- fact-reflect:end -->`: il resto del file non viene toccato. L'instradamento per categoria e le destinazioni si configurano in `~/.fact-reflect/config.json`.

### Dove vive la coda

Con Claude Code la coda è un file JSONL locale. Da claude.ai o dal telefono non c'è una shell persistente, quindi la coda può vivere sul MemServer stesso, come task. In questo modo posso accodare un fatto dal telefono e approvarlo più tardi dal MacBook.

Due scelte sono deliberate. Non ci sono hook: nulla viene analizzato in background, tutto parte solo quando lancio `/reflect`. E l'estrazione scarta segreti, password, token, numeri di documenti e dati personali sensibili, salvo richiesta esplicita.

### Installazione

```bash
claude plugin marketplace add tabuto/fact-reflect
claude plugin install fact-reflect@tabuto-plugins
```

Requisiti: Python 3.8 o successivo (solo libreria standard) e, per la destinazione `memserver`, un server MCP di memoria con strumenti equivalenti a `remember_facts` e `recall`.

## Come ci ho lavorato: spec prima, codice dopo

Quasi tutto il codice l'hanno scritto gli agenti. Il mio lavoro è stato definire cosa costruire e verificare il risultato, con lo stesso metodo spec-driven che uso in ufficio.

I lavori più grossi sul MemServer sono nati come task con un identificativo — MEM-001 normalizzazione dei tag, MEM-002 deduplica, MEM-003 archivista asincrono — con obiettivo, piano, criteri di accettazione e definition of done scritti prima del codice. Le specifiche sono rimaste nel mio backlog locale, e nel repository ne restano solo i riferimenti nei messaggi di commit. L'agente implementa a partire dalla specifica; il task si chiude solo dopo i test e una verifica su dati reali, con un backup del database fatto prima.

Lo stesso metodo l'ho usato per restituire qualcosa al progetto originale, e in quel caso la traccia è pubblica: due modifiche nate lavorando su una memoria scritta in italiano sono state accettate upstream — il match esatto dei nomi delle entità, con la rinomina che non rompe più i vincoli di chiave esterna ([PR #11](https://github.com/Beledarian/mcp-local-memory/pull/11)), e il modello di embedding configurabile, con rilevamento del modello sbagliato e re-embedding del database esistente ([PR #13](https://github.com/Beledarian/mcp-local-memory/pull/13)): è quest'ultimo a rendere decente la ricerca semantica in una lingua diversa dall'inglese. Il resto vive nel fork, [tabuto/mcp-local-memory](https://github.com/tabuto/mcp-local-memory).

## Limiti e prossimi passi

Il sistema funziona ogni giorno, ma ha limiti che conosco.

L'HP 650 è un punto singolo di guasto: se si spegne, tutti gli agenti perdono la memoria insieme. L'autenticazione è un token statico, che va custodito con cura; un flusso OAuth sarebbe più robusto. L'archivista su un modello da 4 miliardi di parametri è lento e a volte impreciso nell'estrarre le relazioni, e per questo lavora in coda e di notte.

La lezione principale riguarda il controllo. La memoria condivisa diventa utile solo quando qualcuno ne cura il contenuto, e quel qualcuno devo essere io: `/reflect` serve a rendere questa cura veloce, non a eliminarla.

I prossimi passi sono due: aggiungere il calendario al contesto degli agenti, come MCP separato o dentro il MemServer, e portare upstream anche la messa a punto specifica per l'italiano — stop word, filtro sulle entità e parsing delle date nelle query — l'unica parte che per ora vive solo nel mio fork.
