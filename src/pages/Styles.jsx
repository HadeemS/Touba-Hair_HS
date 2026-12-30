import { Link } from 'react-router-dom'
import { Page } from '../parts/ui'
import { Look, hasLook } from '../parts/Braid'
import { useSession } from '../lib/session'
import { showPrice, showTime } from '../lib/hours'

const GROUPS = [['Protective Styles', 'Protective styles'], ['Traditional', 'Traditional'], ['Specialty', 'Statement styles'], ['Maintenance', 'Upkeep'], ['Hair Care', 'Hair care'], ['*', 'Finishing touches']]

export default function Styles() {
  const { catalog } = useSession()
  const known = GROUPS.map((g) => g[0])
  return (
    <Page title="Styles and prices" lead="A plus sign means the price goes up with size, length and added hair. Your stylist confirms the final price before starting.">
      {!catalog && <p>Loading the menu</p>}
      {catalog && GROUPS.map(([key, title]) => {
        const items = catalog.services.filter((s) => (key === '*' ? !known.includes(s.category) : s.category === key))
        return items.length > 0 && (
          <section key={key} className="group">
            <h2>{title}</h2>
            <ul className="menu-list">
              {items.map((s) => (
                <li key={s.id}>
                  {hasLook(s.name) ? <Look name={s.name} /> : <span className="look plain" aria-hidden="true">{s.name[0]}</span>}
                  <div><h3>{s.name}</h3><p>{s.description}</p></div>
                  <p className="price"><b>{showPrice(s)}</b>{showTime(s)}</p>
                  <Link to={`/book?service=${s.id}`} className="btn small" aria-label={`Book ${s.name}`}>Book</Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </Page>
  )
}
