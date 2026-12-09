---
slug: simple-calibre-mcp-mappa-letture
lang: en
status: pubblicato
date: 2026-12-09
category: AI
tags: [MCP, Calibre, Homelab, Claude]
card_tags: [MCP, Calibre]
title: "A reading map that knows what's on my shelves: `simple-calibre-mcp`"
title_seo: "My reading map and Calibre with simple-calibre-mcp"
description: "A Claude project for my reading map, memory on MemServer, and simple-calibre-mcp, an MCP server that brings Calibre metadata into reading suggestions."
card_abstract: "My reading map lives in a Claude project and on MemServer. With simple-calibre-mcp, an MCP server over Calibre metadata, suggestions start from the books I already own."
keywords: "MCP, Model Context Protocol, Calibre, SQLite, FTS5, Claude, homelab, reading"
reading_time: 9
word_count: 1790
og_image: assets/img/og-image.png
abstract: |
  For a few months I have kept the map of my reading in a Claude project, with its memory on
  my home MemServer. One piece was missing: knowing which books I already own. So I wrote
  simple-calibre-mcp, an MCP server that reads the metadata of my Calibre library without ever
  opening the books.
---

I read a lot, and for years I have done it in no particular order: Russian classics, weird fiction, popular science, the history of the ancient Near East, mythology. A few months ago I decided to bring some order to it, and instead of a spreadsheet I opened a project in Claude.

