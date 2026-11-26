// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Melvin Carvalho
//
// person-pane.js — a read-only card for a person described in JSON-LD.
// Applies to a document with a node whose @type (or type) is Person in schema.org or FOAF: the
// document itself, an item of its @graph, or its mainEntity / about / primaryTopic. Opens on the
// person whose @id matches the fragment of the address, else on the first one; a file with several
// people gets a small switcher. Draws the name, job, organisation, description and the contact
// details that are present. Remote pictures are never loaded: initials are shown, with a link to
// the picture. It imports nothing, builds the DOM with createElement/textContent (never
// innerHTML), links only to http(s) and mailto addresses, and writes nothing.
//
// Licence: GNU AGPL 3.0 or later (see LICENSE).

const TYPES = new Set(['Person', 'schema:Person', 'https://schema.org/Person', 'http://schema.org/Person', 'foaf:Person', 'http://xmlns.com/foaf/0.1/Person'])
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'
const MAIN = ['mainEntity', 'about', 'primaryTopic', 'foaf:primaryTopic', 'schema:mainEntity', 'schema:about']
const ACCEPT = 'application/ld+json, application/json;q=0.9, */*;q=0.1'
const LABEL_MAX = 5e6 // label() does not parse a page larger than this
const STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, sans-serif'
const ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#0f766e"><circle cx="12" cy="8.2" r="4.2"/><path d="M3.8 20.5c.6-4.3 4-6.6 8.2-6.6s7.6 2.3 8.2 6.6c.1.6-.4 1-1 1H4.8c-.6 0-1.1-.4-1-1z"/></svg>')
// calm avatar colours: [background, text]
const TINTS = [['#dbeafe', '#1e40af'], ['#dcfce7', '#166534'], ['#fef3c7', '#92400e'], ['#fce7f3', '#9d174d'], ['#ede9fe', '#5b21b6'], ['#ccfbf1', '#115e59'], ['#ffe4e6', '#9f1239']]

