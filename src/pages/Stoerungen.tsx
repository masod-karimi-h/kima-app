import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useGebaeude, useMeinStatus, useStoerungMelden, useStoerungen, useStoerungStatus } from '../lib/queries'
import { datumZeit } from '../lib/format'
import { fehlertext, uploadFoto } from '../lib/supabase'
import { PageHead } from '../components/Layout'
import { Badge, Empty, Foto, FotoInput, Icon, Sheet, Spinner, useToast } from '../components/ui'

const KATEGORIEN = ['Technik', 'Elektrik', 'Sanitär', 'Heizung', 'Reinigung', 'Außenanlage', 'Sonstiges']

export function Stoerungen() {
  const [params, setParams] = useSearchParams()
  const { data, isLoading } = useStoerungen()
  const status = useStoerungStatus()
  const toast = useToast()
  const neu = params.get('neu') === '1'

  return (
    <>
      <PageHead title="Störungen" sub="Defekte und Schäden melden"
        action={<button className="btn" onClick={() => setParams({ neu: '1' })}><Icon.plus />Melden</button>} />
      {isLoading ? <Spinner /> : !data?.length ? <div className="card"><Empty text="Keine Störungen gemeldet." /></div> : (
        <div className="list">
          {data.map((s) => (
            <div key={s.id} className="item">
              {s.foto_path && <div className="photos"><Foto pfad={s.foto_path} /></div>}
              <div className="grow">
                <div className="title">{s.kategorie} · {s.gebaeude?.name}</div>
                <div className="small">{s.beschreibung}</div>
                <div className="small muted">{datumZeit(s.gemeldet_am)}</div>
              </div>
              <div className="stack" style={{ textAlign: 'right' }}>
                <Badge s={s.prioritaet} />
                {s.status === 'erledigt' || s.status === 'verworfen' ? <Badge s={s.status} /> : (
                  <button className="btn sm secondary" disabled={status.isPending}
                    onClick={() => status.mutateAsync({ id: s.id, status: s.status === 'offen' ? 'in_arbeit' : 'erledigt' }).then(() => toast('Gespeichert'), (e) => toast(fehlertext(e), true))}>
                    {s.status === 'offen' ? 'Übernehmen' : 'Erledigt'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <MeldenSheet open={neu} onClose={() => setParams({})} />
    </>
  )
}

function MeldenSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profil } = useAuth()
  const { data: geb } = useGebaeude()
  const { data: st } = useMeinStatus()
  const melden = useStoerungMelden()
  const toast = useToast()
  const [gebId, setGebId] = useState('')
  const [kat, setKat] = useState(KATEGORIEN[0])
  const [prio, setPrio] = useState('mittel')
  const [text, setText] = useState('')
  const [fotos, setFotos] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const g = gebId || st?.gebaeude_id || geb?.find((x) => x.status === 'aktiv')?.id || ''

  async function senden() {
    if (!text.trim()) { toast('Bitte beschreiben Sie die Störung.', true); return }
    setBusy(true)
    try {
      const foto = fotos[0] ? await uploadFoto(profil!.company_id, 'stoerungen', fotos[0]) : null
      await melden.mutateAsync({ gebaeude_id: g, kategorie: kat, beschreibung: text.trim(), prioritaet: prio, foto_path: foto })
      toast('Störung gemeldet'); setText(''); setFotos([]); onClose()
    } catch (e) { toast(fehlertext(e), true) } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Störung melden">
      <div className="field">
        <label htmlFor="sg">Objekt</label>
        <select id="sg" className="input" value={g} onChange={(e) => setGebId(e.target.value)}>
          {geb?.filter((x) => x.status === 'aktiv').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      <div className="grid grid-2">
        <div className="field">
          <label htmlFor="sk">Kategorie</label>
          <select id="sk" className="input" value={kat} onChange={(e) => setKat(e.target.value)}>{KATEGORIEN.map((k) => <option key={k}>{k}</option>)}</select>
        </div>
        <div className="field">
          <label htmlFor="sp">Dringlichkeit</label>
          <select id="sp" className="input" value={prio} onChange={(e) => setPrio(e.target.value)}>
            <option value="niedrig">Niedrig</option><option value="mittel">Mittel</option><option value="hoch">Hoch</option><option value="kritisch">Kritisch</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="st">Beschreibung</label>
        <textarea id="st" className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Was ist passiert? Wo genau?" />
      </div>
      <div className="field"><label>Foto</label><FotoInput files={fotos} setFiles={setFotos} max={1} /></div>
      <button className="btn block lg" disabled={busy || !g} onClick={senden}>{busy ? 'Sendet…' : 'Störung melden'}</button>
    </Sheet>
  )
}
