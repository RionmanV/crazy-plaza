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

// AI 오리 (server/game/duck-brain.mjs): the Claude API key, when .env has one. Optional: a payload
// without it leaves whatever the server already has.
const aiKey = 'ANTHROPIC_API_KEY'
function aiCredential(values) {
  const key = values[aiKey] || ''
  if (!key) return {}
  if (!/^sk-ant-[A-Za-z0-9_-]{20,200}$/.test(key)) {
    throw new Error('Fill ANTHROPIC_API_KEY in .env with a Claude API key (sk-ant-...).')
  }
  return { [aiKey]: key }
}

try {
  const [mode, file] = process.argv.slice(2)
  if (mode === 'read') {
    const values = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
    process.stdout.write(JSON.stringify({ ...credentials(values), ...aiCredential(values) }) + '\n')
  } else if (mode === 'merge') {
    const payload = JSON.parse(readFileSync(0, 'utf8'))
    const values = credentials(payload), ai = aiCredential(payload)
    const current = readFileSync(file, 'utf8')
    // A payload with only the AI key keeps the Google lines already on the server.
    const google = !!values.GOOGLE_CLIENT_ID
    const lines = current.trimEnd().split(/\r?\n/).filter(line =>
      !(google && /^\s*(?:export\s+)?GOOGLE_CLIENT_(?:ID|SECRET)\s*=/.test(line)) &&
      !(ai[aiKey] && /^\s*(?:export\s+)?ANTHROPIC_API_KEY\s*=/.test(line)))
    while (lines.at(-1) === '') lines.pop()
    if (google) for (const field of fields) lines.push(field + '=' + values[field])
    if (ai[aiKey]) lines.push(aiKey + '=' + ai[aiKey])
    process.stdout.write(lines.join('\n') + '\n')
  } else {
    throw new Error('Unknown OAuth environment operation')
  }
} catch (error) {
  console.error(error.message.startsWith('Fill ') ? error.message : 'Could not read or process the Google OAuth environment.')
  process.exitCode = 1
}
