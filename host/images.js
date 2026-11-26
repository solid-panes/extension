// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 Melvin Carvalho
//
// host/images.js — pictures in a pane that was written for SolidOS and draws <img> elements
// (pictures: 'click' in pane-list.js). The extension requests nothing by itself, so:
//   - a picture held in the document (a data: address) is drawn as the pane drew it;
//   - any other picture is not loaded. In its place, with the size and shape the pane gave the
//     picture, there is a button; clicking it loads that one picture, as following a link would.
// How: the pane is given a document (context.dom) whose createElement('img') returns a picture
// that keeps a remote address to itself instead of loading it; when the picture reaches the page
// it is swapped for the button. A picture made some other way is caught as it is added.
// Owns: that rule, the button, and its look. Must not: change a pane, or request anything.
(() => {
  const H = globalThis.SOLID_PANE_HOST
  const HELD = 'data-pane-held-src'
  const ASKED = 'data-pane-asked' // the reader clicked: this picture may load
  const inDocument = v => /^\s*(data:image\/|blob:)/i.test(String(v))
  const CSS = '.pane-held-picture{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-width:24px;min-height:24px;margin:0;padding:0;border:1px dashed #9aa3b5;border-radius:6px;background:#f3f4f6;color:#4a5366;font:inherit;cursor:pointer;appearance:none}' +
    '.pane-held-picture:hover{color:#141a29;background:#e9ebf0}.pane-held-picture:focus-visible{outline:2.5px solid #2f6fde;outline-offset:2px}' +
    '.pane-held-picture svg{display:block;width:45%;height:45%;max-width:24px;max-height:24px;margin:0 auto}'

  // A picture that keeps a remote address instead of loading it
  function hold (img) {
    Object.defineProperty(img, 'src', {
      configurable: true,
      get: () => img.getAttribute('src') || img.getAttribute(HELD) || '',
      set: v => {
        if (inDocument(v)) { img.removeAttribute(HELD); img.setAttribute('src', v) } else { img.removeAttribute('src'); img.setAttribute(HELD, String(v)) }
      }
    })
    return img
  }

  // The document a pane is given: the page's own, except that the pictures it makes are held
  function dom () {
    return new Proxy(document, {
      get (doc, key) {
        if (key === 'createElement') return (tag, options) => { const e = doc.createElement(tag, options); return String(tag).toLowerCase() === 'img' ? hold(e) : e }
        const v = doc[key]
        return typeof v === 'function' ? v.bind(doc) : v
      },
      set (doc, key, value) { doc[key] = value; return true }
    })
  }

  function button (img) {
    const url = img.getAttribute(HELD)
    let from = url
    try { from = new URL(url, location.href).host || url } catch (e) {}
    const b = document.createElement('button')
    b.type = 'button'
    b.className = img.className // the pane's own size and shape for the picture
    b.classList.add('pane-held-picture')
    b.title = 'Picture not loaded. Click to load it from ' + from
    b.setAttribute('aria-label', (img.alt ? img.alt + ': ' : '') + 'picture not loaded; load it from ' + from)
    const NS = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(NS, 'svg')
    for (const [k, v] of [['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) svg.setAttribute(k, v)
    for (const d of ['M4 5h16v14H4z', 'M4 16l5-5 4 4 3-3 4 4', 'M15 9.5h.01']) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.append(p) }
    b.append(svg)
    b.addEventListener('click', ev => {
      ev.preventDefault() // the picture may be inside a link
      ev.stopPropagation()
      delete img.src // back to an ordinary picture
      img.removeAttribute(HELD)
      img.setAttribute(ASKED, '')
      img.loading = 'eager'
      b.replaceWith(img)
      img.setAttribute('src', url) // the one request, asked for by the click; if it fails the pane's own fallback shows
    })
    return b
  }

  // Watch what a pane draws in root: no picture there loads by itself
  function watch (root) {
    const run = () => {
      for (const img of root.querySelectorAll('img:not([' + ASKED + '])')) {
        if (img.hasAttribute('srcset')) img.removeAttribute('srcset')
        const src = img.getAttribute('src')
        if (src != null && !inDocument(src)) { img.removeAttribute('src'); img.setAttribute(HELD, src) } // not made through dom(): stopped here
        if (img.hasAttribute(HELD)) img.replaceWith(button(img))
      }
    }
    run()
    new MutationObserver(run).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset'] })
  }

  H.images = { dom, watch, CSS }
})()
