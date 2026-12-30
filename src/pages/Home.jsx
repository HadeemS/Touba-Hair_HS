import { Link } from 'react-router-dom'
import { Curtain, Look } from '../parts/Braid'
import { useTitle } from '../parts/ui'
import { useSession } from '../lib/session'
import { LOCATIONS, showPrice, showTime } from '../lib/hours'

const STARS = ['Knotless', 'Fulani', 'Lemonade Braids', 'Passion twist']

export default function Home() {
  useTitle('')
  const { catalog, user } = useSession()
  const stars = STARS.map((n) => catalog?.services.find((s) => s.name === n)).filter(Boolean)
  return (
    <>
      <section className="hero">
        <Curtain />
        <div className="wrap">
          <h1>Sit down <i>pretty.</i> Stand up <i>unforgettable.</i></h1>
          <p>African hair braiding at two salons in Columbia, South Carolina.</p>
          <p className="row"><Link to="/book" className="btn dark">Book your chair</Link><Link to="/services" className="btn line">See styles and prices</Link></p>
        </div>
      </section>

      <section className="wrap band">
        <div className="head"><h2>Asked for by name</h2><Link to="/services">All {catalog ? catalog.services.length : ''} services</Link></div>
        <ul className="looks">
          {(stars.length ? stars : STARS.map((name) => ({ name }))).map((s) => (
            <li key={s.name}>
              <Link to={s.id ? `/book?service=${s.id}` : '/book'}>
                <Look name={s.name} />
                <b>{s.name}</b>
                <span>{s.id ? `${showPrice(s)}, ${showTime(s)}` : ' '}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="gold">
        <div className="wrap">
          <h2>Every dollar earns a point</h2>
          <p>Make an account and your points add up after each appointment. 100 points takes $10 off your next style.</p>
          <Link to={user ? '/account' : '/register'} className="btn dark">{user ? 'See my points' : 'Create my account'}</Link>
        </div>
      </section>

      <section className="wrap band">
        <h2>Two salons, one standard</h2>
        <div className="places">
          {Object.entries(LOCATIONS).map(([key, l]) => (
            <article key={key}>
              <h3>{l.name}</h3>
              <p>{l.address}, {l.city}<br /><a href={`tel:${l.phone.replace(/\D/g, '')}`}>{l.phone}</a></p>
              <Link to={`/book?location=${encodeURIComponent(key)}`} className="btn line pink">Book at {key}</Link>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}
