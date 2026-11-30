// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 Melvin Carvalho
//
// host/controls.js — the viewer's own controls, in the corner: the "Open in SolidOS" link and the
// Viewer / Raw switch.
// Owns: how a control looks (a grey pill with a white chip on the chosen button; every button is
// 44 px high). Each is in a shadow root. H.controls.pill(className) gives a host that adds
// controls of its own (a tab bar, say) a shadow root with the same look.
// Must not: show or hide panes, keep state, or read settings; a control only reports what was
// chosen through the callback it is given (content.js acts on it). Nothing is requested: the
// SolidOS link is only a link.
(() => {
  const H = globalThis.SOLID_PANE_HOST
  const PILL_CSS = ':host{display:block;color-scheme:light}:host([hidden]){display:none}' +
    '.t{display:inline-flex;max-width:100%;height:44px;padding:0 1px;border-radius:13px;background:#eef0f4;font:600 13px/1 system-ui,-apple-system,"Segoe UI",Roboto,Ubuntu,sans-serif}' +
    '.dock{position:fixed;right:12px;bottom:12px;z-index:2147483647;display:flex;gap:8px;max-width:calc(100% - 24px)}' +
    '.dock>*{box-shadow:0 1px 3px rgba(20,30,60,.18)}' +
    'a{display:inline-flex;align-items:center;justify-content:center;gap:7px;flex:none;box-sizing:border-box;height:44px;min-width:44px;padding:0 14px;border-radius:13px;background:#eef0f4;color:#4a5366;font:600 13px/1 system-ui,-apple-system,"Segoe UI",Roboto,Ubuntu,sans-serif;text-decoration:none;white-space:nowrap}' +
    'a:hover{color:#141a29}a:focus-visible{outline:2.5px solid #2f6fde;outline-offset:2px}' +
    '@media (max-width:560px){a{padding:0}a span{display:none}}' +
    '.strip{padding:8px 12px 0;background:#fff;overflow-x:auto}' +
    'button{position:relative;z-index:0;display:inline-flex;align-items:center;justify-content:center;gap:7px;flex:none;height:44px;min-width:64px;padding:0 16px;border:0;border-radius:13px;background:transparent;color:#4a5366;font:inherit;white-space:nowrap;cursor:pointer}' +
    'button::before{content:"";position:absolute;z-index:-1;inset:4px 3px;border-radius:9px}' +
    'button[aria-pressed="true"],button[aria-selected="true"]{color:#141a29}' +
    'button[aria-pressed="true"]::before,button[aria-selected="true"]::before{background:#fff;box-shadow:0 1px 2px rgba(20,30,60,.12)}' +
    'button:focus-visible{outline:2.5px solid #2f6fde;outline-offset:-2px}' +
    'svg{flex:none;display:block}'
  function pillRoot (cls) {
    const host = document.createElement('div')
    host.className = cls
    const root = host.attachShadow({ mode: 'open' })
    H.styles.adopt(root, PILL_CSS)
    return { host, root }
  }

  // "Open in SolidOS": a plain link to the SolidOS data browser with this page's address. Only a
  // link: nothing is requested unless it is clicked. Not for file: or other non-web addresses.
  function solidosLink (topic) {
    // The address handed over: where the reader has navigated to (a #fragment), else the thing the
    // document is about (topic, from H.detect.topic), else the document.
    const target = () => location.hash ? location.href : location.href + (topic || '')
    if (!/^https?:$/.test(location.protocol)) return null
    const a = document.createElement('a')
    a.className = 'solidos'
    a.href = 'https://solidos.org/docs/browser/?uri=' + encodeURIComponent(target())
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.title = 'Open this address in the SolidOS data browser, which loads panes from your tool index'
    a.setAttribute('aria-label', 'Open in SolidOS')
    const NS = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(NS, 'svg')
    for (const [k, v] of [['viewBox', '0 0 24 24'], ['width', '16'], ['height', '16'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) svg.setAttribute(k, v)
    const path = document.createElementNS(NS, 'path')
    path.setAttribute('d', 'M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4')
    svg.append(path)
    const span = document.createElement('span')
    span.textContent = 'Open in SolidOS'
    a.append(span, svg)
    addEventListener('hashchange', () => { a.href = 'https://solidos.org/docs/browser/?uri=' + encodeURIComponent(target()) })
    return a
  }

  // The corner: the SolidOS link and a small Viewer / Raw switch. want: { link, rawSwitch, topic }.
  // onMode('viewer' | 'raw') is called when the switch is used. null when there is nothing to show.
  function corner (onMode, want) {
    const link = want.link ? solidosLink(want.topic) : null
    if (!link && !want.rawSwitch) return null
    const { host, root } = pillRoot('jsonviewer-toggle')
    const dock = document.createElement('div')
    dock.className = 'dock'
    if (link) dock.append(link)
    if (want.rawSwitch) {
      const box = document.createElement('div')
      box.className = 't'
      box.setAttribute('role', 'group')
      box.setAttribute('aria-label', 'Show')
      const buttons = {}
      for (const [id, label] of [['viewer', 'Viewer'], ['raw', 'Raw']]) {
        const b = document.createElement('button')
        b.type = 'button'
        b.textContent = label
        b.dataset.mode = id
        b.setAttribute('aria-pressed', String(id === 'viewer'))
        b.addEventListener('click', () => {
          for (const k in buttons) buttons[k].setAttribute('aria-pressed', String(k === id))
          onMode(id)
        })
        buttons[id] = b
        box.append(b)
      }
      dock.append(box)
    }
    root.append(dock)
    return host
  }

  H.controls = { corner, pill: pillRoot }
})()
