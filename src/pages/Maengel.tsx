import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { useMaengel, useMangelUpdate } from '../lib/queries'
import { datumZeit, name } from '../lib/format'
import { fehlertext } from '../lib/supabase'
import type { Mangel } from '../lib/types'
import { PageHead } from '../components/Layout'
import { Badge, Empty, Foto, Sheet, Spinner, useToast } from '../components/ui'

export function Maengel() {
  const [filter, setFilter] = useState<'offen' | 'alle'>('offen')
  const { data, isLoading } = useMaengel(filter)
  const [sel, setSel] = useState<Mangel | null>(null)

  return (
    <>
      <PageHead title="Mängel" sub="Aus Kontrollen erfasste Mängel"
        action={<div className="tabs"><button className={filter === 'offen' ? 'on' : ''} onClick={() => setFilter('offen')}>Offen</button><button className={filter === 'alle' ? 'on' : ''} onClick={() => setFilter('alle')}>Alle</button></div>} />
      {isLoading ? <Spinner /> : !data?.length ? <div className="card"><Empty text="Keine Mängel – alles in Ordnung." /></div> : (
        <div className="list">
          {data.map((m) => (
            <button key={m.id} className="item" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left', cursor: 'pointer', borderBottom: '1px solid var(--line)' }} onClick={() => setSel(m)}>
              <div className="grow">
                <div className="title ellipsis">{m.titel}</div>
                <div className="small muted ellipsis">{m.gebaeude?.name} · {datumZeit(m.gemeldet_am)} · {name(m.gemeldet)}</div>
              </div>
              <div className="stack" style={{ textAlign: 'right' }}>
                <Badge s={m.prioritaet} />
                <Badge s={m.status} />
              </div>
            </button>
          ))}
        </div>
      )}
      <MangelSheet m={sel} onClose={() => setSel(null)} />
    </>
  )
}

function MangelSheet({ m, onClose }: { m: Mangel | null; onClose: () => void }) {
  const upd = useMangelUpdate()
  const toast = useToast()
  const { istLeitung } = useAuth()
  const [kommentar, setKommentar] = useState('')
  if (!m) return null

  async function setze(status: Mangel['status']) {
    try {
      await upd.mutateAsync({ id: m!.id, status, kommentar: kommentar || m!.kommentar || undefined })
      toast('Gespeichert'); setKommentar(''); onClose()
    } catch (e) { toast(fehlertext(e), true) }
  }

  return (
    <Sheet open onClose={onClose} title={m.titel}>
      <div className="row wrap" style={{ marginBottom: 12 }}><Badge s={m.prioritaet} /><Badge s={m.status} /></div>
      <p className="small muted">{m.gebaeude?.name} · gemeldet {datumZeit(m.gemeldet_am)} von {name(m.gemeldet)}</p>
      {m.beschreibung && <p style={{ margin: '12px 0' }}>{m.beschreibung}</p>}
      {m.foto_path && <div className="photos" style={{ marginBottom: 12 }}><Foto pfad={m.foto_path} /></div>}
      {m.kommentar && <p className="small" style={{ marginBottom: 12 }}><b>Notiz:</b> {m.kommentar}</p>}
      {m.status !== 'erledigt' && m.status !== 'verworfen' && (
        <>
          <div className="field">
            <label htmlFor="mk">Notiz (optional)</label>
            <textarea id="mk" className="input" value={kommentar} onChange={(e) => setKommentar(e.target.value)} placeholder="z. B. Leuchtmittel getauscht" />
          </div>
          <div className="grid grid-2">
            {m.status === 'offen' && <button className="btn secondary" disabled={upd.isPending} onClick={() => setze('in_arbeit')}>In Arbeit</button>}
            <button className="btn ok" disabled={upd.isPending} onClick={() => setze('erledigt')}>Erledigt</button>
            {istLeitung && <button className="btn secondary" disabled={upd.isPending} onClick={() => setze('verworfen')}>Verwerfen</button>}
          </div>
        </>
      )}
    </Sheet>
  )
}
