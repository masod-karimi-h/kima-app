import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useGebaeude, useTeam, useZeiten, useKontrollenHistorie, type ZeitZeile } from '../lib/queries'
import { useAuth } from '../lib/auth'
import { datum, datumZeit, dauer, name, rolleText, uhrzeit } from '../lib/format'
import { supabase, fehlertext } from '../lib/supabase'
import type { Anwesenheit } from '../lib/types'
import { PageHead } from '../components/Layout'
import { Avatar, Badge, Empty, Icon, Sheet, Spinner, useToast } from '../components/ui'

export function Team() {
  const { data, isLoading } = useTeam()
  const { data: geb } = useGebaeude()
  const [sel, setSel] = useState<Anwesenheit | null>(null)
  const [tab, setTab] = useState<'team' | 'zeiten' | 'kontrollen'>('team')

  return (
    <>
      <PageHead title="Team" sub="Anwesenheit, Arbeitszeiten, Kontrollen"
        action={<div className="tabs">
          <button className={tab === 'team' ? 'on' : ''} onClick={() => setTab('team')}>Team</button>
          <button className={tab === 'zeiten' ? 'on' : ''} onClick={() => setTab('zeiten')}>Zeiten</button>
          <button className={tab === 'kontrollen' ? 'on' : ''} onClick={() => setTab('kontrollen')}>Kontrollen</button>
        </div>} />
      {tab === 'zeiten' ? <ZeitenTabelle alle /> : tab === 'kontrollen' ? <KontrollenListe /> : isLoading ? <Spinner /> : (
        <div className="list">
          {data?.map((t) => (
            <button key={t.profile_id} className="item" style={{ width: '100%', border: 0, borderBottom: '1px solid var(--line)', background: 'none', textAlign: 'left', cursor: 'pointer' }} onClick={() => setSel(t)}>
              <Avatar v={t.vorname} n={t.nachname} />
              <div className="grow">
                <div className="title">{name(t)}</div>
                <div className="small muted">{rolleText[t.rolle]}{t.beginn ? ` · seit ${uhrzeit(t.beginn)} · ${geb?.find((g) => g.id === t.gebaeude_id)?.name ?? ''}` : ''}</div>
              </div>
              <Badge s={t.status} />
            </button>
          ))}
        </div>
      )}
      <AbwesenheitSheet t={sel} onClose={() => setSel(null)} />
    </>
  )
}

