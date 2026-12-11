import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useAuth } from '../lib/auth'
import { name, rolleText } from '../lib/format'
import { Icon } from './ui'
import { NotfallSheet } from './NotfallSheet'

export function Layout() {
  const { profil, firma, istLeitung } = useAuth()
  const [sos, setSos] = useState(false)
  const { needRefresh: [neu], updateServiceWorker } = useRegisterSW()

  const alle = [
    { to: '/', label: 'Start', icon: Icon.home, end: true },
    ...(istLeitung ? [{ to: '/team', label: 'Team', icon: Icon.users }] : []),
    { to: '/maengel', label: 'Mängel', icon: Icon.alert },
    { to: '/stoerungen', label: 'Störungen', icon: Icon.wrench },
    { to: '/bestellungen', label: 'Bestellungen', icon: Icon.cart },
    { to: '/berichte', label: 'Berichte', icon: Icon.file },
    { to: '/zeiten', label: 'Zeiten', icon: Icon.clock },
    ...(istLeitung ? [{ to: '/verwaltung', label: 'Verwaltung', icon: Icon.gear }] : []),
    { to: '/mehr', label: 'Mehr', icon: Icon.more }
  ]
  const mobil = istLeitung
    ? alle.filter((n) => ['/', '/team', '/maengel', '/bestellungen', '/mehr'].includes(n.to))
    : alle.filter((n) => ['/', '/maengel', '/bestellungen', '/zeiten', '/mehr'].includes(n.to))

  return (
    <div className="app">
      {neu && (
        <div className="update-bar">
          Neue Version verfügbar
          <button className="btn sm secondary" onClick={() => updateServiceWorker(true)}>Aktualisieren</button>
        </div>
      )}
      <aside className="sidebar">
        <div className="brand"><img src="/icon-192.png" alt="" />KIMA</div>
        <nav>
          {alle.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}><n.icon />{n.label}</NavLink>
          ))}
        </nav>
        <div className="me">
          <div style={{ fontWeight: 600 }}>{name(profil)}</div>
          <div className="muted small">{rolleText[profil?.rolle ?? '']} · {firma?.name}</div>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
      <nav className="bottomnav">
        {mobil.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}><n.icon />{n.label === 'Bestellungen' ? 'Bestellen' : n.label}</NavLink>
        ))}
      </nav>
      <button className="sos" onClick={() => setSos(true)} aria-label="Notfall melden">SOS</button>
      <NotfallSheet open={sos} onClose={() => setSos(false)} />
    </div>
  )
}

export function PageHead({ title, sub, action, back }: { title: string; sub?: string; action?: React.ReactNode; back?: () => void }) {
  return (
    <div className="topbar">
      <div className="row">
        {back && <button className="btn ghost no-print" onClick={back} aria-label="Zurück"><Icon.back /></button>}
        <div>
          <h1>{title}</h1>
          {sub && <div className="sub">{sub}</div>}
        </div>
      </div>
      {action}
    </div>
  )
}
