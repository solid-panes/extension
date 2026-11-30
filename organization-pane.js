// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Melvin Carvalho
//
// organization-pane.js — a read-only card for an organisation described in JSON-LD.
// Applies to a document with a node whose @type (or type) is an Organization in schema.org (or one
// of its common kinds), FOAF, vCard or the W3C Organization ontology: the document itself or an
// item of its @graph. The tab is offered only when an organisation is what the document is about
// (see aboutOrg). Opens on the organisation whose @id matches the fragment of the address,
// else on the document's main entity, else on the first one; a file with several gets a small
// switcher. Draws the name, kind, description, founding date, contact details, the organisations
// it belongs to and contains, and its members: those it lists, and the things in the same file
// that say they belong to it. Remote pictures are never loaded: initials are shown, with a link to
// the logo. It imports nothing, builds the DOM with createElement/textContent (never innerHTML),
// links only to http(s) and mailto addresses, and writes nothing.
//
// Licence: GNU AGPL 3.0 or later (see LICENSE).

const KINDS = ['Organization', 'Corporation', 'NGO', 'EducationalOrganization', 'CollegeOrUniversity', 'School', 'GovernmentOrganization', 'LocalBusiness', 'Consortium', 'Project', 'ResearchOrganization', 'ResearchProject', 'NewsMediaOrganization', 'SportsTeam', 'SportsOrganization', 'PerformingGroup', 'MusicGroup', 'LibrarySystem', 'MedicalOrganization', 'Airline', 'OnlineBusiness', 'FundingScheme', 'PoliticalParty', 'WorkersUnion', 'Cooperative']
const TYPES = new Set(KINDS.flatMap(k => [k, 'schema:' + k, 'https://schema.org/' + k, 'http://schema.org/' + k]).concat(['foaf:Organization', 'http://xmlns.com/foaf/0.1/Organization', 'vcard:Organization', 'http://www.w3.org/2006/vcard/ns#Organization', 'org:Organization', 'http://www.w3.org/ns/org#Organization']))
const HINT = /Organi[sz]ation|Corporation|NGO|Business|Project|Group|Team|School|University|Consortium|Party|Union|Cooperative|Airline|Library|FundingScheme/ // cheap test before parsing
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'
const MAIN = ['mainEntity', 'about', 'primaryTopic']
const BELONGS = ['memberOf', 'worksFor', 'affiliation'] // on a thing: says it belongs to an organisation
const ACCEPT = 'application/ld+json, application/json;q=0.9, */*;q=0.1'
const LABEL_MAX = 5e6 // label() does not parse a page larger than this
const STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, sans-serif'
const ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#1d4ed8"><path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v4h5a1 1 0 0 1 1 1v11h-6v-4h-2v4H4zm3-14v2h2V7H7zm0 4v2h2v-2H7zm0 4v2h2v-2H7zm4-8v2h1V7h-1zm0 4v2h1v-2h-1zm5 1v2h2v-2h-2zm0 4v2h2v-2h-2z"/></svg>')
// calm tile colours: [background, text]
const TINTS = [['#dbeafe', '#1e40af'], ['#dcfce7', '#166534'], ['#fef3c7', '#92400e'], ['#fce7f3', '#9d174d'], ['#ede9fe', '#5b21b6'], ['#ccfbf1', '#115e59'], ['#ffe4e6', '#9f1239']]

