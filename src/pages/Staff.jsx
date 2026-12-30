import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import QRCode from 'qrcode'
import { Field, Form, Page } from '../parts/ui'
import { api } from '../lib/api'
import { useSession } from '../lib/session'
import { DAYS, LOCATIONS, addDays, salonNow, showDate, showHour } from '../lib/hours'

export function Setup() {
  const { setUser } = useSession()
  const go = useNavigate()
  return (
    <Page title="Set up the owner account" lead="The setup code is saved in the site’s Netlify settings, under the name OWNER_SETUP_CODE." className="narrow">
      <Form button="Create owner account" onSubmit={async (f) => { setUser((await api('setup', f)).user); go('/staff', { replace: true }) }}>
        <Field label="Setup code" name="code" type="password" autoComplete="off" required />
        <Field label="Name" name="name" autoComplete="name" required />
        <Field label="Email" name="email" type="email" autoComplete="username" required />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters. If the email already has an account, this becomes its new password." />
      </Form>
    </Page>
  )
}

function useLoad(path) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => { setError(''); return api(path).then(setData, (e) => setError(e.message)) }, [path])
  useEffect(() => { load() }, [load])
  return { data, setData, error, setError, load }
}
const Trouble = ({ x }) => x.error ? <p className="error" role="alert">{x.error} <button onClick={x.load}>Reload</button></p> : !x.data ? <p>Loading</p> : null
const LinkBox = ({ link, who }) => {
  const [copied, setCopied] = useState(false)
  const full = window.location.origin + link
  return <div className="ticket"><p>Send this link to {who}. It lets them set a password, works once and lasts 2 days.</p><p className="code">{full}</p><button className="btn small" onClick={() => navigator.clipboard.writeText(full).then(() => setCopied(true), () => {})}>{copied ? 'Copied' : 'Copy link'}</button></div>
}

