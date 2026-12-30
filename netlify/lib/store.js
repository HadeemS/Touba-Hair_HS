import { getStore } from '@netlify/blobs'

// Strong consistency: a client who just signed up or booked must see it on the next request.
const store = () => getStore({ name: 'salon', consistency: 'strong' })
export const photos = () => getStore({ name: 'photos', consistency: 'strong' })

export const read = (key) => store().get(key, { type: 'json' })
export const remove = (key) => store().delete(key)
export const write = (key, value) => store().setJSON(key, value)

// True only for the one request that creates the key.
export const create = async (key, value) => (await store().setJSON(key, value, { onlyIfNew: true })).modified

export async function list(prefix) {
  const { blobs } = await store().list({ prefix })
  return blobs.map((b) => b.key)
}

export async function readAll(keys) {
  const out = []
  for (let i = 0; i < keys.length; i += 25) {
    out.push(...(await Promise.all(keys.slice(i, i + 25).map(read))))
  }
  return out.filter(Boolean)
}

// Read, change and save without losing somebody else's change made at the same moment.
export async function change(key, fn, fallback = null) {
  for (let i = 0; i < 8; i++) {
    const now = await store().getWithMetadata(key, { type: 'json' })
    const next = await fn(now ? now.data : structuredClone(fallback))
    if (next === undefined) return now?.data ?? fallback
    const r = await store().setJSON(key, next, now ? { onlyIfMatch: now.etag } : { onlyIfNew: true })
    if (r.modified) return next
    await new Promise((done) => setTimeout(done, 40 * (i + 1) * Math.random()))
  }
  throw new Error('Too many changes at once')
}
