import SERVICES from '../lib/services.json' with { type: 'json' }
import ROSTER from '../lib/stylists.json' with { type: 'json' }
import { change, create, list, photos, read, readAll, remove, write } from '../lib/store.js'
import {
  addUser, clearTries, countTry, currentUser, emailKey, endSession, hash, id, matches, same, sha, signedOut, startSession, tooMany, userByEmail,
} from '../lib/auth.js'
import { LOCATIONS, addDays, chairHours, salonNow, startHours, weekday } from '../../src/lib/hours.js'

class Stop extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
const need = (ok, message, status = 400) => {
  if (!ok) throw new Stop(status, message)
}
const text = (v, max = 200) => String(v ?? '').trim().slice(0, max)
const cleanEmail = (v) => {
  const e = text(v, 200).toLowerCase()
  need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), 'Enter a valid email address.')
  return e
}
const cleanPhone = (v) => {
  const d = text(v, 40).replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')
  need(d.length === 10, 'Enter a 10-digit phone number.')
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
}
const cleanName = (v) => {
  const n = text(v, 80)
  need(n.length >= 2, 'Enter your name.')
  return n
}
const cleanPassword = (v) => {
  need(typeof v === 'string' && v.length >= 8, 'Use at least 8 characters for the password.')
  need(v.length <= 200, 'That password is too long.')
  return v
}
const cleanDate = (v) => {
  need(/^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)), 'Pick a date.')
  return v
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const firstRoster = () =>
  Object.entries(ROSTER).flatMap(([location, names]) =>
    names.map((name) => ({ id: slug(`${location} ${name}`), name, location, days: [1, 2, 3, 4, 5, 6], away: [], active: true }))
  )
const getStylists = async () => (await read('config/stylists')) || firstRoster()
const getServices = async () => (await read('config/services')) || SERVICES

const publicUser = (u) =>
  u && { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, stylist: u.stylist || null, points: u.points || 0, tier: tier(u.earned || 0) }
const tier = (n) => (n >= 1000 ? 'Platinum' : n >= 500 ? 'Gold' : n >= 200 ? 'Silver' : 'Bronze')
const isStaff = (u) => u?.role === 'staff' || u?.role === 'owner'

// ---- the calendar: one lock per stylist per hour, so two people can never get the same chair
const lockKey = (b, h) => `lock/${b.date}/${b.stylist}/${String(h).padStart(2, '0')}`
const hoursOf = (b) => Array.from({ length: b.hours }, (_, i) => b.hour + i)
async function takeChair(b) {
  const got = []
  for (const h of hoursOf(b)) {
    if (await create(lockKey(b, h), { booking: b.id })) got.push(h)
    else {
      await Promise.all(got.map((g) => remove(lockKey(b, g))))
      return false
    }
  }
  return true
}
const freeChair = async (b) => {
  for (const h of hoursOf(b)) if ((await read(lockKey(b, h)))?.booking === b.id) await remove(lockKey(b, h))
}
const working = (s, date) => s.active && s.days.includes(weekday(date)) && !(s.away || []).includes(date)

async function openTimes(location, date, service, stylistId) {
  const crew = (await getStylists()).filter((s) => s.location === location && working(s, date) && (!stylistId || s.id === stylistId))
  const taken = new Set((await list(`lock/${date}/`)).map((k) => k.slice(k.indexOf('/', 5) + 1)))
  const n = chairHours(service)
  return startHours(date, service)
    .map((h) => ({
      hour: h,
      crew: crew.filter((s) => Array.from({ length: n }, (_, i) => h + i).every((x) => !taken.has(`${s.id}/${String(x).padStart(2, '0')}`))),
    }))
    .filter((t) => t.crew.length)
}

const bookingKey = (b) => `booking/${b.date}/${b.id}`
async function findBooking(date, bid) {
  need(/^[\w-]{6,40}$/.test(bid || ''), 'Booking not found.', 404)
  const b = await read(`booking/${cleanDate(date)}/${bid}`)
  need(b, 'Booking not found.', 404)
  return b
}
async function setStatus(b, status, by) {
  let before
  const after = await change(bookingKey(b), (now) => {
    before = now.status
    return { ...now, status, statusBy: by, statusAt: new Date().toISOString() }
  })
  if (status === 'cancelled') await freeChair(b)
  const earned = Math.floor(b.price || 0)
  if (b.client && earned && before !== status && (status === 'completed' || before === 'completed')) {
    const n = status === 'completed' ? earned : -earned
    await change(`user/${b.client}`, (u) => u && { ...u, points: Math.max(0, (u.points || 0) + n), earned: Math.max(0, (u.earned || 0) + n) })
  }
  return after
}

