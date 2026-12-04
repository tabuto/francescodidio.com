---
slug: memoria-condivisa-agenti-mcp
lang: en
status: pubblicato
date: 2026-11-28
category: AI
tags: [MCP, Homelab, Tailscale, Spec-Driven]
card_tags: [MCP, Homelab]
title: "A shared memory for my agents: homelab, MemServer and `/reflect`"
title_seo: "A shared memory for my AI agents"
description: "An MCP memory server on a 2012 laptop, reachable from every machine through Tailscale Funnel, and a skill that decides what gets remembered."
card_abstract: "Three machines, a phone and a single memory that lives in my house: an MCP server on a 2012 laptop, access over Tailscale and a skill that decides what to remember."
keywords: "MCP, Model Context Protocol, homelab, Tailscale, SQLite, Claude Code, Spec-Driven"
reading_time: 10
word_count: 1936
og_image: assets/img/og-image.png
abstract: |
  Three machines, a phone and a single memory that lives in my house rather than on an
  outside service. How I built it: an MCP server on a 2012 laptop, access over Tailscale
  and a skill that decides what is worth remembering.
---

At home I have three machines running Claude Code and a phone with the Claude app. Until a few months ago each of them had its own memory: what I explained to an agent on the MacBook, the agent on the server knew nothing about, and from the phone I started over from scratch every time.

The goal was easy to state: **a single memory, living on a machine of mine and not on an outside service, reachable over MCP from every machine on the network and from the Claude app on my phone as well.** This article describes how I built it: an MCP memory server on an old repurposed laptop, access through Tailscale, and a skill, `/reflect`, that decides what goes into memory and what does not.

