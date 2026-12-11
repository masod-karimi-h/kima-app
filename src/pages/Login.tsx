import { useState } from 'react'
import { supabase, fehlertext } from '../lib/supabase'
import { useAuth } from '../lib/auth'

export function Login() {
  const { fehlt, abmelden } = useAuth()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)
  const [laedt, setLaedt] = useState(false)
  const [modus, setModus] = useState<'login' | 'reset' | 'aktivieren'>('login')
  const [info, setInfo] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setFehler(null); setInfo(null); setLaedt(true)
    try {
      if (modus === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw })
        if (error) throw error
      } else if (modus === 'aktivieren') {
        if (pw.length < 8) throw new Error('Das Passwort muss mindestens 8 Zeichen haben.')
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: pw, options: { emailRedirectTo: location.origin } })
        if (error) throw error
        if (!data.session) setInfo('Fast fertig: Bitte bestätigen Sie den Link in der E-Mail, die wir Ihnen gerade gesendet haben.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/passwort` })
        if (error) throw error
        setInfo('Falls die E-Mail bekannt ist, wurde ein Link zum Zurücksetzen gesendet.')
      }
    } catch (err) {
      setFehler(fehlertext(err))
    } finally {
      setLaedt(false)
    }
  }

  return (
    <div className="login">
      <div className="card">
        <div className="row" style={{ marginBottom: 22 }}>
          <img src="/icon-192.png" alt="" width={44} height={44} style={{ borderRadius: 11 }} />
          <div>
            <h1>KIMA</h1>
            <div className="muted small">Digitale Betriebsplattform</div>
          </div>
        </div>

        {fehlt ? (
          <div className="stack">
            <p>Ihr Zugang ist noch keinem Mitarbeiterprofil zugeordnet. Bitte wenden Sie sich an Ihre Leitung.</p>
            <button className="btn secondary block" onClick={abmelden}>Abmelden</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="email">E-Mail</label>
              <input id="email" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {modus !== 'reset' && (
              <div className="field">
                <label htmlFor="pw">Passwort</label>
                <input id="pw" className="input" type="password" autoComplete={modus === 'aktivieren' ? 'new-password' : 'current-password'} required value={pw} onChange={(e) => setPw(e.target.value)} />
              </div>
            )}
            {fehler && <p className="small" style={{ color: 'var(--bad)', marginBottom: 12 }}>{fehler}</p>}
            {info && <p className="small" style={{ color: 'var(--ok)', marginBottom: 12 }}>{info}</p>}
            <button className="btn block lg" disabled={laedt}>{laedt ? 'Bitte warten…' : modus === 'login' ? 'Anmelden' : modus === 'aktivieren' ? 'Zugang aktivieren' : 'Link senden'}</button>
            {modus === 'aktivieren' && <p className="small muted" style={{ marginTop: 10 }}>Nur für Mitarbeiter, die von ihrer Leitung in KIMA angelegt wurden. Wählen Sie Ihr eigenes Passwort (mind. 8 Zeichen).</p>}
            <div className="row between" style={{ marginTop: 8 }}>
              {modus === 'login' ? (
                <>
                  <button type="button" className="btn ghost" onClick={() => { setModus('aktivieren'); setFehler(null); setInfo(null) }}>Zugang aktivieren</button>
                  <button type="button" className="btn ghost" onClick={() => { setModus('reset'); setFehler(null); setInfo(null) }}>Passwort vergessen?</button>
                </>
              ) : (
                <button type="button" className="btn ghost block" onClick={() => { setModus('login'); setFehler(null); setInfo(null) }}>Zurück zur Anmeldung</button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export function PasswortNeu() {
  const [pw, setPw] = useState('')
  const [ok, setOk] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) setFehler(fehlertext(error)); else setOk(true)
  }
  return (
    <div className="card" style={{ maxWidth: 420 }}>
      <h2 style={{ marginBottom: 14 }}>Neues Passwort festlegen</h2>
      {ok ? <p>Passwort gespeichert.</p> : (
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="npw">Neues Passwort (mind. 8 Zeichen)</label>
            <input id="npw" className="input" type="password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
          </div>
          {fehler && <p className="small" style={{ color: 'var(--bad)', marginBottom: 12 }}>{fehler}</p>}
          <button className="btn block">Speichern</button>
        </form>
      )}
    </div>
  )
}
