import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { SessionProvider, useSession } from './lib/session'
import { LOCATIONS } from './lib/hours'
import Home from './pages/Home'
import Styles from './pages/Styles'
import Book from './pages/Book'
import { Account, Login, Register, Reset } from './pages/Account'
import CheckIn from './pages/CheckIn'
import { About, FAQs, Gallery, Missing, Policies, Visit } from './pages/Info'

const Staff = lazy(() => import('./pages/Staff'))
const Setup = lazy(() => import('./pages/Staff').then((m) => ({ default: m.Setup })))

function Header() {
  const { user, photos } = useSession()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  return (
    <header className="top">
      <div className="wrap">
        <Link to="/" className="logo">Touba <i>Hair</i></Link>
        <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
        <nav id="nav" className={open ? 'open' : ''}>
          <NavLink to="/services">Styles and prices</NavLink>
          {photos.length > 0 && <NavLink to="/gallery">Gallery</NavLink>}
          <NavLink to="/visit">Visit</NavLink>
          {user && user.role !== 'client' ? <NavLink to="/staff">Salon desk</NavLink> : user ? <NavLink to="/account">My account</NavLink> : <NavLink to="/login">Sign in</NavLink>}
          <Link to="/book" className="btn small">Book</Link>
        </nav>
      </div>
    </header>
  )
}
const Footer = () => (
  <footer className="foot">
    <div className="wrap">
      <p className="logo">Touba <i>Hair</i></p>
      {Object.values(LOCATIONS).map((l) => (
        <address key={l.name}><b>{l.name}</b>{l.address}<br />{l.city}<br /><a href={`tel:${l.phone.replace(/\D/g, '')}`}>{l.phone}</a></address>
      ))}
      <p><b>Hours</b>Monday to Friday, 9 to 7<br />Saturday, 10 to 6<br />Closed Sunday</p>
      <nav aria-label="More pages"><Link to="/about">About</Link><Link to="/faqs">Questions</Link><Link to="/policies">Policies</Link><Link to="/visit">Contact</Link></nav>
    </div>
  </footer>
)

function Shell() {
  const { pathname } = useLocation()
  const { problem, reload } = useSession()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      {problem && <p className="notice" role="alert">{problem} <button onClick={reload}>Try again</button></p>}
      <main id="main">
        <Suspense fallback={<p className="wrap page">Loading</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/services" element={<Styles />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/book" element={<Book />} />
            <Route path="/visit" element={<Visit />} />
            <Route path="/about" element={<About />} />
            <Route path="/faqs" element={<FAQs />} />
            <Route path="/policies" element={<Policies />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/reset" element={<Reset />} />
            <Route path="/account" element={<Account />} />
            <Route path="/check-in" element={<CheckIn />} />
            <Route path="/staff" element={<Staff />} />
            <Route path="/staff/setup" element={<Setup />} />
            {/* addresses from the earlier site */}
            <Route path="/book-appointment" element={<Navigate to="/book" replace />} />
            <Route path="/my-bookings" element={<Navigate to="/account" replace />} />
            <Route path="/profile" element={<Navigate to="/account" replace />} />
            <Route path="/locations" element={<Navigate to="/visit" replace />} />
            <Route path="/contact" element={<Navigate to="/visit" replace />} />
            <Route path="/admin" element={<Navigate to="/staff" replace />} />
            <Route path="*" element={<Missing />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </>
  )
}
export default () => <SessionProvider><Shell /></SessionProvider>
