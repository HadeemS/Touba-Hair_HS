import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Field, Form, Page, Picks } from '../parts/ui'
import { api, emailSalon } from '../lib/api'
import { useSession } from '../lib/session'
import { BOOK_AHEAD, DAYS, LOCATIONS, addDays, openHours, salonNow, showDate, showHour, showPrice, showTime, weekday } from '../lib/hours'

const SIZES = ['Small', 'Medium', 'Large']
const LENGTHS = ['Shoulder', 'Mid-back', 'Waist', 'Hip']
const BRAIDS = ['Protective Styles', 'Traditional', 'Specialty']
const DRAFT = 'touba-draft'
const saved = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT)) || {} } catch { return {} } }

export default function Book() {
  const { catalog, user } = useSession()
  const [query] = useSearchParams()
  // The draft survives a trip to the sign-in page.
  const [pick, setPick] = useState(() => {
    const d = saved()
    return { stylist: '', size: '', length: '', date: '', ...d, service: query.get('service') || d.service || '', location: query.get('location') || d.location || '' }
  })
  const [times, setTimes] = useState(null)
  const [timesError, setTimesError] = useState('')
  const [round, setRound] = useState(0)
  const [done, setDone] = useState(null)
  const top = useRef(null)
  const put = (x) => setPick((p) => ({ ...p, ...x }))
  useEffect(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify(pick)) } catch { /* private window */ } }, [pick])

  const service = catalog?.services.find((s) => s.id === pick.service)
  const crew = useMemo(() => (catalog?.stylists || []).filter((s) => s.location === pick.location), [catalog, pick.location])
  const stylist = crew.find((s) => s.id === pick.stylist)
  const today = salonNow().date
  const ready = service && pick.location && pick.date

  useEffect(() => {
    if (!ready) return setTimes(null)
    let live = true
    setTimes(null)
    setTimesError('')
    api(`times?${new URLSearchParams({ service: service.id, location: pick.location, stylist: stylist?.id || '', date: pick.date })}`)
      .then((r) => live && setTimes(r.times), (e) => live && setTimesError(e.message))
    return () => { live = false }
  }, [ready, service?.id, pick.location, stylist?.id, pick.date, round])
  const hour = times?.includes(pick.hour) ? pick.hour : null

  useEffect(() => { if (done) { window.scrollTo(0, 0); top.current?.focus() } }, [done])
  if (done) {
    return (
      <Page title="You’re booked" className="narrow">
        <div className="ticket" ref={top} tabIndex={-1}>
          <h2>{done.serviceName} with {done.stylistName}</h2>
          <p>{showDate(done.date)} at {showHour(done.hour)}<br />{LOCATIONS[done.location].address}, {LOCATIONS[done.location].city}</p>
          <p>{done.price == null ? 'Your stylist will give you the price.' : `Starts at ${done.price ? `$${done.price}` : 'no charge'}.`} Pay at the salon.</p>
        </div>
        <p>{done.client ? <>Need to cancel? Do it from <Link to="/account">your account</Link>, at least 24 hours ahead.</> : <>Take a screenshot of this page. To change or cancel, call <a href={`tel:${LOCATIONS[done.location].phone.replace(/\D/g, '')}`}>{LOCATIONS[done.location].phone}</a>.</>}</p>
        <button className="btn line pink" onClick={() => { setDone(null); setPick({ service: '', location: '', stylist: '', size: '', length: '', date: '' }) }}>Book another</button>
      </Page>
    )
  }

  const book = async (f) => {
    try {
      const { booking: b } = await api('book', { ...pick, stylist: stylist?.id || '', hour, ...f })
      emailSalon('booking', `New booking: ${b.serviceName}, ${showDate(b.date)}`, b, [
        `${b.serviceName} with ${b.stylistName}`, `${showDate(b.date)} at ${showHour(b.hour)}, ${b.location}`, b.size && `Size: ${b.size}`, b.length && `Length: ${b.length}`,
        `Client: ${b.name}`, `Phone: ${b.phone}`, `Email: ${b.email}`, b.notes && `Notes: ${b.notes}`,
      ])
      sessionStorage.removeItem(DRAFT)
      setDone(b)
    } catch (e) {
      if (e.status === 409) setRound((n) => n + 1)
      throw e
    }
  }
  const days = Array.from({ length: BOOK_AHEAD + 1 }, (_, i) => addDays(today, i))
  const groups = catalog ? [...new Set(catalog.services.map((s) => s.category))] : []

  return (
    <Page title="Book your chair" className="booking">
      <div className="steps">
        <section>
          <h2>Your style</h2>
          <Field label="Service" as="select" value={pick.service} disabled={!catalog} onChange={(e) => put({ service: e.target.value, size: '', length: '' })}>
            <option value="">{catalog ? 'Choose a service' : 'Loading the menu'}</option>
            {groups.map((g) => <optgroup key={g} label={g}>{catalog.services.filter((s) => s.category === g).map((s) => <option key={s.id} value={s.id}>{s.name}, {showPrice(s)}</option>)}</optgroup>)}
          </Field>
          {service && <p className="hint">{service.description} {showTime(service)}.</p>}
          {service && BRAIDS.includes(service.category) && (
            <>
              <Picks legend="Size (optional)" name="size" value={pick.size} onPick={(size) => put({ size })} options={SIZES.map((v) => ({ value: v, label: v }))} />
              <Picks legend="Length (optional)" name="length" value={pick.length} onPick={(length) => put({ length })} options={LENGTHS.map((v) => ({ value: v, label: v }))} />
            </>
          )}
        </section>
        <section>
          <h2>Where and who</h2>
          <Picks legend="Salon" name="location" className="wide" value={pick.location} onPick={(location) => put({ location, stylist: '' })} options={Object.entries(LOCATIONS).map(([value, l]) => ({ value, label: l.name, note: l.address }))} />
          {pick.location && <Picks legend="Stylist" name="stylist" value={stylist?.id || ''} onPick={(s) => put({ stylist: s })} options={[{ value: '', label: 'First available' }, ...crew.map((s) => ({ value: s.id, label: s.name }))]} />}
        </section>
        <section>
          <h2>Day and time</h2>
          <fieldset className="picks days">
            <legend>{showDate(today, { month: 'long' })}{today.slice(0, 7) !== days.at(-1).slice(0, 7) && ` to ${showDate(days.at(-1), { month: 'long' })}`}</legend>
            <div>
              {DAYS.map((d) => <abbr key={d} title={d}>{d.slice(0, 2)}</abbr>)}
              {Array.from({ length: weekday(today) }, (_, i) => <i key={i} />)}
              {days.map((d) => {
                const off = !openHours(d) || (stylist && !stylist.days.includes(weekday(d)))
                return (
                  <label key={d} className="pick">
                    <input type="radio" name="date" aria-label={showDate(d)} disabled={off} checked={pick.date === d} onChange={() => put({ date: d })} />
                    <span>{Number(d.slice(8))}{(d === today || d.endsWith('-01')) && <small>{showDate(d, { month: 'short' })}</small>}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
          <div aria-live="polite">
            {!ready && <p className="hint">Choose a service, a salon and a day to see open times.</p>}
            {ready && !times && !timesError && <p className="hint">Checking open times</p>}
            {timesError && <p className="error">{timesError} <button onClick={() => setRound(round + 1)}>Try again</button></p>}
            {times?.length === 0 && <p className="hint">Nothing open on {showDate(pick.date)}{stylist ? ` with ${stylist.name}. Try another day or choose First available.` : '. Try another day.'}</p>}
          </div>
          {times?.length > 0 && <Picks legend={`Start time on ${showDate(pick.date)}`} name="hour" value={hour} onPick={(h) => put({ hour: h })} options={times.map((h) => ({ value: h, label: showHour(h) }))} />}
        </section>
      </div>

      <aside className="summary">
        <h2>{service ? service.name : 'Your appointment'}</h2>
        <dl>
          <div><dt>Price</dt><dd>{service ? showPrice(service) : 'Choose a service'}</dd></div>
          <div><dt>Salon</dt><dd>{pick.location ? LOCATIONS[pick.location].name : 'Choose a salon'}</dd></div>
          <div><dt>Stylist</dt><dd>{stylist?.name || 'First available'}</dd></div>
          <div><dt>When</dt><dd>{pick.date ? showDate(pick.date) : 'Choose a day'}{hour != null && `, ${showHour(hour)}`}</dd></div>
        </dl>
        {hour == null ? null : (
          <>
            {!user && <p className="hint"><Link to="/login?next=/book">Sign in</Link> or <Link to="/register?next=/book">create an account</Link> to earn points and cancel online. Your choices stay here. Or carry on as a guest:</p>}
            <Form key={user?.id || 'guest'} onSubmit={book} button="Confirm booking">
              <Field label="Name" name="name" autoComplete="name" required defaultValue={user?.role === 'client' ? user.name : ''} />
              {user?.role === 'client' ? null : <Field label="Email" name="email" type="email" autoComplete="email" required />}
              <Field label="Phone" name="phone" type="tel" autoComplete="tel" required defaultValue={user?.role === 'client' ? user.phone : ''} />
              <Field label="Anything we should know? (optional)" name="notes" as="textarea" rows={2} maxLength={600} />
            </Form>
            <p className="hint">By booking you agree to our <Link to="/policies">cancellation policy</Link>.</p>
          </>
        )}
      </aside>
    </Page>
  )
}
