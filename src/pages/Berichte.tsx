import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useAktion, useBerichtDetail, useBerichte } from '../lib/queries'
import { datum, datumZeit, dauer, name, uhrzeit } from '../lib/format'
import { fehlertext } from '../lib/supabase'
import { PageHead } from '../components/Layout'
import { Badge, Empty, Foto, Icon, Spinner, useToast } from '../components/ui'

export function Berichte() {
  const { data, isLoading } = useBerichte()
  return (
    <>
      <PageHead title="Berichte" sub="Kontrollberichte – Entwurf, Freigabe, PDF" />
      {isLoading ? <Spinner /> : !data?.length ? <div className="card"><Empty icon={Icon.file} text="Noch keine Berichte. Sie entstehen automatisch nach jeder Kontrolle." /></div> : (
        <div className="list">
          {data.map((b) => (
            <Link key={b.id} to={`/berichte/${b.id}`} className="item">
              <Icon.file />
              <div className="grow">
                <div className="title">Kontrollbericht · {b.gebaeude?.name}</div>
                <div className="small muted">{datumZeit(b.erstellt_am)} · {name(b.ersteller)}</div>
              </div>
              <Badge s={b.status} />
            </Link>
          ))}
        </div>
      )}
    </>
  )
}

export function BerichtAnsicht() {
  const { id } = useParams()
  const nav = useNavigate()
  const { firma, istLeitung } = useAuth()
  const toast = useToast()
  const { data, isLoading, refetch } = useBerichtDetail(id)
  const freigeben = useAktion<{ p_bericht_id: string }>('bericht_freigeben', ['berichte'])

  if (isLoading) return <Spinner />
  if (!data) return <p>Bericht nicht gefunden.</p>
  const { bericht: b, kennzahlen: k, ergebnisse, kontrolle } = data
  const maengel = ergebnisse.filter((e) => e.bewertung !== 'ok')
  const quote = k.kontrollpunkte_gesamt ? Math.round((k.anzahl_ok / k.kontrollpunkte_gesamt) * 100) : 0
  const minuten = kontrolle?.ende ? Math.round((new Date(kontrolle.ende).getTime() - new Date(kontrolle.beginn).getTime()) / 60000) : null

  async function freigabe() {
    try { await freigeben.mutateAsync({ p_bericht_id: b.id }); await refetch(); toast('Bericht freigegeben') }
    catch (e) { toast(fehlertext(e), true) }
  }

  return (
    <>
      <div className="no-print">
        <PageHead title="Kontrollbericht" back={() => nav('/berichte')}
          action={<div className="row">
            {istLeitung && b.status === 'entwurf' && <button className="btn ok" disabled={freigeben.isPending} onClick={freigabe}>Freigeben</button>}
            <button className="btn secondary" onClick={() => window.print()}><Icon.print />PDF</button>
          </div>} />
      </div>

      <div className="card print-break">
        <div className="row between wrap">
          <div>
            <div className="small muted">{firma?.name}</div>
            <h1 style={{ marginTop: 4 }}>Kontrollbericht {b.gebaeude?.name}</h1>
            <div className="muted small" style={{ marginTop: 4 }}>{b.gebaeude?.adresse}</div>
          </div>
          <Badge s={b.status} />
        </div>
        <div className="grid grid-4" style={{ marginTop: 18 }}>
          <Info l="Datum" v={datum(k.kontroll_datum)} />
          <Info l="Zeitraum" v={kontrolle ? `${uhrzeit(kontrolle.beginn)} – ${uhrzeit(kontrolle.ende)}` : '–'} />
          <Info l="Dauer" v={dauer(minuten)} />
          <Info l="Prüfer" v={name(kontrolle?.profil)} />
        </div>
      </div>

      <div className="grid grid-4" style={{ marginTop: 12 }}>
        <div className="card kpi"><div className="l">Geprüfte Punkte</div><div className="v">{k.kontrollpunkte_gesamt}</div></div>
        <div className="card kpi"><div className="l">OK</div><div className="v" style={{ color: 'var(--ok)' }}>{k.anzahl_ok}</div><div className="small muted">{quote} %</div></div>
        <div className="card kpi"><div className="l">Probleme</div><div className="v" style={{ color: 'var(--warn)' }}>{k.anzahl_problem}</div></div>
        <div className="card kpi"><div className="l">Kritisch</div><div className="v" style={{ color: 'var(--bad)' }}>{k.anzahl_kritisch}</div></div>
      </div>

      {maengel.length > 0 && (
        <>
          <div className="section-title"><h2>Festgestellte Mängel</h2></div>
          <div className="list">
            {maengel.map((e) => (
              <div key={e.id} className="item print-break" style={{ alignItems: 'flex-start' }}>
                <div className="grow">
                  <div className="row"><b>{e.kp?.name}</b><Badge s={e.bewertung} /></div>
                  <div className="small muted">{e.kp?.station?.bereich?.name} · {e.kp?.station?.name} · {uhrzeit(e.erfasst_am)}</div>
                  {e.kommentar && <p style={{ marginTop: 6 }}>{e.kommentar}</p>}
                  {e.foto_paths?.length > 0 && <div className="photos" style={{ marginTop: 8 }}>{e.foto_paths.map((p) => <Foto key={p} pfad={p} />)}</div>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-title"><h2>Alle Prüfpunkte</h2></div>
      <div className="card table-wrap" style={{ padding: 0 }}>
        <table className="t">
          <thead><tr><th>Bereich / Station</th><th>Prüfpunkt</th><th>Ergebnis</th><th>Zeit</th></tr></thead>
          <tbody>
            {ergebnisse.map((e) => (
              <tr key={e.id}>
                <td>{e.kp?.station?.bereich?.name} · {e.kp?.station?.name}</td>
                <td>{e.kp?.name}</td>
                <td><Badge s={e.bewertung} /></td>
                <td>{uhrzeit(e.erfasst_am)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card print-break" style={{ marginTop: 12 }}>
        <div className="grid grid-2">
          <Info l="Erstellt" v={`${datumZeit(b.erstellt_am)} · ${name(b.ersteller)}`} />
          <Info l="Freigegeben" v={b.freigegeben_am ? `${datumZeit(b.freigegeben_am)} · ${name(b.freigeber)}` : 'Noch nicht freigegeben'} />
        </div>
        <p className="small muted" style={{ marginTop: 12 }}>Alle Erfassungen sind mit Zeitstempel und Benutzer revisionssicher protokolliert (KIMA Audit-Log).</p>
      </div>
    </>
  )
}

const Info = ({ l, v }: { l: string; v: string }) => (
  <div><div className="small muted">{l}</div><div style={{ fontWeight: 600, marginTop: 2 }}>{v}</div></div>
)