const CSS = `
.oc { box-sizing: border-box; width: 100%; margin: 0 auto; padding: 28px 16px 80px; background: #fff; color: #1f2430; font: 15px/1.5 ${STACK} }
.oc *, .oc *::before, .oc *::after { box-sizing: border-box }
.oc.organization-pane { max-width: 592px; margin: 0 auto }
.oc-switch { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 8px; margin: 0 0 16px; color: #667085; font-size: 13.5px }
.oc-count { flex: 0 0 auto; margin-right: 4px }
.oc-switch select { flex: 0 1 auto; min-width: 0; max-width: 100%; height: 34px; padding: 0 8px; border: 1px solid #d5d9e2; border-radius: 9px; background: #fff; color: #1f2430; font: 500 14px/1 ${STACK} }
.oc-switch button { width: 34px; height: 34px; padding: 0; border: 1px solid #d5d9e2; border-radius: 9px; background: #f7f8fa; color: #344054; font: 600 17px/1 ${STACK}; cursor: pointer }
.oc-switch button:hover { background: #eef0f4 }
.oc-switch button:focus-visible, .oc-switch select:focus-visible, .oc a:focus-visible, .oc-chip:focus-visible { outline: 3px solid #5b9bd5; outline-offset: 2px }
.oc-card { border: 1px solid #e4e7ec; border-radius: 18px; background: #fff; box-shadow: 0 1px 2px rgba(16, 24, 40, .04), 0 8px 24px rgba(16, 24, 40, .06); overflow: hidden }
.oc-head { padding: 32px 28px 24px; text-align: center; background: linear-gradient(180deg, #f7f9fc 0, #fff 100%) }
.oc-avatar { display: flex; align-items: center; justify-content: center; width: 104px; height: 104px; margin: 0 auto 16px; border-radius: 24px; overflow: hidden; border: 3px solid #fff; box-shadow: 0 0 0 1px #e4e7ec; font: 600 36px/1 ${STACK}; letter-spacing: .02em; user-select: none }
.oc-avatar img { display: block; width: 100%; height: 100%; object-fit: cover }
.oc-name { margin: 0; font-size: 26px; line-height: 1.2; font-weight: 700; letter-spacing: -.01em; color: #101828; overflow-wrap: anywhere }
.oc-role { margin: 6px 0 0; font-size: 15.5px; color: #475467; overflow-wrap: anywhere }
.oc-role b { font-weight: 600; color: #344054 }
.oc-about { max-width: 46ch; margin: 14px auto 0; color: #475467; overflow-wrap: anywhere }
.oc-list { margin: 0; padding: 4px 28px 14px }
.oc-row { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 4px 16px; padding: 12px 0; border-top: 1px solid #eef0f3 }
.oc-row dt { margin: 0; padding-top: 2px; font-size: 12px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: #7a8394 }
.oc-row dd { margin: 0; min-width: 0; overflow-wrap: anywhere }
.oc-row dd > div + div { margin-top: 3px }
.oc a { color: #0b5cad; text-decoration: none }
.oc a:hover { text-decoration: underline }
.oc-ext::after { content: ' \\2197'; font-size: .85em; color: #7a8394 }
.oc-chips { display: flex; flex-wrap: wrap; gap: 6px }
.oc-chip { display: inline-block; max-width: 100%; margin: 0; padding: 3px 11px; border: 1px solid #e0e4ea; border-radius: 999px; background: #f7f8fa; color: #344054; font: 500 14px/1.45 ${STACK}; overflow-wrap: anywhere }
button.oc-chip { cursor: pointer; color: #0b5cad; background: #f2f7fd; border-color: #d3e3f5 }
button.oc-chip:hover { background: #e6f0fb }
a.oc-chip { background: #fff }
a.oc-chip.oc-in { color: #0b5cad; background: #f2f7fd; border-color: #d3e3f5 }
a.oc-chip.oc-in:hover { background: #e6f0fb; text-decoration: none }
.oc-kind { margin: 0 0 8px; font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: #7a8394 }
.oc-msg { margin: 24px 4px; text-align: center; color: #5e6676 }
.oc-msg.oc-error { color: #a1263a }
@media (max-width: 480px) {
  .oc { padding: 16px 12px 80px }
  .oc-count { flex: 1 0 100%; margin: 0; text-align: center }
  .oc-switch select { flex: 1 1 0 }
  .oc-head { padding: 24px 18px 18px }
  .oc-avatar { width: 88px; height: 88px; font-size: 30px }
  .oc-name { font-size: 22px }
  .oc-list { padding: 2px 18px 10px }
  .oc-row { grid-template-columns: minmax(0, 1fr); gap: 2px; padding: 10px 0 }
}
`

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v)
const list = v => v == null ? [] : Array.isArray(v) ? v : [v]
const idOf = n => isObj(n) ? (typeof n['@id'] === 'string' ? n['@id'] : typeof n.id === 'string' ? n.id : null) : null
const typesOf = n => isObj(n) ? list(n['@type'] != null ? n['@type'] : n.type).filter(t => typeof t === 'string') : []
const isOrg = n => typesOf(n).some(t => TYPES.has(t))
const local = k => k.slice(Math.max(k.lastIndexOf('/'), k.lastIndexOf('#'), k.lastIndexOf(':')) + 1)

