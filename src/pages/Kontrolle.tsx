import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useAktion, useBewerten, useFortschritt } from '../lib/queries'
import { fehlertext, uploadFoto } from '../lib/supabase'
import { bewertungTypText } from '../lib/format'
import type { Bewertung } from '../lib/types'
import { PageHead } from '../components/Layout'
import { Badge, FotoInput, Icon, Sheet, Spinner, useToast } from '../components/ui'

export function Kontrolle() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { profil } = useAuth()
  const { data: f, isLoading, error } = useFortschritt(id)
  const bewerten = useBewerten()
  const beenden = useAktion<{ p_kontrolle_id: string }>('kontrolle_beenden', ['status', 'berichte', 'kpi'])
  const [mangel, setMangel] = useState<Bewertung | null>(null)
  const [kommentar, setKommentar] = useState('')
  const [fotos, setFotos] = useState<File[]>([])
  const [busy, setBusy] = useState(false)

  if (isLoading) return <Spinner />
  if (error || !f) return <p>Kontrolle nicht gefunden.</p>

  const fertig = !f.aktueller_plan_id
  const pct = f.punkte_gesamt ? Math.round((f.punkte_fertig / f.punkte_gesamt) * 100) : 0

  async function speichern(b: Bewertung, k = '', files: File[] = []) {
    if (b !== 'ok' && !k.trim()) { toast('Bitte kurz beschreiben, was nicht in Ordnung ist.', true); return }
    if (f!.pflicht_foto && b !== 'ok' && files.length === 0) { toast('Für diesen Punkt ist ein Foto Pflicht.', true); return }
    setBusy(true)
    try {
      const pfade = await Promise.all(files.map((x) => uploadFoto(profil!.company_id, `kontrollen/${f!.kontrolle_id}`, x)))
      await bewerten.mutateAsync({ kontrolleId: f!.kontrolle_id, bewertung: b, kommentar: k, fotos: pfade })
      if (b !== 'ok') toast(b === 'kritisch' ? 'Kritischer Mangel erfasst' : 'Mangel erfasst')
      setMangel(null); setKommentar(''); setFotos([])
    } catch (e) {
      toast(fehlertext(e), true)
    } finally {
      setBusy(false)
    }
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
          <div className="done-icon" style={{ color: "var(--ok)" }}><Icon.check className="" /></div>
          <h2>Alle Punkte geprüft</h2>
          <p className="muted">Schließen Sie die Kontrolle ab. Der Bericht wird automatisch als Entwurf erstellt.</p>
          <button className="btn lg block" disabled={beenden.isPending} onClick={abschliessen}>Kontrolle abschließen</button>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="small muted">{f.bereich_name} · {f.station_name}</div>
            <h2 style={{ fontSize: '1.5rem', margin: '6px 0 4px' }}>{f.kontrollpunkt_name}</h2>
            <div className="row wrap">
              <span className="badge b-brand">{bewertungTypText[f.bewertung_typ ?? ''] ?? 'Prüfen'}</span>
              {f.pflicht_foto && <span className="badge b-warn">Foto bei Mangel Pflicht</span>}
            </div>
          </div>

          <div className="bewertung" style={{ marginTop: 14 }}>
            <button className="btn ok" disabled={busy} onClick={() => speichern('ok')}><Icon.check />OK</button>
            <button className="btn warn" disabled={busy} onClick={() => setMangel('problem')}><Icon.alert />Problem</button>
            <button className="btn bad" disabled={busy} onClick={() => setMangel('kritisch')}><Icon.alert />Kritisch</button>
          </div>

          <button className="btn ghost block" style={{ marginTop: 18 }} disabled={beenden.isPending}
            onClick={() => { if (confirm('Kontrolle vorzeitig abschließen? Nicht geprüfte Punkte erscheinen nicht im Bericht.')) abschliessen() }}>
            Vorzeitig abschließen
          </button>
        </>
      )}

      <Sheet open={!!mangel} onClose={() => setMangel(null)} title={mangel === 'kritisch' ? 'Kritischer Mangel' : 'Problem melden'}>
        <p className="muted small" style={{ marginBottom: 12 }}>{f.kontrollpunkt_name} · {f.station_name}</p>
        <div className="field">
          <label htmlFor="k">Was ist nicht in Ordnung?</label>
          <textarea id="k" className="input" value={kommentar} onChange={(e) => setKommentar(e.target.value)} placeholder="z. B. Lampe defekt, Fluchtweg zugestellt …" autoFocus />
        </div>
        <div className="field">
          <label>Fotos{f.pflicht_foto ? ' (Pflicht)' : ''}</label>
          <FotoInput files={fotos} setFiles={setFotos} />
        </div>
        <button className={`btn block lg ${mangel === 'kritisch' ? 'bad' : 'warn'}`} disabled={busy} onClick={() => speichern(mangel!, kommentar, fotos)}>
          {busy ? 'Speichert…' : 'Speichern & weiter'}
        </button>
      </Sheet>
    </>
  )
}
