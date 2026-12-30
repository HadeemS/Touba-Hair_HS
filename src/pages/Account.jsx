import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Field, Form, Page } from '../parts/ui'
import { api, emailSalon } from '../lib/api'
import { useSession } from '../lib/session'
import { LOCATIONS, salonNow, showDate, showHour } from '../lib/hours'

// Only paths on this site, so a crafted link cannot send people elsewhere after signing in.
const nextPath = (q, user) => {
  const n = q.get('next') || ''
  return /^\/(?![/\\])/.test(n) ? n : user?.role === 'client' ? '/account' : '/staff'
}
const keep = (q) => (q.get('next') ? `?next=${encodeURIComponent(q.get('next'))}` : '')

export function Login() {
  const { user, setUser } = useSession()
  const [q] = useSearchParams()
  if (user) return <Navigate to={nextPath(q, user)} replace />
  return (
    <Page title="Welcome back" className="narrow">
      <Form button="Sign in" onSubmit={async (f) => setUser((await api('login', f)).user)}>
        <Field label="Email" name="email" type="email" autoComplete="username" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      </Form>
      <p>New here? <Link to={`/register${keep(q)}`}>Create an account</Link></p>
      <p className="hint">Forgot your password? Call {LOCATIONS['Two Notch'].phone} or ask at the front desk, and we’ll give you a link to set a new one.</p>
      <p className="hint">Had an account on our earlier site? Please create a new one here.</p>
    </Page>
  )
}
export function Register() {
  const { user, setUser } = useSession()
  const [q] = useSearchParams()
  if (user) return <Navigate to={nextPath(q, user)} replace />
  return (
    <Page title="Create your account" lead="Book faster, cancel online and earn a point for every dollar." className="narrow">
      <Form button="Create account" onSubmit={async (f) => setUser((await api('register', f)).user)}>
        <Field label="Name" name="name" autoComplete="name" required />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Phone" name="phone" type="tel" autoComplete="tel" required />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters." />
      </Form>
      <p>Already have one? <Link to={`/login${keep(q)}`}>Sign in</Link></p>
    </Page>
  )
}
export function Reset() {
  const { setUser } = useSession()
  const [q] = useSearchParams()
  const go = useNavigate()
  return (
    <Page title="Set your password" className="narrow">
      <Form button="Save and sign in" onSubmit={async (f) => {
        const { user } = await api('reset', { ...f, token: q.get('token') })
        setUser(user)
        go(user.role === 'client' ? '/account' : '/staff', { replace: true })
      }}>
        <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters." />
      </Form>
    </Page>
  )
}

const REWARDS = [[50, 5], [100, 10], [200, 20], [500, 50], [1000, 100]]
export function Account() {
  const { user, setUser } = useSession()
  const [bookings, setBookings] = useState(null)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(null)
  const [note, setNote] = useState('')
  const go = useNavigate()
  const load = useCallback(() => {
    setError('')
    api('bookings').then((r) => setBookings(r.bookings), (e) => setError(e.message))
  }, [])
  useEffect(() => { if (user) load() }, [user?.id, load])
  if (user === undefined) return <Page title="My account"><p>Loading</p></Page>
  if (!user) return <Navigate to="/login?next=/account" replace />
  const now = salonNow()
  const ahead = (b) => b.status === 'confirmed' && (b.date > now.date || (b.date === now.date && b.hour > now.hour))
  const next = REWARDS.find(([p]) => p > user.points)
  const best = REWARDS.filter(([p]) => p <= user.points).at(-1)
  const cancel = async (b) => {
    try {
      await api('cancel', b)
      emailSalon('booking', `Cancelled: ${b.serviceName}, ${showDate(b.date)}`, b, [`${b.name} cancelled online.`, `${b.serviceName} with ${b.stylistName}`, `${showDate(b.date)} at ${showHour(b.hour)}, ${b.location}`, `Phone: ${b.phone}`])
      setAsking(null)
      load()
    } catch (e) { setError(e.message) }
  }
  const Row = ({ b }) => (
    <li>
      <div><h3>{b.serviceName}</h3><p>{showDate(b.date)} at {showHour(b.hour)}<br />{b.stylistName}, {LOCATIONS[b.location].name}</p></div>
      {!ahead(b) ? <span className="tag">{b.status === 'confirmed' ? 'past' : b.status}</span> : asking === b.id
        ? <p className="row"><button className="btn small" onClick={() => cancel(b)}>Yes, cancel it</button><button className="btn small line pink" onClick={() => setAsking(null)}>Keep it</button></p>
        : <button className="btn small line pink" onClick={() => setAsking(b.id)}>Cancel</button>}
    </li>
  )
  const soon = bookings?.filter(ahead) || []
  const past = (bookings?.filter((b) => !ahead(b)) || []).reverse()
  return (
    <Page title={`Hello, ${user.name.split(' ')[0]}`}>
      <div className="account">
        <section>
          <h2>Coming up</h2>
          {error && <p className="error" role="alert">{error} <button onClick={load}>Try again</button></p>}
          {!bookings && !error && <p>Loading your bookings</p>}
          {bookings && !soon.length && <p>Nothing booked yet.</p>}
          <ul className="rows">{soon.map((b) => <Row key={b.id} b={b} />)}</ul>
          <Link to="/book" className="btn">Book a chair</Link>
          {past.length > 0 && <><h2>Before</h2><ul className="rows">{past.map((b) => <Row key={b.id} b={b} />)}</ul></>}
        </section>
        <div>
          <section className="points">
            <h2><b>{user.points}</b> points</h2>
            <p>{user.tier} member. {best ? `You can take $${best[1]} off today. Tell your stylist.` : ''} {next ? `${next[0] - user.points} more for $${next[1]} off.` : ''}</p>
          </section>
          <section>
            <h2>Details</h2>
            <Form button="Save details" onSubmit={async (f) => { setUser((await api('profile', f)).user); setNote('Details saved.') }}>
              <p className="hint">{user.email}</p>
              <Field label="Name" name="name" autoComplete="name" required defaultValue={user.name} />
              <Field label="Phone" name="phone" type="tel" autoComplete="tel" required defaultValue={user.phone} />
            </Form>
            <details>
              <summary>Change password</summary>
              <Form button="Change password" onSubmit={async (f) => { setUser((await api('password', f)).user); setNote('Password changed. Other devices are signed out.') }}>
                <Field label="Current password" name="current" type="password" autoComplete="current-password" required />
                <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters." />
              </Form>
            </details>
            <details>
              <summary>Delete my account</summary>
              <Form button="Delete my account" onSubmit={async (f) => { await api('forget', f); setUser(null); go('/') }}>
                <p className="hint">This removes your details and your points for good.</p>
                <Field label="Your password" name="password" type="password" autoComplete="current-password" required />
              </Form>
            </details>
            <p role="status">{note}</p>
            <button className="btn line pink" onClick={async () => { await api('logout', {}).catch(() => {}); setUser(null); go('/') }}>Sign out</button>
          </section>
        </div>
      </div>
    </Page>
  )
}
