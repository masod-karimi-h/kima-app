const tz = 'Europe/Berlin'

export const datum = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString('de-DE', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric' }) : '–'

export const uhrzeit = (s?: string | null) =>
  s ? new Date(s).toLocaleTimeString('de-DE', { timeZone: tz, hour: '2-digit', minute: '2-digit' }) : '–'

export const datumZeit = (s?: string | null) => (s ? `${datum(s)}, ${uhrzeit(s)}` : '–')

export function dauer(minuten: number | null | undefined): string {
  if (minuten == null || minuten < 0) return '–'
  const h = Math.floor(minuten / 60)
  const m = minuten % 60
  return h > 0 ? `${h} Std ${m.toString().padStart(2, '0')} Min` : `${m} Min`
}

export function seit(s: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(s).getTime()) / 60000))
}

export const name = (p?: { vorname: string | null; nachname: string | null } | null) =>
  p ? [p.vorname, p.nachname].filter(Boolean).join(' ') || '–' : '–'

export const rolleText: Record<string, string> = {
  admin: 'Administrator',
  objektleiter: 'Objektleiter',
  hausmeister: 'Hausmeister',
  schulhausmeister: 'Schulhausmeister',
  management: 'Management'
}

export const statusText: Record<string, string> = {
  aktiv: 'Im Dienst',
  pause: 'Pause',
  feierabend: 'Feierabend',
  urlaub: 'Urlaub',
  krank: 'Krank',
  offen: 'Offen',
  in_arbeit: 'In Arbeit',
  erledigt: 'Erledigt',
  verworfen: 'Verworfen',
  entwurf: 'Entwurf',
  freigegeben: 'Freigegeben',
  archiviert: 'Archiviert',
  beendet: 'Beendet',
  abgebrochen: 'Abgebrochen',
  ok: 'OK',
  problem: 'Problem',
  kritisch: 'Kritisch',
  normal: 'Normal',
  niedrig: 'Niedrig',
  mittel: 'Mittel',
  hoch: 'Hoch'
}

export const bewertungTypText: Record<string, string> = {
  sauberkeit: 'Sauberkeit prüfen',
  frei: 'Frei / zugänglich prüfen',
  funktion: 'Funktion prüfen',
  zustand: 'Zustand prüfen'
}