const routes = {
  'GET catalog': async () => ({
    services: (await getServices()).filter((s) => !s.hidden),
    stylists: (await getStylists()).filter((s) => s.active).map(({ id: i, name, location, days }) => ({ id: i, name, location, days })),
  }),
  'GET me': async ({ user }) => ({ user: publicUser(user) }),

  'POST register': async ({ body, ip }) => {
    need(!(await tooMany(`join ${ip}`, 20)), 'Too many new accounts from here. Try again in 15 minutes.', 429)
    const fields = { name: cleanName(body.name), email: cleanEmail(body.email), phone: cleanPhone(body.phone) }
    const password = await hash(cleanPassword(body.password))
    const user = await addUser({ ...fields, password, role: 'client' })
    need(user, 'That email already has an account. Sign in instead.', 409)
    await countTry(`join ${ip}`)
    return { user: publicUser(user), cookie: await startSession(user) }
  },
  'POST login': async ({ body, ip }) => {
    const email = cleanEmail(body.email)
    const keys = [`login ${email}`, `login ${ip}`]
    need(!(await tooMany(keys[0])) && !(await tooMany(keys[1], 40)), 'Too many tries. Wait 15 minutes, or call the salon to reset your password.', 429)
    const user = await userByEmail(email)
    if (!(await matches(body.password ?? '', user?.password)) || user.off) {
      await Promise.all(keys.map(countTry))
      throw new Stop(401, 'That email and password do not match.')
    }
    await clearTries(keys[0])
    return { user: publicUser(user), cookie: await startSession(user) }
  },
  'POST logout': async ({ req }) => {
    await endSession(req)
    return { user: null, cookie: signedOut }
  },
  'POST profile': async ({ body, me }) => {
    const u = me()
    const next = { name: cleanName(body.name), phone: cleanPhone(body.phone) }
    return { user: publicUser(await change(`user/${u.id}`, (x) => ({ ...x, ...next }))) }
  },
  'POST password': async ({ body, me }) => {
    const u = me()
    need(!(await tooMany(`pw ${u.id}`)), 'Too many tries. Wait 15 minutes.', 429)
    if (!(await matches(body.current ?? '', u.password))) {
      await countTry(`pw ${u.id}`)
      throw new Stop(400, 'Your current password is not right.')
    }
    const password = await hash(cleanPassword(body.password))
    const next = await change(`user/${u.id}`, (x) => ({ ...x, password, epoch: (x.epoch || 0) + 1 }))
    return { user: publicUser(next), cookie: await startSession(next) }
  },
  'POST forget': async ({ body, me }) => {
    const u = me()
    need(u.role === 'client', 'Ask the owner to change staff accounts.', 403)
    need(!(await tooMany(`pw ${u.id}`)), 'Too many tries. Wait 15 minutes.', 429)
    if (!(await matches(body.password ?? '', u.password))) {
      await countTry(`pw ${u.id}`)
      throw new Stop(400, 'That password is not right.')
    }
    const mine = await list(`mine/${u.id}/`)
    const all = await readAll(mine.map((k) => `booking/${k.split('/')[2].replace('_', '/')}`))
    need(!all.some((b) => b.status === 'confirmed' && b.date >= salonNow().date), 'Cancel your coming bookings first.')
    // The salon keeps what was done and when, without who it was.
    await Promise.all(all.map((b) => (b.status === 'cancelled' ? remove(bookingKey(b)) : change(bookingKey(b), (x) => ({ ...x, client: null, name: 'Deleted client', email: '', phone: '', notes: '' })))))
    await Promise.all(mine.map(remove))
    await remove(emailKey(u.email))
    await remove(`user/${u.id}`)
    return { user: null, cookie: signedOut }
  },
  // A one-time link that the salon hands to a client or a stylist.
  'POST reset': async ({ body }) => {
    const key = `reset/${sha(text(body.token, 100))}`
    const link = await read(key)
    need(link && link.until > Date.now(), 'This link has expired. Ask the salon for a new one.')
    const password = await hash(cleanPassword(body.password))
    await remove(key)
    const next = await change(`user/${link.user}`, (x) => x && { ...x, password, epoch: (x.epoch || 0) + 1 })
    need(next, 'That account no longer exists.')
    await clearTries(`login ${next.email}`)
    return { user: publicUser(next), cookie: await startSession(next) }
  },

  'GET times': async ({ query }) => {
    const service = (await getServices()).find((s) => s.id === query.get('service'))
    need(service, 'Pick a service.')
    need(LOCATIONS[query.get('location')], 'Pick a location.')
    const times = await openTimes(query.get('location'), cleanDate(query.get('date')), service, query.get('stylist') || null)
    return { times: times.map((t) => t.hour) }
  },
  'POST book': async ({ body, user, ip }) => {
    need(!(await tooMany(`book ${ip}`, 25)), 'Too many bookings from here. Please call the salon.', 429)
    const service = (await getServices()).find((s) => s.id === body.service && !s.hidden)
    need(service, 'Pick a service.')
    need(LOCATIONS[body.location], 'Pick a location.')
    const date = cleanDate(body.date)
    const hour = Number(body.hour)
    const client = user?.role === 'client' ? user : null
    const who = {
      name: cleanName(body.name || client?.name),
      email: client ? client.email : cleanEmail(body.email),
      phone: cleanPhone(body.phone || client?.phone),
    }
    const open = (await openTimes(body.location, date, service, body.stylist || null)).find((t) => t.hour === hour)
    for (const s of open?.crew || []) {
      const b = {
        id: id(), date, hour, hours: chairHours(service), location: body.location, stylist: s.id, stylistName: s.name,
        service: service.id, serviceName: service.name, price: service.startingPrice, priceNote: service.priceNote,
        size: text(body.size, 30), length: text(body.length, 40), notes: text(body.notes, 600),
        client: client?.id || null, ...who, status: 'confirmed', made: new Date().toISOString(),
      }
      if (!(await takeChair(b))) continue
      try {
        await write(bookingKey(b), b)
        if (client) await write(`mine/${client.id}/${b.date}_${b.id}`, 1)
      } catch (e) {
        await freeChair(b)
        throw e
      }
      await countTry(`book ${ip}`)
      return { booking: b }
    }
    throw new Stop(409, 'That time was just taken. Pick another one.')
  },
  'GET bookings': async ({ me }) => {
    const keys = await list(`mine/${me().id}/`)
    const all = await readAll(keys.map((k) => `booking/${k.split('/')[2].replace('_', '/')}`))
    return { bookings: all.sort((a, b) => (a.date + String(a.hour).padStart(2, 0)).localeCompare(b.date + String(b.hour).padStart(2, 0))) }
  },
  'POST cancel': async ({ body, me }) => {
    const b = await findBooking(body.date, body.id)
    need(b.client === me().id, 'Booking not found.', 404)
    const now = salonNow()
    need(b.status === 'confirmed' && (b.date > now.date || (b.date === now.date && b.hour > now.hour)), 'This booking can no longer be cancelled here. Please call the salon.')
    return { booking: await setStatus(b, 'cancelled', 'client') }
  },

  'POST checkin': async ({ body, user, ip }) => {
    need(!(await tooMany(`checkin ${ip}`, 60)), 'Too many check-ins from here. Please see the front desk.', 429)
    const client = user?.role === 'client' ? user : null
    const now = salonNow()
    const c = {
      id: id(), date: now.date, at: new Date().toISOString(), client: client?.id || null,
      name: cleanName(body.name || client?.name), email: client ? client.email : cleanEmail(body.email),
      phone: cleanPhone(body.phone || client?.phone), service: text(body.service, 120), birthday: /^\d{4}-\d\d-\d\d$/.test(body.birthday) ? body.birthday : '',
    }
    need(c.service.length >= 2, 'Tell us which service you are here for.')
    await write(`checkin/${c.date}/${c.id}`, c)
    await countTry(`checkin ${ip}`)
    return { checkin: c }
  },

  'GET photos': async () => ({ photos: (await read('config/photos')) || [] }),

  // ---- salon side
  'POST setup': async ({ body, ip }) => {
    const code = process.env.OWNER_SETUP_CODE
    need(code && code.length >= 12, 'Owner setup is not switched on.', 403)
    need(!(await tooMany(`setup ${ip}`)) && !(await tooMany('setup', 50)), 'Too many tries. Wait 15 minutes.', 429)
    if (!same(text(body.code, 100), code)) {
      await Promise.all([countTry(`setup ${ip}`), countTry('setup')])
      throw new Stop(403, 'That setup code is not right.')
    }
    const email = cleanEmail(body.email)
    const password = await hash(cleanPassword(body.password))
    const old = await userByEmail(email)
    const user = old
      ? await change(`user/${old.id}`, (u) => ({ ...u, password, role: 'owner', epoch: (u.epoch || 0) + 1 }))
      : await addUser({ name: cleanName(body.name), email, phone: '', password, role: 'owner' })
    return { user: publicUser(user), cookie: await startSession(user) }
  },
  'GET staff/day': async ({ staff, query }) => {
    const u = staff()
    const from = cleanDate(query.get('from'))
    const days = Math.min(31, Math.max(1, Number(query.get('days')) || 1))
    const dates = Array.from({ length: days }, (_, i) => addDays(from, i))
    const [b, c] = await Promise.all(
      ['booking', 'checkin'].map(async (kind) => readAll((await Promise.all(dates.map((d) => list(`${kind}/${d}/`)))).flat()))
    )
    return {
      bookings: b.filter((x) => u.role === 'owner' || x.stylist === u.stylist).sort((x, y) => x.date.localeCompare(y.date) || x.hour - y.hour),
      checkins: c.sort((x, y) => y.at.localeCompare(x.at)),
    }
  },
  'POST staff/status': async ({ staff, body }) => {
    const u = staff()
    need(['confirmed', 'completed', 'cancelled', 'no-show'].includes(body.status), 'Unknown status.')
    const b = await findBooking(body.date, body.id)
    need(u.role === 'owner' || b.stylist === u.stylist, 'That is another stylist’s booking.', 403)
    if (b.status === 'cancelled' && body.status !== 'cancelled') need(await takeChair(b), 'Someone else has that time now.', 409)
    return { booking: await setStatus(b, body.status, u.id) }
  },
  'GET staff/stylists': async ({ staff }) => {
    const u = staff()
    const all = await getStylists()
    return { stylists: u.role === 'owner' ? all : all.filter((s) => s.id === u.stylist) }
  },
  'POST staff/stylist': async ({ staff, body }) => {
    const u = staff()
    const isOwner = u.role === 'owner'
    need(isOwner || body.id === u.stylist, 'You can only change your own days.', 403)
    const days = [...new Set((body.days || []).map(Number))].filter((d) => d >= 1 && d <= 6).sort()
    const away = [...new Set(body.away || [])].filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort().slice(-60)
    const all = await change('config/stylists', (now) => {
      const next = now || firstRoster()
      let s = next.find((x) => x.id === body.id)
      if (!s) {
        need(isOwner && !body.id, 'Stylist not found.', 404)
        need(LOCATIONS[body.location], 'Pick a location.')
        s = { id: `${slug(cleanName(body.name))}-${id().slice(0, 4).toLowerCase()}`, name: cleanName(body.name), location: body.location, active: true }
        next.push(s)
      }
      Object.assign(s, { days, away })
      if (isOwner) {
        if (body.name) s.name = cleanName(body.name)
        if (LOCATIONS[body.location]) s.location = body.location
        if (typeof body.active === 'boolean') s.active = body.active
      }
      return next
    })
    return { stylists: isOwner ? all : all.filter((s) => s.id === u.stylist) }
  },
  'GET staff/people': async ({ owner }) => {
    owner()
    const all = await readAll(await list('user/'))
    return { people: all.map((u) => ({ ...publicUser(u), made: u.made })).sort((a, b) => a.name.localeCompare(b.name)) }
  },
  'POST staff/login': async ({ owner, body }) => {
    owner()
    const stylist = (await getStylists()).find((s) => s.id === body.stylist)
    need(stylist, 'Pick a stylist.')
    const user = await addUser({ name: stylist.name, email: cleanEmail(body.email), phone: '', password: null, role: 'staff', stylist: stylist.id })
    need(user, 'That email already has an account.', 409)
    return { link: await resetLink(user.id) }
  },
  'POST staff/reset': async ({ staff, body }) => {
    const u = staff()
    const target = await read(`user/${text(body.id, 40)}`)
    need(target, 'Person not found.', 404)
    need(u.role === 'owner', 'Only the owner can do that.', 403)
    return { link: await resetLink(target.id) }
  },
  'POST staff/points': async ({ owner, body }) => {
    owner()
    const n = Math.round(Number(body.use))
    need(n > 0, 'Enter how many points to use.')
    const target = await change(`user/${text(body.id, 40)}`, (u) => {
      need(u, 'Person not found.', 404)
      need((u.points || 0) >= n, 'They do not have that many points.')
      return { ...u, points: u.points - n }
    })
    return { person: publicUser(target) }
  },
  'POST staff/service': async ({ owner, body }) => {
    owner()
    const price = body.startingPrice === '' || body.startingPrice == null ? null : Number(body.startingPrice)
    need(price === null || (price >= 0 && price <= 5000), 'Enter a price in dollars.')
    const services = await change('config/services', (now) => {
      const next = now || structuredClone(SERVICES)
      const s = next.find((x) => x.id === body.id)
      need(s, 'Service not found.', 404)
      s.startingPrice = price
      s.hidden = !!body.hidden
      return next
    })
    return { services }
  },
  'GET staff/services': async ({ owner }) => {
    owner()
    return { services: await getServices() }
  },
  'POST staff/photo': async ({ owner, body }) => {
    owner()
    const m = /^data:image\/(jpeg|webp|png);base64,([A-Za-z0-9+/=]+)$/.exec(body.image || '')
    need(m && m[2].length < 4e6, 'That photo could not be used. Try another one.')
    const p = { id: id(), type: `image/${m[1]}`, caption: text(body.caption, 80) }
    await photos().set(p.id, new Blob([Buffer.from(m[2], 'base64')]))
    return { photos: await change('config/photos', (now) => [p, ...(now || [])]) }
  },
  'POST staff/unphoto': async ({ owner, body }) => {
    owner()
    const next = await change('config/photos', (now) => (now || []).filter((p) => p.id !== body.id))
    await photos().delete(text(body.id, 40))
    return { photos: next }
  },
}