const PEOPLE = new Set(['Person', 'schema:Person', 'https://schema.org/Person', 'http://schema.org/Person', 'foaf:Person', 'http://xmlns.com/foaf/0.1/Person', 'vcard:Individual', 'http://www.w3.org/2006/vcard/ns#Individual'])
const OF_PAGE = ['mainEntityOfPage', 'isPrimaryTopicOf']

// Is an organisation what this document is about? The tab is offered only then, so that a person's
// profile that mentions an employer or a university does not get one. True when:
//   the address names one of them (its #fragment); an address that names some other thing in the
//   document (a person, say) means no;
//   or the document declares one as its main thing, in either direction (mainEntity / about /
//   primaryTopic, or the organisation's mainEntityOfPage / isPrimaryTopicOf);
//   or the document is one node and that node is an organisation;
//   or no person is described beside them (top level and @graph).
function aboutOrg (json, orgs, docUri, frag) {
  if (!orgs.length) return false
  const abs = u => { try { return new URL(u, docUri).href } catch (e) { return String(u) } }
  const isOne = v => { const id = idOf(v); return orgs.includes(v) || (id != null && orgs.some(o => idOf(o) != null && abs(idOf(o)) === abs(id))) }
  const nodes = []
  for (const top of Array.isArray(json) ? json : [json]) { if (!isObj(top)) continue; nodes.push(top); for (const g of list(top['@graph'])) if (isObj(g)) nodes.push(g) }
  if (frag && frag.length > 1) { // the address names a thing in this document: that thing decides
    if (orgs.some(o => idOf(o) != null && abs(idOf(o)) === docUri + frag)) return true
    if (nodes.some(n => idOf(n) != null && abs(idOf(n)) === docUri + frag)) return false
  }
  for (const n of nodes) { const p = props(n); for (const k of MAIN) if (list(p[k]).some(isOne)) return true }
  for (const o of orgs) { const p = props(o); for (const k of OF_PAGE) if (list(p[k]).some(v => { const id = typeof v === 'string' ? v : isObj(v) ? ('@id' in v ? v['@id'] : v.id) : null; return typeof id === 'string' && !id.includes('#') && abs(id) === docUri })) return true }
  if (!Array.isArray(json) && isOrg(json)) return true
  return !nodes.some(n => typesOf(n).some(t => PEOPLE.has(t)))
}

// The organisations a document describes, in order: the document itself and the items of its
// @graph. Ones only mentioned deeper down (an employer, a publisher) are not counted.
function findOrgs (json) {
  const out = []
  const add = n => { if (isOrg(n) && !out.includes(n)) out.push(n) }
  for (const top of Array.isArray(json) ? json : [json]) {
    if (!isObj(top)) continue
    add(top)
    for (const g of list(top['@graph'])) add(g)
  }
  return out
}

// a node's values by the local part of each key, so name, schema:name and foaf:name are one
function props (node) {
  const m = Object.create(null)
  if (!isObj(node)) return m
  for (const k of Object.keys(node)) {
    if (k[0] === '@') continue
    const l = local(k)
    if (l && !(l in m)) m[l] = node[k]
  }
  return m
}

const text = v => typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : isObj(v) && '@value' in v ? text(v['@value']) : ''
// "EducationalOrganization" -> "Educational organization"; "NGO" stays
const kindWords = t => { const l = local(t); if (/^[A-Z]+$/.test(l)) return l; const w = l.replace(/([a-z])([A-Z])/g, '$1 $2'); return w[0] + w.slice(1).toLowerCase() }

