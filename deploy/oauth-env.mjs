import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const fields = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']

function credentials(values) {
  const [id, secret] = fields.map(field => values[field] || '')
  if (!id && !secret) return {}
  if (!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(id) ||
      !/^[A-Za-z0-9_-]+$/.test(secret)) {
    throw new Error('Fill both Google OAuth values in .env using the values from Google Cloud.')
  }
  return { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret }
}

try {
  const [mode, file] = process.argv.slice(2)
  if (mode === 'read') {
    const values = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
    process.stdout.write(JSON.stringify(credentials(values)) + '\n')
  } else if (mode === 'merge') {
    const values = credentials(JSON.parse(readFileSync(0, 'utf8')))
    const current = readFileSync(file, 'utf8')
    const lines = current.trimEnd().split(/\r?\n/).filter(line =>
      !/^\s*(?:export\s+)?GOOGLE_CLIENT_(?:ID|SECRET)\s*=/.test(line))
    while (lines.at(-1) === '') lines.pop()
    for (const field of fields) lines.push(field + '=' + values[field])
    process.stdout.write(lines.join('\n') + '\n')
  } else {
    throw new Error('Unknown OAuth environment operation')
  }
} catch (error) {
  console.error(error.message.startsWith('Fill both') ? error.message : 'Could not read or process the Google OAuth environment.')
  process.exitCode = 1
}
