import { useState } from 'react'
import { useAktion, useMeinStatus, useNotfallKategorien } from '../lib/queries'
import { fehlertext } from '../lib/supabase'
import { Sheet, useToast } from './ui'

function gps(): Promise<string | null> {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null)
    navigator.geolocation.getCurrentPosition(
      (p) => res(`${p.coords.latitude.toFixed(6)},${p.coords.longitude.toFixed(6)}`),
      () => res(null),
      { timeout: 5000, maximumAge: 60000 }
    )
  })
}

export function NotfallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: kat } = useNotfallKategorien()
  const { data: st } = useMeinStatus()
  const ausloesen = useAktion<{ p_kategorie_id: string; p_gebaeude_id: string | null; p_gps: string | null }>('notfall_ausloesen', ['kpi'])
  const toast = useToast()
  const [gesendet, setGesendet] = useState<string | null>(null)

  async function senden(id: string, nameK: string) {
    try {
      const pos = await gps()
      await ausloesen.mutateAsync({ p_kategorie_id: id, p_gebaeude_id: st?.gebaeude_id ?? null, p_gps: pos })
      setGesendet(nameK)
    } catch (e) {
      toast(fehlertext(e), true)
    }
  }

  const close = () => { setGesendet(null); onClose() }

  return (
    <Sheet open={open} onClose={close} title="Notfall melden">
      {gesendet ? (
        <div className="stack">
          <div className="card" style={{ background: 'var(--bad-50)', boxShadow: 'none' }}>
            <h3 style={{ color: 'var(--bad)' }}>Notfall „{gesendet}“ wurde gemeldet</h3>
            <p className="small muted" style={{ marginTop: 6 }}>Die Leitung sieht die Meldung mit Zeit und Standort.</p>
          </div>
          <a className="btn bad block lg" href="tel:112">Notruf 112 anrufen</a>
          <button className="btn secondary block" onClick={close}>Schließen</button>
        </div>
      ) : (
        <div className="stack">
          <p className="muted small">Bei Lebensgefahr zuerst 112 anrufen. Die Meldung geht sofort an die Leitung.</p>
          <a className="btn bad block lg" href="tel:112">Notruf 112</a>
          {kat?.map((k) => (
            <button key={k.id} className="btn secondary block lg" disabled={ausloesen.isPending} onClick={() => senden(k.id, k.name)}>
              {k.name}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  )
}
