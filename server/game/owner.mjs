import {createHash} from 'node:crypto'
// The game's owner, by sha256 of the lowercased email (so the address itself is not in the code).
// Used for chat commands (server/index.mjs) and so the admin program cannot delete this account.
// Keep this single-owner identity in sync with migration 011.
const ownerEmails = new Set(['b0ff622e013b541dd97fb880c22972c9247511d7a3414f3f6dd585010f4b5195'])
export const isOwnerEmail = email => typeof email==='string'&&ownerEmails.has(createHash('sha256').update(email.trim().toLowerCase()).digest('hex'))
