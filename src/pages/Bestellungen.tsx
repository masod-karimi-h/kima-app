import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../lib/auth'
import { useGebaeude } from '../lib/queries'
import { supabase, fehlertext } from '../lib/supabase'
import { datum, datumZeit, name } from '../lib/format'
import { PageHead } from '../components/Layout'
import { Badge, Empty, Icon, Sheet, Spinner, useToast } from '../components/ui'

const statusInfo: Record<string, { text: string; ton: string }> = {
  entwurf: { text: 'Entwurf', ton: 'entwurf' },
  zur_freigabe: { text: 'Wartet auf Freigabe', ton: 'pause' },
  genehmigt: { text: 'Genehmigt', ton: 'in_arbeit' },
  abgelehnt: { text: 'Abgelehnt', ton: 'kritisch' },
  bestellt: { text: 'Bestellt', ton: 'normal' },
  geliefert: { text: 'Geliefert', ton: 'erledigt' },
  storniert: { text: 'Storniert', ton: 'verworfen' }
}
const SB = ({ s }: { s: string }) => <Badge s={statusInfo[s]?.ton ?? s} text={statusInfo[s]?.text ?? s} />
const euro = (n: number | null | undefined) => (n ?? 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })

interface BestellungRow {
  id: string; nummer: string; status: string; created_at: string; gewuenschter_liefertermin: string | null
  bemerkung: string | null; externe_bestellnummer: string | null; ablehnungsgrund: string | null; stornierungsgrund: string | null
  erstellt_von: string | null; genehmigt_am: string | null; bestellt_am: string | null
  lieferant: { name: string; telefon: string | null; email: string | null } | null
  ziel: { name: string; adresse: string | null } | null
  ersteller: { vorname: string | null; nachname: string | null } | null
  genehmiger: { vorname: string | null; nachname: string | null } | null
  positionen: { id: string; produkt_name: string; menge: number; einheit: string | null; einzelpreis: number | null; gesamtpreis: number | null }[]
}
const SEL = 'id,nummer,status,created_at,gewuenschter_liefertermin,bemerkung,externe_bestellnummer,ablehnungsgrund,stornierungsgrund,erstellt_von,genehmigt_am,bestellt_am,' +
  'lieferant:lieferant_id(name,telefon,email),ziel:lieferziel_gebaeude_id(name,adresse),ersteller:erstellt_von(vorname,nachname),genehmiger:genehmigt_von(vorname,nachname),' +
  'positionen:bestellpositionen(id,produkt_name,menge,einheit,einzelpreis,gesamtpreis)'

const summe = (b: BestellungRow) => b.positionen.reduce((s, p) => s + (p.gesamtpreis ?? 0), 0)

export function Bestellungen() {
  const { istLeitung } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const { profil } = useAuth()
  const [filter, setFilter] = useState<'offen' | 'alle'>('offen')
  const { data, isLoading } = useQuery({
    queryKey: ['bestellungen', filter],
    queryFn: async () => {
      let q = supabase.from('bestellungen').select(SEL).order('created_at', { ascending: false }).limit(200)
      if (filter === 'offen') q = q.in('status', ['entwurf', 'zur_freigabe', 'genehmigt', 'bestellt'])
      const { data, error } = await q
      if (error) throw error
      return data as unknown as BestellungRow[]
    }
  })
  const wartet = data?.filter((b) => b.status === 'zur_freigabe').length ?? 0

  async function neu() {
    const { data: b, error } = await supabase.from('bestellungen').insert({ company_id: profil!.company_id }).select('id').single()
    if (error) { toast(fehlertext(error), true); return }
    nav(`/bestellungen/${b.id}`)
  }

  return (
    <>
      <PageHead title="Bestellungen" sub="Material anfordern, freigeben, bestellen"
        action={<button className="btn" onClick={neu}><Icon.plus />Neue Bestellung</button>} />
      {istLeitung && wartet > 0 && (
        <div className="card" style={{ marginBottom: 12, border: '2px solid var(--warn)' }}>
          <b>{wartet} {wartet === 1 ? 'Bestellung wartet' : 'Bestellungen warten'} auf Ihre Freigabe.</b>
        </div>
      )}
      <div className="tabs" style={{ marginBottom: 12 }}>
        <button className={filter === 'offen' ? 'on' : ''} onClick={() => setFilter('offen')}>Offen</button>
        <button className={filter === 'alle' ? 'on' : ''} onClick={() => setFilter('alle')}>Alle</button>
      </div>
      {isLoading ? <Spinner /> : !data?.length ? <div className="card"><Empty icon={Icon.file} text="Keine Bestellungen." /></div> : (
        <div className="list">
          {data.map((b) => (
            <Link key={b.id} to={`/bestellungen/${b.id}`} className="item">
              <div className="grow">
                <div className="title">{b.nummer} · {b.ziel?.name ?? 'ohne Lieferziel'}</div>
                <div className="small muted">{datum(b.created_at)} · {name(b.ersteller)} · {b.positionen.length} Pos. · {euro(summe(b))}</div>
              </div>
              <SB s={b.status} />
            </Link>
          ))}
        </div>
      )}
    </>
  )
}