In this article I describe how that project works, how it relies on the MemServer I wrote about in [a previous article](/post/en/memoria-condivisa-agenti-mcp.html), and how I connected it to my Calibre library with **simple-calibre-mcp**, a small MCP server I wrote for the purpose. The code is public on GitHub: [tabuto/simple-calibre-mcp](https://github.com/tabuto/simple-calibre-mcp).

## The «Letture» Claude project

On claude.ai a project is a container of conversations that share documents and instructions. Mine is called *Letture* ("Readings") and has a precise purpose: to keep the map of what I have read and a reasoned list of what I might read next.

The map is organized by **threads**, that is, thematic areas: Russian fiction, the fantastic and weird fiction, dystopian fiction, ancient mythology and epic, popular science, fantastic and allegorical fiction in the vein of Calvino and Borges, and so on, about twenty in all. Each book has a title, an author, a thread, a status («in mappa» if I have read it, «proposta» if it is a suggestion still to read) and, since November, a **rating from 1 to 5**. The rating is not there to build rankings: it helps Claude understand which suggestions make sense for me.

Day-to-day use is a conversation. I write «I read Zamyatin's *Noi* (*We*) and Leskov's *Il viaggiatore incantato* (*The Enchanted Wanderer*)» and Claude updates the map; I add «*We* 2, Leskov 3» and it records the ratings. I ask «I was leaning towards *The Magic Mountain*, what do you suggest?» and get suggestions that take into account my strongest threads, my high ratings and the obvious gaps.

## Where the map lives

The map exists in three places, each with a different role.

| Where | What it holds | What it is for |
|---|---|---|
| **Project documents** | The map and the suggestions in Markdown, by thread | Immediate context for every conversation in the project |
| **Google Sheet «Mappa letture»** | A *Titoli* sheet (title, author, thread, status, notes, rating) and a *Filoni* sheet with computed counts | The source of truth, readable and editable even without Claude |
| **MemServer** | One fact per thread, plus one fact for each added book and each rating | Shared memory: the map is available outside the project too, in Claude Code or from my phone |

When I add a book, Claude updates all three. The Drive sheet is read through the Google Drive connector; to write it, since the connector cannot edit cells, Claude uses the browser through the Claude in Chrome extension, or a small Apps Script endpoint I published to add a book with title, author, thread, status and notes. On the MemServer it writes with `remember_fact`, with tags such as `letture`, `mappa-letture` and the author's name.

The MemServer is what makes the map portable. If in a Claude Code session I ask «what rating did I give Leskov?», the answer comes from there, without opening the project.

## The missing piece: what I already own

The map knows what I have read, but not what I own. Claude's suggestions were good, but theoretical: it would suggest a book without knowing it was already in my library, or recommend an author of whom I had three titles I had never opened.

And there was a subtler problem. Right while I was asking for suggestions, Claude recommended Meyrink's *The Golem* as a «safe choice», because I had read three other books by Meyrink. I had read *The Golem*: it was simply missing from the map. A map compiled from memory has holes, and without a comparison against the books I actually have there is no way to find them.

My ebooks live in [Calibre](https://calibre-ebook.com/), on the HP 650, the 2012 laptop that serves as my home server. I wanted Claude to be able to query that library.

## Why a new server

Before writing any code I looked at the existing MCP servers for Calibre. There are several, but none met the constraint I cared about most: **do not index the content of the books.** Some build a vector index of the texts for semantic search, others rely on Calibre's full-text search, which requires indexing every book. On a 2012 Pentium, and for my purpose, that is wasted work: to reason about suggestions, title, author, series, tags and publisher are enough.

There was also a practical problem: some titles in my library have broken encoding, with sequences like `PerchÃ©` instead of `Perché`. An exact search never finds them.

## How `simple-calibre-mcp` works

Calibre keeps all metadata in a single SQLite database, `metadata.db`. It is the only file simple-calibre-mcp reads, and it opens it read-only: it cannot modify the library even by mistake, and it never opens the book files.

1. **Separate index.** At startup the server reads the metadata and builds a small SQLite FTS5 index in a separate file of a few MB. The indexed columns are chosen in the `.env` file: by default title, authors, series, tags and publisher.
2. **Text repair.** Before indexing, every field goes through [ftfy](https://github.com/rspeer/python-ftfy), which repairs mojibake and HTML entities, and through a normalization that strips accents and case. The original title is kept, and a tool lists the malformed ones to fix in Calibre.
3. **Interval-based updates.** My library rarely changes, so the server does not check it on every request. Two `.env` variables drive the check: `CALIBRE_MCP_CHECK_TTL_MS` is the minimum interval between two checks (24 hours by default), and `CALIBRE_MCP_LAST_CHECK_MS` is the time of the last one, which the server writes back to `.env` at every check so it survives restarts. Until the interval has passed, `metadata.db` is not even looked at. After adding books in Calibre, the `refresh_index` tool forces the check right away. If the library has changed, the index is rebuilt in a temporary file and swapped in atomically.
4. **Three-level search.** First by whole words and prefixes, ranked by relevance with bm25; then by substrings, with a second trigram index; finally, only if nothing was found, by title similarity.

The last point is what makes the difference with imperfect titles:

| Search | Level | Finds |
|---|---|---|
| `perche leggere` | words | *Perché leggere i classici*, even though the database says `PerchÃ©` |
| `incant` | words (prefix) | *Il viaggiatore incantato* |
| `aggiatore` | substring | *Il viaggiatore incantato* |
| `montana incantata` | similar | *La montagna incantata*, despite the typo |

The server exposes six tools to agents:

| Tool | What it does |
|---|---|
| `search_books` | Search the metadata, optionally restricted to some columns (authors only, titles only…) |
| `get_book` | All the metadata of a book, description included |
| `recent_books` | The books most recently added to the library |
| `malformed_titles` | Titles with broken encoding and their repaired version |
| `index_status` | Index status: indexed columns, build time and last check |
| `refresh_index` | Checks the library now, ignoring the interval, and rebuilds the index if it changed |

The configuration lives in a `.env` file, kept out of the repository:

```
CALIBRE_MCP_DB_PATH="/path/Calibre Library/metadata.db"
CALIBRE_MCP_FIELDS=title,authors,series,tags,publisher
CALIBRE_MCP_CHECK_TTL_MS=86400000
CALIBRE_MCP_PORT=8766
```

The server speaks MCP over streamable HTTP and rejects requests with an unknown `Host` header, as protection against DNS rebinding. The code is a single Python file with three dependencies: the MCP SDK, ftfy and python-dotenv.

## Map and library together

With simple-calibre-mcp connected, Claude has three sources in the same conversation: the MemServer and the sheet say what I have read, in which thread and with what rating; simple-calibre-mcp says what I own. Crossing them changes the nature of the suggestions: no longer «what you could read», but «what is worth reading among the books you already have». Some examples of use.

**Suggestions already on the shelf.** For every title with status «proposta», Claude searches Calibre and tells me which ones I own. Typical question: *which of my suggestions can I start tonight?*

**Going deeper into the authors I love.** From the map it takes the authors I rated 5, such as Kafka, Buzzati, Bulgakov, Melville and Conrad, and searches Calibre, among authors only, for their works that are not marked as read. Typical question: *what do I have by Buzzati besides The Tartar Steppe?*

**Recovering forgotten reads.** This is the *Golem* case: Claude compares the library with the map and asks me, thread by thread, «have you read this one?». The confirmed ones go into the sheet and the MemServer; the others become suggestions already at hand.

**Sorting new purchases.** `recent_books` shows what I added recently; Claude assigns each book to a thread and tells me which one connects best with my highly rated reads and which one fills a gap.

**Filling the gaps.** The map has obvious gaps: few women authors, little Latin American fiction beyond Borges, no French existentialists, little twentieth-century Italian fiction. Claude searches Calibre for authors from those areas and tells me which gaps I can fill right away, without buying anything.

**Following series.** simple-calibre-mcp knows series and volume numbers, so Claude points out the next volume of a series I have started.

In all these cases the reasoning stays with Claude and the decision stays with me. simple-calibre-mcp does one thing only: answer the question «do I have this book?» quickly and precisely.

## Limits

Owning a book does not mean having read it. The map remains the source of truth for what I have read, Calibre for what I own, and I always confirm the reading status myself.

The titles in the map are in Italian and sometimes abbreviated, while in Calibre they may appear in another form or with broken characters. The tolerant search covers most cases, but not all of them: that is why it pays to clean up first the titles that `malformed_titles` reports.

Finally, to compare the whole map with the library, Claude currently searches title by title. It works, but a tool that takes a list of titles and returns all the matches in a single call would make the comparison much faster.

## Next steps

For now simple-calibre-mcp is not exposed outside my home network. There are two next steps, and they follow the path already taken for the MemServer.

**Authentication.** The server has no authentication: it only exposes metadata, read-only, but before opening it to the outside I want to protect it, with a token or a proper login.

**Exposure through Tailscale Funnel.** An MCP connector on claude.ai is called by Anthropic's servers, not by my phone: to them, an address reachable only from the VPN does not exist. As with the MemServer, Funnel will publish over HTTPS only the simple-calibre-mcp port, so the library will be available directly in the *Letture* project on claude.ai, next to the map and the memory.