function AbwesenheitSheet({ t, onClose }: { t: Anwesenheit | null; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  if (!t) return null
  async function setze(v: 'urlaub' | 'krank' | null) {
    const { error } = await supabase.from('profiles').update({ abwesenheit: v }).eq('id', t!.profile_id)
    if (error) { toast(fehlertext(error), true); return }
    qc.invalidateQueries({ queryKey: ['team'] }); qc.invalidateQueries({ queryKey: ['kpi'] })
    toast('Gespeichert'); onClose()
  }
  return (
    <Sheet open onClose={onClose} title={name(t)}>
      <p className="muted small" style={{ marginBottom: 14 }}>Abwesenheit eintragen. „Im Dienst“, „Pause“ und „Feierabend“ ergeben sich automatisch aus der Zeiterfassung.</p>
      <div className="stack">
        <button className="btn secondary block" onClick={() => setze('urlaub')}>Urlaub</button>
        <button className="btn secondary block" onClick={() => setze('krank')}>Krank</button>
        <button className="btn block" onClick={() => setze(null)}>Wieder verfügbar</button>
      </div>
    </Sheet>
  )
}

function KontrollenListe() {
  const { data, isLoading } = useKontrollenHistorie()
  if (isLoading) return <Spinner />
  if (!data?.length) return <div className="card"><Empty icon={Icon.clip} text="Noch keine Kontrollen." /></div>
  return (
    <div className="list">
      {data.map((k) => (
        <div key={k.id} className="item">
          <Icon.clip />
          <div className="grow">
            <div className="title">{k.gebaeude?.name}</div>
            <div className="small muted">{datumZeit(k.beginn)} · {name(k.profil)}</div>
          </div>
          <Badge s={k.status} />
        </div>
      ))}
    </div>
  )
}

export function ZeitenTabelle({ alle = false }: { alle?: boolean }) {
  const [tage, setTage] = useState(14)
  const { data, isLoading } = useZeiten(!alle, tage)
  const { data: team } = useTeam()
  const { data: geb } = useGebaeude()
  const summe = (data ?? []).filter((z) => z.ende).reduce((s, z) => s + z.netto_minuten, 0)

  function csv(rows: ZeitZeile[]) {
    const kopf = 'Datum;Mitarbeiter;Objekt;Beginn;Ende;Pausen (Min);Netto (Min)'
    const zeilen = rows.map((z) => [datum(z.beginn), name(team?.find((t) => t.profile_id === z.profile_id)), geb?.find((g) => g.id === z.gebaeude_id)?.name ?? '',
      uhrzeit(z.beginn), z.ende ? uhrzeit(z.ende) : 'läuft', z.pausen_minuten, z.netto_minuten].join(';'))
    const blob = new Blob(['﻿' + [kopf, ...zeilen].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `KIMA_Arbeitszeiten_${new Date().toISOString().slice(0, 10)}.csv`; a.click()
  }

  return (
    <>
      <div className="row between wrap" style={{ marginBottom: 12 }}>
        <div className="tabs">
          {[7, 14, 30].map((t) => <button key={t} className={tage === t ? 'on' : ''} onClick={() => setTage(t)}>{t} Tage</button>)}
        </div>
        <div className="row">
          <span className="small muted">Summe netto: <b>{dauer(summe)}</b></span>
          {alle && data?.length ? <button className="btn sm secondary" onClick={() => csv(data)}>CSV-Export</button> : null}
        </div>
      </div>
      {isLoading ? <Spinner /> : !data?.length ? <div className="card"><Empty icon={Icon.clock} text="Keine Arbeitszeiten im Zeitraum." /></div> : (
        <div className="card table-wrap" style={{ padding: 0 }}>
          <table className="t">
            <thead><tr><th>Datum</th>{alle && <th>Mitarbeiter</th>}<th>Objekt</th><th>Zeit</th><th>Pause</th><th>Netto</th></tr></thead>
            <tbody>
              {data.map((z) => (
                <tr key={z.id}>
                  <td>{datum(z.beginn)}</td>
                  {alle && <td>{name(team?.find((t) => t.profile_id === z.profile_id))}</td>}
                  <td>{geb?.find((g) => g.id === z.gebaeude_id)?.name ?? '–'}</td>
                  <td>{uhrzeit(z.beginn)} – {z.ende ? uhrzeit(z.ende) : <Badge s="aktiv" text="läuft" />}</td>
                  <td>{z.pausen_minuten} Min</td>
                  <td><b>{dauer(z.netto_minuten)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

export function Zeiten() {
  return (<><PageHead title="Meine Arbeitszeiten" sub="Netto = Arbeitszeit abzüglich Pausen" /><ZeitenTabelle /></>)
}

export function Mehr() {
  const { profil, firma, abmelden, istLeitung } = useAuth()
  return (
    <>
      <PageHead title="Mehr" />
      <div className="card row">
        <Avatar v={profil?.vorname} n={profil?.nachname} />
        <div>
          <div style={{ fontWeight: 600 }}>{name(profil)}</div>
          <div className="small muted">{profil?.email} · {rolleText[profil?.rolle ?? '']}</div>
          <div className="small muted">{firma?.name}</div>
        </div>
      </div>
      <div className="list" style={{ marginTop: 12 }}>
        {istLeitung && <Link to="/verwaltung" className="item"><Icon.gear /><span className="grow">Verwaltung (Mitarbeiter, Objekte, Kontrollpunkte, Artikel)</span></Link>}
        {istLeitung && <Link to="/team" className="item"><Icon.users /><span className="grow">Team &amp; Arbeitszeiten</span></Link>}
        <Link to="/bestellungen" className="item"><Icon.cart /><span className="grow">Bestellungen</span></Link>
        <Link to="/stoerungen" className="item"><Icon.wrench /><span className="grow">Störungen</span></Link>
        <Link to="/berichte" className="item"><Icon.file /><span className="grow">Berichte</span></Link>
        <Link to="/zeiten" className="item"><Icon.clock /><span className="grow">Meine Arbeitszeiten</span></Link>
        <Link to="/passwort" className="item"><Icon.check /><span className="grow">Passwort ändern</span></Link>
        <button className="item" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--bad)' }} onClick={abmelden}>
          <Icon.logout /><span className="grow">Abmelden</span>
        </button>
      </div>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 20 }}>KIMA · Testversion 0.2 · KARIMORA Technologies</p>
    </>
  )
}
