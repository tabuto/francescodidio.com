---
slug: simple-calibre-mcp-mappa-letture
lang: it
status: pubblicato
date: 2026-12-09
category: AI
tags: [MCP, Calibre, Homelab, Claude]
card_tags: [MCP, Calibre]
title: "Una mappa delle letture che sa cosa ho in libreria: `simple-calibre-mcp`"
title_seo: "Mappa delle letture e Calibre con simple-calibre-mcp"
description: "Un progetto Claude per la mappa delle mie letture, la memoria su MemServer e simple-calibre-mcp, un server MCP che porta i metadati di Calibre nelle proposte."
card_abstract: "La mappa delle mie letture vive in un progetto Claude e sul MemServer. Con simple-calibre-mcp, un server MCP sui metadati di Calibre, le proposte partono dai libri che ho già."
keywords: "MCP, Model Context Protocol, Calibre, SQLite, FTS5, Claude, homelab, letture"
reading_time: 9
word_count: 1729
og_image: assets/img/og-image.png
abstract: |
  Da qualche mese tengo la mappa delle mie letture in un progetto Claude, con la memoria sul
  MemServer di casa. Le mancava un pezzo: sapere quali libri possiedo già. Così ho scritto
  simple-calibre-mcp, un server MCP che legge i metadati della mia biblioteca Calibre senza mai aprire
  i libri.
---

Leggo molto, e da anni in modo disordinato: classici russi, weird fiction, divulgazione scientifica, storia del Vicino Oriente antico, mitologia. Qualche mese fa ho deciso di mettere ordine, e invece di un foglio di calcolo ho aperto un progetto su Claude.

In questo articolo racconto come è fatto quel progetto, come si appoggia al MemServer di cui ho scritto in [un articolo precedente](memoria-condivisa-agenti-mcp.html) e come l'ho collegato alla mia biblioteca Calibre con **simple-calibre-mcp**, un piccolo server MCP che ho scritto apposta. Il codice è pubblico su GitHub: [tabuto/simple-calibre-mcp](https://github.com/tabuto/simple-calibre-mcp).

## Il progetto Claude «Letture»

Su claude.ai un progetto è un contenitore di conversazioni che condividono documenti e istruzioni. Il mio si chiama *Letture* e ha uno scopo preciso: tenere la mappa di quello che ho letto e una lista ragionata di quello che potrei leggere.