const CSS = `
.pc { box-sizing: border-box; width: 100%; margin: 0 auto; padding: 28px 16px 80px; background: #fff; color: #1f2430; font: 15px/1.5 ${STACK} }
.pc *, .pc *::before, .pc *::after { box-sizing: border-box }
.pc.person-pane { max-width: 592px; margin: 0 auto }
.pc-switch { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 8px; margin: 0 0 16px; color: #667085; font-size: 13.5px }
.pc-count { flex: 0 0 auto; margin-right: 4px }
.pc-switch select { flex: 0 1 auto; min-width: 0; max-width: 100%; height: 34px; padding: 0 8px; border: 1px solid #d5d9e2; border-radius: 9px; background: #fff; color: #1f2430; font: 500 14px/1 ${STACK} }
.pc-switch button { width: 34px; height: 34px; padding: 0; border: 1px solid #d5d9e2; border-radius: 9px; background: #f7f8fa; color: #344054; font: 600 17px/1 ${STACK}; cursor: pointer }
.pc-switch button:hover { background: #eef0f4 }
.pc-switch button:focus-visible, .pc-switch select:focus-visible, .pc a:focus-visible, .pc-chip:focus-visible { outline: 3px solid #5b9bd5; outline-offset: 2px }
.pc-card { border: 1px solid #e4e7ec; border-radius: 18px; background: #fff; box-shadow: 0 1px 2px rgba(16, 24, 40, .04), 0 8px 24px rgba(16, 24, 40, .06); overflow: hidden }
.pc-head { padding: 32px 28px 24px; text-align: center; background: linear-gradient(180deg, #f7f9fc 0, #fff 100%) }
.pc-avatar { display: flex; align-items: center; justify-content: center; width: 104px; height: 104px; margin: 0 auto 16px; border-radius: 50%; overflow: hidden; border: 3px solid #fff; box-shadow: 0 0 0 1px #e4e7ec; font: 600 36px/1 ${STACK}; letter-spacing: .02em; user-select: none }
.pc-avatar img { display: block; width: 100%; height: 100%; object-fit: cover }
.pc-name { margin: 0; font-size: 26px; line-height: 1.2; font-weight: 700; letter-spacing: -.01em; color: #101828; overflow-wrap: anywhere }
.pc-role { margin: 6px 0 0; font-size: 15.5px; color: #475467; overflow-wrap: anywhere }
.pc-role b { font-weight: 600; color: #344054 }
.pc-about { max-width: 46ch; margin: 14px auto 0; color: #475467; overflow-wrap: anywhere }
.pc-list { margin: 0; padding: 4px 28px 14px }
.pc-row { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 4px 16px; padding: 12px 0; border-top: 1px solid #eef0f3 }
.pc-row dt { margin: 0; padding-top: 2px; font-size: 12px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: #7a8394 }
.pc-row dd { margin: 0; min-width: 0; overflow-wrap: anywhere }
.pc-row dd > div + div { margin-top: 3px }
.pc a { color: #0b5cad; text-decoration: none }
.pc a:hover { text-decoration: underline }
.pc-ext::after { content: ' \\2197'; font-size: .85em; color: #7a8394 }
.pc-chips { display: flex; flex-wrap: wrap; gap: 6px }
.pc-chip { display: inline-block; max-width: 100%; margin: 0; padding: 3px 11px; border: 1px solid #e0e4ea; border-radius: 999px; background: #f7f8fa; color: #344054; font: 500 14px/1.45 ${STACK}; overflow-wrap: anywhere }
button.pc-chip { cursor: pointer; color: #0b5cad; background: #f2f7fd; border-color: #d3e3f5 }
button.pc-chip:hover { background: #e6f0fb }
a.pc-chip { background: #fff }
.pc-msg { margin: 24px 4px; text-align: center; color: #5e6676 }
.pc-msg.pc-error { color: #a1263a }
@media (max-width: 480px) {
  .pc { padding: 16px 12px 80px }
  .pc-count { flex: 1 0 100%; margin: 0; text-align: center }
  .pc-switch select { flex: 1 1 0 }
  .pc-head { padding: 24px 18px 18px }
  .pc-avatar { width: 88px; height: 88px; font-size: 30px }
  .pc-name { font-size: 22px }
  .pc-list { padding: 2px 18px 10px }
  .pc-row { grid-template-columns: minmax(0, 1fr); gap: 2px; padding: 10px 0 }
}
`

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v)
const list = v => v == null ? [] : Array.isArray(v) ? v : [v]
const idOf = n => isObj(n) ? (typeof n['@id'] === 'string' ? n['@id'] : typeof n.id === 'string' ? n.id : null) : null
const isPerson = n => isObj(n) && list(n['@type'] != null ? n['@type'] : n.type).some(t => typeof t === 'string' && TYPES.has(t))

// The people a document describes, in order: the document itself, the items of its @graph, and
// its main entity. People only mentioned deeper down (an author, a contributor) are not counted.
function findPeople (json) {
  const out = []
  const add = n => { if (isPerson(n) && !out.includes(n)) out.push(n) }
  for (const top of Array.isArray(json) ? json : [json]) {
    if (!isObj(top)) continue
    add(top)
    for (const g of list(top['@graph'])) add(g)
    for (const k of MAIN) for (const m of list(top[k])) add(m)
  }
  return out
}

// a node's values by the local part of each key, so name, schema:name and foaf:name are one
function props (node) {
  const m = Object.create(null)
  if (!isObj(node)) return m
  for (const k of Object.keys(node)) {
    if (k[0] === '@') continue
    const l = k.slice(Math.max(k.lastIndexOf('/'), k.lastIndexOf('#'), k.lastIndexOf(':')) + 1)
    if (l && !(l in m)) m[l] = node[k]
  }
  return m
}

const text = v => typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : isObj(v) && '@value' in v ? text(v['@value']) : ''