export function BestellungDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { profil, istLeitung } = useAuth()
  const { data: geb } = useGebaeude()
  const { data: b, isLoading } = useQuery({
    queryKey: ['bestellung', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('bestellungen').select(SEL).eq('id', id!).single()
      if (error) throw error
      return data as unknown as BestellungRow
    }
  })
  const { data: hist } = useQuery({
    queryKey: ['bestellung-hist', id],
    queryFn: async () => (await supabase.from('bestellung_statushistorie')
      .select('id,von_status,nach_status,geaendert_am,kommentar,wer:geaendert_von(vorname,nachname)').eq('bestellung_id', id!).order('geaendert_am')).data as unknown as
      { id: string; nach_status: string; geaendert_am: string; wer: { vorname: string | null; nachname: string | null } | null }[] ?? []
  })
  const { data: lief } = useQuery({ queryKey: ['lieferanten-opt'], queryFn: async () => (await supabase.from('lieferanten').select('id,name').eq('aktiv', true).order('name')).data ?? [] })
  const [posOffen, setPosOffen] = useState(false)
  const [dialog, setDialog] = useState<null | 'ablehnen' | 'bestellt' | 'storno'>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  if (isLoading || !b) return <Spinner />
  const entwurf = b.status === 'entwurf'
  const neuLaden = () => { qc.invalidateQueries({ queryKey: ['bestellung', id] }); qc.invalidateQueries({ queryKey: ['bestellung-hist', id] }); qc.invalidateQueries({ queryKey: ['bestellungen'] }) }

  async function feld(patch: Record<string, unknown>) {
    const { error } = await supabase.from('bestellungen').update(patch).eq('id', b!.id)
    if (error) toast(fehlertext(error), true); else neuLaden()
  }
  async function status(s: string, grund?: string, ext?: string, msg = 'Gespeichert') {
    setBusy(true)
    try {
      const { error } = await supabase.rpc('bestellung_status', { p_id: b!.id, p_status: s, p_grund: grund ?? null, p_ext_nr: ext ?? null })
      if (error) throw error
      neuLaden(); toast(msg); setDialog(null); setText('')
    } catch (e) { toast(fehlertext(e), true) } finally { setBusy(false) }
  }
  async function posLoeschen(pid: string) {
    const { error } = await supabase.from('bestellpositionen').delete().eq('id', pid)
    if (error) toast(fehlertext(error), true); else neuLaden()
  }
  async function verwerfen() {
    if (b!.positionen.length === 0) {
      await supabase.from('bestellungen').update({ aktiv: false }).eq('id', b!.id)
      await status('storniert', 'Leerer Entwurf verworfen', undefined, 'Entwurf verworfen'); nav('/bestellungen')
    } else setDialog('storno')
  }

  const darfStornieren = !['geliefert', 'storniert', 'abgelehnt'].includes(b.status) && (b.erstellt_von === profil?.id || istLeitung)

  return (
    <>
      <PageHead title={`Bestellung ${b.nummer}`} sub={`angelegt ${datumZeit(b.created_at)} von ${name(b.ersteller)}`} back={() => nav('/bestellungen')}
        action={<SB s={b.status} />} />

      {b.status === 'abgelehnt' && <div className="card" style={{ marginBottom: 12, background: 'var(--bad-50)', boxShadow: 'none' }}><b>Abgelehnt:</b> {b.ablehnungsgrund}</div>}
      {b.status === 'storniert' && b.stornierungsgrund && <div className="card" style={{ marginBottom: 12, background: '#efedf1', boxShadow: 'none' }}><b>Storniert:</b> {b.stornierungsgrund}</div>}

      <div className="card">
        <div className="grid grid-2-md">
          <div className="field">
            <label htmlFor="bz">Lieferziel (Objekt)</label>
            <select id="bz" className="input" disabled={!entwurf} value={geb?.find((g) => g.name === b.ziel?.name)?.id ?? ''}
              onChange={(e) => feld({ lieferziel_gebaeude_id: e.target.value || null, lieferziel_typ: 'gebaeude' })}>
              <option value="">— wählen —</option>
              {geb?.filter((g) => g.status === 'aktiv').map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="bl">Lieferant</label>
            <select id="bl" className="input" disabled={!entwurf} value={lief?.find((l) => l.name === b.lieferant?.name)?.id ?? ''}
              onChange={(e) => feld({ lieferant_id: e.target.value || null })}>
              <option value="">— offen / Leitung entscheidet —</option>
              {lief?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="bt">Gewünscht bis</label>
            <input id="bt" className="input" type="date" disabled={!entwurf} defaultValue={b.gewuenschter_liefertermin ?? ''}
              onBlur={(e) => e.target.value !== (b.gewuenschter_liefertermin ?? '') && feld({ gewuenschter_liefertermin: e.target.value || null })} />
          </div>
          <div className="field">
            <label htmlFor="bb">Bemerkung</label>
            <input id="bb" className="input" disabled={!entwurf} defaultValue={b.bemerkung ?? ''} placeholder="z. B. dringend, für Treppenhaus B"
              onBlur={(e) => e.target.value !== (b.bemerkung ?? '') && feld({ bemerkung: e.target.value || null })} />
          </div>
        </div>
        {b.externe_bestellnummer && <p className="small">Bestellnummer beim Lieferanten: <b>{b.externe_bestellnummer}</b></p>}
      </div>

      <div className="section-title"><h2>Positionen</h2>{entwurf && <button className="btn sm" onClick={() => setPosOffen(true)}><Icon.plus />Position</button>}</div>
      {b.positionen.length === 0 ? <div className="card"><Empty text="Noch keine Positionen. Fügen Sie Artikel hinzu." /></div> : (
        <div className="card table-wrap" style={{ padding: 0 }}>
          <table className="t">
            <thead><tr><th>Artikel</th><th style={{ textAlign: 'right' }}>Menge</th><th style={{ textAlign: 'right' }}>Preis</th><th style={{ textAlign: 'right' }}>Summe</th>{entwurf && <th />}</tr></thead>
            <tbody>
              {b.positionen.map((p) => (
                <tr key={p.id}>
                  <td>{p.produkt_name}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{p.menge} {p.einheit}</td>
                  <td style={{ textAlign: 'right' }}>{p.einzelpreis != null ? euro(p.einzelpreis) : '–'}</td>
                  <td style={{ textAlign: 'right' }}>{euro(p.gesamtpreis)}</td>
                  {entwurf && <td><button className="btn sm ghost" onClick={() => posLoeschen(p.id)} aria-label="Entfernen"><Icon.x /></button></td>}
                </tr>
              ))}
              <tr><td colSpan={3}><b>Gesamt (netto)</b></td><td style={{ textAlign: 'right' }}><b>{euro(summe(b))}</b></td>{entwurf && <td />}</tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="stack" style={{ marginTop: 16 }}>
        {entwurf && <button className="btn block lg" disabled={busy || b.positionen.length === 0} onClick={() => status('zur_freigabe', undefined, undefined, 'Bestellung abgesendet')}>Zur Freigabe senden</button>}
        {istLeitung && b.status === 'zur_freigabe' && (
          <div className="grid grid-2">
            <button className="btn ok lg" disabled={busy} onClick={() => status('genehmigt', undefined, undefined, 'Bestellung genehmigt')}>Genehmigen</button>
            <button className="btn bad lg" disabled={busy} onClick={() => setDialog('ablehnen')}>Ablehnen</button>
          </div>
        )}
        {istLeitung && b.status === 'genehmigt' && <button className="btn block lg" disabled={busy} onClick={() => setDialog('bestellt')}>Als bestellt markieren</button>}
        {b.status === 'bestellt' && <button className="btn ok block lg" disabled={busy} onClick={() => status('geliefert', undefined, undefined, 'Lieferung erfasst')}>Ware ist angekommen</button>}
        {entwurf ? <button className="btn ghost block" onClick={verwerfen}>Entwurf verwerfen</button>
          : darfStornieren && <button className="btn ghost block" onClick={() => setDialog('storno')}>Stornieren</button>}
      </div>

      {!!hist?.length && (
        <>
          <div className="section-title"><h2>Verlauf</h2></div>
          <div className="list">
            {hist.map((h) => (
              <div key={h.id} className="item"><div className="grow small">{datumZeit(h.geaendert_am)} · {name(h.wer)}</div><SB s={h.nach_status} /></div>
            ))}
          </div>
        </>
      )}

      <PositionSheet open={posOffen} onClose={() => setPosOffen(false)} bestellungId={b.id} onDone={neuLaden} />

      <Sheet open={!!dialog} onClose={() => setDialog(null)} title={dialog === 'ablehnen' ? 'Bestellung ablehnen' : dialog === 'bestellt' ? 'Als bestellt markieren' : 'Bestellung stornieren'}>
        <div className="field">
          <label htmlFor="dt">{dialog === 'bestellt' ? 'Bestellnummer beim Lieferanten (optional)' : 'Grund'}</label>
          <input id="dt" className="input" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
        </div>
        <button className={`btn block lg ${dialog === 'bestellt' ? '' : 'bad'}`} disabled={busy}
          onClick={() => dialog === 'ablehnen' ? status('abgelehnt', text, undefined, 'Abgelehnt')
            : dialog === 'bestellt' ? status('bestellt', undefined, text || undefined, 'Als bestellt markiert')
            : status('storniert', text || undefined, undefined, 'Storniert')}>
          Bestätigen
        </button>
      </Sheet>
    </>
  )
}

function PositionSheet({ open, onClose, bestellungId, onDone }: { open: boolean; onClose: () => void; bestellungId: string; onDone: () => void }) {
  const { profil } = useAuth()
  const toast = useToast()
  const { data: artikel } = useQuery({
    queryKey: ['produkte-opt'],
    queryFn: async () => (await supabase.from('produkte').select('id,name,einheit,standard_preis,kategorie').eq('aktiv', true).order('name')).data ?? []
  })
  const [pid, setPid] = useState('')
  const [frei, setFrei] = useState('')
  const [menge, setMenge] = useState('1')
  const [einheit, setEinheit] = useState('Stk')
  const [preis, setPreis] = useState('')
  const [busy, setBusy] = useState(false)

  function waehle(id: string) {
    setPid(id)
    const a = artikel?.find((x) => x.id === id)
    if (a) { setEinheit(a.einheit ?? 'Stk'); setPreis(a.standard_preis != null ? String(a.standard_preis) : '') }
  }

  async function speichern() {
    const a = artikel?.find((x) => x.id === pid)
    const nameP = a?.name ?? frei.trim()
    if (!nameP) { toast('Bitte Artikel wählen oder Bezeichnung eingeben.', true); return }
    if (!(Number(menge) > 0)) { toast('Bitte eine Menge größer 0 eingeben.', true); return }
    setBusy(true)
    const { error } = await supabase.from('bestellpositionen').insert({
      company_id: profil!.company_id, bestellung_id: bestellungId, produkt_id: a?.id ?? null, produkt_name: nameP,
      kategorie: a?.kategorie ?? null, menge: Number(menge), einheit: einheit || null, einzelpreis: preis === '' ? null : Number(preis)
    })
    setBusy(false)
    if (error) { toast(fehlertext(error), true); return }
    setPid(''); setFrei(''); setMenge('1'); setPreis(''); onDone(); onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Position hinzufügen">
      {!!artikel?.length && (
        <div className="field">
          <label htmlFor="pa">Artikel aus Katalog</label>
          <select id="pa" className="input" value={pid} onChange={(e) => waehle(e.target.value)}>
            <option value="">— freie Eingabe —</option>
            {artikel.map((a) => <option key={a.id} value={a.id}>{a.name}{a.einheit ? ` (${a.einheit})` : ''}</option>)}
          </select>
        </div>
      )}
      {!pid && (
        <div className="field">
          <label htmlFor="pf">Bezeichnung</label>
          <input id="pf" className="input" value={frei} onChange={(e) => setFrei(e.target.value)} placeholder="z. B. LED-Röhre 120 cm" />
        </div>
      )}
      <div className="grid grid-2">
        <div className="field"><label htmlFor="pm">Menge</label><input id="pm" className="input" type="number" min="0" step="any" value={menge} onChange={(e) => setMenge(e.target.value)} /></div>
        <div className="field"><label htmlFor="pe">Einheit</label><input id="pe" className="input" value={einheit} onChange={(e) => setEinheit(e.target.value)} /></div>
      </div>
      <div className="field"><label htmlFor="pp">Einzelpreis € (optional)</label><input id="pp" className="input" type="number" min="0" step="0.01" value={preis} onChange={(e) => setPreis(e.target.value)} /></div>
      <button className="btn block lg" disabled={busy} onClick={speichern}>Hinzufügen</button>
    </Sheet>
  )
}
