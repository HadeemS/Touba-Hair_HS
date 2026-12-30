import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { serve } from './serve.js'
import { addDays, openHours, salonNow } from '../src/lib/hours.js'

const base = 'http://localhost:8111'
let stop
before(async () => { stop = await serve(8111) })
after(() => stop())

function browser(ip = '10.0.0.1') {
  let cookie = ''
  return async (path, body) => {
    const r = await fetch(`${base}/api/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, 'x-test-ip': ip, ...(body ? { 'content-type': 'application/json', origin: base } : {}) },
      body: body && JSON.stringify(body),
    })
    const set = r.headers.get('set-cookie')
    if (set) cookie = set.split(';')[0]
    return { status: r.status, set, ...(await r.json()) }
  }
}
let day = addDays(salonNow().date, 2)
while (!openHours(day) || openHours(day)[0] !== 9) day = addDays(day, 1)
const awa = { name: 'Awa Client', email: 'Awa@Example.com', phone: '8035550101', password: 'braids-2027' }
const slot = { service: '1', location: 'Sandhills', stylist: 'sandhills-jabu', date: day, hour: 10 }

test('sign up, stay signed in, sign out, sign back in', async () => {
  const b = browser()
  const r = await b('register', awa)
  assert.equal(r.status, 200)
  assert.equal(r.user.role, 'client')
  assert.match(r.set, /HttpOnly; Secure; SameSite=Lax/)
  assert.equal((await b('me')).user.email, 'awa@example.com')
  await b('logout', {})
  assert.equal((await b('me')).user, null)
  assert.equal((await b('login', { email: awa.email, password: 'wrong-pass' })).status, 401)
  assert.equal((await b('login', { email: ' AWA@example.com', password: awa.password })).status, 200)
  assert.equal((await browser()('register', awa)).status, 409)
})
test('nobody gets in without a password or makes themselves staff', async () => {
  assert.equal((await browser()('login', { email: awa.email })).status, 401)
  const b = browser()
  const r = await b('register', { ...awa, email: 'sneaky@example.com', role: 'owner' })
  assert.equal(r.user.role, 'client')
  for (const p of ['staff/people', `staff/day?from=${day}`]) assert.equal((await b(p)).status, 403)
  assert.equal((await browser()('setup', { code: 'guess', email: 'x@example.com', password: 'longenough', name: 'Xx' })).status, 403)
})
test('two people racing for one chair: one wins', async () => {
  const many = await Promise.all(Array.from({ length: 8 }, (_, i) => browser(`10.1.0.${i}`)('book', { ...slot, name: 'Guest One', email: `g${i}@example.com`, phone: '8035550102' })))
  assert.equal(many.filter((r) => r.status === 200).length, 1)
  assert.equal(many.filter((r) => r.status === 409).length, 7)
  // Goddess Braids hold the chair for two hours
  const { times } = await browser()(`times?service=1&location=Sandhills&stylist=sandhills-jabu&date=${day}`)
  assert.ok(![9, 10, 11].some((h) => times.includes(h)) && times.includes(12))
  assert.ok((await browser()(`times?service=1&location=Sandhills&date=${day}`)).times.includes(10))
})
test('client sees, cancels and frees their booking', async () => {
  const b = browser()
  await b('login', awa)
  const { booking } = await b('book', { ...slot, hour: 14 })
  assert.equal(booking.name, 'Awa Client')
  assert.equal((await b('bookings')).bookings.length, 1)
  const other = browser()
  await other('login', { ...awa, email: 'sneaky@example.com' })
  assert.equal((await other('cancel', booking)).status, 404)
  assert.equal((await b('cancel', booking)).booking.status, 'cancelled')
  assert.equal((await b('book', { ...slot, hour: 14 })).status, 200)
})
test('closed days, late starts and past dates are refused', async () => {
  let sunday = day
  while (openHours(sunday)) sunday = addDays(sunday, 1)
  const guest = { name: 'Guest Two', email: 'g@example.com', phone: '8035550103' }
  for (const x of [{ date: sunday }, { hour: 18 }, { date: addDays(salonNow().date, -1) }, { hour: 3 }, { date: addDays(salonNow().date, 60) }])
    assert.equal((await browser('10.2.0.1')('book', { ...slot, ...guest, ...x })).status, 409, JSON.stringify(x))
})
test('owner runs the salon; stylist sees only their own', async () => {
  const o = browser()
  assert.equal((await o('setup', { code: 'local-setup-code', name: 'Owner', email: 'owner@example.com', password: 'owner-pass-1' })).user.role, 'owner')
  const { bookings } = await o(`staff/day?from=${day}`)
  const mine = bookings.find((b) => b.client && b.status === 'confirmed')
  await o('staff/status', { ...mine, status: 'completed' })
  await o('staff/status', { ...mine, status: 'completed' })
  const c = browser()
  await c('login', awa)
  assert.equal((await c('me')).user.points, 80)
  const { link } = await o('staff/login', { stylist: 'two-notch-fatima', email: 'fatima@example.com' })
  const s = browser()
  assert.equal((await s('reset', { token: link.split('=')[1], password: 'fatima-pass' })).user.role, 'staff')
  assert.equal((await s('reset', { token: link.split('=')[1], password: 'again-pass' })).status, 400)
  assert.equal((await s(`staff/day?from=${day}`)).bookings.length, 0)
  assert.equal((await s('staff/status', { ...mine, status: 'cancelled' })).status, 403)
  assert.equal((await s('staff/people')).status, 403)
  assert.equal((await s('staff/stylist', { id: 'sandhills-jabu', days: [1], away: [] })).status, 403)
  await s('staff/stylist', { id: 'two-notch-fatima', days: [1, 2, 3, 4, 5, 6], away: [day] })
  assert.deepEqual((await c(`times?service=1&location=Two Notch&stylist=two-notch-fatima&date=${day}`)).times, [])
  // a reset link signs the old password out
  const awaId = (await o('staff/people')).people.find((p) => p.email === 'awa@example.com').id
  const r = await o('staff/reset', { id: awaId })
  await browser()('reset', { token: r.link.split('=')[1], password: 'new-braids-1' })
  assert.equal((await c('me')).user, null)
})
test('check-in works for guests and clients', async () => {
  assert.equal((await browser()('checkin', { name: 'Walk In', email: 'w@example.com', phone: '803 555 0104', service: 'Knotless' })).status, 200)
  const b = browser()
  await b('login', { ...awa, password: 'new-braids-1' })
  assert.equal((await b('checkin', { service: 'Fulani' })).checkin.name, 'Awa Client')
})
test('requests from other sites and password guessing are stopped', async () => {
  const r = await fetch(`${base}/api/logout`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example' }, body: '{}' })
  assert.equal(r.status, 403)
  const b = browser('10.9.9.9')
  for (let i = 0; i < 10; i++) await b('login', { email: 'sneaky@example.com', password: `nope-${i}` })
  assert.equal((await b('login', { email: 'sneaky@example.com', password: awa.password })).status, 429)
})
test('a client can delete their account', async () => {
  const b = browser('10.3.0.1')
  const gone = { ...awa, email: 'gone@example.com' }
  await b('register', gone)
  const { booking } = await b('book', { ...slot, location: 'Two Notch', stylist: '', hour: 9 })
  assert.equal((await b('forget', { password: 'wrong-one' })).status, 400)
  assert.equal((await b('forget', { password: gone.password })).status, 400)
  await b('cancel', booking)
  assert.equal((await b('forget', { password: gone.password })).status, 200)
  assert.equal((await b('me')).user, null)
  assert.equal((await b('login', gone)).status, 401)
  assert.equal((await b('register', gone)).status, 200)
})
