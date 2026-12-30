import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from './api'

const Session = createContext(null)
export const useSession = () => useContext(Session)

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined while we ask the server
  const [catalog, setCatalog] = useState(null)
  const [photos, setPhotos] = useState([])
  const [problem, setProblem] = useState('')

  const load = useCallback(() => {
    setProblem('')
    api('catalog').then(setCatalog, (e) => setProblem(e.message))
    api('me').then((r) => setUser(r.user), () => setUser(null))
    api('photos').then((r) => setPhotos(r.photos), () => {})
  }, [])
  useEffect(load, [load])
  useEffect(() => {
    // Signed in or out in another tab
    const check = () => document.visibilityState === 'visible' && api('me').then((r) => setUser(r.user), () => {})
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  const value = useMemo(() => ({ user, setUser, catalog, setCatalog, photos, setPhotos, problem, reload: load }), [user, catalog, photos, problem, load])
  return <Session.Provider value={value}>{children}</Session.Provider>
}
