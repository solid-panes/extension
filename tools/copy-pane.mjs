// Copies the bundled panes, byte for byte, from their own repositories into the extension, and
// writes panes.json: where each file came from, at which commit, and its SHA-256.
//   node tools/copy-pane.mjs                      copy them all from the default folders
//   node tools/copy-pane.mjs json=path/to/json-pane.js notes=... mindstr=... profile=...   other sources
// It also copies the vendored rdflib build (the files the pane runner uses), unchanged, into vendor/.
// Nothing in a pane is edited; all adapting to the browser page is in content.js and host/.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(dirname(fileURLToPath(import.meta.url)))
// also: the MIT licence text of the Notes and Profile panes travels with them, as notes-pane.LICENSE and profile-pane.LICENSE
const PANES = [
  { key: 'profile', file: 'profile-pane.js', from: join(homedir(), 'remote', 'github.com', 'solid-panes', 'profile', 'profile-pane.js'), licence: 'MIT', licenceFile: 'profile-pane.LICENSE' },
  { key: 'mindstr', file: 'mindstr-pane.js', from: join(here, '..', '2026-11-25-mindstr-repo', 'mindstr-pane.js'), licence: 'AGPL-3.0-or-later' },
  { key: 'notes', file: 'notes-pane.js', from: join(homedir(), 'remote', 'github.com', 'solid-panes', 'notes', 'notes-pane.js'), licence: 'MIT', licenceFile: 'notes-pane.LICENSE' },
  { key: 'json', file: 'json-pane.js', from: join(here, '..', '2026-11-26-json-repo', 'json-pane.js'), licence: 'AGPL-3.0-or-later' }
]
const given = Object.fromEntries(process.argv.slice(2).map(a => a.split(/=(.*)/s).slice(0, 2)))
for (const k in given) if (!PANES.some(p => p.key === k)) throw new Error('unknown pane "' + k + '": use ' + PANES.map(p => p.key + '=path').join(' '))

const git = (dir, ...args) => { try { return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch (e) { return '' } }
const tilde = p => p.startsWith(homedir() + '/') ? '~' + p.slice(homedir().length) : p
const record = []
for (const p of PANES) {
  const from = resolve(given[p.key] || p.from)
  const body = readFileSync(from)
  if (basename(from) !== p.file || !/^export default \w+\s*$/m.test(body.toString())) throw new Error(from + ' does not look like ' + p.file)
  writeFileSync(join(here, p.file), body)
  const dir = dirname(from)
  if (p.licenceFile) writeFileSync(join(here, p.licenceFile), readFileSync(join(dir, 'LICENSE')))
  const sha256 = createHash('sha256').update(body).digest('hex')
  record.push({
    file: p.file,
    licence: p.licence,
    repository: git(dir, 'remote', 'get-url', 'origin').replace(/\.git$/, ''),
    commit: git(dir, 'rev-parse', 'HEAD'),
    changedSinceCommit: git(dir, 'status', '--porcelain', '--', p.file) !== '', // true: the copy is newer than the commit named
    source: tilde(from),
    bytes: body.length,
    sha256
  })
  console.log('copied', from, '->', p.file, body.length, 'bytes, sha256', sha256)
}
// panes written in this repository (person-pane.js) are not copies: their entries are kept, with size and hash refreshed
let note = 'Written by tools/copy-pane.mjs. Each file is an unchanged copy of the one in its repository.'
try {
  const old = JSON.parse(readFileSync(join(here, 'panes.json'), 'utf8'))
  for (const p of old.panes.filter(p => p.source === 'this repository')) {
    const body = readFileSync(join(here, p.file))
    record.splice(Math.max(0, record.length - 1), 0, Object.assign({}, p, { bytes: body.length, sha256: createHash('sha256').update(body).digest('hex') })) // before the JSON pane, as in pane-list.js
    note = old.note
  }
} catch (e) {}
// the library a pane with store: 'rdf' needs (host/store.js): rdflib's browser build and the part of it that reads JSON-LD
const VENDOR = {
  dir: 'vendor/rdflib-2.4.1',
  from: join(here, '..', '2026-11-25-pane-runner', 'vendor', 'rdflib-2.4.1'),
  name: 'rdflib',
  version: '2.4.1',
  repository: 'https://github.com/linkeddata/rdflib.js',
  licence: 'MIT (rdflib); 515.rdflib.min.js is its JSON-LD part: jsonld.js, BSD-3-Clause, with the others named in its LICENSE.txt',
  files: ['rdflib.min.js', 'rdflib.min.js.LICENSE.txt', '515.rdflib.min.js', '515.rdflib.min.js.LICENSE.txt']
}
mkdirSync(join(here, VENDOR.dir), { recursive: true })
const vendor = [{
  name: VENDOR.name,
  version: VENDOR.version,
  licence: VENDOR.licence,
  repository: VENDOR.repository,
  source: tilde(resolve(VENDOR.from)),
  files: VENDOR.files.map(f => {
    const body = readFileSync(join(VENDOR.from, f))
    writeFileSync(join(here, VENDOR.dir, f), body)
    console.log('copied', join(VENDOR.from, f), '->', VENDOR.dir + '/' + f, body.length, 'bytes')
    return { file: VENDOR.dir + '/' + f, bytes: body.length, sha256: createHash('sha256').update(body).digest('hex') }
  })
}]
writeFileSync(join(here, 'panes.json'), JSON.stringify({ note, panes: record, vendor }, null, 2) + '\n')
console.log('wrote panes.json')
