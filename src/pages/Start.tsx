import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../lib/auth'
import { useAktion, useGebaeude, useKpi, useMeinStatus, useTeam } from '../lib/queries'
import { supabase, fehlertext } from '../lib/supabase'
import { dauer, datumZeit, name, seit, statusText, uhrzeit } from '../lib/format'
import { PageHead } from '../components/Layout'
import { Avatar, Badge, Icon, Sheet, Spinner, useToast } from '../components/ui'

function useTick(ms = 30000) {
  const [, set] = useState(0)
  useEffect(() => { const i = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(i) }, [ms])
}

export function Start() {
  const { profil, istLeitung } = useAuth()
  const stunde = new Date().getHours()
  const gruss = stunde < 11 ? 'Guten Morgen' : stunde < 18 ? 'Guten Tag' : 'Guten Abend'
  return (
    <>
      <PageHead title={`${gruss}, ${profil?.vorname ?? ''}`} sub={new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })} />
      <MeinDienst />
      {istLeitung && <LeitungUebersicht />}
    </>
  )
}

// ---------------- Mitarbeiter: Schicht, Pause, Kontrolle ----------------
function MeinDienst() {
  useTick()
  const nav = useNavigate()
  const toast = useToast()
  const { data: st, isLoading } = useMeinStatus()
  const { data: geb } = useGebaeude()
  const starten = useAktion<{ p_gebaeude_id: string }>('schicht_starten')
  const beenden = useAktion<void>('schicht_beenden')
  const pauseStart = useAktion<void>('pause_starten')
  const pauseEnde = useAktion<void>('pause_beenden')
  const kontrolleStart = useAktion<{ p_gebaeude_id: string }>('kontrolle_starten')
  const [wahl, setWahl] = useState(false)
  const [ende, setEnde] = useState(false)
  const [gebId, setGebId] = useState('')

  const { data: pauseBeginn } = useQuery({
    queryKey: ['pause', st?.pause_id],
    enabled: !!st?.pause_id,
    queryFn: async () => (await supabase.from('pausen').select('beginn').eq('id', st!.pause_id!).single()).data?.beginn as string
  })

  if (isLoading) return <Spinner />
  const aktiveGeb = geb?.filter((g) => g.status === 'aktiv') ?? []
  const gebName = geb?.find((g) => g.id === st?.gebaeude_id)?.name

  async function run(p: Promise<unknown>, msg: string) {
    try { await p; toast(msg) } catch (e) { toast(fehlertext(e), true) }
  }

  // Abwesend
  if (st?.status === 'urlaub' || st?.status === 'krank') {
    return <div className="card"><Badge s={st.status} /><p style={{ marginTop: 10 }}>Sie sind als {statusText[st.status]} eingetragen. Die Leitung kann den Status im Team-Bereich ändern.</p></div>
  }

  // Keine Schicht
  if (!st?.arbeitszeit_id) {
    return (
      <>
        <div className="hero">
          <div className="small" style={{ opacity: .85 }}>Status</div>
          <div className="big">Feierabend</div>
          <button className="btn white block lg" style={{ marginTop: 16 }} onClick={() => { setGebId(aktiveGeb[0]?.id ?? ''); setWahl(true) }}>
            <Icon.play /> Schicht starten
          </button>
        </div>
        <Sheet open={wahl} onClose={() => setWahl(false)} title="Schicht starten">
          <div className="field">
            <label htmlFor="g">Objekt</label>
            <select id="g" className="input" value={gebId} onChange={(e) => setGebId(e.target.value)}>
              {aktiveGeb.map((g) => <option key={g.id} value={g.id}>{g.name}{g.adresse ? ` – ${g.adresse}` : ''}</option>)}
            </select>
          </div>
          <button className="btn block lg" disabled={!gebId || starten.isPending}
            onClick={() => run(starten.mutateAsync({ p_gebaeude_id: gebId }).then(() => setWahl(false)), 'Schicht gestartet')}>
            Jetzt starten
          </button>
        </Sheet>
      </>
    )
  }

  const inPause = st.status === 'pause'
  const minuten = seit(st.beginn!)
  return (
    <>
      <div className="hero" style={inPause ? { background: 'linear-gradient(135deg,#b45309,#d97706)' } : undefined}>
        <div className="row between">
          <div className="small" style={{ opacity: .85 }}>{inPause ? 'Pause seit ' + uhrzeit(pauseBeginn) : 'Im Dienst seit ' + uhrzeit(st.beginn)}</div>
          <div className="small" style={{ opacity: .85 }}>{gebName}</div>
        </div>
        <div className="big">{inPause && pauseBeginn ? dauer(seit(pauseBeginn)) : dauer(minuten)}</div>
        <div className="grid grid-2" style={{ marginTop: 16 }}>
          {inPause ? (
            <button className="btn white lg" disabled={pauseEnde.isPending} onClick={() => run(pauseEnde.mutateAsync(), 'Pause beendet')}><Icon.play />Weiter</button>
          ) : (
            <button className="btn secondary lg" disabled={pauseStart.isPending} onClick={() => run(pauseStart.mutateAsync(), 'Pause gestartet')}><Icon.pause />Pause</button>
          )}
          <button className="btn secondary lg" onClick={() => setEnde(true)}><Icon.stop />Feierabend</button>
        </div>
      </div>

      {!inPause && (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="row between">
            <div>
              <h3>Objektkontrolle</h3>
              <p className="muted small">{st.kontrolle_id ? 'Eine Kontrolle läuft gerade.' : `Rundgang in ${gebName ?? 'diesem Objekt'} starten.`}</p>
            </div>
            {st.kontrolle_id ? (
              <button className="btn" onClick={() => nav(`/kontrolle/${st.kontrolle_id}`)}>Fortsetzen</button>
            ) : (
              <button className="btn" disabled={kontrolleStart.isPending}
                onClick={async () => {
                  try { const id = await kontrolleStart.mutateAsync({ p_gebaeude_id: st.gebaeude_id! }); nav(`/kontrolle/${id}`) }
                  catch (e) { toast(fehlertext(e), true) }
                }}>
                <Icon.clip />Starten
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-2" style={{ marginTop: 12 }}>
        <Link to="/stoerungen?neu=1" className="card row"><Icon.wrench /><b>Störung melden</b></Link>
        <Link to="/maengel" className="card row"><Icon.alert /><b>Offene Mängel</b></Link>
      </div>

      <Sheet open={ende} onClose={() => setEnde(false)} title="Schicht beenden?">
        <p className="muted" style={{ marginBottom: 16 }}>
          Arbeitszeit bisher: <b>{dauer(minuten)}</b>.{st.kontrolle_id && ' Die laufende Kontrolle wird abgebrochen.'}
        </p>
        <button className="btn bad block lg" disabled={beenden.isPending}
          onClick={() => run(beenden.mutateAsync().then(() => setEnde(false)), 'Schicht beendet – schönen Feierabend!')}>
          Feierabend
        </button>
      </Sheet>
    </>
  )
}

// ---------------- Leitung: KPIs, Team, Notfälle ----------------
function LeitungUebersicht() {
  const { data: k } = useKpi()
  const { data: team } = useTeam()
  const { data: geb } = useGebaeude()
  const { data: notfaelle } = useQuery({
    queryKey: ['notfaelle'],
    refetchInterval: 30000,
    queryFn: async () => (await supabase.from('notfaelle')
      .select('id,ausgeloest_am,ausgeloest_name,gps,status,kategorie:kategorie_id(name),gebaeude:gebaeude_id(name)')
      .eq('status', 'aktiv').order('ausgeloest_am', { ascending: false }).limit(10)).data ?? []
  })
  const toast = useToast()
  const imDienst = team?.filter((t) => t.status === 'aktiv' || t.status === 'pause') ?? []

  async function quittieren(id: string) {
    const { error } = await supabase.from('notfaelle').update({ status: 'bestaetigt' }).eq('id', id)
    if (error) toast(fehlertext(error), true); else toast('Notfall bestätigt')
  }

  return (
    <>
      {!!notfaelle?.length && (
        <div className="card" style={{ marginTop: 16, border: '2px solid var(--bad)' }}>
          <h3 style={{ color: 'var(--bad)', marginBottom: 8 }}>Aktive Notfälle</h3>
          {notfaelle.map((n: any) => (
            <div key={n.id} className="row between wrap" style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }}>
              <div>
                <b>{n.kategorie?.name}</b> · {n.ausgeloest_name}
                <div className="small muted">{datumZeit(n.ausgeloest_am)} · {n.gebaeude?.name ?? 'Objekt unbekannt'}
                  {n.gps && <> · <a href={`https://maps.google.com/?q=${n.gps}`} target="_blank" rel="noreferrer">Karte</a></>}</div>
              </div>
              <button className="btn sm bad" onClick={() => quittieren(n.id)}>Bestätigen</button>
            </div>
          ))}
        </div>
      )}

      <div className="section-title"><h2>Betriebsübersicht</h2></div>
      <div className="grid grid-4">
        <Kpi l="Im Dienst" v={k?.aktiv_mitarbeiter} sub={`von ${k?.gesamt_mitarbeiter ?? '–'}`} />
        <Kpi l="Urlaub / Krank" v={k ? `${k.urlaub_mitarbeiter} / ${k.krank_mitarbeiter}` : undefined} />
        <Kpi l="Offene Mängel" v={k?.offene_maengel} to="/maengel" warn={!!k?.offene_maengel} />
        <Kpi l="Offene Störungen" v={k?.offene_stoerungen} to="/stoerungen" warn={!!k?.offene_stoerungen} />
      </div>

      <div className="section-title"><h2>Jetzt im Dienst</h2><Link to="/team" className="small">Ganzes Team</Link></div>
      <div className="list">
        {imDienst.length === 0 && <div className="item muted">Zurzeit niemand im Dienst.</div>}
        {imDienst.map((t) => (
          <div key={t.profile_id} className="item">
            <Avatar v={t.vorname} n={t.nachname} />
            <div className="grow">
              <div className="title">{name(t)}</div>
              <div className="small muted">{geb?.find((g) => g.id === t.gebaeude_id)?.name ?? '–'} · seit {uhrzeit(t.beginn)}{t.kontrolle_id ? ' · Kontrolle läuft' : ''}</div>
            </div>
            <Badge s={t.status} />
          </div>
        ))}
      </div>
    </>
  )
}

function Kpi({ l, v, sub, to, warn }: { l: string; v?: number | string; sub?: string; to?: string; warn?: boolean }) {
  const inner = (
    <div className="card kpi">
      <div className="l">{l}</div>
      <div className="v" style={warn ? { color: 'var(--bad)' } : undefined}>{v ?? '–'}</div>
      {sub && <div className="small muted">{sub}</div>}
    </div>
  )
  return to ? <Link to={to} style={{ color: 'inherit' }}>{inner}</Link> : inner
}
