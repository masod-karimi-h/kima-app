import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../lib/auth'
import { useAktion, useFortschritt } from '../lib/queries'
import { supabase, fehlertext, uploadFoto } from '../lib/supabase'
import { bewertungTypText } from '../lib/format'
import type { Bewertung } from '../lib/types'
import { PageHead } from '../components/Layout'
import { Badge, FotoInput, Icon, Sheet, Spinner, useToast } from '../components/ui'

interface Punkt {
  plan_id: string; kontrollpunkt_id: string; name: string; bewertung_typ: string; pflicht_foto: boolean
  reihenfolge: number; station_id: string; station_name: string; bereich_name: string
}
interface Abweichung { bewertung: Exclude<Bewertung, 'ok'>; kommentar: string; fotos: File[] }

export function Kontrolle() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const qc = useQueryClient()
  const { profil } = useAuth()
  const { data: f, isLoading, error } = useFortschritt(id)
  const beenden = useAktion<{ p_kontrolle_id: string }>('kontrolle_beenden', ['status', 'berichte', 'kpi'])

  const { data: punkte, isFetching } = useQuery({
    queryKey: ['station-punkte', id, f?.aktueller_plan_id],
    enabled: !!f?.aktueller_plan_id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('kontrolle_station_punkte', { p_kontrolle_id: id })
      if (error) throw error
      return data as Punkt[]
    }
  })

  const [abw, setAbw] = useState<Record<string, Abweichung>>({})
  const [offen, setOffen] = useState<Punkt | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { setAbw({}) }, [punkte?.[0]?.station_id])

  if (isLoading) return <Spinner />
  if (error || !f) return <p>Kontrolle nicht gefunden.</p>

  const fertig = !f.aktueller_plan_id
  const pct = f.punkte_gesamt ? Math.round((f.punkte_fertig / f.punkte_gesamt) * 100) : 0
  const anzahlAbw = Object.keys(abw).length
  const anzahlOk = (punkte?.length ?? 0) - anzahlAbw

  async function stationSpeichern() {
    if (!punkte?.length) return
    setBusy(true)
    try {
      const liste = await Promise.all(punkte.map(async (p) => {
        const a = abw[p.plan_id]
        if (!a) return { plan_id: p.plan_id, bewertung: 'ok' }
        const fotos = await Promise.all(a.fotos.map((x) => uploadFoto(profil!.company_id, `kontrollen/${f!.kontrolle_id}`, x)))
        return { plan_id: p.plan_id, bewertung: a.bewertung, kommentar: a.kommentar, fotos }
      }))
      const { error } = await supabase.rpc('kontrolle_station_speichern', { p_kontrolle_id: f!.kontrolle_id, p_ergebnisse: liste })
      if (error) throw error
      toast(anzahlAbw ? `Gespeichert – ${anzahlAbw} ${anzahlAbw > 1 ? 'Mängel' : 'Mangel'} erfasst` : `${punkte[0].station_name}: alles OK`)
      qc.invalidateQueries({ queryKey: ['fortschritt', id] })
      qc.invalidateQueries({ queryKey: ['maengel'] })
      qc.invalidateQueries({ queryKey: ['kpi'] })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      toast(fehlertext(e), true)
    } finally { setBusy(false) }
  }

  async function abschliessen() {
    try {
      const berichtId = await beenden.mutateAsync({ p_kontrolle_id: f!.kontrolle_id })
      toast('Kontrolle abgeschlossen – Bericht erstellt')
      nav(`/berichte/${berichtId}`, { replace: true })
    } catch (e) { toast(fehlertext(e), true) }
  }

  return (
    <>
      <PageHead title="Objektkontrolle" sub={`${f.punkte_fertig} von ${f.punkte_gesamt} Punkten geprüft`} back={() => nav('/')} />
      <div className="progress" style={{ marginBottom: 16 }}><div style={{ width: `${pct}%` }} /></div>

      {f.status !== 'aktiv' ? (
        <div className="card"><Badge s={f.status} /><p style={{ marginTop: 8 }}>Diese Kontrolle ist nicht mehr aktiv.</p></div>
      ) : fertig ? (
        <div className="card stack" style={{ textAlign: 'center', padding: 28 }}>
          <div className="done-icon" style={{ color: 'var(--ok)' }}><Icon.check /></div>
          <h2>Alle Punkte geprüft</h2>
          <p className="muted">Schließen Sie die Kontrolle ab. Der Bericht wird automatisch als Entwurf erstellt.</p>
          <button className="btn lg block" disabled={beenden.isPending} onClick={abschliessen}>Kontrolle abschließen</button>
        </div>
      ) : !punkte || isFetching ? <Spinner /> : (
        <>
          <div className="row between wrap" style={{ marginBottom: 8 }}>
            <div>
              <div className="small muted">{punkte[0]?.bereich_name}</div>
              <h2 style={{ fontSize: '1.4rem' }}>{punkte[0]?.station_name}</h2>
            </div>
            <span className="small muted">Antippen, was nicht in Ordnung ist</span>
          </div>

          <div className="list">
            {punkte.map((p) => {
              const a = abw[p.plan_id]
              return (
                <button key={p.plan_id} className="item" onClick={() => setOffen(p)}
                  style={{ width: '100%', border: 0, borderBottom: '1px solid var(--line)', background: a ? (a.bewertung === 'kritisch' ? 'var(--bad-50)' : 'var(--warn-50)') : 'none', textAlign: 'left', cursor: 'pointer', minHeight: 60 }}>
                  <div className="grow">
                    <div className="title">{p.name}</div>
                    <div className="small muted">{a?.kommentar || bewertungTypText[p.bewertung_typ]}{a?.fotos.length ? ` · ${a.fotos.length} Foto` : ''}</div>
                  </div>
                  {a ? <Badge s={a.bewertung} /> : <span className="badge b-ok">OK</span>}
                </button>
              )
            })}
          </div>

          <button className={`btn block lg ${anzahlAbw ? 'warn' : 'ok'}`} style={{ marginTop: 14 }} disabled={busy} onClick={stationSpeichern}>
            {busy ? 'Speichert…' : anzahlAbw ? `Speichern & weiter (${anzahlOk} OK · ${anzahlAbw} ${anzahlAbw > 1 ? 'Mängel' : 'Mangel'})` : <><Icon.check />Alles OK – weiter</>}
          </button>

          <button className="btn ghost block" style={{ marginTop: 14 }} disabled={beenden.isPending}
            onClick={() => { if (confirm('Kontrolle vorzeitig abschließen? Nicht geprüfte Punkte erscheinen nicht im Bericht.')) abschliessen() }}>
            Vorzeitig abschließen
          </button>
        </>
      )}

      <AbweichungSheet punkt={offen} wert={offen ? abw[offen.plan_id] : undefined} onClose={() => setOffen(null)}
        onSave={(p, a) => { setAbw((x) => { const n = { ...x }; if (a) n[p.plan_id] = a; else delete n[p.plan_id]; return n }); setOffen(null) }}
        toast={toast} />
    </>
  )
}

