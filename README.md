# Solid JSON Viewer (browser extension) 0.0.5

A small **pane host** for the browser: it opens JSON, Markdown and mind map pages with the same panes the SolidOS data browser uses, bundled inside the extension.

- **JSON, JSON-LD and JSON Lines**: a lazy tree, a sortable table, numbered raw text, search, a JSONPath box, a schema panel, exact big numbers, Level 1–4, breadcrumbs, and JSON-LD `@type` badges and `@id` links.
- **Markdown notes**: a clean page with headings, lists, task boxes, tables, code and `[[links]]` to the note beside it.
- **Mindstr mind maps**: the map drawn from its JSON-LD, with pan and zoom; a node that links to another map opens it.
- **People**: a JSON-LD page that describes a person, as a card: name, job, organisation and contact details.
- **Organisations**: a JSON-LD page that is about an organisation, as a card: name, kind, founding date, contact details and members, each member a link to that person.
- **Profiles**: the same page drawn by the SolidOS Profile pane, as SolidOS shows a profile: photo, name, role, bio, resume, projects, friends, accounts, skills, languages and contact details.

When more than one pane fits a page (a mind map is also JSON) there is a **tab bar** at the top, and the last choice is remembered. In the bottom right corner a **Viewer / Raw** switch goes back to the page as the browser showed it, and **Open in SolidOS** opens the same address in the [SolidOS data browser](https://solidos.org/docs/browser/).

Landing page: **https://solid-panes.github.io/extension/**

## The panes

Each pane is the file from its own repository, copied in byte for byte (the Person pane is written here). All the adapting to a browser page is in `content.js` and `host/`.

| Pane | File | Opens | Licence | Source |
|---|---|---|---|---|
| Profile | `profile-pane.js` | A JSON-LD page about a person: the node the address names (`…/card.jsonld#me`), or the document's main person, has the type `Person` (FOAF or schema.org) or `vcard:Individual`, or the address is profile-shaped (`…/profile/card`); the pane's own test, asked with a real RDF store | MIT (`profile-pane.LICENSE`) | https://github.com/solid-panes/profile |
| Organisation | `organization-pane.js` | A JSON-LD page that is about an organisation (schema.org `Organization` or one of its kinds, FOAF, vCard or the W3C Organization ontology): the address names it, or the document declares it as its main entity (in either direction), or the document is that one node, or no person is described beside it (the pane's own test). A profile that only mentions an employer does not get the tab. A card with name, kind, description, founding date, contact details, the organisations it belongs to and contains, and its members; remote pictures are not loaded. It is the first tab when it is offered | AGPL-3.0-or-later | this repository |
| Mind map | `mindstr-pane.js` | A JSON page that is a Mindstr map: its top level has `nodes` and `connections` in the `https://mindstr.org/ns#` vocabulary (the pane's own test) | AGPL-3.0-or-later | https://github.com/solid-panes/mindstr |
| Person | `person-pane.js` | A JSON-LD page that describes a person: a node of type `Person` (schema.org or FOAF) as the document, in its `@graph`, or as its `mainEntity` / `about` / `primaryTopic` (the pane's own test). A card with name, job, organisation and contact details; a switcher when the file has several people. Remote pictures are not loaded | AGPL-3.0-or-later | this repository |
| Notes | `notes-pane.js` | Markdown pages | MIT (`notes-pane.LICENSE`) | https://github.com/solid-panes/notes |
| JSON | `json-pane.js` | Any JSON or JSON Lines page | AGPL-3.0-or-later | https://github.com/solid-panes/json |

`panes.json` records the commit and SHA-256 of each copy. The order above is the order of the tabs: the most specific pane first. Each pane can be switched off in the options.

## Privacy

**No network requests, no data collected.**

Exactly what that means:

- **The extension requests nothing.** It reads the text the browser has already loaded and draws it on the same page. A pane that asks for the page's own address is answered from that text; a pane that asks for any other address is refused with an error, and nothing is sent. This covers `fetch`, which is the only way the three bundled panes ask for anything.
  - JSON pane: given the text directly. Its picture previews and its "peek" at a linked document are switched off.
  - Notes pane: its read of the note is answered from the page. Its read of the folder listing (for previous / next) and its check that a `[[link]]` exists are refused, so there is no previous / next, and a `[[name]]` link points at `name.md` beside the note without being checked.
  - Mind map pane: its read of the map is answered from the page.
- **Pictures of people are not loaded.** The Person pane shows initials and an "open picture" link; only a picture held in the document itself (a `data:` address) is drawn. The Profile pane draws `<img>` elements, so the host holds them back: a `data:` picture is drawn; in place of any other there is a button of the picture's size, and the picture is requested only if you click it.
- **Contexts and linked documents are not fetched.** For the Profile pane the page is read as linked data without a request: `https://schema.org/` is answered from a small copy inside the extension; a page with any other remote `@context` (or an `@import`) is not read as linked data and does not get the Profile tab. The pane's reads of other documents (`rdfs:seeAlso`, a project's or a friend's own file) are refused at once, so it shows what the page itself says.
- **Pictures in Markdown are not loaded.** The Notes pane does not draw pictures: `![a tree](https://example.org/tree.png)` is shown as `!` and a link with the text "a tree". The picture is requested only if you click the link, as with any link.
- **Links are ordinary links.** A link in a note, a node that opens another map and a link to another JSON document all load the new page in the normal way (`location.assign` or the link itself), and the extension then draws that page if it is a kind it knows. Links to other sites from a mind map open in a new tab. **Open in SolidOS** is a link to `https://solidos.org/docs/browser/?uri=` followed by the page's address: that site sees the address only if you click it. The link can be switched off in the options.
- **Styles load nothing.** The panes' CSS names no fonts or pictures to fetch, and the host takes out any `url(...)` or `@import` before it uses a pane's CSS.
- No analytics, no remote code, no remote fonts. The only permission is `storage`, which keeps your settings (on/off, largest file, panes switched off, the link, the last tab chosen) in this browser.
- The code is plain, unbundled JavaScript: what is in this folder is what runs.

## Install (unpacked)

Not in the Chrome or Firefox stores yet. Get the folder first: `git clone https://github.com/solid-panes/extension`, or download and unzip https://github.com/solid-panes/extension/archive/refs/heads/gh-pages.zip.

### Chrome, Edge, Brave and other Chromium browsers

1. Open `chrome://extensions` (Edge: `edge://extensions`, Brave: `brave://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose that folder (the one with `manifest.json` in it).
4. To view local files, open the extension's **Details** and turn on **Allow access to file URLs**.

### Firefox 140 or later

1. Open `about:config` and set `devtools.jsonview.enabled` to `false`. Otherwise Firefox's own JSON viewer takes the page first.
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and choose `manifest.json` in this folder. A temporary add-on is removed when Firefox restarts.
3. Firefox treats `<all_urls>` as optional for Manifest V3 add-ons. If pages are not taken over, open the add-on's **Permissions** tab in `about:addons` and allow it on all sites.

## Options

Right-click the toolbar icon (or open the extension's details) and choose **Options**:

- **Show JSON, Markdown and mind map pages in the viewer**: on or off, for everything.
- **Largest file to open, in MB** (default 50). Bigger files are left as the browser shows them.
- **Show the "Open in SolidOS" link** (default on).
- **Panes**: the bundled panes, each with its licence, its source and an on/off switch. A pane switched off is never offered; a page with no pane left is shown as the browser shows it.

## What it opens

- **JSON**: any response whose `Content-Type` is `application/json` or ends in `+json` (`application/ld+json`, `application/activity+json`, …), using JSONView's test `^application/([\w!#$&.\-^+]+\+)?json($|;)`.
- **JSON as text**: `text/plain` responses whose body is a single `<pre>` holding valid JSON (JSON Formatter's test, plus a parse), or JSON Lines: several lines, each of which parses on its own.
- **JSON Lines**: `application/jsonl`, `application/x-ndjson`, `application/ndjson`, `application/json-seq`, `application/x-jsonlines`, where the browser shows them as a page (Chromium downloads content types it does not know, and a download never reaches an extension). A JSON Lines file served as `application/json` is taken over like any JSON page, and the viewer reads it line by line; there a line that does not parse is an error row in place.
- **Markdown**: `text/markdown` or `text/x-markdown`, or a `text/plain` page whose address ends in `.md` or `.markdown` (this is how raw.githubusercontent.com serves them).
- **Mind maps**: a JSON page that the Mind map pane accepts. The host hands the pane's own `label()` the names of the document's top-level keys, expanded with the document's inline `@context`; the pane says yes when `nodes` and `connections` are both in the Mindstr vocabulary. Such a page gets two tabs, Mind map and JSON.
- **Profiles**: a JSON-LD page that the Profile pane accepts (see "The real store" below). It comes before Person and JSON, and after Organisation when that tab is offered.
- **Organisations**: a JSON-LD page that the Organisation pane accepts: one that is about an organisation, not one that merely mentions it. It is the first tab, before Profile and Person.
- **People**: a JSON page that the Person pane accepts. Its `label()` reads the page text the host already has (`context.source.text`) and says yes when a node of type `Person` (schema.org or FOAF) is the document, an item of its `@graph`, or its `mainEntity` / `about` / `primaryTopic`; the text must also contain `@context`. Such a page gets two tabs, Person and JSON. The card opens on the person the address's `#fragment` names, else the first; a file with several people has a switcher. A person only mentioned deeper down (an author, a founder) does not count.
- Nothing else. HTML pages, and text files that are neither JSON nor called `.md`, are left alone. An invalid JSON response gets an error card with the line and column.

## How it works

- `content.js` (with the modules in `host/`) runs at `document_start` on every page and returns at once unless the content type matches. For a page it knows, it hides the page (so the raw text does not flash), waits for the body, takes the text of the single `<pre>`, loads the panes that could fit from the extension with `import()`, and asks each one's `label(subject, context)`. The first that fits is drawn in place of the page; the others are drawn when their tab is first chosen, and kept, so switching back is instant. The original page is kept for **Raw**.
- **The shim** gives every pane the same `subject` (`uri`, `value`, `doc()`) and `context`: `dom`; `session.store` with `sym`, `each`, `any`, `statementsMatching` and `fetcher._fetch` / `fetcher.load` (only what the three panes call); `getOutliner().GotoSubject` and `navigate`, both of which are `location.assign`; and the hooks `source` (also read by the Person pane's `label()`), `shadow`, `imagePreviews: false`, `peek: false`. The content script's own `fetch` is replaced by the same answer-from-the-page function, for a pane that calls `fetch` by name; the page's `fetch` is a different object and is not touched.
- **Styles under a strict page policy.** Every pane is drawn inside a shadow root. A pane puts its CSS in a `<style>` element, which a strict `Content-Security-Policy` (for example `default-src 'none'`) blocks; so before the pane goes into the page the host moves each `<style>` into a constructed stylesheet, which the policy allows, and watches for any added later. (The JSON pane does this for itself.) The tab icons are the panes' own SVG icons rebuilt as elements, since an `<img>` with a `data:` address would be blocked too.
- **The real store.** The Profile pane reads an RDF store, as every SolidOS pane written for profiles does. For a pane marked `store: 'rdf'` in `pane-list.js`, and only when the page text contains what the pane needs (`Person`) and has an `@context`, `host/store.js` loads the vendored **rdflib 2.4.1** (`vendor/rdflib-2.4.1/`, the same two unchanged files the pane runner uses; MIT, with jsonld.js, BSD-3-Clause, in the second) by `import()` into the content script's own world, and parses the page text into a graph with the page address as base. The pane is asked about the node the address names with its `#fragment`; without one, about the document's main person (the document itself, its `primaryTopic` / `mainEntity`, else the first person in the file). The store's fetcher answers `load()` for the page itself and refuses everything else immediately. No `<script>` is added to the page, and pages the pane is not asked about never load rdflib. Under a strict page policy a `data:` picture is blocked by the page (the browser logs the refusal) and the pane shows initials.
- The pane files and the two rdflib files are listed in `web_accessible_resources` so the content script can import them; a page can therefore tell the extension is installed.

## Files

| File | What |
|---|---|
| `manifest.json` | One Manifest V3 file for Chromium and Firefox (`browser_specific_settings.gecko`: id, `strict_min_version` 140.0, `data_collection_permissions` `["none"]`) |
| `pane-list.js` | The bundled panes, in order: name, file, what each opens, licence, source |
| `host/config.js` | Which features are on (tab bar, Viewer / Raw switch, Open in SolidOS link), and the kinds of page to look for, taken from the pane list. With `pane-list.js`, the one place that says what the build contains |
| `host/detect.js` | What kind of page this is: the content-type tests, the single `<pre>` test, JSON and JSON Lines in plain text, Markdown by address |
| `host/settings.js` | The user's settings from `storage.local`, with their defaults; remembers the last tab chosen |
| `host/shim.js` | The `subject` and `context` each pane is given: the store stub, navigation, and the fetch guard (the page's own address answered from its text, everything else refused) |
| `host/store.js` | A real RDF store for panes that need one: loads the vendored rdflib when such a pane is about to be asked, reads the page's JSON-LD into it (built-in copy of the schema.org context, no remote context fetched), a fetcher that only knows the page, and which node is the subject |
| `host/images.js` | Holds back remote pictures in a pane that draws `<img>`: a button in their place, loaded on a click |
| `host/styles.js` | Constructed stylesheets, and lifting a pane's `<style>` elements into them for strict page policies |
| `host/panes.js` | Which bundled panes fit the page; loading a pane's file; mounting it in a shadow root |
| `host/controls.js` | The tab bar, the Open in SolidOS link and the Viewer / Raw switch |
| `content.js` | The entry point: hides the page, calls the modules in order, keeps track of which pane is showing |
| `json-pane.js`, `notes-pane.js`, `mindstr-pane.js`, `profile-pane.js` | The panes, copied unchanged by `node tools/copy-pane.mjs` |
| `vendor/rdflib-2.4.1/` | rdflib 2.4.1's browser build (`rdflib.min.js`, MIT) and its JSON-LD part (`515.rdflib.min.js`: jsonld.js, BSD-3-Clause, and the others in its `LICENSE.txt`), copied unchanged by the same tool from the pane runner; loaded only for a pane that needs a real store |
| `person-pane.js` | The Person pane, written in this repository (not a copy) |
| `organization-pane.js` | The Organisation pane, written in this repository (not a copy) |
| `panes.json`, `notes-pane.LICENSE`, `profile-pane.LICENSE` | Written by the same tool: where each pane and vendored file came from (repository, commit or version, SHA-256), and the MIT licences of the Notes and Profile panes |
| `options.html`, `options.js`, `options.css` | The options page |
| `icons/` | `icon.svg` and the PNGs drawn from it by `node tools/make-icons.mjs` |

The host files are plain scripts, listed in order in the manifest's `content_scripts`; each adds its part to one object, `SOLID_PANE_HOST`, in the content script's own world. There is no build step, and they are not in `web_accessible_resources`, so a page cannot see them. A build with fewer panes is a shorter `pane-list.js` (and the matching pane files taken out of `web_accessible_resources`); a control is switched off in `host/config.js`.

Not part of the extension (nothing in `manifest.json` refers to them; leave them out of a store package): `index.html` and `og.png` (the landing page and its share picture, served by GitHub Pages), `.nojekyll`, and the rest of `tools/` (`og.html`, `og.mjs`, `og-sample.json`, `og-emblem.svg`, `atkinson.woff2`; `node tools/og.mjs` redraws `og.png`).

## Changes

### 0.0.6

- Organisation pane: a JSON-LD page that is about an organisation opens as a card, with its members as links (Organisation, Profile, Person and JSON tabs on a page that has all of them); offered only when an organisation is what the document is about; no remote pictures loaded
- "Open in SolidOS" names the thing the document is about (its main entity in either direction, else `#me`, else `#this`), from the JSON viewer kernel 0.0.2
- The kernel (the JSON viewer and its small host) now comes from https://github.com/solid-panes/json by pin (`kernel.json`); this repository is the panes viewer built on it

### 0.0.5

- Person pane: a JSON-LD page that describes a person opens as a card (Person and JSON tabs); no remote pictures loaded
- Profile pane: the SolidOS Profile pane, unchanged, as the first tab on such a page, reading a real RDF store built from the page (rdflib 2.4.1 bundled, loaded only then); no context, linked document or remote picture requested; permissions unchanged

### 0.0.4

- internal: host code split into modules; no change in behaviour

### 0.0.3

- A pane host: three panes bundled (JSON, Notes, Mind map), the right one chosen by the page.
- Markdown pages open in the Notes pane; Mindstr maps open in the Mind map pane, with JSON as a second tab.
- A tab bar when more than one pane fits; arrow keys move between tabs; the last choice is remembered.
- Options: a **Panes** list with an on/off switch for each.
- **Open in SolidOS**: a link beside the Viewer / Raw switch that opens the same address in the SolidOS data browser. It is only a link; it can be switched off.
- The Viewer / Raw buttons are 44 px high.
- Permissions unchanged: `storage` only. Still no network requests.

### 0.0.2

- JSON Lines / NDJSON: taken over by content type, or as `text/plain` when every line parses; shown as an array of records, with the table across records and the raw lines numbered. In a file served as JSON or JSON Lines, a bad line is an error row (`line 17: …`) and the header counts them (`12 lines · 1 error`).
- From the pane: **Level 1–4** (open the tree to a depth; <kbd>Alt</kbd>+<kbd>1</kbd> … <kbd>4</kbd> where the browser does not keep those keys for its tabs), **breadcrumbs** for the selected row (`$ › panes › 0 › name`, each one a jump), an empty `@id` shown as `""` · this document, and `id` / `type` and id-typed terms recognised for ActivityStreams, schema.org, security, DID and credentials contexts by their URL (nothing is fetched).
- Fixed, from the pane: the first click on a row could land on another row, because the path bar appeared under the pointer; a JSONPath such as `$.items[*].name` stopped after one result once a step reached 5,000 nodes.
- Permissions unchanged: `storage` only.

### 0.0.1

- First version: JSON and JSON-LD pages, Viewer / Raw switch, options.

## Not done yet

- Firefox: rewriting the `Content-Type` header so the extension wins over Firefox's built-in viewer without the `about:config` change. It needs the `webRequest` and `webRequestBlocking` permissions, host permissions and a background script, so it is left out to keep the only permission `storage`.
- Tested in Chromium only (headless, unpacked). Not yet loaded in Firefox, and not yet run through `web-ext lint`.
- Notes: previous / next and checked `[[links]]` need a folder listing, which would be a request, so they are not there.
- Response headers view and a `json` console global.

## Licence

The extension is [AGPL-3.0-or-later](LICENSE), copyright Melvin Carvalho. The bundled panes keep their own licences: `json-pane.js` and `mindstr-pane.js` are AGPL-3.0-or-later, `notes-pane.js` is MIT (see `notes-pane.LICENSE`).
