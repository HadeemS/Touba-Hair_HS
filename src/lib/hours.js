// Shared by the page and the server, so both always agree on what is open.
export const LOCATIONS = {
  'Two Notch': { name: 'Two Notch Road', address: '6432 Two Notch Rd', city: 'Columbia, SC', phone: '(839) 201-3566' },
  Sandhills: { name: 'Sandhills Promenade', address: '6312 Sandhills Promenade', city: 'Columbia, SC', phone: '(803) 333-0042' },
}
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const BOOK_AHEAD = 30

const at = (date) => new Date(`${date}T12:00:00Z`)
export const weekday = (date) => at(date).getUTCDay()
export const addDays = (date, n) => new Date(at(date).getTime() + n * 864e5).toISOString().slice(0, 10)
export const openHours = (date) => [null, [9, 19], [9, 19], [9, 19], [9, 19], [9, 19], [10, 18]][weekday(date)]

// Salon time, whatever the visitor's own clock says.
export function salonNow(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((x) => [x.type, x.value])
  )
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) + Number(p.minute) / 60 }
}
export const chairHours = (service) => Math.max(1, Math.ceil(service?.durationMaxHours ?? 2))

export function startHours(date, service, now = salonNow()) {
  const open = openHours(date)
  if (!open || date < now.date || date > addDays(now.date, BOOK_AHEAD)) return []
  const out = []
  for (let h = open[0]; h + chairHours(service) <= open[1]; h++) if (date > now.date || h >= now.hour + 1) out.push(h)
  return out
}

export const showHour = (h) => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`
export const showDate = (date, o = { weekday: 'long', month: 'long', day: 'numeric' }) =>
  at(date).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' })
export const showPrice = (s) =>
  s.startingPrice === 0 ? 'Free' : s.startingPrice == null ? 'Ask us' : `$${s.startingPrice}${/up|\+|starting|;/.test(s.priceNote || '') ? '+' : ''}`
export function showTime(s) {
  const { durationMinHours: a, durationMaxHours: b } = s
  if (a == null) return 'Time varies'
  if (b <= 1) return `${a * 60} to ${b * 60} min`
  return `${a} to ${b} hours`
}
