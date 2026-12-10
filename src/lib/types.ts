export type Rolle = 'admin' | 'objektleiter' | 'hausmeister' | 'schulhausmeister' | 'management'

export interface Profil {
  id: string
  company_id: string
  code: string | null
  vorname: string | null
  nachname: string | null
  email: string
  rolle: Rolle
  abwesenheit: 'urlaub' | 'krank' | null
  aktiv: boolean
}

export interface Firma {
  id: string
  code: string
  name: string
  adresse: string | null
  logo_path: string | null
}

export interface Gebaeude {
  id: string
  code: string
  name: string
  kurzname: string | null
  adresse: string | null
  status: 'aktiv' | 'inaktiv'
}

export type AnwesenheitStatus = 'aktiv' | 'pause' | 'feierabend' | 'urlaub' | 'krank'

export interface Anwesenheit {
  profile_id: string
  company_id: string
  vorname: string | null
  nachname: string | null
  rolle: Rolle
  arbeitszeit_id: string | null
  gebaeude_id: string | null
  beginn: string | null
  pause_id: string | null
  kontrolle_id: string | null
  status: AnwesenheitStatus
}

export interface Fortschritt {
  kontrolle_id: string
  gebaeude_id: string
  status: string
  aktueller_plan_id: string | null
  aktueller_kontrollpunkt_id: string | null
  kontrollpunkt_name: string | null
  bewertung_typ: string | null
  pflicht_foto: boolean | null
  station_name: string | null
  bereich_name: string | null
  punkte_gesamt: number
  punkte_fertig: number
}

export type Bewertung = 'ok' | 'problem' | 'kritisch'

export interface Mangel {
  id: string
  gebaeude_id: string
  titel: string
  beschreibung: string | null
  prioritaet: 'niedrig' | 'normal' | 'hoch' | 'kritisch'
  status: 'offen' | 'in_arbeit' | 'erledigt' | 'verworfen'
  foto_path: string | null
  gemeldet_am: string
  erledigt_am: string | null
  kommentar: string | null
  gebaeude?: { name: string; code: string } | null
  gemeldet?: { vorname: string | null; nachname: string | null } | null
}

export interface Bericht {
  id: string
  typ: string
  status: 'entwurf' | 'freigegeben' | 'archiviert'
  kontrolle_id: string | null
  erstellt_am: string
  freigegeben_am: string | null
  gebaeude?: { name: string; code: string; adresse: string | null } | null
  ersteller?: { vorname: string | null; nachname: string | null } | null
  freigeber?: { vorname: string | null; nachname: string | null } | null
}

export interface Stoerung {
  id: string
  gebaeude_id: string
  kategorie: string | null
  beschreibung: string
  prioritaet: 'niedrig' | 'mittel' | 'hoch' | 'kritisch'
  status: 'offen' | 'in_arbeit' | 'erledigt' | 'verworfen'
  foto_path: string | null
  gemeldet_am: string
  gebaeude?: { name: string } | null
}