La mappa è organizzata per **filoni**, cioè aree tematiche: narrativa russa, fantastico e weird fiction, narrativa distopica, mitologia ed epica antica, divulgazione scientifica, narrativa fantastica e allegorica nel solco di Calvino e Borges, e così via, una ventina in tutto. Ogni libro ha un titolo, un autore, un filone, uno stato («in mappa» se l'ho letto, «proposta» se è un consiglio ancora da leggere) e, da novembre, un **voto da 1 a 5**. Il voto non serve a fare classifiche: serve a Claude per capire quali proposte hanno senso per me.

L'uso quotidiano è una conversazione. Scrivo «ho letto *Noi* di Zamjatin e *Il viaggiatore incantato* di Leskov» e Claude aggiorna la mappa; aggiungo «*Noi* 2, Leskov 3» e registra i voti. Chiedo «ero orientato verso *La montagna incantata*, cosa mi suggerisci?» e ricevo proposte che tengono conto dei filoni più forti, dei voti alti e dei buchi evidenti.

## Dove vive la mappa

La mappa esiste in tre posti, ognuno con un ruolo diverso.

| Dove | Cosa contiene | A cosa serve |
|---|---|---|
| **Documenti del progetto** | La mappa e le proposte in Markdown, per filone | Contesto immediato per ogni conversazione del progetto |
| **Foglio Google «Mappa letture»** | Un foglio *Titoli* (titolo, autore, filone, stato, note, voto) e un foglio *Filoni* con i conteggi calcolati | La fonte di verità, consultabile e modificabile anche senza Claude |
| **MemServer** | Un fatto per ogni filone, più un fatto per ogni lettura aggiunta e per ogni voto | La memoria condivisa: la mappa è disponibile anche fuori dal progetto, in Claude Code o dal telefono |

Quando aggiungo una lettura, Claude aggiorna tutti e tre. Il foglio Drive viene letto con il connettore Google Drive; per scriverlo, visto che il connettore non modifica le celle, Claude usa il browser con l'estensione Claude in Chrome, oppure un piccolo endpoint Apps Script che ho pubblicato per aggiungere un libro con titolo, autore, filone, stato e note. Sul MemServer scrive con `remember_fact`, con tag come `letture`, `mappa-letture` e il nome dell'autore.

Il MemServer è il pezzo che rende la mappa portabile. Se in una sessione di Claude Code chiedo «che voto ho dato a Leskov?», la risposta arriva da lì, senza aprire il progetto.

## Il pezzo mancante: cosa ho già in casa

La mappa sa cosa ho letto, ma non sa cosa possiedo. Le proposte di Claude erano buone, ma teoriche: mi suggeriva un libro senza sapere che stava già nella mia biblioteca, o mi proponeva un autore di cui avevo tre titoli mai aperti.

E c'era un problema più sottile. Proprio mentre chiedevo consigli, Claude mi ha proposto *Il Golem* di Meyrink come «scelta sicura», perché di Meyrink avevo letto altri tre libri. Il Golem l'avevo letto: mancava solo dalla mappa. Una mappa compilata a memoria ha dei buchi, e senza un confronto con i libri che ho davvero non c'è modo di trovarli.

I miei ebook stanno in [Calibre](https://calibre-ebook.com/), sull'HP 650, il portatile del 2012 che fa da server di casa. Volevo che Claude potesse interrogare quella biblioteca.

## Perché un server nuovo

Prima di scrivere codice ho guardato i server MCP per Calibre che già esistono. Ce ne sono diversi, ma nessuno rispettava il vincolo che mi interessava di più: **non indicizzare il contenuto dei libri.** Alcuni costruiscono un indice vettoriale dei testi per la ricerca semantica, altri si appoggiano alla ricerca full-text di Calibre, che richiede di indicizzare ogni libro. Su un Pentium del 2012 e per lo scopo che avevo è lavoro inutile: per ragionare sulle proposte bastano titolo, autore, serie, tag ed editore.

C'era poi un problema pratico: alcuni titoli nella mia biblioteca hanno un encoding rovinato, con sequenze come `PerchÃ©` al posto di `Perché`. Una ricerca esatta non li trova mai.

## Come funziona `simple-calibre-mcp`

Calibre tiene tutti i metadati in un unico database SQLite, `metadata.db`. È l'unico file che simple-calibre-mcp legge, e lo apre in sola lettura: non può modificare la biblioteca nemmeno per errore, e non apre mai i file dei libri.

1. **Indice separato.** All'avvio il server legge i metadati e costruisce un piccolo indice SQLite FTS5 in un file a parte, di pochi MB. Le colonne indicizzate si scelgono nel file `.env`: per default titolo, autori, serie, tag ed editore.
2. **Riparazione dei testi.** Prima di indicizzare, ogni campo passa da [ftfy](https://github.com/rspeer/python-ftfy), che ripara il mojibake e le entità HTML, e da una normalizzazione che toglie accenti e maiuscole. Il titolo originale resta conservato, e un tool elenca quelli malformati da correggere in Calibre.
3. **Aggiornamento a intervalli.** La mia biblioteca cambia di rado, quindi il server non la controlla a ogni richiesta. Due variabili del `.env` governano il controllo: `CALIBRE_MCP_CHECK_TTL_MS` è l'intervallo minimo tra due controlli (di default 24 ore), `CALIBRE_MCP_LAST_CHECK_MS` è l'istante dell'ultimo, che il server riscrive nel `.env` a ogni controllo, così sopravvive ai riavvii. Finché l'intervallo non è trascorso, `metadata.db` non viene nemmeno guardato. Dopo aver aggiunto libri in Calibre, il tool `refresh_index` forza subito il controllo. Se la biblioteca è cambiata, l'indice viene ricostruito in un file temporaneo e sostituito in modo atomico.
4. **Ricerca a tre livelli.** Prima per parole intere e prefissi, ordinate per rilevanza con bm25; poi per sottostringhe, con un secondo indice a trigrammi; infine, solo se non ha trovato nulla, per somiglianza sui titoli.

L'ultimo punto è quello che fa la differenza con i titoli imperfetti:

| Ricerca | Livello | Trova |
|---|---|---|
| `perche leggere` | parole | *Perché leggere i classici*, anche se nel database c'è scritto `PerchÃ©` |
| `incant` | parole (prefisso) | *Il viaggiatore incantato* |
| `aggiatore` | sottostringa | *Il viaggiatore incantato* |
| `montana incantata` | somiglianza | *La montagna incantata*, nonostante il refuso |

Agli agenti il server espone sei strumenti:

| Strumento | Cosa fa |
|---|---|
| `search_books` | Ricerca nei metadati, eventualmente limitata ad alcune colonne (solo autori, solo titoli…) |
| `get_book` | Tutti i metadati di un libro, descrizione inclusa |
| `recent_books` | Gli ultimi libri aggiunti alla biblioteca |
| `malformed_titles` | I titoli con encoding rotto e la loro versione riparata |
| `index_status` | Stato dell'indice: colonne indicizzate, data di costruzione e ultimo controllo |
| `refresh_index` | Controlla subito la biblioteca, ignorando l'intervallo, e ricostruisce l'indice se è cambiata |

La configurazione sta in un file `.env`, che resta fuori dal repository:

```
CALIBRE_MCP_DB_PATH="/percorso/Calibre Library/metadata.db"
CALIBRE_MCP_FIELDS=title,authors,series,tags,publisher
CALIBRE_MCP_CHECK_TTL_MS=86400000
CALIBRE_MCP_PORT=8766
```

Il server parla MCP in streamable HTTP e rifiuta le richieste con un header `Host` sconosciuto, come protezione contro il DNS rebinding. Il codice è un unico file Python con tre dipendenze: l'SDK MCP, ftfy e python-dotenv.

## Mappa e biblioteca insieme

Con simple-calibre-mcp collegato, nella stessa conversazione Claude ha tre fonti: il MemServer e il foglio dicono cosa ho letto, in quale filone e con che voto; simple-calibre-mcp dice cosa possiedo. Incrociarle cambia la natura delle proposte: non più «cosa potresti leggere», ma «cosa ti conviene leggere tra i libri che hai già». Alcuni esempi d'uso.

**Proposte già in casa.** Per ogni titolo in stato «proposta» Claude cerca in Calibre e mi dice quali possiedo. Domanda tipo: *quali delle mie proposte posso iniziare stasera?*

**Approfondire gli autori che amo.** Dalla mappa prende gli autori a cui ho dato 5, come Kafka, Buzzati, Bulgakov, Melville e Conrad, e cerca in Calibre, solo tra gli autori, le loro opere che non risultano lette. Domanda tipo: *cosa ho di Buzzati oltre al Deserto dei Tartari?*

**Recuperare le letture dimenticate.** È il caso del Golem: Claude confronta la biblioteca con la mappa e mi chiede, filone per filone, «questo l'hai letto?». Quelli confermati entrano nel foglio e nel MemServer, gli altri diventano proposte già disponibili.

**Smistare i nuovi acquisti.** `recent_books` mostra cosa ho aggiunto di recente; Claude assegna ogni libro a un filone e mi dice quale si lega meglio alle letture con voto alto e quale invece riempie un buco.

**Colmare le lacune.** La mappa ha buchi evidenti: poche autrici, poca narrativa latinoamericana oltre Borges, niente esistenzialisti francesi, poco Novecento italiano. Claude cerca in Calibre gli autori di quelle aree e mi dice quali lacune posso colmare subito, senza comprare niente.

**Seguire le serie.** simple-calibre-mcp conosce serie e numero di volume, quindi Claude mi segnala il volume successivo di una serie che ho cominciato.

In tutti questi casi il lavoro di ragionamento resta a Claude e la decisione resta a me. simple-calibre-mcp fa una cosa sola: rispondere in fretta e con precisione alla domanda «questo libro ce l'ho?».

## Limiti

Possedere un libro non significa averlo letto. La mappa resta la fonte di verità su cosa ho letto, Calibre su cosa possiedo, e lo stato di lettura lo confermo sempre io.

I titoli nella mappa sono in italiano e a volte abbreviati, mentre in Calibre possono comparire in un'altra forma o con caratteri rovinati. La ricerca tollerante copre buona parte dei casi, ma non tutti: per questo conviene ripulire prima i titoli che `malformed_titles` segnala.

Infine, per confrontare l'intera mappa con la biblioteca oggi Claude fa una ricerca per titolo. Funziona, ma un tool che accetti un elenco di titoli e restituisca tutte le corrispondenze in una sola chiamata renderebbe il confronto molto più rapido.

## Prossimi passi

Per ora simple-calibre-mcp non è esposto fuori dalla rete di casa. I prossimi passi sono due, e seguono la strada già fatta per il MemServer.

**Autenticazione.** Il server non ha autenticazione: espone solo metadati e in sola lettura, ma prima di aprirlo all'esterno voglio proteggerlo, con un token o con un vero login.

**Esposizione con Tailscale Funnel.** Un connettore MCP su claude.ai viene chiamato dai server di Anthropic, non dal mio telefono: un indirizzo raggiungibile solo dalla VPN, per loro, non esiste. Come per il MemServer, il Funnel pubblicherà in HTTPS la sola porta di simple-calibre-mcp, così la biblioteca sarà disponibile direttamente nel progetto *Letture* su claude.ai, accanto alla mappa e alla memoria.
