---
slug: sito-personale-ai-spec-driven
lang: en
status: pubblicato
date: 2026-11-28
category: AI
tags: [Spec-Driven, Copilot, Claude, Tailwind]
card_tags: [Spec-Driven, Tailwind]
title: "How I built my personal website in 4 hours with AI and a Spec-Driven approach"
title_seo: "A personal site in 4 hours with AI and Spec-Driven"
description: "Specs before code, 21 tasks generated from those specs and an AI agent to run them: how I built francescodidio.com in a little over 4 hours."
social_description: "Specs before code, 21 tasks generated from those specs and an AI agent to run them: a build log, with numbers and missteps."
card_abstract: "First the specs, then 21 tasks generated from those specs, then an AI agent running them one by one. A build log, with numbers and missteps."
keywords: "Spec-Driven, Copilot, Claude, Tailwind CSS, GenAI"
reading_time: 7
word_count: 1223
og_image: assets/img/og-image.png
abstract: |
  First the specs, then 21 tasks generated from those specs, then an AI agent running them
  one by one. This is the build log of `francescodidio.com`: what worked, what did not, and
  what it actually cost.
---

I had an old personal website I had not looked at in years: scattered content, no decent mobile version, a CV that no longer matched anything. The plan was to rebuild it from scratch in one evening. It took me two sessions, a little over four hours in total — but the interesting part is not the number: it is **how** those four hours were spent.

I set myself a single rule: **do not write any code before the specs are written**. No framework, no CMS, no runtime dependencies. Just static HTML, Tailwind CSS with a local build step, and two files of vanilla JavaScript.

## What I mean by Spec-Driven

"Spec-driven" with an AI agent does not mean writing a long prompt. It means building two artifacts the agent can read on every turn, and that stay true even when the conversation gets compacted and the agent loses all memory of what was said half an hour earlier.

The flow was this:

```
1. SPECS.md     ← the "what", with acceptance criteria
2. BACKLOG      ← 21 tasks generated from the specs, one .md file each
3. EXECUTION    ← tasks in sequence, one atomic commit for each
4. CONTENT SYNC ← updates from content.md propagated to the HTML
```

`SPECS.md` defined the structure of the pages, the design requirements (minimal, WCAG AA, dark/light), the SEO and performance ones, and the legal requirements — GDPR and the guidelines of the Italian data protection authority, which on cookie banners are stricter than common practice.

The backlog is the part I would underrate if I had to do it again in a hurry, and it is instead the one that paid off most. Every task is a markdown file with its area, dependencies, description and a checklist of acceptance criteria. The agent does not have to work out when it is done: the checklist tells it.

### One content, one source of truth

The second artifact is `content.md`: all the text of the site — bio, experience, portfolio, skills — in a single structured file, produced by consolidating the old website and the existing CV. From then on the HTML is never edited by hand:

- a new portfolio project → I edit the Portfolio section of `content.md` and ask for the cards in `index.html` to be updated;
- new experience or skill → I edit the matching section and ask for it to be propagated to `cv.html` *and* to the CV preview on the homepage;
- bio or hero → same thing, on the About section.

The advantage is not speed: it is that content stays separate from presentation, and a text update never turns into a risk of layout regression.

## The tools

| Tool | Role |
|---|---|
| GitHub Copilot CLI | Main agent: running tasks, refactoring, shell commands |
| Claude Sonnet 4.6 | The model underneath the agent |
| Visual Studio Code | Editor, HTML preview, file management |
| Node.js / npm | Only for the Tailwind build (`npm run build`) |
| Git | One atomic commit per task |

Node is needed at build time only: the compiled CSS is a static file, and what ends up on the hosting has no dependency to install.

## The 21 tasks, in four waves

1. **Setup** (tasks 01–03): folder structure, `package.json`, Tailwind configuration with a custom brand palette and `darkMode: 'class'`, asset collection.
2. **Layout and homepage** (04–11): semantic skeleton, sticky navbar with hamburger, hero, about, social, portfolio, CV preview, contacts.
3. **CV and theme** (12–14): `cv.html` with seven jobs in reverse chronological order, print optimisation with `@media print`, and the dark/light toggle.
4. **SEO, performance, accessibility, legal** (15–21): meta tags and Open Graph, JSON-LD structured data, sitemap and `robots.txt`, Core Web Vitals, ARIA and WCAG AA contrast, GDPR cookie banner with Google Consent Mode v2.

The theme deserves one technical line. The toggle is an IIFE in `<head>` that reads `localStorage` and applies the `dark` class to the `<html>` element *before* the first paint. Without that precaution you get the classic white flash on every load, and no amount of CSS fixes it afterwards.

### The cookie banner was the longest task

230 lines of JavaScript, zero dependencies, and most of the time spent not on the code but on the requirements: three buttons with equal visual weight (*Accept all* / *Reject all* / *Customise*), an ✕ in the top right corner that counts as a rejection — an explicit requirement of the Italian authority — and Google Analytics injected dynamically **only** after consent, never preloaded.

The Consent Mode v2 defaults, present in the `<head>` of every page:

```
analytics_storage:     denied
ad_storage:            denied
ad_user_data:          denied
ad_personalization:    denied
functionality_storage: granted
security_storage:      granted
```

## The numbers, for what they are worth

| Metric | Value |
|---|---|
| Total time | ~4h 07min, over two sessions |
| Tasks completed | 21 out of 21, plus the privacy policy |
| Git commits | 24 |
| Lines of code (estimate) | ~2,500 |
| Runtime dependencies | 0 |
| Tokens consumed (estimate) | ~1.6 million |
| Cost in tokens (estimate) | ~$6.30 |

Two caveats about how honest these numbers are. The first: of those four hours, about two **cannot be deduced from the commits** — they are the writing of the specs, the definition and review of the tasks, and the iterations on the content. Anyone measuring an AI project by counting only the time the agent spends writing code is telling themselves a fairy tale.

The second: the token count is an estimate. Copilot CLI did not give me an exact counter, and I reconstructed it from the number of turns and the average size of the context. That the context was close to the limit is something the session itself told me, by automatically compacting the history halfway through the project.

> Equivalent estimate without AI assistance: 3–5 working days. Estimated ratio: about 20 to 1 — with the caveat that the multiplier holds for *this* kind of project: broad surface, almost no logic, requirements that can be written out in full before starting.

## What I would do again, and what I would not

The three things that made the difference:

- **Acceptance criteria for every task.** They are the contract that closes the task. Without them the agent stops wherever it feels reasonable, and "reasonable" changes from one turn to the next.
- **One commit per task.** It makes every step reversible on its own, and by the end of the project the git history is the documentation of what was done and when.
- **A single source for the content.** A site stays alive after release only if updating it does not require opening the HTML.

And what I would not do the same way:

- **Trusting QA "by eye".** Task 20 — Lighthouse and cross-browser — is the only one that cannot be automated with an agent, and it is the only one I postponed.
- **Leaving the deploy for later.** Publishing came much later and dragged a whole day of FTP troubleshooting with it. Had I done it at task 01, with an empty page, I would have found out when it cost nothing.

## The conclusion, if there is one

The result is not remarkable because it was fast. It is remarkable because it is **reproducible**: the specs, the backlog and the content source are still in the repository, and a year from now this site can be extended without rebuilding the context in anybody's head — not even mine.

This article, for instance, is task 22. It had been in the backlog since March.