function AbweichungSheet({ punkt, wert, onClose, onSave, toast }: {
  punkt: Punkt | null; wert?: Abweichung; onClose: () => void
  onSave: (p: Punkt, a: Abweichung | null) => void; toast: (m: string, e?: boolean) => void
}) {
  const [bew, setBew] = useState<Abweichung['bewertung']>('problem')
  const [kommentar, setKommentar] = useState('')
  const [fotos, setFotos] = useState<File[]>([])
  useEffect(() => {
    setBew(wert?.bewertung ?? 'problem'); setKommentar(wert?.kommentar ?? ''); setFotos(wert?.fotos ?? [])
  }, [punkt?.plan_id])
  if (!punkt) return null

  function uebernehmen() {
    if (!kommentar.trim()) { toast('Bitte kurz beschreiben, was nicht in Ordnung ist.', true); return }
    if (punkt!.pflicht_foto && fotos.length === 0) { toast('Für diesen Punkt ist ein Foto Pflicht.', true); return }
    onSave(punkt!, { bewertung: bew, kommentar: kommentar.trim(), fotos })
  }

  return (
    <Sheet open onClose={onClose} title={punkt.name}>
      <p className="muted small" style={{ marginBottom: 12 }}>{punkt.bereich_name} · {punkt.station_name}</p>
      <div className="grid grid-2" style={{ marginBottom: 14 }}>
        <button className={`btn ${bew === 'problem' ? 'warn' : 'secondary'}`} onClick={() => setBew('problem')}>Problem</button>
        <button className={`btn ${bew === 'kritisch' ? 'bad' : 'secondary'}`} onClick={() => setBew('kritisch')}>Kritisch</button>
      </div>
      <div className="field">
        <label htmlFor="ak">Was ist nicht in Ordnung?</label>
        <textarea id="ak" className="input" value={kommentar} onChange={(e) => setKommentar(e.target.value)} placeholder="z. B. Leuchtmittel defekt" autoFocus />
      </div>
      <div className="field">
        <label>Fotos{punkt.pflicht_foto ? ' (Pflicht)' : ''}</label>
        <FotoInput files={fotos} setFiles={setFotos} />
      </div>
      <button className="btn block lg" onClick={uebernehmen}>Übernehmen</button>
      {wert && <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => onSave(punkt, null)}>Doch OK</button>}
    </Sheet>
  )
}
