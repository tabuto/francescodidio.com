# AGENT.md — francescodidio.com

Sito personale statico di Francesco Di Dio. Non richiede runtime server-side: viene servito da
un web server e pubblicato in modo incrementale via FTP da GitHub Actions — vedi *Deploy*.

**Stack:** HTML5 · Tailwind CSS 3.4 (con build step) · Vanilla JS

---

## Struttura delle directory

```
index.html            # Homepage
cv.html               # Curriculum Vitae
privacy-policy.html   # Privacy policy
articles.html         # Indice degli articoli
post/                 # Una pagina HTML per articolo, in italiano
post/en/              # Le stesse pagine in inglese
assets/post/it/       # Sorgenti Markdown degli articoli: la fonte di verità (NON pubblicati)
assets/post/en/       # Traduzioni dei sorgenti (NON pubblicate)
assets/css/input.css  # Sorgente Tailwind (NON pubblicato)
assets/css/main.css   # CSS generato e minificato (pubblicato)
assets/js/            # theme.js, i18n.js, cookie-consent.js, share.js
assets/img/           # Immagini
backlog/              # Schede di lavoro (NON pubblicate)
bak/                  # Backup di lavoro (NON pubblicati)
```

## Build

```bash
npm install
npm run dev     # watcher Tailwind
npm run build   # genera assets/css/main.css minificato
```

`content` in `tailwind.config.js` è `['./*.html', './post/**/*.html']`: la seconda voce serve,
altrimenti le classi usate solo dalle pagine in `post/` non finiscono nel CSS compilato e gli
articoli escono senza stile. Il `**` copre anche le pagine tradotte in `post/en/`.

`assets/css/main.css` è committato nel repo **ma il deploy non si fida di quella copia**: il
workflow rigenera il CSS in CI prima di caricarlo (vedi sotto). Resta comunque buona pratica
lanciare `npm run build` prima di committare, così la copia in repo non divergere dall'HTML.

---

## Sezione articoli

`articles.html` è l'indice. Gli articoli sono `post/<slug>.html` in italiano e
`post/en/<slug>.html` in inglese. Non c'è nessun generatore statico e nessun database: le
pagine sono scritte a mano a partire dal sorgente Markdown, e l'indice è mantenuto a mano.

### La fonte di verità è il Markdown, non l'HTML

```
assets/post/it/<slug>.md   # originale: è qui che si scrive e si corregge il testo
assets/post/en/<slug>.md   # traduzione dell'originale
post/<slug>.html           # pagina generata dal sorgente italiano
post/en/<slug>.html        # pagina generata dal sorgente inglese
```

Le pagine HTML sono **derivate**. Una correzione al testo si fa nel `.md` e poi si rigenera la
pagina: mai il contrario, altrimenti sorgente e pagina divergono e il sorgente non serve più a
niente. I `.md` non vengono pubblicati sul sito (vedi *Esclusioni dal deploy*).

### Procedura per un nuovo articolo

L'ordine conta: **prima il testo, poi l'approvazione, poi l'HTML**. Generare le pagine da un
testo non approvato significa rifarle.

1. **Scrivere il sorgente italiano** in `assets/post/it/<slug>.md`, con `status: bozza`.
   Lo slug è il nome del file HTML senza estensione, in minuscolo e con i trattini.
2. **Far approvare il testo italiano.** Si modifica il `.md` finché l'autore non lo approva.
   Fino a quel momento **non si tocca nessun file HTML**: niente pagina, niente card
   nell'indice, niente sitemap.
3. **Tradurre** l'articolo in `assets/post/en/<slug>.md`, con lo stesso slug e lo stesso front
   matter tradotto (`lang: en`). La traduzione è integrale: titolo, abstract, corpo, tabelle,
   didascalie e testi dentro l'eventuale SVG. Restano in lingua originale i nomi propri, i
   comandi, i nomi di file e il contenuto dei blocchi di codice. Far approvare anche questa.