function Appointments({ owner }) {
  const [from, setFrom] = useState(salonNow().date)
  const [days, setDays] = useState(7)
  const x = useLoad(`staff/day?from=${from}&days=${days}`)
  const set = async (b, status) => { try { await api('staff/status', { ...b, status }); x.load() } catch (e) { x.setError(e.message) } }
  useEffect(() => { const t = setInterval(x.load, 60000); return () => clearInterval(t) }, [x.load])
  const dates = [...new Set((x.data?.bookings || []).map((b) => b.date))]
  return (
    <>
      <div className="bar">
        <Field label="From" type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        <Field label="Show" as="select" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={1}>1 day</option><option value={7}>7 days</option><option value={31}>31 days</option></Field>
        <button className="btn small line pink" onClick={() => setFrom(addDays(from, -days))}>Earlier</button>
        <button className="btn small line pink" onClick={() => setFrom(addDays(from, days))}>Later</button>
      </div>
      <Trouble x={x} />
      {x.data?.checkins.length > 0 && <section><h2>Checked in</h2><ul className="rows">{x.data.checkins.map((c) => <li key={c.id}><div><h3>{c.name}</h3><p>{c.service}<br /><a href={`tel:${c.phone.replace(/\D/g, '')}`}>{c.phone}</a></p></div><span className="tag">{new Date(c.at).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span></li>)}</ul></section>}
      {x.data && !dates.length && <p>No appointments {days === 1 ? 'that day' : 'in these days'}.</p>}
      {dates.map((d) => (
        <section key={d}>
          <h2>{showDate(d)}</h2>
          <ul className="rows">
            {x.data.bookings.filter((b) => b.date === d).map((b) => (
              <li key={b.id}>
                <div>
                  <h3>{showHour(b.hour)}, {b.serviceName}</h3>
                  <p>{b.name}, <a href={`tel:${b.phone.replace(/\D/g, '')}`}>{b.phone}</a><br />{owner && `${b.stylistName}, `}{b.location}, {b.hours} {b.hours === 1 ? 'hour' : 'hours'}{[b.size, b.length].filter(Boolean).map((t) => `, ${t.toLowerCase()}`)}</p>
                  {b.notes && <p className="hint">“{b.notes}”</p>}
                </div>
                <Field label="Status" as="select" value={b.status} onChange={(e) => set(b, e.target.value)}><option value="confirmed">Booked</option><option value="completed">Done</option><option value="no-show">Didn’t come</option><option value="cancelled">Cancelled</option></Field>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function Stylist({ s, owner, onSaved }) {
  const [days, setDays] = useState(s.days || [1, 2, 3, 4, 5, 6])
  const [away, setAway] = useState((s.away || []).filter((d) => d >= salonNow().date))
  const [link, setLink] = useState('')
  const [saved, setSaved] = useState(false)
  return (
    <details className="card" open={!owner || !s.id}>
      <summary>{s.name || 'Add a stylist'}{s.id && <small>{s.active ? s.location : 'Hidden from booking'}</small>}</summary>
      <Form button="Save" onSubmit={async (f) => { const r = await api('staff/stylist', { id: s.id, days, away, name: f.name, location: f.location, active: owner && s.id ? f.active === 'on' : undefined }); setSaved(true); onSaved(r) }}>
        {owner && <><Field label="Name" name="name" defaultValue={s.name} required /><Field label="Salon" name="location" as="select" defaultValue={s.location}>{Object.keys(LOCATIONS).map((l) => <option key={l}>{l}</option>)}</Field></>}
        <fieldset className="picks"><legend>Working days</legend><div>{[1, 2, 3, 4, 5, 6].map((d) => <label key={d} className="pick"><input type="checkbox" checked={days.includes(d)} onChange={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} /><span>{DAYS[d].slice(0, 3)}</span></label>)}</div></fieldset>
        <Field label="Add a day off" type="date" min={salonNow().date} value="" onChange={(e) => e.target.value && setAway([...new Set([...away, e.target.value])].sort())} />
        {away.length > 0 && <p className="row">{away.map((d) => <button type="button" key={d} className="tag" aria-label={`Remove day off ${showDate(d)}`} onClick={() => setAway(away.filter((x) => x !== d))}>{showDate(d, { month: 'short', day: 'numeric' })} ×</button>)}</p>}
        {owner && s.id && <label className="check"><input type="checkbox" name="active" defaultChecked={s.active} /> Clients can book {s.name}</label>}
        {saved && <p role="status">Saved.</p>}
      </Form>
      {owner && s.id && (link ? <LinkBox link={link} who={s.name} /> : (
        <Form button="Create their sign-in" className="second" onSubmit={async (f) => setLink((await api('staff/login', { stylist: s.id, email: f.email })).link)}>
          <Field label={`${s.name}’s email`} name="email" type="email" required hint="Gives them their own sign-in to see their appointments." />
        </Form>
      ))}
    </details>
  )
}
function Stylists({ owner }) {
  const x = useLoad('staff/stylists')
  const { reload } = useSession()
  return (
    <>
      <Trouble x={x} />
      {x.data?.stylists.map((s) => <Stylist key={s.id} s={s} owner={owner} onSaved={() => reload()} />)}
      {owner && x.data && <Stylist key={`new${x.data.stylists.length}`} s={{}} owner onSaved={(r) => { x.setData(r); reload() }} />}
    </>
  )
}
function People() {
  const x = useLoad('staff/people')
  const [find, setFind] = useState('')
  const [link, setLink] = useState(null)
  const hit = (x.data?.people || []).filter((p) => `${p.name} ${p.email} ${p.phone}`.toLowerCase().includes(find.toLowerCase()))
  return (
    <>
      <Field label="Find someone" type="search" value={find} onChange={(e) => setFind(e.target.value)} />
      <Trouble x={x} />
      {link && <LinkBox link={link.link} who={link.name} />}
      {x.data && !hit.length && <p>Nobody matches.</p>}
      <ul className="rows">
        {hit.slice(0, 100).map((p) => (
          <li key={p.id}>
            <div><h3>{p.name}</h3><p>{p.email}<br />{p.phone}{p.role !== 'client' ? ` ${p.role}` : ` ${p.points} points, ${p.tier}`}</p></div>
            <div className="row">
              {p.role === 'client' && p.points > 0 && <Form className="inline" button="Use points" onSubmit={async (f) => { await api('staff/points', { id: p.id, use: f.use }); x.load() }}><Field label="Points" name="use" type="number" min={1} max={p.points} required /></Form>}
              <button className="btn small line pink" onClick={async () => { try { setLink({ ...(await api('staff/reset', { id: p.id })), name: p.name }); window.scrollTo(0, 0) } catch (e) { x.setError(e.message) } }}>New password link</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
function Prices() {
  const x = useLoad('staff/services')
  const { reload } = useSession()
  return (
    <>
      <Trouble x={x} />
      <ul className="rows">
        {x.data?.services.map((s) => (
          <li key={s.id}>
            <h3>{s.name}</h3>
            <Form className="inline" button="Save" onSubmit={async (f) => { x.setData(await api('staff/service', { id: s.id, startingPrice: f.price, hidden: f.show !== 'on' })); reload() }}>
              <Field label="Starting price, $" name="price" type="number" min={0} max={5000} defaultValue={s.startingPrice ?? ''} placeholder="Ask us" />
              <label className="check"><input type="checkbox" name="show" defaultChecked={!s.hidden} /> On the menu</label>
            </Form>
          </li>
        ))}
      </ul>
    </>
  )
}
// Phones take huge photos. Shrink them here so they upload fast and load fast.
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null)
  if (!img) throw new Error('That photo could not be opened. Try a JPG or PNG.')
  const k = Math.min(1, 1600 / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.84)
}
function Photos() {
  const { photos, setPhotos } = useSession()
  const [error, setError] = useState('')
  const form = useRef(0)
  const [n, setN] = useState(0)
  return (
    <>
      <Form key={n} button="Add photo" onSubmit={async (f) => { setPhotos((await api('staff/photo', { image: await shrink(f.photo), caption: f.caption })).photos); setN(++form.current) }}>
        <Field label="Photo" name="photo" type="file" accept="image/*" required hint="Ask the client before you post their picture." />
        <Field label="Caption (optional)" name="caption" maxLength={80} />
      </Form>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="gallery">{photos.map((p) => <li key={p.id}><img src={`/api/photo/${p.id}`} alt={p.caption || 'Finished style'} loading="lazy" /><button className="btn small line pink" onClick={() => api('staff/unphoto', { id: p.id }).then((r) => setPhotos(r.photos), (e) => setError(e.message))}>Remove</button></li>)}</ul>
    </>
  )
}
function Code() {
  const [src, setSrc] = useState('')
  const url = `${window.location.origin}/check-in`
  useEffect(() => { QRCode.toDataURL(url, { width: 900, margin: 2, color: { dark: '#2a0614', light: '#ffffff' } }).then(setSrc) }, [url])
  return <div className="ticket qr">{src && <img src={src} alt={`QR code for ${url}`} />}<p>Clients scan this to check in.</p><p className="code">{url}</p><a className="btn small" href={src} download="touba-check-in.png">Download to print</a></div>
}

export default function Staff() {
  const { user, setUser } = useSession()
  const [tab, setTab] = useState('Appointments')
  if (user === undefined) return <Page title="Salon desk"><p>Loading</p></Page>
  if (!user) return <Navigate to="/login?next=/staff" replace />
  if (user.role === 'client') return <Navigate to="/account" replace />
  const owner = user.role === 'owner'
  const tabs = { Appointments, [owner ? 'Stylists' : 'My days']: Stylists, ...(owner ? { People, Prices, Photos } : {}), 'QR code': Code }
  const Tab = tabs[tab] || Appointments
  return (
    <Page title="Salon desk" className="desk">
      <nav className="tabs" aria-label="Salon desk">{Object.keys(tabs).map((t) => <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}>{t}</button>)}<button onClick={async () => { await api('logout', {}).catch(() => {}); setUser(null) }}>Sign out</button></nav>
      <Tab owner={owner} />
    </Page>
  )
}
