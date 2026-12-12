// The fingerprint of a music folder (dist/music): every file's path and contents, in a fixed
// order. Deploy.ps1 compares this PC's with the server's (/opt/crazy-plaza/current/music-hash,
// written by provision-postgres.sh) and leaves the music out of the upload when they match.
// Usage: node deploy/music-hash.mjs <folder>  → 64 hex characters, or "none" without the folder.
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const dir = process.argv[2]
if (!dir || !fs.existsSync(dir)) {process.stdout.write('none'); process.exit(0)}
const files = []
const walk = (folder, rel) => {
 const entries = fs.readdirSync(folder, {withFileTypes: true}).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
 for (const e of entries) {
  const name = rel ? rel + '/' + e.name : e.name
  if (e.isDirectory()) walk(path.join(folder, e.name), name)
  else if (e.isFile()) files.push([name, path.join(folder, e.name)])
 }
}
walk(dir, '')
const all = createHash('sha256')
for (const [name, file] of files) all.update(name + '\0' + createHash('sha256').update(fs.readFileSync(file)).digest('hex') + '\n')
process.stdout.write(all.digest('hex'))
