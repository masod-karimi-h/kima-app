import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { Layout } from './components/Layout'
import { Spinner } from './components/ui'
import { Login, PasswortNeu } from './pages/Login'
import { Start } from './pages/Start'
import { Kontrolle } from './pages/Kontrolle'
import { Maengel } from './pages/Maengel'
import { Stoerungen } from './pages/Stoerungen'
import { BerichtAnsicht, Berichte } from './pages/Berichte'
import { Mehr, Team, Zeiten } from './pages/Team'
import { Verwaltung } from './pages/Verwaltung'
import { BestellungDetail, Bestellungen } from './pages/Bestellungen'

export default function App() {
  const { session, profil, laedt, istLeitung } = useAuth()
  if (laedt) return <Spinner />
  if (!session || !profil) return <Login />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Start />} />
        <Route path="kontrolle/:id" element={<Kontrolle />} />
        <Route path="maengel" element={<Maengel />} />
        <Route path="stoerungen" element={<Stoerungen />} />
        <Route path="berichte" element={<Berichte />} />
        <Route path="berichte/:id" element={<BerichtAnsicht />} />
        <Route path="zeiten" element={<Zeiten />} />
        <Route path="team" element={istLeitung ? <Team /> : <Navigate to="/" />} />
        <Route path="bestellungen" element={<Bestellungen />} />
        <Route path="bestellungen/:id" element={<BestellungDetail />} />
        <Route path="verwaltung" element={istLeitung ? <Verwaltung /> : <Navigate to="/" />} />
        <Route path="mehr" element={<Mehr />} />
        <Route path="passwort" element={<PasswortNeu />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  )
}