The code of the skill is public on GitHub: [tabuto/fact-reflect](https://github.com/tabuto/fact-reflect).

## Three machines, three roles

Each machine has a precise purpose, and all of them run Claude Code with the same agents.

| Machine | Role | Notes |
|---|---|---|
| **ASUS PN61** (mini PC) | Office workstation and host of the local model (Ollama) | Linux, wired to the home switch |
| **HP 650** (repurposed 2012 laptop) | Server for the home services: MCP memory, files, media, internal web pages | Ubuntu 24.04, dual-core Pentium B980 without AVX, 7.6 GB of RAM, Docker |
| **MacBook Pro** | Development of personal projects | macOS, Homebrew |

Putting the memory on the HP 650 was a matter of convenience: it is always on, it draws little power and it already hosts the other services. The price is modest hardware, and that constrained quite a few later decisions.

## MemServer: the memory on the HP 650

As a base I picked [mcp-local-memory](https://github.com/Beledarian/mcp-local-memory), an open source MCP server that stores everything in a single SQLite file. Inside that one file live the memories as text, a full-text index (FTS5), the vectors for semantic search (sqlite-vec) and a small knowledge graph of entities and relations. Search is hybrid: keywords and semantic similarity together.

For a Pentium with no AVX and less than 8 GB of RAM this architecture is almost mandatory: no separate database, no external vector service, one Docker container taking about 150 MB of RAM and one file you copy to make a backup. At home I call it **MemServer**.

The server exposes tools such as `remember_fact`, `remember_facts`, `recall` and `reinforce_memory` to the agents. A memory that no longer holds is not deleted: it is marked *outdated* and disappears from searches, but stays in the history.

### The changes I made

I worked on a local branch, `it-optimization`, because my memory is almost entirely in Italian and because after a few weeks of use the database was starting to get messy.

| Change | Problem | Solution |
|---|---|---|
| Multilingual embeddings | The default model is designed for English | `paraphrase-multilingual-MiniLM-L12-v2` quantised (q8, 384 dimensions), plus Italian stopwords and date recognition |
| MEM-001 Tag normalisation | The same concept ended up under different tags, together with useless ones | Every tag is realigned to the spelling most used in the DB; stopwords, numbers, sentence fragments, tags longer than 3 words and blocklisted tags are dropped; at most 5 tags per memory |
| MEM-002 Deduplication | Different agents saved the same fact more than once | Identical text is not saved (only the tags are merged); above a similarity of 0.95 the save is blocked. To update a fact: mark the old one *outdated*, then force the save of the new one |
| MEM-003 Queued archivist | I wanted to add entity and relation extraction with an LLM; since everything runs locally I did not want remote processing, but real-time processing on a local model, on an underpowered machine, would have slowed the whole flow down | `remember_fact` answers immediately and puts the memory in a queue; a worker calls the local model on the PN61 (Ollama, Qwen 3.5 4B quantised) in about a minute per memory. Bulk reprocessing runs only at night, between 1 and 6 |

The result is a division of labour between the machines: the HP 650 stores and searches, the PN61 does the heavy lifting when nobody is using it.

To look inside the database without any risk I added [Datasette](https://datasette.io/) in read-only mode, reachable from the VPN only. Before any bulk operation I take a copy of the SQLite file.

## Reaching the memory from anywhere

The three machines and the phones are on a private [Tailscale](https://tailscale.com/) network, with MagicDNS and HTTPS certificates. For SSH, Git and the internal pages that is enough: none of it is exposed to the internet.

For the memory it was not enough. An MCP connector added on claude.ai is not called directly by my phone or my laptop, but by Anthropic's servers. An address reachable only from the VPN does not exist as far as they are concerned. I needed a public endpoint, and without opening ports on the router.

The answer is [Tailscale Funnel](https://tailscale.com/kb/1223/funnel): it publishes a single port of a node of the private network on the internet, over HTTPS. On the HP 650 the Funnel exposes only the MemServer on port 443, protected by a mandatory token. Everything else — files, Datasette, SSH, Git repositories — stays reachable from the VPN or the LAN only.

<!-- figura: SVG inline, da copiare verbatim nella pagina HTML.
     I testi dentro <title>, <desc>, <text> e <figcaption> vanno tradotti. -->
```html
<figure class="my-8">
  <svg viewBox="0 0 680 362" class="w-full h-auto font-sans" role="img"
       aria-labelledby="arch-title arch-desc">
    <title id="arch-title">Architecture of access to the shared memory</title>
    <desc id="arch-desc">
      The clients — Claude Code on the three machines, the Claude app on the phone and
      other MCP clients — call a single MCP connector configured in the Claude account.
      The connector reaches the Tailscale Funnel running on the HP 650 over the internet,
      on HTTPS port 443 and with a token, and the Funnel forwards to the MemServer only.
      The other services on the HP 650 — files, Datasette, SSH and Git — stay reachable
      from the private network only.
    </desc>

    <!-- Row 1: the clients -->
    <g class="fill-gray-50 dark:fill-gray-900 stroke-gray-300 dark:stroke-gray-700">
      <rect x="8"   y="8" width="204" height="58" rx="8" stroke-width="1.5"/>
      <rect x="238" y="8" width="204" height="58" rx="8" stroke-width="1.5"/>
      <rect x="468" y="8" width="204" height="58" rx="8" stroke-width="1.5"/>
    </g>
    <g class="fill-gray-900 dark:fill-gray-100" font-size="13" font-weight="600" text-anchor="middle">
      <text x="110" y="30">Claude Code</text>
      <text x="340" y="30">Claude app</text>
      <text x="570" y="30">Other MCP clients</text>
    </g>
    <g class="fill-gray-500 dark:fill-gray-400" font-size="11" text-anchor="middle">
      <text x="110" y="48">PN61 · HP 650 · MacBook</text>
      <text x="340" y="48">phone, remote too</text>
      <text x="570" y="48">same URL</text>
    </g>

    <!-- Arrows from the clients to the connector -->
    <g class="stroke-gray-400 dark:stroke-gray-600" stroke-width="1.5" fill="none">
      <path d="M110 66 L110 86 Q110 94 118 94 L332 94" />
      <path d="M340 66 L340 94" />
      <path d="M570 66 L570 86 Q570 94 562 94 L348 94" />
    </g>
    <polygon points="340,106 335,94 345,94" class="fill-gray-400 dark:fill-gray-600"/>

    <!-- Row 2: the connector -->
    <rect x="170" y="110" width="340" height="52" rx="8"
          class="fill-brand-50 dark:fill-brand-950 stroke-brand-400 dark:stroke-brand-600" stroke-width="1.5"/>
    <text x="340" y="132" font-size="13" font-weight="600" text-anchor="middle"
          class="fill-brand-800 dark:fill-brand-300">MCP connector</text>
    <text x="340" y="150" font-size="11" text-anchor="middle"
          class="fill-brand-700 dark:fill-brand-400">configured once in the Claude account</text>

    <!-- Arrow to the Funnel, with label -->
    <path d="M340 162 L340 206" class="stroke-gray-400 dark:stroke-gray-600" stroke-width="1.5" fill="none"/>
    <polygon points="340,218 335,206 345,206" class="fill-gray-400 dark:fill-gray-600"/>
    <text x="352" y="188" font-size="11" class="fill-gray-500 dark:fill-gray-400">
      internet · HTTPS :443 · token
    </text>

    <!-- Row 3: the HP 650, private network -->
    <rect x="8" y="222" width="664" height="132" rx="10"
          class="fill-transparent stroke-gray-300 dark:stroke-gray-700"
          stroke-width="1.5" stroke-dasharray="6 4"/>
    <text x="24" y="243" font-size="11" font-weight="600"
          class="fill-gray-500 dark:fill-gray-400">HP 650 · Tailscale private network</text>

    <rect x="170" y="254" width="150" height="48" rx="8"
          class="fill-gray-50 dark:fill-gray-900 stroke-gray-300 dark:stroke-gray-700" stroke-width="1.5"/>
    <text x="245" y="274" font-size="12" font-weight="600" text-anchor="middle"
          class="fill-gray-900 dark:fill-gray-100">Tailscale Funnel</text>
    <text x="245" y="290" font-size="10.5" text-anchor="middle"
          class="fill-gray-500 dark:fill-gray-400">one port only</text>

    <path d="M320 278 L352 278" class="stroke-gray-400 dark:stroke-gray-600" stroke-width="1.5" fill="none"/>
    <polygon points="364,278 352,273 352,283" class="fill-gray-400 dark:fill-gray-600"/>

    <rect x="364" y="254" width="150" height="48" rx="8"
          class="fill-brand-50 dark:fill-brand-950 stroke-brand-400 dark:stroke-brand-600" stroke-width="1.5"/>
    <text x="439" y="274" font-size="12" font-weight="600" text-anchor="middle"
          class="fill-brand-800 dark:fill-brand-300">MemServer</text>
    <text x="439" y="290" font-size="10.5" text-anchor="middle"
          class="fill-brand-700 dark:fill-brand-400">SQLite · FTS5 · vectors</text>

    <text x="340" y="330" font-size="11" text-anchor="middle"
          class="fill-gray-500 dark:fill-gray-400">
      files · Datasette · SSH · Git — outside the Funnel, VPN or LAN only
    </text>
  </svg>
  <figcaption class="mt-3 text-sm text-gray-500 dark:text-gray-400">
    Every client goes through the same connector; the Funnel opens only the MemServer's
    port to the internet, the rest stays inside the VPN.
  </figcaption>
</figure>
```

The practical advantage is that I configure the connector **once**, in my Claude account. From that moment the same memory is available:

- in Claude Code on the PN61, the HP 650 and the MacBook, as `mcp-memory` tools;
- in the Claude app on my phone, in chat or in the remote sessions I use to drive the agents;
- in other MCP clients too, using the same URL.

One detail that cost me time: claude.ai only connects properly on port 443, not on the other ports the Funnel supports.

## `/reflect`: deciding what to remember

Having a shared memory immediately creates a second problem: who decides what ends up in it. If every agent saves whatever it finds useful, within a few weeks the memory fills up with duplicates, with facts inferred and never confirmed, with details nobody will need a month from now.

That is why I wrote **fact-reflect**, a plugin for Claude inspired by [claude-reflect](https://github.com/BayramAnnakov/claude-reflect). The idea is to put a queue between the conversation and long-term memory: facts are proposed first, then I am the one who approves them. The plugin contains the `/reflect` command, the `/fact-queue` command to manage the queue, and a skill, `fact-capture`, holding the extraction criteria.

### How it works

1. **Extraction.** `/reflect` re-reads the current conversation and pulls out the candidate facts: preferences, projects, decisions, people, conventions, corrections. It only takes what I said or confirmed myself; the agent's answers are context, not a source. With `--history 7` it also includes the Claude Code sessions of the last seven days.
2. **Check.** Every candidate is searched in the MemServer with `recall`. Duplicates are dropped; a fact that contradicts a saved one is marked as an *update*, with a reference to the old one.
3. **Queue.** The candidates join the ones still pending from earlier sessions.
4. **Review.** I see a numbered table with the fact, its category, the proposed destination, a label (*new*, *dup*, *update*) and a confidence score, and I answer in a single line.
5. **Application.** Only approved facts are written, with one `remember_facts` call per destination. For *updates* the old fact is marked *outdated*.

The answer to the review has a compact syntax:

```
all              apply everything to the proposed destination
1,3              apply facts 1 and 3 only, the rest stay in the queue
2>copilot        send fact 2 to a different destination
4="new text"     correct fact 4 and apply it
-6               discard fact 6
x7               delete fact 7 from the queue
none             change nothing
```

### The destinations

The MemServer is the default destination, but not the only one. Some of the things I learn in a conversation are rules for the agents, and their place is in the project's instruction files.

| Destination | Where it writes | Used for |
|---|---|---|
| `memserver` | MCP server, with `remember_facts` | Preferences, projects, decisions, people, facts |
| `claude-global` | `~/.claude/CLAUDE.md` | Corrections to the agent's behaviour |
| `claude-project` | The repository's `./CLAUDE.md` | Conventions of a project |
| `agents` | `./AGENTS.md` | Agents of other tools (Codex, Cursor, …) |
| `copilot` | `.github/copilot-instructions.md` | GitHub Copilot |

Inside those files the plugin only writes between a `<!-- fact-reflect:start -->` and a `<!-- fact-reflect:end -->` marker: the rest of the file is left alone. Routing by category and the destinations themselves are configured in `~/.fact-reflect/config.json`.

### Where the queue lives

With Claude Code the queue is a local JSONL file. From claude.ai or from the phone there is no persistent shell, so the queue can live on the MemServer itself, as tasks. That way I can queue a fact from my phone and approve it later from the MacBook.

Two choices are deliberate. There are no hooks: nothing is analysed in the background, everything starts only when I run `/reflect`. And extraction discards secrets, passwords, tokens, document numbers and sensitive personal data, unless I ask explicitly.

### Installation

```bash
claude plugin marketplace add tabuto/fact-reflect
claude plugin install fact-reflect@tabuto-plugins
```

Requirements: Python 3.8 or later (standard library only) and, for the `memserver` destination, an MCP memory server with tools equivalent to `remember_facts` and `recall`.

## How I worked on it: specs first, code after

Almost all of the code was written by agents. My job was to define what to build and to verify the result, with the same spec-driven method I use at work.

The bigger pieces of work on the MemServer started as tasks with an identifier — MEM-001 tag normalisation, MEM-002 deduplication, MEM-003 asynchronous archivist — with a goal, a plan, acceptance criteria and a definition of done written before the code. The specs stayed in my local backlog, and all that is left in the repository are the references in the commit messages. The agent implements from the spec; the task closes only after the tests and a check against real data, with a backup of the database taken beforehand.

I used the same method to give something back to the original project, and there the trail is public: two changes that came out of running the server on a memory written in Italian were accepted upstream — exact matching of entity names, with a rename that no longer breaks the foreign key constraints ([PR #11](https://github.com/Beledarian/mcp-local-memory/pull/11)), and a configurable embedding model, with mismatch detection and re-embedding of an existing database ([PR #13](https://github.com/Beledarian/mcp-local-memory/pull/13)): it is the latter that makes semantic search decent in a language other than English. The rest lives in the fork, [tabuto/mcp-local-memory](https://github.com/tabuto/mcp-local-memory).

## Limits and next steps

The system works every day, but it has limits I am aware of.

The HP 650 is a single point of failure: if it goes down, all the agents lose their memory at once. Authentication is a static token, which has to be looked after carefully; an OAuth flow would be sturdier. The archivist running on a four-billion-parameter model is slow and sometimes imprecise at extracting relations, which is exactly why it works from a queue and at night.

The main lesson is about control. A shared memory only becomes useful when somebody curates its content, and that somebody has to be me: `/reflect` exists to make that curation fast, not to remove it.

There are two next steps: adding the calendar to the agents' context, either as a separate MCP or inside the MemServer, and taking the Italian-specific tuning upstream as well — stop words, the entity filter and date parsing in queries — the only part that for now lives only in my fork.
