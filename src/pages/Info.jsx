import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Field, Form, Page } from '../parts/ui'
import { emailSalon } from '../lib/api'
import { useSession } from '../lib/session'
import { LOCATIONS } from '../lib/hours'

const tel = (p) => `tel:${p.replace(/\D/g, '')}`

export function Visit() {
  const [sent, setSent] = useState(false)
  return (
    <Page title="Visit us" lead="Walk-ins are welcome when a chair is open. Booking keeps your place.">
      <div className="places">
        {Object.entries(LOCATIONS).map(([key, l]) => (
          <article key={key}>
            <h2>{l.name}</h2>
            <p>{l.address}, {l.city}<br /><a href={tel(l.phone)}>{l.phone}</a></p>
            <p>Parking and wheelchair access.</p>
            <p className="row">
              <a className="btn small" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.address}, ${l.city}`)}`} target="_blank" rel="noreferrer">Get directions</a>
              <Link className="btn small line pink" to={`/book?location=${encodeURIComponent(key)}`}>Book here</Link>
            </p>
          </article>
        ))}
      </div>
      <section className="split">
        <div>
          <h2>Hours</h2>
          <p>Monday to Friday, 9 AM to 7 PM<br />Saturday, 10 AM to 6 PM<br />Closed Sunday</p>
          <h2>Email</h2>
          <p><a href="mailto:mametouba@gmail.com">mametouba@gmail.com</a></p>
        </div>
        <div>
          <h2>Send a message</h2>
          {sent ? <p role="status">Thank you. Your message is on its way, and we’ll get back to you soon.</p> : (
            <Form button="Send message" onSubmit={async (f) => {
              if (!(await emailSalon('booking', `Website message from ${f.name}`, f, [f.message, '', `From: ${f.name}`, `Email: ${f.email}`, f.phone && `Phone: ${f.phone}`]))) throw new Error(`Your message did not go through. Please call ${LOCATIONS['Two Notch'].phone}.`)
              setSent(true)
            }}>
              <Field label="Name" name="name" autoComplete="name" required />
              <Field label="Email" name="email" type="email" autoComplete="email" required />
              <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" />
              <Field label="Message" name="message" as="textarea" rows={4} required maxLength={2000} />
            </Form>
          )}
        </div>
      </section>
    </Page>
  )
}

export const About = () => (
  <Page title="About Touba Hair" className="narrow prose">
    <p className="lead">Touba Hair Salon was founded with a passion for the rich tradition of hair braiding. Every braid tells a story, and we’re honored to be part of yours.</p>
    <p>Our stylists bring years of experience and a deep appreciation for the cultural significance of braiding. They combine traditional techniques with modern styles, from classic cornrows to knotless braids.</p>
    <p>Your hair’s health comes first. We use products that protect and nourish it, and we make sure everyone who sits in our chairs feels welcome.</p>
    <p className="row"><Link to="/book" className="btn">Book your chair</Link><Link to="/visit" className="btn line pink">Find a salon</Link></p>
  </Page>
)

const QUESTIONS = [
  ['How far in advance should I book?', 'One to two weeks ahead is best, especially for popular styles and weekends. We often have same-day or next-day openings too, so check the booking page.'],
  ['How long do braids last?', 'Most styles last 6 to 8 weeks with proper care, and micro braids up to 10. It depends on your hair type, your routine and the style.'],
  ['What should I bring?', 'Just yourself. We provide the hair and products. If you want to use your own extensions, bring them. A book or headphones help with longer appointments.'],
  ['How long does an appointment take?', 'It varies by style. The styles and prices page lists a time for each one, and you see it again when you book.'],
  ['Do you do retwists and upkeep?', 'Yes. A retwist keeps braids, twists or locs fresh between full installs, and it costs less and takes less time.'],
  ['Do you work with all hair types?', 'Yes. Our stylists work with every hair type and texture, and will help you find the right style for yours.'],
  ['How can I pay?', 'Cash, credit card or debit card. We also offer payment plans for larger services. Contact us to ask about one.'],
  ['Can I bring my child for an appointment?', 'Yes, we welcome all ages. Mention it in the notes when you book, and bring something to keep them busy during a long style.'],
  ['How do I care for my braids?', 'Keep your scalp moisturized, sleep in a satin scarf or bonnet, avoid heavy products, and handle your braids gently. We’ll give you full instructions.'],
  ['Do you take groups?', 'Yes, for events, parties and bridal parties. Contact us ahead of time so we can plan for you.'],
  ['How do points work?', 'You earn one point for every dollar on completed appointments booked with your account. Points take money off future services.'],
]
export const FAQs = () => (
  <Page title="Questions" className="narrow">
    <div className="faqs">{QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    <p>Something else? <Link to="/visit">Contact us</Link>.</p>
  </Page>
)

export const Policies = () => (
  <Page title="Policies" className="narrow prose">
    <h2>Cancelling</h2>
    <ul><li>With 24 hours’ notice or more, cancelling or rescheduling is free.</li><li>With less than 24 hours’ notice, a 50% fee applies.</li><li>If you don’t show up, the full service fee may be charged.</li><li>If you arrive late, your service may be shortened to keep the day on schedule.</li></ul>
    <h2>Paying</h2>
    <p>Payment is due at the time of service. We take cash, credit and debit cards, and digital payments. For services over $200, we may ask for a deposit. Deposits are not refundable but can move to a rescheduled appointment.</p>
    <h2>If something isn’t right</h2>
    <p>Contact us within 48 hours of your appointment and we’ll work with you to fix it. Changes to a style that differ from what we agreed may cost extra, and we’ll always talk it over first.</p>
    <h2>Points</h2>
    <ul><li>One point for every dollar on completed services.</li><li>Points don’t expire and can’t be combined with other promotions.</li><li>Bronze is 0 to 199 points earned, Silver 200 to 499, Gold 500 to 999, Platinum 1,000 and up.</li></ul>
    <h2>Your information</h2>
    <p>We use your details to manage appointments, send confirmations, run the points program and improve our services. We don’t sell them. You can update them in <Link to="/account">your account</Link>, or ask us to delete them.</p>
    <p>Questions? Call <a href={tel(LOCATIONS['Two Notch'].phone)}>{LOCATIONS['Two Notch'].phone}</a>.</p>
  </Page>
)

export function Gallery() {
  const { photos } = useSession()
  return (
    <Page title="Gallery" lead={photos.length ? 'Fresh from our chairs.' : 'Photos are on the way. Until then, take a look at our styles.'}>
      {photos.length ? <ul className="gallery">{photos.map((p) => <li key={p.id}><img src={`/api/photo/${p.id}`} alt={p.caption || 'Finished style'} loading="lazy" />{p.caption && <p>{p.caption}</p>}</li>)}</ul> : <Link to="/services" className="btn">See styles and prices</Link>}
    </Page>
  )
}
export const Missing = () => <Page title="That page isn’t here" className="narrow"><p className="row"><Link to="/" className="btn">Go home</Link><Link to="/book" className="btn line pink">Book a chair</Link></p></Page>