async function resetLink(user) {
  const token = id() + id() + id()
  await write(`reset/${sha(token)}`, { user, until: Date.now() + 2 * 864e5 })
  return `/reset?token=${token}`
}

const reply = (status, data, cookie) => {
  const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' })
  if (cookie) headers.append('set-cookie', cookie)
  return new Response(JSON.stringify(data), { status, headers })
}

export default async function handler(req, context) {
  const url = new URL(req.url)
  const path = url.pathname.replace(/^\/api\//, '')
  try {
    if (req.method === 'GET' && path.startsWith('photo/')) {
      const p = ((await read('config/photos')) || []).find((x) => x.id === path.slice(6))
      const data = p && (await photos().get(p.id, { type: 'arrayBuffer' }))
      if (!data) return new Response('Not found', { status: 404 })
      return new Response(data, { headers: { 'content-type': p.type, 'cache-control': 'public, max-age=31536000, immutable' } })
    }
    const run = routes[`${req.method} ${path}`]
    need(run, 'Not found.', 404)
    let body = {}
    if (req.method === 'POST') {
      // Only this site's own pages may change anything.
      const origin = req.headers.get('origin')
      need(!origin || new URL(origin).host === url.host, 'Open the salon site and try again.', 403)
      need((req.headers.get('content-type') || '').startsWith('application/json'), 'Unexpected request.', 415)
      body = await req.json().catch(() => null)
      need(body && typeof body === 'object', 'Unexpected request.')
    }
    const user = await currentUser(req)
    const me = () => (need(user, 'Sign in first.', 401), user)
    const staff = () => (need(isStaff(me()), 'This part is for salon staff.', 403), user)
    const owner = () => (need(me().role === 'owner', 'Only the owner can do that.', 403), user)
    const { cookie, ...data } = await run({ req, body, user, me, staff, owner, query: url.searchParams, ip: context?.ip || 'local' })
    return reply(200, data, cookie)
  } catch (e) {
    if (e instanceof Stop) return reply(e.status, { error: e.message })
    console.error(path, e)
    return reply(500, { error: 'Something went wrong on our side. Try again, or call the salon.' })
  }
}
export const config = { path: '/api/*' }
