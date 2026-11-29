// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 Melvin Carvalho
//
// host/extras.js — what the panes viewer adds to the kernel's host modules (detect, styles, shim,
// panes, controls: unchanged copies from solid-panes/json, see kernel.json). Loaded after them.
// Owns: loading a pane's file from the extension (the kernel's loadPane hook); giving panes that
// call fetch() by name the same guarded fetch the context carries; and the pane tabs.
// Must not: change what a kernel module does for the JSON pane, or make a request.
(() => {
  const H = globalThis.SOLID_PANE_HOST

  // Panes are files of this extension, loaded when first wanted.
  H.loadPane = info => import(H.api.runtime.getURL(info.file)).then(m => m.default)

  // A pane that calls fetch() by name gets the guarded fetch too. This is the content script's own
  // global (extensions run in a world of their own): the page's fetch is not touched.
  const shim = H.shim
  H.shim = (...args) => {
    const made = shim(...args)
    try { globalThis.fetch = made.context.session.store.fetcher._fetch } catch (e) {}
    return made
  }

  // A pane's icon is a data: URI holding an SVG. An <img> with it would be blocked by a strict page
  // policy, so the SVG is rebuilt as elements: shapes and their plain attributes only.
  function iconOf (pane) {
    try {
      const uri = String(pane.icon || '')
      if (!/^data:image\/svg\+xml[;,]/i.test(uri)) return null
      const body = uri.slice(uri.indexOf(',') + 1)
      const src = new DOMParser().parseFromString(/;base64,/i.test(uri.slice(0, uri.indexOf(',') + 1)) ? atob(body) : decodeURIComponent(body), 'image/svg+xml').documentElement
      if (!src || src.localName !== 'svg') return null
      const copy = from => {
        if (!/^(svg|g|path|rect|circle|ellipse|line|polyline|polygon)$/.test(from.localName)) return null
        const to = document.createElementNS('http://www.w3.org/2000/svg', from.localName)
        for (const a of from.attributes) if (/^(viewBox|d|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|points|transform|fill|stroke|opacity|fill-rule|clip-rule|(fill|stroke)-[a-z]+)$/.test(a.name) && !/url\(/i.test(a.value)) to.setAttribute(a.name, a.value)
        for (const c of from.children) { const k = copy(c); if (k) to.appendChild(k) }
        return to
      }
      const svg = copy(src)
      svg.setAttribute('width', '18'); svg.setAttribute('height', '18'); svg.setAttribute('aria-hidden', 'true')
      return svg
    } catch (e) { return null }
  }

  // The pane tabs: icon and label for each pane that fits; arrows, Home and End move between them.
  // Returns { host, mark(i) }; onChoose(i) is called when a tab is picked.
  function tabBar (fits, onChoose) {
    const { host, root } = H.controls.pill('jsonviewer-tabs')
    const strip = document.createElement('div')
    strip.className = 'strip'
    const box = document.createElement('div')
    box.className = 't'
    box.setAttribute('role', 'tablist')
    box.setAttribute('aria-label', 'Show as')
    const buttons = fits.map((f, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.setAttribute('role', 'tab')
      b.dataset.pane = f.info.name
      b.setAttribute('aria-controls', 'pane-' + f.info.name)
      const icon = iconOf(f.pane)
      if (icon) b.append(icon)
      const span = document.createElement('span')
      span.textContent = f.label
      b.append(span)
      b.addEventListener('click', () => onChoose(i))
      b.addEventListener('keydown', e => {
        const n = fits.length
        const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
        if (to < 0 || e.altKey || e.ctrlKey || e.metaKey) return
        e.preventDefault()
        onChoose(to)
        buttons[to].focus()
      })
      box.append(b)
      return b
    })
    strip.append(box)
    root.append(strip)
    const mark = at => buttons.forEach((b, i) => { b.setAttribute('aria-selected', String(i === at)); b.tabIndex = i === at ? 0 : -1 })
    return { host, mark }
  }
  H.controls.tabBar = tabBar
})()