const pane = {
  name: 'person-card',
  icon: ICON,

  // The host may hand over the text it already has (context.source.text); otherwise the store is
  // asked for a statement that something in the document is a Person.
  label (subject, context) {
    try {
      const src = context && context.source
      if (src && typeof src.text === 'string') {
        const t = src.text
        if (t.length > LABEL_MAX || !t.includes('@context') || !t.includes('Person')) return null
        return findPeople(JSON.parse(t)).length ? 'Person' : null
      }
      const store = context && context.session && context.session.store
      if (!store || !subject || typeof subject.doc !== 'function') return null
      const type = store.sym ? store.sym(RDF_TYPE) : { termType: 'NamedNode', value: RDF_TYPE }
      return store.statementsMatching(null, type, null, subject.doc()).some(st => st.object && TYPES.has(st.object.value)) ? 'Person' : null
    } catch (e) { return null }
  },

  render (subject, context) {
    const dom = context.dom
    const store = context.session && context.session.store
    const win = dom.defaultView || globalThis
    const el = (tag, cls, txt) => { const e = dom.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e }

    const root = el('div', 'pc person-pane')
    const style = el('style'); style.textContent = CSS; root.appendChild(style)
    const msg = root.appendChild(el('p', 'pc-msg', 'Loading…'))

    const docUri = subject.doc().uri
    const doFetch = (store && store.fetcher && store.fetcher._fetch) || (typeof fetch === 'function' ? fetch.bind(globalThis) : null)
    if (!doFetch) { msg.textContent = 'This page cannot read the document.'; msg.className = 'pc-msg pc-error'; return root }
    Promise.resolve()
      .then(() => doFetch(docUri, { headers: { Accept: ACCEPT }, cache: 'no-store' }))
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() })
      .then(json => {
        const people = findPeople(json)
        if (!people.length) throw new Error('no person is described here')
        msg.remove(); show(json, people)
      })
      .catch(e => { msg.textContent = 'Could not read the person: ' + (e.message || e); msg.className = 'pc-msg pc-error' })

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
      const a = el('a', cls || 'pc-ext', label)
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'
      return a
    }

    function show (json, people) {
      // every node in the document that has an @id, to resolve references; the fullest copy wins
      const index = new Map()
      const walk = (v, depth) => {
        if (depth > 12 || !v || typeof v !== 'object') return
        if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return }
        const id = idOf(v)
        if (id != null) { const key = abs(id); const had = index.get(key); if (!had || Object.keys(v).length > Object.keys(had).length) index.set(key, v) }
        for (const k of Object.keys(v)) if (k !== '@context') walk(v[k], depth + 1)
      }
      walk(json, 0)
      const node = v => { const id = idOf(v); return (id != null && index.get(abs(id))) || v }
      const nameOf = v => {
        const t = text(v); if (t) return t
        const p = props(node(v))
        return text(list(p.name)[0]) || [text(p.givenName), text(p.familyName)].filter(Boolean).join(' ') || text(p.legalName) || text(p.nick) || ''
      }
      const urlOf = v => typeof v === 'string' ? v : isObj(v) ? (idOf(v) || text(props(v).url) || text(props(v).contentUrl) || '') : ''
      const personName = (p, i) => nameOf(p) || (idOf(p) && idOf(p).includes('#') ? idOf(p).split('#').pop() : '') || 'Person ' + (i + 1)

      let frag = ''
      try {
        const u = new URL((context.source && context.source.url) || win.location.href)
        if (u.href.split('#')[0] === docUri) frag = u.hash
      } catch (e) {}
      if (!frag && subject.uri.includes('#')) frag = subject.uri.slice(subject.uri.indexOf('#'))
      let at = frag.length > 1 ? people.findIndex(p => idOf(p) != null && abs(idOf(p)) === docUri + frag) : -1
      if (at < 0) at = 0

      let pick = null
      if (people.length > 1) {
        const nav = root.appendChild(el('div', 'pc-switch'))
        nav.setAttribute('role', 'group')
        nav.setAttribute('aria-label', 'People in this file')
        nav.appendChild(el('span', 'pc-count', people.length + ' people in this file'))
        const step = (txt, label, d) => { const b = nav.appendChild(el('button', null, txt)); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.addEventListener('click', () => go((at + d + people.length) % people.length)) }
        step('‹', 'Previous person', -1)
        pick = nav.appendChild(el('select'))
        pick.setAttribute('aria-label', 'Person')
        people.forEach((p, i) => { const o = pick.appendChild(el('option', null, personName(p, i))); o.value = String(i) })
        pick.addEventListener('change', () => go(Number(pick.value)))
        step('›', 'Next person', 1)
      }
      const holder = root.appendChild(el('div'))
      function go (i) { at = i; if (pick) pick.value = String(i); holder.replaceChildren(card(people[i], i)) }
      go(at)

      function card (person, i) {
        const p = props(person)
        const name = personName(person, i)
        const box = el('article', 'pc-card')
        const head = box.appendChild(el('header', 'pc-head'))

        // picture: a data: image is shown; a remote one is never loaded, initials stand in for it
        const pics = [p.image, p.img, p.depiction, p.photo].flatMap(list).map(urlOf).filter(Boolean)
        const avatar = head.appendChild(el('div', 'pc-avatar'))
        const words = name.split(/\s+/).filter(Boolean)
        const initials = ((words[0] || '?')[0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
        let h = 0; for (const c of name) h = (h * 31 + c.codePointAt(0)) >>> 0
        const tint = TINTS[h % TINTS.length]
        avatar.style.background = tint[0]; avatar.style.color = tint[1]
        avatar.setAttribute('aria-hidden', 'true')
        const useInitials = () => { avatar.replaceChildren(dom.createTextNode(initials)) }
        const inline = pics.find(u => /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(u))
        if (inline) { const im = avatar.appendChild(el('img')); im.alt = ''; im.addEventListener('error', useInitials); im.src = inline } else useInitials()

        head.appendChild(el('h1', 'pc-name', name))
        const job = text(list(p.jobTitle)[0]) || nameOf(list(p.hasOccupation)[0])
        const org = [p.worksFor, p.memberOf, p.affiliation].flatMap(list).map(nameOf).find(Boolean) || ''
        if (job || org) {
          const role = head.appendChild(el('p', 'pc-role'))
          if (job) role.appendChild(dom.createTextNode(job))
          if (job && org) role.appendChild(dom.createTextNode(' · '))
          if (org) role.appendChild(el('b', null, org))
        }
        const about = [p.description, p.disambiguatingDescription, p.bio, p.note].flatMap(list).map(text).find(Boolean)
        if (about) head.appendChild(el('p', 'pc-about', about.length > 600 ? about.slice(0, 600).trimEnd() + '…' : about))

        const dl = el('dl', 'pc-list')
        const row = (label, items) => { // items: DOM nodes, one per line
          if (!items.length) return null
          const r = dl.appendChild(el('div', 'pc-row'))
          r.appendChild(el('dt', null, label))
          const dd = r.appendChild(el('dd'))
          for (const it of items) dd.appendChild(el('div')).appendChild(it)
          return dd
        }
        const uniq = a => [...new Set(a)]
        const span = t => el('span', null, t)

        const mails = uniq([p.email, p.mbox].flatMap(list).map(v => (text(v) || urlOf(v)).replace(/^mailto:/i, '').trim()).filter(m => /^[^\s@<>"'?&]+@[^\s@<>"'?&]+$/.test(m)))
        row('Email', mails.map(m => link('mailto:' + m, m, 'pc-mail')))
        const phones = uniq([p.telephone, p.phone].flatMap(list).map(v => (text(v) || urlOf(v)).replace(/^tel:/i, '').trim()).filter(Boolean))
        row('Telephone', phones.map(span))
        const homes = uniq([p.url, p.homepage, p.weblog].flatMap(list).map(v => web(urlOf(v))).filter(Boolean))
        row('Homepage', homes.map(u => link(u, short(u))))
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
        row('Location', uniq([p.homeLocation, p.workLocation, p.location, p.based_near].flatMap(list).map(place).filter(Boolean)).map(span))

        const born = text(list(p.birthDate)[0]) || text(list(p.birthday)[0])
        if (born) {
          const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(born)
          let nice = born
          if (m) { try { nice = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) } catch (e) {} }
          row('Born', [span(nice)])
        }

        const topics = uniq(list(p.knowsAbout).map(nameOf).filter(Boolean))
        if (topics.length) { const c = el('div', 'pc-chips'); for (const t of topics) c.appendChild(el('span', 'pc-chip', t)); row('Knows about', [c]) }

        const chips = el('div', 'pc-chips')
        for (const k of list(p.knows)) {
          const n = node(k); const j = people.indexOf(n); const kn = nameOf(k); const u = web(urlOf(k))
          if (j >= 0 && j !== i) { const b = chips.appendChild(el('button', 'pc-chip', personName(n, j))); b.type = 'button'; b.title = 'Show ' + personName(n, j); b.addEventListener('click', () => go(j)) } else if (kn) chips.appendChild(el('span', 'pc-chip', kn))
          else if (u) chips.appendChild(link(u, short(u), 'pc-chip pc-ext'))
        }
        if (chips.firstChild) row('Knows', [chips])

        const remote = pics.map(web).find(Boolean)
        if (remote) row('Picture', [link(remote, 'open picture')])

        if (dl.firstChild) box.appendChild(dl)
        return box
      }
    }

    return root
  }
}

export default pane
