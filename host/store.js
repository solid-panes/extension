// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 Melvin Carvalho
//
// host/store.js — a real RDF store for the panes that need one (store: 'rdf' in pane-list.js), as
// the pane runner gives them: the page's own JSON-LD, read into an rdflib graph with the page's
// address as base. The other panes keep the light stub in shim.js.
// Owns: loading the vendored rdflib (vendor/rdflib-2.4.1/, unchanged) the first time such a pane is
// about to be asked, the built-in copies of well-known JSON-LD contexts, the store's fetcher, and
// which node of the document is the subject.
// Nothing is requested:
//   - a remote @context is never fetched. A well-known one (schema.org) is replaced by the small
//     copy below before rdflib sees the document; any other remote context, or an @import, is
//     refused, and the page then simply does not get the panes that need the store;
//   - the fetcher answers load() for the page's own document (it is already in the store) and
//     refuses every other document at once, without asking for it.
// Must not: make a request, change rdflib, or run anything in the page's own JavaScript world
// (rdflib is imported into the content script's world; the page cannot see it).
(() => {
  const H = globalThis.SOLID_PANE_HOST
  const DIR = 'vendor/rdflib-2.4.1/'

  // rdflib's browser build is two files: the library, and the part that reads JSON-LD, which the
  // library would fetch for itself with a <script> element (that would run in the page's world, and
  // a strict page policy would block it). Importing both here puts the second where the first looks
  // for it, so no <script> is ever made. The files are not changed.
  // One thing the library needs as it starts: to work out its own address it looks for the <script>
  // that loaded it, and stops with "Automatic publicPath is not supported" when there is none, as
  // here. It first asks whether it is in a worker (is there an importScripts?), and then takes the
  // address of the page instead; so for the moment it starts, there is one. The address is never
  // used: the only thing it would fetch from there is the second file, which is already in place.
  let lib = null
  function rdflib () {
    if (!lib) {
      lib = (async () => {
        const had = Object.prototype.hasOwnProperty.call(globalThis, 'importScripts')
        if (!had) globalThis.importScripts = true
        try {
          await import(H.api.runtime.getURL(DIR + 'rdflib.min.js')) // sets $rdf in this world
        } finally { if (!had) delete globalThis.importScripts }
        await import(H.api.runtime.getURL(DIR + '515.rdflib.min.js')) // its JSON-LD reader
        // jsonld.js would load a remote context with XMLHttpRequest. None is left for it to load
        // (see local() below); this makes sure. This is the content script's own global, not the page's.
        try { globalThis.XMLHttpRequest = function () { throw new Error('The extension makes no network requests') } } catch (e) {}
        return globalThis.$rdf
      })()
    }
    return lib
  }

  // The built-in copy of the schema.org context (https://schema.org/docs/jsonldcontext.jsonld): its
  // vocabulary, its two aliases and its prefixes. The real file also names every term one by one,
  // each as "schema:" + the term, with no types; @vocab says the same in one line.
  const SCHEMA_ORG = {
    '@vocab': 'http://schema.org/',
    id: '@id',
    type: '@type',
    HTML: { '@id': 'rdf:HTML' },
    schema: 'http://schema.org/',
    rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
    rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
    xsd: 'http://www.w3.org/2001/XMLSchema#',
    owl: 'http://www.w3.org/2002/07/owl#',
    foaf: 'http://xmlns.com/foaf/0.1/',
    vcard: 'http://www.w3.org/2006/vcard/ns#',
    org: 'http://www.w3.org/ns/org#',
    dc: 'http://purl.org/dc/elements/1.1/',
    dct: 'http://purl.org/dc/terms/',
    dcat: 'http://www.w3.org/ns/dcat#',
    skos: 'http://www.w3.org/2004/02/skos/core#',
    prov: 'http://www.w3.org/ns/prov#',
    doap: 'http://usefulinc.com/ns/doap#',
    void: 'http://rdfs.org/ns/void#'
  }
  // by address, without the scheme or a trailing slash
  const BUILT_IN = { 'schema.org': SCHEMA_ORG, 'schema.org/docs/jsonldcontext.jsonld': SCHEMA_ORG }
  function builtIn (url) {
    const m = /^https?:\/\/([^?#]*?)\/?(?:#.*)?$/i.exec(String(url).trim())
    return m && Object.prototype.hasOwnProperty.call(BUILT_IN, m[1]) ? BUILT_IN[m[1]] : null
  }

  // The document with every remote context replaced by its built-in copy, so that there is nothing
  // left to fetch. Throws for a context that is not built in, and for @import.
  const refused = url => new Error('Not read as linked data: the context ' + JSON.stringify(url) + ' is not built in, and the extension fetches nothing')
  function local (node) {
    if (Array.isArray(node)) return node.map(local)
    if (!node || typeof node !== 'object') return node
    const out = {}
    for (const k of Object.keys(node)) {
      if (k === '@import') throw refused(node[k])
      out[k] = k === '@context' ? contextOf(node[k]) : local(node[k])
    }
    return out
  }
  function contextOf (c) {
    if (typeof c === 'string') {
      const copy = builtIn(c)
      if (!copy) throw refused(c)
      return copy
    }
    return Array.isArray(c) ? c.map(contextOf) : local(c) // an inline context may hold scoped contexts
  }

  const PERSON = ['http://xmlns.com/foaf/0.1/Person', 'http://schema.org/Person', 'https://schema.org/Person', 'http://www.w3.org/2006/vcard/ns#Individual']
  const TOPIC = ['http://xmlns.com/foaf/0.1/primaryTopic', 'http://schema.org/mainEntity', 'https://schema.org/mainEntity', 'http://schema.org/about', 'https://schema.org/about']
  const TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'

  // Which node the pane is asked about. SolidOS opens a profile at the person (…/card#me), not at
  // the file, so:
  //   1. the node named by the page address with its #fragment, when the document describes it;
  //   2. else the document's main person: the document itself if it is a person, then its primary
  //      topic / main entity, then the first person in the file (the top object, or the first in
  //      its @graph), then any named person;
  //   3. else the document.
  function subjectOf ($rdf, store, data, here) {
    const doc = $rdf.sym(here)
    const about = node => store.statementsMatching(node, undefined, undefined, doc).length > 0
    const isPerson = node => node && node.termType === 'NamedNode' && PERSON.some(c => store.holds(node, $rdf.sym(TYPE), $rdf.sym(c), doc))
    if (location.hash.length > 1) {
      const node = $rdf.sym(here + location.hash)
      if (about(node)) return node
    }
    if (isPerson(doc)) return doc
    for (const p of TOPIC) for (const o of store.each(doc, $rdf.sym(p), undefined, doc)) if (isPerson(o)) return o
    const tops = [].concat(data).flatMap(o => (o && typeof o === 'object' ? [o].concat(Array.isArray(o['@graph']) ? o['@graph'] : []) : []))
    for (const o of tops) {
      const id = o && typeof o === 'object' && (typeof o['@id'] === 'string' ? o['@id'] : typeof o.id === 'string' ? o.id : null)
      if (id == null) continue
      let node = null
      try { node = $rdf.sym(new URL(id, here).href) } catch (e) {}
      if (isPerson(node)) return node
    }
    for (const c of PERSON) {
      const named = store.each(undefined, $rdf.sym(TYPE), $rdf.sym(c), doc).find(n => n.termType === 'NamedNode')
      if (named) return named
    }
    return doc
  }

  // text: the page's text; context: the light context from shim.js. Resolves to { subject, context }
  // with context.session.store an rdflib store, or to null when the page cannot be read as linked
  // data without a request (not JSON-LD, or a remote context that is not built in).
  let opened = null
  function open (text, context) {
    if (!opened) {
      opened = (async () => {
        let data
        try { data = JSON.parse(text) } catch (e) { return null }
        const hasContext = [].concat(data).some(o => o && typeof o === 'object' && '@context' in o)
        if (!hasContext) return null // plain JSON: rdflib is not loaded
        try { data = local(data) } catch (e) { console.info('Pane host: ' + e.message); return null }

        const $rdf = await rdflib()
        const here = location.href.split('#')[0]
        const store = $rdf.graph()
        try {
          await new Promise((resolve, reject) => {
            $rdf.parse(JSON.stringify(data), store, here, 'application/ld+json', err => err ? reject(err) : resolve())
          })
        } catch (e) { console.info('Pane host: not read as linked data: ' + ((e && e.message) || e)); return null }

        // The fetcher: the page's own document is already here; nothing else is asked for.
        const no = uri => new Error('The extension makes no network requests; not loaded: ' + uri)
        const uriOf = d => String((d && (d.uri || d.value)) || d).split('#')[0]
        store.fetcher = {
          store,
          _fetch: context.session.store.fetcher._fetch, // the fetch guard from shim.js
          requested: { [here]: 'done' },
          load (docs) {
            const other = [].concat(docs).map(uriOf).find(uri => uri !== here)
            return other ? Promise.reject(no(other)) : Promise.resolve({ ok: true, status: 200, url: here })
          },
          nowOrWhenFetched (doc, options, callback) {
            const cb = typeof options === 'function' ? options : callback
            const uri = uriOf(doc)
            if (cb) Promise.resolve().then(() => uri === here ? cb(true) : cb(false, no(uri).message))
          }
        }
        globalThis.SolidLogic = globalThis.SolidLogic || { store } // as the pane runner: some panes reach for it

        const session = Object.assign({}, context.session, { store, paneRegistry: { list: [], byName: () => null } })
        return { subject: subjectOf($rdf, store, data, here), context: Object.assign({}, context, { session }) }
      })()
    }
    return opened
  }

  H.store = { open }
})()
