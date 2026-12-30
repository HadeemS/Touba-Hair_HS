import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { change, create, read, remove, write } from './store.js'

const scrypt = promisify(scryptCb)
const DAYS = 60
export const sha = (text) => createHash('sha256').update(text).digest('hex')
export const id = () => randomBytes(9).toString('base64url').replace(/[-_]/g, 'x')

export async function hash(password) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await scrypt(password.normalize('NFKC'), salt, 64)).toString('hex')}`
}
export async function matches(password, stored) {
  // Do the same work for an unknown email, so timing does not reveal who has an account.
  const [salt, key] = (stored || `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':')
  const made = await scrypt(String(password).normalize('NFKC'), Buffer.from(salt, 'hex'), 64)
  return timingSafeEqual(made, Buffer.from(key, 'hex')) && !!stored
}
export const same = (a, b) => timingSafeEqual(Buffer.from(sha(String(a))), Buffer.from(sha(String(b))))

const COOKIE = 'touba_session'
const cookie = (value, age) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`
export const signedOut = cookie('', 0)

export async function startSession(user) {
  const token = randomBytes(32).toString('base64url')
  await write(`session/${sha(token)}`, { user: user.id, epoch: user.epoch || 0, until: Date.now() + DAYS * 864e5 })
  return cookie(token, DAYS * 86400)
}
const tokenOf = (req) =>
  (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)

export async function currentUser(req) {
  const token = tokenOf(req)
  if (!token) return null
  const session = await read(`session/${sha(token)}`)
  if (!session || session.until < Date.now()) return null
  const user = await read(`user/${session.user}`)
  // epoch goes up when the password changes, which signs out every other device
  return user && !user.off && (user.epoch || 0) === session.epoch ? user : null
}
export async function endSession(req) {
  const token = tokenOf(req)
  if (token) await remove(`session/${sha(token)}`)
}

export const emailKey = (email) => `email/${sha(email)}`
export async function userByEmail(email) {
  const link = await read(emailKey(email))
  return link && read(`user/${link.id}`)
}
export async function addUser(fields) {
  const user = { id: id(), points: 0, earned: 0, epoch: 0, made: new Date().toISOString(), ...fields }
  await write(`user/${user.id}`, user)
  if (await create(emailKey(user.email), { id: user.id })) return user
  await remove(`user/${user.id}`)
  return null
}

// Ten wrong tries per key in 15 minutes.
export async function tooMany(key, max = 10) {
  const now = await read(`tries/${sha(key)}`)
  return !!now && now.until > Date.now() && now.n >= max
}
export const countTry = (key) =>
  change(`tries/${sha(key)}`, (t) => (t && t.until > Date.now() ? { ...t, n: t.n + 1 } : { n: 1, until: Date.now() + 9e5 }))
export const clearTries = (key) => remove(`tries/${sha(key)}`)
