import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CrudListe } from '../components/CrudListe'
import { PageHead } from '../components/Layout'
import { Spinner, useToast } from '../components/ui'
import { useGebaeude } from '../lib/queries'
import { rolleText, bewertungTypText } from '../lib/format'
import { supabase, fehlertext } from '../lib/supabase'

type Tab = 'mitarbeiter' | 'objekte' | 'punkte' | 'plan' | 'lieferanten' | 'artikel'
const TABS: [Tab, string][] = [
  ['mitarbeiter', 'Mitarbeiter'], ['objekte', 'Objekte'], ['punkte', 'Kontrollpunkte'],
  ['plan', 'Kontrollplan'], ['lieferanten', 'Lieferanten'], ['artikel', 'Artikel']
]
const rollen = Object.entries(rolleText).map(([value, label]) => ({ value, label }))
const aktivFeld = { key: 'aktiv', label: 'Aktiv', typ: 'bool' as const }

export function Verwaltung() {
  const [tab, setTab] = useState<Tab>('mitarbeiter')
  return (
    <>
      <PageHead title="Verwaltung" sub="Stammdaten Ihrer Firma pflegen" />
      <div className="scroll-x" style={{ overflowX: 'auto', marginBottom: 16 }}>
        <div className="tabs" style={{ whiteSpace: 'nowrap' }}>
          {TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
        </div>
      </div>
      {tab === 'mitarbeiter' && <Mitarbeiter />}
      {tab === 'objekte' && (
        <CrudListe tabelle="gebaeude" neuText="Objekt anlegen"
          titel={(r) => `${r.name}`} untertitel={(r) => `${r.code} · ${r.adresse ?? ''}${r.status === 'inaktiv' ? ' · inaktiv' : ''}`}
          felder={[
            { key: 'code', label: 'Objekt-Code', pflicht: true, hinweis: 'z. B. OTI-001' },
            { key: 'name', label: 'Name', pflicht: true },
            { key: 'kurzname', label: 'Kurzname' },
            { key: 'adresse', label: 'Adresse' },
            { key: 'status', label: 'Status', typ: 'select', optionen: [{ value: 'aktiv', label: 'Aktiv' }, { value: 'inaktiv', label: 'Inaktiv' }] },
            { key: 'bemerkung', label: 'Bemerkung', typ: 'textarea' }
          ]} />
      )}
      {tab === 'punkte' && <Kontrollpunkte />}
      {tab === 'plan' && <Kontrollplan />}
      {tab === 'lieferanten' && (
        <CrudListe tabelle="lieferanten" neuText="Lieferant anlegen" aktivFeld="aktiv"
          titel={(r) => String(r.name)} untertitel={(r) => [r.kategorie, r.telefon, r.email].filter(Boolean).join(' · ')}
          felder={[
            { key: 'name', label: 'Name', pflicht: true }, { key: 'kategorie', label: 'Kategorie' },
            { key: 'ansprechpartner', label: 'Ansprechpartner' }, { key: 'telefon', label: 'Telefon' },
            { key: 'email', label: 'E-Mail', typ: 'email' }, { key: 'adresse', label: 'Adresse' },
            { key: 'kundennummer', label: 'Unsere Kundennummer' }, aktivFeld
          ]} />
      )}
      {tab === 'artikel' && <Artikel />}
    </>
  )
}

function Mitarbeiter() {
  return (
    <>
      <div className="card small" style={{ marginBottom: 12, background: 'var(--info-50)', boxShadow: 'none' }}>
        So erhält ein Mitarbeiter Zugang: hier anlegen → der Mitarbeiter öffnet die App und wählt <b>„Zugang aktivieren“</b> mit derselben E-Mail.
      </div>
      <CrudListe tabelle="profiles" sortierung="vorname" neuText="Mitarbeiter anlegen" aktivFeld="aktiv"
        titel={(r) => `${r.vorname ?? ''} ${r.nachname ?? ''}`}
        untertitel={(r) => `${rolleText[String(r.rolle)]} · ${r.email}${r.auth_user_id ? ' · Zugang aktiv' : ' · noch kein Zugang'}${r.login_erlaubt ? '' : ' · Login gesperrt'}`}
        felder={[
          { key: 'vorname', label: 'Vorname', pflicht: true }, { key: 'nachname', label: 'Nachname' },
          { key: 'email', label: 'E-Mail', typ: 'email', pflicht: true, nurNeu: true },
          { key: 'telefon', label: 'Telefon' }, { key: 'code', label: 'Personalnummer' },
          { key: 'rolle', label: 'Rolle', typ: 'select', optionen: rollen },
          { key: 'login_erlaubt', label: 'Login erlaubt', typ: 'bool' }, aktivFeld
        ]} />
    </>
  )
}

function GebaeudeWahl({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useGebaeude()
  if (!value && data?.length) setTimeout(() => onChange(data[0].id))
  return (
    <div className="field">
      <label htmlFor="gw">Objekt</label>
      <select id="gw" className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
    </div>
  )
}

function Kontrollpunkte() {
  const [geb, setGeb] = useState('')
  const [bereich, setBereich] = useState<{ id: string; name: string } | null>(null)
  const [station, setStation] = useState<{ id: string; name: string } | null>(null)
  const reihen = { key: 'reihenfolge', label: 'Reihenfolge', typ: 'number' as const, hinweis: 'Kleine Zahl = früher im Rundgang (z. B. 10, 20, 30)' }

  return (
    <>
      <GebaeudeWahl value={geb} onChange={(v) => { setGeb(v); setBereich(null); setStation(null) }} />
      <div className="row wrap small" style={{ marginBottom: 12 }}>
        <button className="btn sm ghost" onClick={() => { setBereich(null); setStation(null) }}>Bereiche</button>
        {bereich && <>›<button className="btn sm ghost" onClick={() => setStation(null)}>{bereich.name}</button></>}
        {station && <>›<b style={{ padding: '0 10px' }}>{station.name}</b></>}
      </div>
      {geb && !bereich && (
        <CrudListe key={geb} tabelle="kontroll_bereiche" filter={{ gebaeude_id: geb }} fest={{ gebaeude_id: geb }} sortierung="reihenfolge"
          neuText="Bereich anlegen" aktivFeld="aktiv" leerText="Noch keine Bereiche (z. B. Haus A, Keller, Hof)."
          titel={(r) => String(r.name)} untertitel={(r) => [r.code, r.block && `Block ${r.block}`, r.etage].filter(Boolean).join(' · ')}
          onOpen={(r) => setBereich({ id: r.id, name: String(r.name) })}
          felder={[{ key: 'name', label: 'Name', pflicht: true }, { key: 'code', label: 'Code' }, { key: 'block', label: 'Block' },
            { key: 'etage', label: 'Etage' }, reihen, aktivFeld]} />
      )}
      {bereich && !station && (
        <CrudListe key={bereich.id} tabelle="kontroll_stationen" filter={{ bereich_id: bereich.id }} fest={{ bereich_id: bereich.id }} sortierung="reihenfolge"
          neuText="Station anlegen" aktivFeld="aktiv" leerText="Noch keine Stationen (z. B. Eingang, Flur, WC)."
          titel={(r) => String(r.name)} untertitel={(r) => [r.typ, r.code].filter(Boolean).join(' · ')}
          onOpen={(r) => setStation({ id: r.id, name: String(r.name) })}
          felder={[{ key: 'name', label: 'Name', pflicht: true }, { key: 'typ', label: 'Typ' }, { key: 'code', label: 'Code' }, reihen, aktivFeld]} />
      )}
      {station && (
        <CrudListe key={station.id} tabelle="kontrollpunkte" filter={{ station_id: station.id }} fest={{ station_id: station.id }} sortierung="reihenfolge"
          neuText="Kontrollpunkt anlegen" aktivFeld="aktiv" leerText="Noch keine Kontrollpunkte."
          titel={(r) => String(r.name)} untertitel={(r) => `${bewertungTypText[String(r.bewertung_typ)]}${r.pflicht_foto ? ' · Foto Pflicht' : ''}`}
          felder={[{ key: 'name', label: 'Name', pflicht: true },
            { key: 'bewertung_typ', label: 'Prüfart', typ: 'select', optionen: Object.entries(bewertungTypText).map(([value, label]) => ({ value, label })) },
            reihen, { key: 'pflicht', label: 'Pflichtpunkt', typ: 'bool' }, { key: 'pflicht_foto', label: 'Foto bei Mangel Pflicht', typ: 'bool' }, aktivFeld]} />
      )}
      <p className="small muted" style={{ marginTop: 12 }}>Nach Änderungen im Reiter „Kontrollplan“ den Plan neu erstellen, damit der Rundgang sie übernimmt.</p>
    </>
  )
}

function Kontrollplan() {
  const [geb, setGeb] = useState('')
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const { data, isLoading } = useQuery({
    queryKey: ['kontrollplan', geb],
    enabled: !!geb,
    queryFn: async () => {
      const { data, error } = await supabase.from('kontrollplan')
        .select('id,reihenfolge,plan_version,kp:kontrollpunkt_id(name,station:station_id(name,bereich:bereich_id(name)))')
        .eq('gebaeude_id', geb).eq('aktiv', true).order('reihenfolge')
      if (error) throw error
      return data as unknown as { id: string; reihenfolge: number; plan_version: number; kp: { name: string; station: { name: string; bereich: { name: string } } } }[]
    }
  })

  async function neu() {
    if (!confirm('Neuen Kontrollplan aus allen aktiven Kontrollpunkten dieses Objekts erstellen? Der bisherige Plan wird archiviert.')) return
    setBusy(true)
    try {
      const { data: n, error } = await supabase.rpc('plan_neu_aufbauen', { p_gebaeude_id: geb })
      if (error) throw error
      qc.invalidateQueries({ queryKey: ['kontrollplan'] })
      toast(`Neuer Plan mit ${n} Punkten erstellt`)
    } catch (e) { toast(fehlertext(e), true) } finally { setBusy(false) }
  }

  return (
    <>
      <GebaeudeWahl value={geb} onChange={setGeb} />
      <div className="card row between wrap" style={{ marginBottom: 12 }}>
        <div>
          <h3>Rundgang dieses Objekts</h3>
          <p className="small muted">{data?.length ? `Version ${data[0].plan_version} · ${data.length} Punkte` : 'Noch kein aktiver Plan'} · Reihenfolge folgt Bereich → Station → Kontrollpunkt.</p>
        </div>
        <button className="btn" disabled={busy || !geb} onClick={neu}>Plan neu erstellen</button>
      </div>
      {isLoading ? <Spinner /> : !!data?.length && (
        <div className="card table-wrap" style={{ padding: 0 }}>
          <table className="t">
            <thead><tr><th>#</th><th>Bereich</th><th>Station</th><th>Kontrollpunkt</th></tr></thead>
            <tbody>{data.map((p) => (
              <tr key={p.id}><td>{p.reihenfolge}</td><td>{p.kp?.station?.bereich?.name}</td><td>{p.kp?.station?.name}</td><td>{p.kp?.name}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  )
}

function Artikel() {
  const { data: lief } = useQuery({
    queryKey: ['lieferanten-opt'],
    queryFn: async () => (await supabase.from('lieferanten').select('id,name').eq('aktiv', true).order('name')).data ?? []
  })
  return (
    <CrudListe tabelle="produkte" neuText="Artikel anlegen" aktivFeld="aktiv"
      titel={(r) => String(r.name)}
      untertitel={(r) => [r.kategorie, r.einheit, r.standard_preis != null && `${Number(r.standard_preis).toFixed(2)} €`, r.artikelnummer].filter(Boolean).join(' · ')}
      felder={[
        { key: 'name', label: 'Bezeichnung', pflicht: true }, { key: 'kategorie', label: 'Kategorie', hinweis: 'z. B. Reinigungsmittel, Leuchtmittel, Werkzeug' },
        { key: 'einheit', label: 'Einheit', hinweis: 'z. B. Stk, Karton, Liter' }, { key: 'standard_preis', label: 'Preis (€, netto)', typ: 'number' },
        { key: 'artikelnummer', label: 'Artikelnummer' },
        { key: 'lieferant_id', label: 'Standard-Lieferant', typ: 'select', optionen: [{ value: '', label: '—' }, ...(lief ?? []).map((l) => ({ value: l.id, label: l.name }))] },
        { key: 'gefahrstoff', label: 'Gefahrstoff', typ: 'bool' }, aktivFeld
      ]} />
  )
}