4. **Generare le due pagine HTML**, `post/<slug>.html` e `post/en/<slug>.html`, partendo da un
   articolo esistente come template e seguendo le due tabelle di corrispondenza qui sotto. La
   pagina inglese sta in una sottocartella, quindi i percorsi relativi agli asset hanno un
   livello in più (`../../assets/...`) e i link alle altre pagine del sito sono assoluti. Le
   due pagine si dichiarano a vicenda con i `link rel="alternate"` descritti in *Lingua*.
5. **Collegare l'articolo al resto del sito**, tutti e quattro i passi:
   - la `<article>` della card in cima alla griglia di `articles.html` (ordine cronologico
     inverso) e la voce corrispondente in `blogPost[]` del JSON-LD `Blog` della stessa pagina;
   - le chiavi i18n in `assets/js/i18n.js`, per `it` e per `en`: `articles.postN.title`,
     `articles.postN.abstract`, `articles.postN.href`, `articles.postN.date` e
     `articles.postN.reading` per la card, `post.<nome>.date` e `post.<nome>.reading` per le
     due pagine. Il tempo di lettura puo' differire fra le lingue: ogni dizionario ha il suo;
   - i due URL in `sitemap.xml` e in `llms.txt`;
   - la navigazione fra articoli nel footer dei post: il nuovo articolo diventa il più recente,
     quindi va aggiornato anche il footer dell'articolo che lo precede (tre slot: più recente a
     sinistra, indice al centro, precedente a destra; lo slot assente è uno
     `<span class="hidden sm:block" aria-hidden="true"></span>` che tiene l'allineamento).
6. **`npm run build`**, perché le classi nuove usate solo dagli articoli entrino in
   `assets/css/main.css`, e verifica della pagina in light e dark mode.
7. Portare il front matter dei due `.md` a `status: pubblicato`.

### Front matter: dove finisce ogni campo

| Campo | Dove finisce nella pagina |
|---|---|
| `slug` | nome dei file `.md` e `.html` e ultimo segmento di tutti gli URL |
| `lang` | `it` o `en`: lingua di *questo* sorgente |
| `status` | `bozza` → `approvato` → `pubblicato`; solo stato di lavoro, non finisce in pagina |
| `date` | `<time datetime>`, `article:published_time`, `datePublished` e `dateModified` |
| `title` | `<h1>`, `og:title`, `headline` del JSON-LD, `<h2>` della card, riga di `llms.txt`. Ammette markdown inline: `` `x` `` diventa `<code>x</code>`, e nei meta va la versione senza markup |
| `title_seo` | `<title>` e `twitter:title`, **massimo 60 caratteri**, e ultima voce del breadcrumb (visibile e JSON-LD) |
| `description` | `meta description`, **massimo 160 caratteri** |
| `social_description` | `og:description` e `twitter:description`; se manca si usa `description` |
| `card_abstract` | abstract della card in `articles.html` e descrizione in `llms.txt`, max 200 caratteri |
| `abstract` | paragrafo introduttivo dentro `<header>`, sotto la riga di meta |
| `category` | primo badge (quello colorato), `article:section`, `articleSection` |
| `tags` | badge successivi nella pagina e un `article:tag` per ognuno |
| `card_tags` | i soli tag mostrati nella card, oltre alla categoria: due, altrimenti la card va a capo |
| `keywords` | `keywords` del JSON-LD |
| `reading_time` | minuti: testo «N min di lettura» (via i18n) e `timeRequired: "PT<N>M"`. È `word_count` diviso 200, arrotondato per eccesso, e può differire fra italiano e inglese |
| `word_count` | `wordCount` del JSON-LD: parole del testo visibile del corpo nella pagina generata — tabelle, elenchi e blocchi di codice contano, le etichette dentro un SVG no |
| `og_image` | `og:image`, `twitter:image` e `image` del JSON-LD |

`reading_time` e `word_count` vanno **ricontati a ogni modifica del testo**, in tutte e due le
lingue: sono gli unici campi che si sfasano senza farsi notare.

### Markdown: come diventa HTML

