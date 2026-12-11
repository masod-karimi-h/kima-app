import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, fehlertext } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Badge, Empty, Icon, Sheet, Spinner, useToast } from './ui'

export interface Feld {
  key: string
  label: string
  typ?: 'text' | 'number' | 'bool' | 'select' | 'email' | 'textarea'
  optionen?: { value: string; label: string }[]
  pflicht?: boolean
  nurNeu?: boolean // nur beim Anlegen änderbar
  hinweis?: string
}

type Row = Record<string, unknown> & { id: string }

/** Einfache Liste mit Anlegen/Bearbeiten für eine Tabelle der eigenen Firma. */
export function CrudListe(props: {
  tabelle: string
  select?: string
  felder: Feld[]
  titel: (r: Row) => string
  untertitel?: (r: Row) => string
  sortierung?: string
  filter?: Record<string, string>
  fest?: Record<string, unknown> // feste Werte beim Anlegen (z. B. gebaeude_id)
  neuText?: string
  leerText?: string
  onOpen?: (r: Row) => void
  aktivFeld?: string // Spalte für aktiv/inaktiv-Badge
}) {
  const { profil } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const key = [props.tabelle, props.filter]
  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      let q = supabase.from(props.tabelle).select(props.select ?? '*')
      for (const [k, v] of Object.entries(props.filter ?? {})) q = q.eq(k, v)
      const { data, error } = await q.order(props.sortierung ?? 'name')
      if (error) throw error
      return data as unknown as Row[]
    }
  })
  const [edit, setEdit] = useState<Row | 'neu' | null>(null)
  const [werte, setWerte] = useState<Record<string, unknown>>({})
  const [busy, setBusy] = useState(false)

  function oeffnen(r: Row | 'neu') {
    setEdit(r)
    if (r === 'neu') {
      const init: Record<string, unknown> = {}
      props.felder.forEach((f) => { init[f.key] = f.typ === 'bool' ? true : f.typ === 'select' ? f.optionen?.[0]?.value ?? '' : '' })
      setWerte(init)
    } else {
      setWerte(Object.fromEntries(props.felder.map((f) => [f.key, r[f.key] ?? (f.typ === 'bool' ? false : '')])))
    }
  }

  async function speichern() {
    for (const f of props.felder) {
      if (f.pflicht && (werte[f.key] === '' || werte[f.key] == null)) { toast(`Bitte „${f.label}“ ausfüllen.`, true); return }
    }
    const payload: Record<string, unknown> = {}
    for (const f of props.felder) {
      let v = werte[f.key]
      if (v === '') v = null
      if (f.typ === 'number' && v != null) v = Number(v)
      if (f.typ === 'email' && typeof v === 'string') v = v.trim().toLowerCase()
      if (edit !== 'neu' && f.nurNeu) continue
      payload[f.key] = v
    }
    setBusy(true)
    try {
      const { error } = edit === 'neu'
        ? await supabase.from(props.tabelle).insert({ ...payload, ...props.fest, company_id: profil!.company_id })
        : await supabase.from(props.tabelle).update(payload).eq('id', (edit as Row).id)
      if (error) throw error
      qc.invalidateQueries({ queryKey: [props.tabelle] })
      toast('Gespeichert'); setEdit(null)
    } catch (e) {
      const m = fehlertext(e)
      toast(m.includes('duplicate key') ? 'Dieser Code bzw. diese E-Mail existiert bereits.' : m, true)
    } finally { setBusy(false) }
  }

  return (
    <>
      <div className="row between" style={{ marginBottom: 10 }}>
        <span className="small muted">{data?.length ?? 0} Einträge</span>
        <button className="btn sm" onClick={() => oeffnen('neu')}><Icon.plus />{props.neuText ?? 'Neu'}</button>
      </div>
      {isLoading ? <Spinner /> : !data?.length ? <div className="card"><Empty text={props.leerText ?? 'Noch keine Einträge.'} /></div> : (
        <div className="list">
          {data.map((r) => (
            <div key={r.id} className="item">
              <div className="grow" style={{ cursor: props.onOpen ? 'pointer' : undefined }} onClick={() => props.onOpen?.(r)}>
                <div className="title">{props.titel(r)}</div>
                {props.untertitel && <div className="small muted">{props.untertitel(r)}</div>}
              </div>
              {props.aktivFeld && r[props.aktivFeld] === false && <Badge s="inaktiv" text="Inaktiv" />}
              {props.onOpen && <button className="btn sm secondary" onClick={() => props.onOpen!(r)}>Öffnen</button>}
              <button className="btn sm ghost" onClick={() => oeffnen(r)}>Bearbeiten</button>
            </div>
          ))}
        </div>
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit === 'neu' ? props.neuText ?? 'Neu' : 'Bearbeiten'}>
        {props.felder.map((f) => (
          <div className="field" key={f.key}>
            {f.typ === 'bool' ? (
              <label className="row" style={{ fontWeight: 500 }}>
                <input type="checkbox" checked={!!werte[f.key]} onChange={(e) => setWerte({ ...werte, [f.key]: e.target.checked })} style={{ width: 20, height: 20 }} />
                {f.label}
              </label>
            ) : (
              <>
                <label htmlFor={`f-${f.key}`}>{f.label}{f.pflicht ? ' *' : ''}</label>
                {f.typ === 'select' ? (
                  <select id={`f-${f.key}`} className="input" value={String(werte[f.key] ?? '')} disabled={edit !== 'neu' && f.nurNeu}
                    onChange={(e) => setWerte({ ...werte, [f.key]: e.target.value })}>
                    {f.optionen?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : f.typ === 'textarea' ? (
                  <textarea id={`f-${f.key}`} className="input" value={String(werte[f.key] ?? '')} onChange={(e) => setWerte({ ...werte, [f.key]: e.target.value })} />
                ) : (
                  <input id={`f-${f.key}`} className="input" type={f.typ === 'number' ? 'number' : f.typ === 'email' ? 'email' : 'text'}
                    value={String(werte[f.key] ?? '')} disabled={edit !== 'neu' && f.nurNeu}
                    onChange={(e) => setWerte({ ...werte, [f.key]: e.target.value })} />
                )}
              </>
            )}
            {f.hinweis && <span className="small muted">{f.hinweis}</span>}
          </div>
        ))}
        <button className="btn block lg" disabled={busy} onClick={speichern}>{busy ? 'Speichert…' : 'Speichern'}</button>
      </Sheet>
    </>
  )
}
