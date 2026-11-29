// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 Melvin Carvalho
//
// tools/copy-kernel.mjs — copies the kernel's host modules from https://github.com/solid-panes/json
// into host/, unchanged, and records the commit and each file's SHA-256 in kernel.json.
// The kernel is the JSON / JSON-LD viewer and its small host; this extension (the panes viewer)
// builds on those files and adds its own in host/ (config, settings, store, images, extras).
//   node tools/copy-kernel.mjs [path to a checkout of solid-panes/json]    copy and write kernel.json
//   node tools/copy-kernel.mjs --check                                     verify host/ against kernel.json
// The viewer itself (json-pane.js) comes from the same repository through tools/copy-pane.mjs.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const FILES = ['host/detect.js', 'host/styles.js', 'host/shim.js', 'host/panes.js', 'host/controls.js']
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const pinFile = path.join(root, 'kernel.json')

if (process.argv[2] === '--check') {
  const pin = JSON.parse(fs.readFileSync(pinFile, 'utf8'))
  let bad = 0
  for (const [f, want] of Object.entries(pin.files)) if (sha(path.join(root, f)) !== want) { console.error('changed: ' + f); bad++ }
  console.log(bad ? `${bad} file(s) differ from kernel.json` : `host/: ${Object.keys(pin.files).length} kernel files match ${pin.commit.slice(0, 7)}`)
  process.exit(bad ? 1 : 0)
}

const from = path.resolve(process.argv[2] || path.join(root, '..', '2026-11-26-json-repo'))
const git = (...a) => execFileSync('git', ['-C', from, ...a], { encoding: 'utf8' }).trim()
if (git('status', '--porcelain', '--', ...FILES)) { console.error('the kernel checkout has uncommitted changes in host/'); process.exit(1) }
const files = {}
for (const f of FILES) { fs.copyFileSync(path.join(from, f), path.join(root, f)); files[f] = sha(path.join(root, f)) }
fs.writeFileSync(pinFile, JSON.stringify({ name: 'kernel', repo: 'https://github.com/solid-panes/json', commit: git('rev-parse', 'HEAD'), files }, null, 2) + '\n')
console.log(`host/: ${FILES.length} kernel files copied at ${git('rev-parse', '--short', 'HEAD')}`)
