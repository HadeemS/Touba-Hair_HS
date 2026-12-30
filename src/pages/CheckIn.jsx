import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Field, Form, Page } from '../parts/ui'
import { api, emailSalon } from '../lib/api'
import { useSession } from '../lib/session'
import { salonNow, showDate, showHour } from '../lib/hours'

// The page that the QR code in the salon opens.
export default function CheckIn() {
  const { user, catalog } = useSession()
  const [today, setToday] = useState(null)
  const [guest, setGuest] = useState(false)
  const [done, setDone] = useState(null)
  const client = user?.role === 'client' ? user : null
  useEffect(() => {
    if (client) api('bookings').then((r) => setToday(r.bookings.find((b) => b.date === salonNow().date && b.status === 'confirmed') || null), () => {})
  }, [client?.id])

  const send = async (f) => {
    const { checkin: c } = await api('checkin', f)
    emailSalon('checkin', `Client check-in: ${c.name}, ${c.service}`, c, [`Name: ${c.name}`, `Phone: ${c.phone}`, `Email: ${c.email}`, `Service: ${c.service}`, c.birthday && `Birthday: ${showDate(c.birthday, { month: 'long', day: 'numeric' })}`])
    setDone(c)
  }
  if (done) return <Page title={`You’re checked in, ${done.name.split(' ')[0]}`} lead="Have a seat. We’ll call you when your chair is ready." className="narrow"><Link to={client ? '/account' : '/'} className="btn">{client ? 'My account' : 'Look around'}</Link></Page>
  if (user === undefined) return <Page title="Check in" className="narrow"><p>Loading</p></Page>
  if (!client && !guest) {
    return (
      <Page title="Welcome to Touba" lead="Let us know you’re here." className="narrow">
        <div className="choices">
          <Link to="/login?next=/check-in" className="btn">Sign in</Link>
          <Link to="/register?next=/check-in" className="btn line pink">Create an account</Link>
          <button className="btn line pink" onClick={() => setGuest(true)}>Check in without an account</button>
        </div>
      </Page>
    )
  }
  return (
    <Page title={client ? `Welcome, ${client.name.split(' ')[0]}` : 'Check in'} className="narrow">
      {today && (
        <div className="ticket">
          <h2>{today.serviceName} at {showHour(today.hour)}</h2>
          <p>With {today.stylistName}</p>
          <Form button="I’m here" onSubmit={() => send({ service: `${today.serviceName}, ${showHour(today.hour)} with ${today.stylistName}` })} />
        </div>
      )}
      {today && <h2>Here for something else?</h2>}
      <Form button="Check in" className={today ? 'second' : ''} onSubmit={send}>
        {!client && <>
          <Field label="Name" name="name" autoComplete="name" required />
          <Field label="Email" name="email" type="email" autoComplete="email" required />
        </>}
        {(!client || !client.phone) && <Field label="Phone" name="phone" type="tel" autoComplete="tel" required />}
        <Field label="What are you here for?" name="service" list="services" required maxLength={120} />
        <datalist id="services">{catalog?.services.map((s) => <option key={s.id} value={s.name} />)}</datalist>
        {!client && <Field label="Birthday (optional)" name="birthday" type="date" autoComplete="bday" />}
      </Form>
    </Page>
  )
}