| Markdown | HTML nella pagina |
|---|---|
| paragrafo | `<p>` |
| `##`, `###` | `<h2>`, `<h3>` |
| `- `, `1. ` | `<ul>`, `<ol>` con `<li>` |
| `**x**`, `*x*`, `` `x` `` | `<strong>`, `<em>`, `<code>` |
| `[testo](url)` | `<a href>`; se l'URL è esterno, con `target="_blank" rel="noopener noreferrer"` |
| `> ` | `<blockquote>` |
| ```` ``` ```` | `<pre><code>`; l'eventuale linguaggio dopo i backtick **non** diventa una classe, non c'è evidenziazione della sintassi |
| tabella GFM | `<table>` con `<thead>` e `<tbody>` |
| `---` | `<hr>` |
| blocco ```` ```html ```` | copiato **verbatim** nella pagina: è la via per le figure SVG inline, che servono inline perché il dark mode passa dalle classi Tailwind `fill-*` e `stroke-*` |

Niente `<div>` di impaginazione nel corpo: la gerarchia dei tag è quella del Markdown, e tutto
lo stile arriva da `.article-body`.

### Pulsanti di condivisione

Nel footer di ogni articolo, sopra la navigazione: LinkedIn, Facebook e «Copia link».

LinkedIn e Facebook sono **link normali** (`share-offsite` e `sharer.php`) con l'URL
dell'articolo già codificato nell'HTML: funzionano senza JavaScript, non caricano SDK né
iframe e non scrivono cookie di terze parti. Non c'è quindi niente da aggiungere al cookie
banner o alla privacy policy.

`assets/js/share.js` serve **solo** al pulsante «Copia link»: usa `navigator.clipboard` dove
il contesto è sicuro e ripiega su una textarea nascosta altrove, poi scrive l'esito in una
live region `role="status"` già presente nel DOM — annunciata dagli screen reader solo perché
la region esiste prima della modifica — e ripristina l'etichetta dopo 2,5 secondi. Le etichette
sono tradotte dalle chiavi `post.share.*`.

Generando una pagina nuova va aggiornato l'URL in tre punti: i due `href` dei social e
`data-share-url` sul pulsante. Per la pagina inglese l'URL è quello della pagina inglese.

### Tipografia del corpo (`.article-body`)

**Il plugin `@tailwindcss/typography` non è installato.** Le classi `prose-*` presenti in
`privacy-policy.html` non generano quindi nessuna regola: quella pagina è impaginata con gli
stili di default del browser. È un difetto noto, non un modello da copiare.

Il corpo degli articoli usa invece `.article-body`, definita a mano con `@apply` in
`assets/css/input.css`: copre `h2`/`h3`, paragrafi, liste, link, `strong`, `code`, `pre`,
`blockquote`, tabelle e `hr`, in light e dark mode. Resta dentro il build Tailwind e non
aggiunge dipendenze.

### Lingua: come si passa da una versione all'altra