const pane = {
  name: 'organization-card',
  icon: ICON,

  // The host may hand over the text it already has (context.source.text); otherwise the store is
  // asked for a statement that something in the document is an organisation.
  label (subject, context) {
    try {
      const src = context && context.source
      if (src && typeof src.text === 'string') {
        const t = src.text
        if (t.length > LABEL_MAX || !t.includes('@context') || !HINT.test(t)) return null
        const json = JSON.parse(t)
        let docUri = ''; let frag = ''
        try { const u = new URL(src.url || (subject && subject.uri) || globalThis.location.href); frag = u.hash; u.hash = ''; docUri = u.href } catch (e) {}
        return aboutOrg(json, findOrgs(json), docUri, frag) ? 'Organisation' : null
      }
      const store = context && context.session && context.session.store
      if (!store || !subject || typeof subject.doc !== 'function') return null
      const type = store.sym ? store.sym(RDF_TYPE) : { termType: 'NamedNode', value: RDF_TYPE }
      const typed = store.statementsMatching(null, type, null, subject.doc())
      const orgs = typed.filter(st => st.object && TYPES.has(st.object.value)).map(st => st.subject.value)
      if (!orgs.length) return null
      if (orgs.includes(subject.uri)) return 'Organisation' // the thing asked about is one
      if (subject.uri !== subject.doc().uri) return null // asked about some other thing in the document
      // asked about the document: only when it says an organisation is its main thing, or describes no person
      const main = store.statementsMatching(subject.doc(), null, null, subject.doc()).some(st => MAIN.includes(local(st.predicate.value)) && orgs.includes(st.object.value)) ||
        store.statementsMatching(null, null, subject.doc(), subject.doc()).some(st => OF_PAGE.includes(local(st.predicate.value)) && orgs.includes(st.subject.value))
      return main || !typed.some(st => st.object && PEOPLE.has(st.object.value)) ? 'Organisation' : null
    } catch (e) { return null }
  },

  render (subject, context) {
    const dom = context.dom
    const store = context.session && context.session.store
    const win = dom.defaultView || globalThis
    const el = (tag, cls, txt) => { const e = dom.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e }

    const root = el('div', 'oc organization-pane')
    const style = el('style'); style.textContent = CSS; root.appendChild(style)
    const msg = root.appendChild(el('p', 'oc-msg', 'Loading…'))

    const docUri = subject.doc().uri
    const doFetch = (store && store.fetcher && store.fetcher._fetch) || (typeof fetch === 'function' ? fetch.bind(globalThis) : null)
    if (!doFetch) { msg.textContent = 'This page cannot read the document.'; msg.className = 'oc-msg oc-error'; return root }
    Promise.resolve()
      .then(() => doFetch(docUri, { headers: { Accept: ACCEPT }, cache: 'no-store' }))
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() })
      .then(json => {
        const orgs = findOrgs(json)
        if (!orgs.length) throw new Error('no organisation is described here')
        msg.remove(); show(json, orgs)
      })
      .catch(e => { msg.textContent = 'Could not read the organisation: ' + (e.message || e); msg.className = 'oc-msg oc-error' })

    const abs = u => { try { return new URL(u, docUri).href } catch (e) { return String(u) } }
    // an address that may be linked: http(s) only, relative ones resolved against the document
    const web = u => { try { const x = new URL(String(u).trim(), docUri); return /^https?:$/.test(x.protocol) ? x.href : null } catch (e) { return null } }
    // a link's text: host and path; for an address on the same site as the document, the file name alone
    const short = u => {
      try {
        const x = new URL(u); const tail = x.search + x.hash
        if (x.origin === new URL(docUri).origin) return (x.pathname.split('/').filter(Boolean).pop() || x.host) + tail
        return (x.host.replace(/^www\./, '') + x.pathname.replace(/\/$/, '') + tail) || u
      } catch (e) { return u }
    }
    function link (href, label, cls) {
      const a = el('a', cls || 'oc-ext', label)
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'
      return a
    }

    function show (json, orgs) {
      // every node in the document; those with an @id are indexed to resolve references (the fullest copy wins)
      const index = new Map()
      const all = []
      const walk = (v, depth) => {
        if (depth > 12 || !v || typeof v !== 'object') return
        if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return }
        const id = idOf(v)
        if (id != null) { const key = abs(id); const had = index.get(key); if (!had || Object.keys(v).length > Object.keys(had).length) index.set(key, v) }
        all.push(v)
        for (const k of Object.keys(v)) if (k !== '@context') walk(v[k], depth + 1)
      }
      walk(json, 0)
      const node = v => { const id = idOf(v); return (id != null && index.get(abs(id))) || v }
      const nameOf = v => {
        const t = text(v); if (t) return t
        const p = props(node(v))
        return text(list(p.name)[0]) || text(p.legalName) || [text(p.givenName), text(p.familyName)].filter(Boolean).join(' ') || text(p.fn) || text(p.nick) || ''
      }
      const urlOf = v => typeof v === 'string' ? v : isObj(v) ? (idOf(v) || text(props(v).url) || text(props(v).contentUrl) || '') : ''
      const orgName = (o, i) => nameOf(o) || (idOf(o) && idOf(o).includes('#') ? idOf(o).split('#').pop() : '') || 'Organisation ' + (i + 1)

      let frag = ''
      try {
        const u = new URL((context.source && context.source.url) || win.location.href)
        if (u.href.split('#')[0] === docUri) frag = u.hash
      } catch (e) {}
      if (!frag && subject.uri.includes('#')) frag = subject.uri.slice(subject.uri.indexOf('#'))
      let at = frag.length > 1 ? orgs.findIndex(o => idOf(o) != null && abs(idOf(o)) === docUri + frag) : -1
      if (at < 0) { // the document's main entity, when it is one of the organisations
        for (const n of all) {
          const p = props(n)
          for (const k of MAIN) for (const m of list(p[k])) { const j = orgs.indexOf(node(m)); if (at < 0 && j >= 0) at = j }
        }
      }
      if (at < 0) at = 0

      let pick = null
      if (orgs.length > 1) {
        const nav = root.appendChild(el('div', 'oc-switch'))
        nav.setAttribute('role', 'group')
        nav.setAttribute('aria-label', 'Organisations in this file')
        nav.appendChild(el('span', 'oc-count', orgs.length + ' organisations in this file'))
        const step = (txt, label, d) => { const b = nav.appendChild(el('button', null, txt)); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.addEventListener('click', () => go((at + d + orgs.length) % orgs.length)) }
        step('‹', 'Previous organisation', -1)
        pick = nav.appendChild(el('select'))
        pick.setAttribute('aria-label', 'Organisation')
        orgs.forEach((o, i) => { const op = pick.appendChild(el('option', null, orgName(o, i))); op.value = String(i) })
        pick.addEventListener('change', () => go(Number(pick.value)))
        step('›', 'Next organisation', 1)
      }
      const holder = root.appendChild(el('div'))
      function go (i) { at = i; if (pick) pick.value = String(i); holder.replaceChildren(card(orgs[i], i)) }
      go(at)

      function card (org, i) {
        const p = props(org)
        const name = orgName(org, i)
        const box = el('article', 'oc-card')
        const head = box.appendChild(el('header', 'oc-head'))

        // logo: a data: image is shown; a remote one is never loaded, initials stand in for it
        const pics = [p.logo, p.image, p.img, p.depiction].flatMap(list).map(urlOf).filter(Boolean)
        const avatar = head.appendChild(el('div', 'oc-avatar'))
        const words = name.split(/\s+/).filter(Boolean)
        const initials = ((words[0] || '?')[0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
        let h = 0; for (const c of name) h = (h * 31 + c.codePointAt(0)) >>> 0
        const tint = TINTS[h % TINTS.length]
        avatar.style.background = tint[0]; avatar.style.color = tint[1]
        avatar.setAttribute('aria-hidden', 'true')
        const useInitials = () => { avatar.replaceChildren(dom.createTextNode(initials)) }
        const inline = pics.find(u => /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(u))
        if (inline) { const im = avatar.appendChild(el('img')); im.alt = ''; im.addEventListener('error', useInitials); im.src = inline } else useInitials()

        const kind = typesOf(org).filter(t => TYPES.has(t)).map(kindWords)[0]
        if (kind) head.appendChild(el('p', 'oc-kind', kind === 'Organization' ? 'Organisation' : kind))
        head.appendChild(el('h1', 'oc-name', name))
        const also = [p.legalName, p.alternateName].flatMap(list).map(text).find(t => t && t !== name)
        const slogan = text(list(p.slogan)[0])
        if (also || slogan) head.appendChild(el('p', 'oc-role', [also, slogan].filter(Boolean).join(' · ')))
        const about = [p.description, p.disambiguatingDescription, p.note].flatMap(list).map(text).find(Boolean)
        if (about) head.appendChild(el('p', 'oc-about', about.length > 600 ? about.slice(0, 600).trimEnd() + '…' : about))

        const dl = el('dl', 'oc-list')
        const row = (label, items) => { // items: DOM nodes, one per line
          if (!items.length) return null
          const r = dl.appendChild(el('div', 'oc-row'))
          r.appendChild(el('dt', null, label))
          const dd = r.appendChild(el('dd'))
          for (const it of items) dd.appendChild(el('div')).appendChild(it)
          return dd
        }
        const uniq = a => [...new Set(a)]
        const span = t => el('span', null, t)
        const day = v => {
          const s = text(list(v)[0]); if (!s) return ''
          const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(s)
          if (m) { try { return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) } catch (e) {} }
          return s
        }
        // A chip for another thing. One in this file: another organisation switches the card; any
        // other thing is a link to it (the address gains its #fragment, so a pane for that thing
        // can take over). One elsewhere is an outside link; with no address it is plain text.
        const chipFor = v => {
          const id = idOf(v); const label = nameOf(v); const u = id != null ? web(id) : web(urlOf(v))
          if (id != null && abs(id).split('#')[0] === docUri && abs(id).includes('#')) {
            const j = orgs.indexOf(node(v))
            if (j >= 0) { const b = el('button', 'oc-chip', orgName(orgs[j], j)); b.type = 'button'; b.title = 'Show ' + orgName(orgs[j], j); b.addEventListener('click', () => go(j)); return b }
            const a = el('a', 'oc-chip oc-in', label || abs(id).split('#').pop()); a.href = abs(id); return a
          }
          if (label) return u ? link(u, label, 'oc-chip oc-ext') : el('span', 'oc-chip', label)
          return u ? link(u, short(u), 'oc-chip oc-ext') : null
        }
        const chips = (label, values) => {
          const seen = new Set(); const c = el('div', 'oc-chips')
          for (const v of values) { const key = idOf(v) != null ? abs(idOf(v)) : nameOf(v); if (!key || seen.has(key)) continue; seen.add(key); const ch = chipFor(v); if (ch) c.appendChild(ch) }
          if (c.firstChild) row(label, [c])
        }

        const founded = day(p.foundingDate)
        if (founded) row('Founded', [span(founded)])
        const ended = day(p.dissolutionDate)
        if (ended) row('Dissolved', [span(ended)])
        chips('Founder', [p.founder, p.founders].flatMap(list))

        const homes = uniq([p.url, p.homepage].flatMap(list).map(v => web(urlOf(v))).filter(Boolean))
        row('Website', homes.map(u => link(u, short(u))))
        const mails = uniq([p.email, p.mbox].flatMap(list).map(v => (text(v) || urlOf(v)).replace(/^mailto:/i, '').trim()).filter(m => /^[^\s@<>"'?&]+@[^\s@<>"'?&]+$/.test(m)))
        row('Email', mails.map(m => link('mailto:' + m, m, 'oc-mail')))
        const phones = uniq([p.telephone, p.phone].flatMap(list).map(v => (text(v) || urlOf(v)).replace(/^tel:/i, '').trim()).filter(Boolean))
        row('Telephone', phones.map(span))
        const same = uniq(list(p.sameAs).map(v => web(urlOf(v))).filter(u => u && !homes.includes(u)))
        row('Also at', same.map(u => link(u, short(u))))

        const place = v => {
          const t = text(v); if (t) return t
          const a = props(node(v))
          const parts = [text(a.streetAddress), [text(a.postalCode), text(a.addressLocality)].filter(Boolean).join(' '), text(a.addressRegion), nameOf(list(a.addressCountry)[0])].filter(Boolean)
          if (parts.length) return parts.join(', ')
          const inner = list(a.address)[0]
          return [text(list(a.name)[0]), inner && inner !== v ? place(inner) : ''].filter(Boolean).join(', ')
        }
        row('Address', uniq(list(p.address).map(place).filter(Boolean)).map(span))
        row('Location', uniq([p.location, p.areaServed, p.foundingLocation].flatMap(list).map(place).filter(Boolean)).map(span))

        chips('Part of', [p.parentOrganization, p.memberOf].flatMap(list))
        chips('Includes', [p.subOrganization, p.department].flatMap(list))

        // members: those the organisation lists, then the things in this file that say they belong to it
        const me = idOf(org) != null ? abs(idOf(org)) : null
        const says = me == null ? [] : all.filter(n => n !== org && idOf(n) != null && Object.keys(n).length > 1 && BELONGS.some(k => list(props(n)[k]).some(v => idOf(v) != null && abs(idOf(v)) === me)))
        chips('Members', [p.member, p.members, p.employee, p.employees, p.hasMember].flatMap(list).concat(says))

        const topics = uniq([p.knowsAbout, p.keywords].flatMap(list).flatMap(v => typeof v === 'string' ? v.split(',') : [nameOf(v)]).map(t => String(t).trim()).filter(Boolean))
        if (topics.length) { const c = el('div', 'oc-chips'); for (const t of topics) c.appendChild(el('span', 'oc-chip', t)); row('About', [c]) }

        const remote = pics.map(web).find(Boolean)
        if (remote) row('Logo', [link(remote, 'open logo')])

        if (dl.firstChild) box.appendChild(dl)
        return box
      }
    }

    return root
  }
}

export default pane