La *cornice* delle pagine è tradotta dal dizionario i18n (navbar, breadcrumb, footer, titolo e
sottotitolo dell'indice, CTA delle card, date, tempi di lettura, pulsanti di condivisione).
**Il corpo degli articoli no**: un articolo non si traduce con il dizionario, si traduce
generando la sua pagina inglese da `assets/post/en/<slug>.md`. Nell'HTML, il testo che viene da
un `.md` sta quindi **senza** attributi `data-i18n`.

Di conseguenza il pulsante di lingua, sugli articoli, non traduce: **cambia pagina**. Il
meccanismo sta in `applyLang()` e si regge su due attributi di `<html>`:

| Attributo | Valore |
|---|---|
| `data-page-lang` | la lingua in cui è scritta *questa* pagina (`it` o `en`) |
| `data-lang-alt` | percorso **relativo** della pagina gemella: `en/<slug>.html` sulla pagina italiana, `../<slug>.html` su quella inglese |

Se la lingua richiesta è diversa da `data-page-lang`, `applyLang()` salva la preferenza e fa
`location.replace()` sulla gemella. È `replace()` e non `assign()`: col tasto *indietro* si
tornerebbe su una pagina che rimanda immediatamente avanti, e il lettore resterebbe
intrappolato. Lo stesso salto avviene anche al caricamento, quindi chi ha scelto l'inglese e
arriva sull'URL italiano da un motore di ricerca finisce sulla versione giusta.

Le pagine senza `data-page-lang` — homepage, CV, privacy, indice degli articoli — non sono
toccate: continuano a tradursi sul posto.

Sull'indice i link delle card devono però seguire la lingua, e per questo `applyLang()`
gestisce anche **`data-i18n-href`**: l'attributo nomina una chiave del dizionario e il valore
finisce in `href`. Le chiavi `articles.postN.href` valgono `post/<slug>.html` in italiano e
`post/en/<slug>.html` in inglese.

Le pagine in `post/` non definiscono `meta.title.*` / `meta.description.*`: `data-i18n-page`
vale `post` e, non trovando la chiave, `applyLang()` lascia intatti `<title>` e description. È
voluto, perché i meta di un articolo sono specifici di quell'articolo e non di tutta la cartella.

### Dichiarazioni per i motori di ricerca

Ogni pagina dichiara la lingua in `<html lang>` e `og:locale`, più `og:locale:alternate` per
l'altra. Il `canonical` punta a se stessa, mai alla gemella. I `link rel="alternate"` sono
reciproci e uguali sulle due pagine: `hreflang="it"`, `hreflang="en"` e `hreflang="x-default"`
sulla versione italiana. Nel JSON-LD la pagina italiana ha `workTranslation` e quella inglese
`translationOfWork`. In `sitemap.xml` ogni articolo compare con due `<url>`, ognuna con i tre
`<xhtml:link rel="alternate">`; entrambi gli URL vanno anche in `llms.txt`.

---

## Deploy — GitHub Actions via FTP

Il sito viene pubblicato dal workflow `.github/workflows/deploy-ftp.yml` (nome: *Deploy FTP*),
che carica via FTPS **solo i file modificati** usando `SamKirkland/FTP-Deploy-Action@v4.3.5`.

### Trigger

| Trigger | Comportamento |
|---|---|
| `push` su `main` | deploy reale su `./`, protocollo **`ftps`** con `security: strict`, log `standard` |
| `workflow_dispatch` | avvio manuale dalla tab *Actions*, con gli input qui sotto |

Input del run manuale:

- **`dry_run`** (boolean, default `true`) — simula senza caricare nulla. Un run in dry run dura
  pochi secondi: se un run "riuscito" è durato 2-3 secondi, non ha pubblicato niente.
- **`server_dir`** (string, default `_deploytest/`) — cartella remota di destinazione, deve
  finire con `/`. `./` pubblica sul sito reale.
- **`protocol`** (choice, default `ftps`) — `ftps` e' TLS esplicito sulla 21 ed e' il protocollo
  di produzione: funziona, ma **solo insieme a `security: strict`** e col secret `FTP_SERVER`
  impostato all'hostname del certificato. `ftp` in chiaro resta selezionabile come ripiego
  diagnostico; `ftps-legacy` no, ha la porta 990 chiusa. Vedi *Il deploy cifrato funziona* piu' sotto.
- **`port`** (string, default vuoto) — vuoto significa il default dell'action, la 21. Serve solo
  per `ftps-legacy`, che vuole la 990.
- **`security`** (choice, default `strict`) — `strict` e' `rejectUnauthorized: true` e pretende un
  certificato valido: **va insieme a `ftps`**, perche' senza un host autenticato Node rifiuta di
  riusare la sessione TLS sul canale dati e il trasferimento fallisce. `loose` la ignora e serve
  solo in diagnosi, col protocollo in chiaro.
- **`log_level`** (choice, default `standard`) — `verbose` stampa il dialogo FTP comando per
  comando, indispensabile per diagnosticare i fallimenti.

Gli input valgono solo per il run manuale: nel workflow ogni valore è protetto da
`github.event_name == 'workflow_dispatch' && inputs.x || '<default>'`, così un push usa sempre i
default di produzione.

Per committare senza innescare un deploy, includere **`[skip ci]`** nel messaggio di commit.

### Step di build in CI

Prima dell'upload il job esegue `actions/setup-node@v4` (Node 20, cache npm), `npm ci` e
`npm run build`. Il CSS pubblicato è quindi **sempre** quello generato dall'HTML corrente, non
quello committato. Questo nasce da un problema reale: al momento di introdurre il deploy,
`assets/css/main.css` in repo era stale e gli mancavano le classi `from-amber-100`,
`via-fuchsia-100`, `to-sky-100` e le rispettive varianti `dark:`.

`local-dir` resta `./` perché Tailwind scrive l'output dentro l'albero del sito: non esiste una
cartella `dist/` da pubblicare.

### Credenziali e percorsi

- Secret del repository (Settings → Secrets and variables → Actions): `FTP_SERVER`,
  `FTP_USERNAME`, `FTP_PASSWORD`. Nei log appaiono come `***`; non sono disponibili in locale.
- `server-dir: ./` corrisponde alla **root di login dell'utente FTP, che coincide con la
  document root** del sito: verificato il 18 novembre 2026: i file pubblicati in `_deploytest/`
  sono risultati raggiungibili via HTTP su `https://francescodidio.com/_deploytest/`. Non serve
  alcun prefisso. Se cambiasse, va sostituito `'./'` nel
  fallback di `server-dir` con es. `httpdocs/`.
- `concurrency: ftp-deploy` con `cancel-in-progress: false`: due deploy non si sovrappongono mai.

### Esclusioni dal deploy

Specificare `exclude` sostituisce i default dell'action, quindi i pattern `.git*` vanno ripetuti.
Non vengono pubblicati:

| Pattern | Perché |
|---|---|
| `**/.git*`, `**/.git*/**` | default dell'action |
| `.github/**`, `.claude/**` | workflow e configurazione agenti |
| `node_modules/**`, `dist/**` | artefatti di build |
| `backlog/**`, `bak/**` | cartelle di lavoro (tracciate nel repo nonostante `.gitignore`) |
| `**/.gitkeep` | placeholder |
| `package.json`, `package-lock.json`, `tailwind.config.js` | toolchain |
| `assets/css/input.css` | sorgente Tailwind: il pubblicato è `main.css` |
| `assets/post/**` | sorgenti Markdown degli articoli: la fonte di verità del testo, non materiale da pubblicare. Del contenuto si pubblicano le pagine in `post/` |
| `assets/content.md`, `assets/project-summary.md`, `assets/privacy-policy.md`, `assets/privacy-policy-summary.md`, `assets/Screenshot_v_2_0_b2.png` | sorgenti e materiale di lavoro dentro `assets/`: del testo della privacy si pubblica solo `privacy-policy.html` |
| `CLAUDE.md`, `AGENT.md`, `SPECS.md`, `README.md`, `prompt.md` | documentazione di sviluppo |

**Escludere un file non lo rimuove dal server.** L'action applica i pattern di `exclude`
*anche* all'elenco del server ricostruito dal manifest, quindi un file appena escluso esce dal
confronto e non viene mai marcato per la cancellazione: il dry run mostra `Server Files` calato e
zero `Delete`. Per togliere dal server qualcosa che era stato pubblicato per errore va cancellato
a mano. Verificato il 19 novembre 2026 con `assets/privacy-policy.md`.

### Il file di stato `.ftp-deploy-sync-state.json`

È il cuore del meccanismo incrementale. L'action **non elenca mai la cartella remota**: scarica
questo manifest dalla root di destinazione, lo confronta con i file locali e carica solo le
differenze.

- Contiene una voce per cartella (`{"type":"folder","name":…}`) e una per file, con `size` e
  **`hash` = sha256 del contenuto**.
- Viene riscritto **solo al termine di un sync riuscito**. Se un run muore a metà, lo stato resta
  quello precedente e il run successivo ricalcola lo stesso diff: l'operazione è idempotente.
- Se manca, l'action entra in modalità "prima pubblicazione" e tenta di caricare *tutti* i file
  creando *tutte* le cartelle — vedi il punto aperto sotto.
- È servito via HTTP come qualunque altro file della root: non contiene credenziali, ma espone
  l'elenco dei file con dimensioni e hash. Conviene negarne l'accesso via `.htaccess` (il deploy
  continua a funzionare perché l'action lo legge via FTP).

### Il deploy cifrato funziona: cosa serviva

Per un giorno il deploy ha funzionato solo in chiaro. Nessuna delle due cause era l'hosting.

**Causa 1: `security: loose` più l'IP nel secret.** `loose` è il default dell'action e vale
`rejectUnauthorized: false`. L'action gira su **Node 24** — il log di ogni run si chiude con `The
following actions target Node.js 20 but are being forced to run on Node.js 24` — e da Node
22.23.0 / 24.17.0 / 26.3.1 il fix di CVE-2026-48934 vincola il riuso di una sessione TLS a un
host *autenticato*. basic-ftp riusa la sessione del canale di controllo quando apre il socket
dati (`session: ftp.socket.getSession()` in `transfer.js`); senza identità verificata quel riuso
non avviene e il server scarta la connessione dati, da cui `425 Unable to build data connection:
Operation not permitted`.

*Rimedio, da applicare insieme:* `security: strict` **e** `FTP_SERVER` impostato all'hostname del
certificato, non all'IP. Il certificato FTPS di questo server è emesso per
`web.ariel.vhosting-it.com`, che risolve allo stesso indirizzo del sito (86.105.14.20) e supera
la verifica della catena di sistema. Con l'IP numerico nessun certificato può validare, quindi
`strict` da solo fallirebbe in handshake.

**Causa 2: il manifest seed era stato caricato col nome sbagliato.** Sul server c'era
`.ftp-deploy-seed-state.json`, mentre l'action cerca `.ftp-deploy-sync-state.json`: *seed* contro
*sync*. Ogni `RETR` riceveva quindi un `550` legittimo — e un `550` sul `RETR` resetta il socket
dati già aperto abbastanza spesso da uccidere il run (il 19 novembre: 4 run su 5). Rinominato il
file, il problema è sparito.

**Prova** (run 44493354187): `ftps` + `strict`, non-dry su `_deploytest/`, **32 file in 20,1
secondi** e manifest riscritto; dei 28 file pubblicati, **28 su 28 verificati identici byte per
byte** scaricando ogni URL e confrontando lo sha256.

#### Ipotesi cadute, da non riesumare

Ognuna sembrava solida e ognuna era sbagliata:

- **Un firewall o un ALG FTP che gatekeepa le porte passive.** Morta: dal runner GitHub i
  trasferimenti cifrati passano.
- **ProFTPD pretende un riuso di sessione che il client non tenta.** Morta: il client lo tenta,
  è Node a negarglielo quando il server non è autenticato.
- **I file da 0 byte fanno fallire l'upload in FTPS.** Morta due volte: `assets/img/og-image.png`
  è lungo 0 byte ed è stato pubblicato sul canale cifrato nel run 44493354187, e una prova
  diretta ha caricato `/dev/null` su TLS senza problemi.
- **Una protezione anti-flood lato hosting scattata dopo un picco di connessioni.** Morta: era
  solo il nome del file sbagliato. L'ho dedotta da una coincidenza temporale e mi è costata
  un'ora di attesa inutile.

#### L'unico guasto che resta

**Alla prima pubblicazione di una directory, il `RETR` del manifest assente può resettare il
socket dati e uccidere il run.** È una corsa fra il `550` del server e l'RST, non è legata al
TLS (succede anche in chiaro) e il 19 novembre ha fatto fallire 4 run su 5. *Rimedio:* caricare a
mano il manifest seed **col nome esatto** `<server-dir>/.ftp-deploy-sync-state.json` prima del
primo run di una directory nuova. Ha `data: []`, quindi l'action ripubblica tutto e poi riscrive
il manifest da sé. In alternativa si rilancia il run finché passa, ma è una lotteria.

**Da chiudere lato hosting:** il manifest è **leggibile via HTTP** (`200`, 6473 byte) ed elenca
ogni file pubblicato col suo sha256. Sulla cartella di prova è innocuo, sulla document root va
negato l'accesso.

#### Errori di deduzione da non ripetere

Durante la diagnosi ci sono cascato, e ogni volta hanno portato fuori strada:

- **Un dry run che "riesce" non prova niente sul canale dati.** Se il manifest remoto non c'è, il
  `RETR` riceve un `550` e non trasferisce un byte: il run finisce in pochi secondi con esito
  positivo pur non avendo mai usato il canale dati. Solo un run con il manifest già presente,
  oppure un run non-dry, esercita davvero i trasferimenti.
- **La risposta al `RETR` di un file assente non è deterministica**: a volte arriva un `550 No
  such file` pulito, a volte un RST che chiude il client. Dall'assenza del `550` non si può
  concludere che il file ci fosse, e da un `550` ricevuto una volta non si può concludere che il
  passaggio sia affidabile.
- **Questo ProFTPD risponde `257 ... created` a `MKD` anche su una directory che esiste già**: da
  quel codice non si deduce che la cartella non ci fosse.
- **Il nome del file di stato è `.ftp-deploy-sync-state.json`**, col punto iniziale, ed è il
  default dell'input `state-name` della libreria. Un seed caricato a mano con un altro nome è
  invisibile all'action.
- **Un test da FileZilla sulla macchina dell'amministratore non dice nulla sul runner**: cambia
  client *e* rete insieme. Il 18 novembre quel test riusciva e mi ha fatto sospettare la rete,
  mentre la causa era il client — ma il client dell'action, non FileZilla.
- **`ftps-legacy` sulla 990 non è una via d'uscita**: `Error: Timeout (control socket)`, porta
  chiusa.

- **L'action inghiotte l'errore del `RETR` in un `catch` e lo traduce in `No file exists on the
  server`**: quel messaggio non distingue fra file assente e canale dati rotto. Per sapere quale
  dei due, interroga il server con `SIZE` o `MLSD`, che viaggiano sul canale di controllo.
- **Il `#` in un blocco YAML non apre un commento.** Un pattern di `exclude` scritto come
  `file.png   # nota` diventa il valore intero e non corrisponde a nessun file.
- **"Il file c'è" non è una conferma del nome.** Quando la verifica dipende da un nome esatto,
  fatti dire il nome o leggilo dal server.

### Difetto del sito: `og-image.png` è vuoto

`assets/img/og-image.png` è lungo **0 byte**, nel repository dal commit iniziale e anche sul
sito live (`HTTP 200`, 0 byte). È l'immagine indicata dai meta Open Graph, quindi le anteprime
dei link condivisi su social e chat sono rotte. Accanto c'è `assets/img/og-image.svg`, che ha
contenuto: va generato il PNG da quello, nelle dimensioni attese (tipicamente 1200×630).

### Punto aperto: cache del CSS

`index.html` linka `assets/css/main.css?v=20260314`, ma `cv.html` e `privacy-policy.html` lo
linkano **senza cache-buster**. Dopo una pubblicazione che cambia il CSS, chi ha già visitato
quelle due pagine può continuare a vedere la versione in cache fino alla scadenza degli header.
Conviene allineare le tre pagine allo stesso parametro di versione.

### Nota storica: repo e sito live divergenti

Fino al 18 novembre 2026 il sito live conteneva lavoro mai committato: `assets/js/i18n.js`
(65 KB, switch di lingua IT/EN con attributi `data-i18n`), `llms.txt`, e versioni più recenti di
`cv.html`, `privacy-policy.html` e `cookie-consent.js`. La divergenza è stata risolta portando
quel lavoro nel repository, che ora corrisponde al live file per file. Da qui in avanti il
repository è l'unica sorgente: **non modificare i file direttamente via FTP**, perché il primo
deploy riuscito li sovrascriverebbe con la versione del repo.
