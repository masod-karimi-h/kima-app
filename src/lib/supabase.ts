import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_KEY as string

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true }
})

export const FOTO_BUCKET = 'kima-fotos'

/** Lädt ein Foto komprimiert hoch und gibt den Storage-Pfad zurück. */
export async function uploadFoto(companyId: string, ordner: string, file: File): Promise<string> {
  const blob = await komprimieren(file)
  const pfad = `${companyId}/${ordner}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from(FOTO_BUCKET).upload(pfad, blob, { contentType: 'image/jpeg' })
  if (error) throw error
  return pfad
}

export async function fotoUrl(pfad: string): Promise<string | null> {
  const { data } = await supabase.storage.from(FOTO_BUCKET).createSignedUrl(pfad, 3600)
  return data?.signedUrl ?? null
}

async function komprimieren(file: File, maxSeite = 1600): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file)
    const f = Math.min(1, maxSeite / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * f)
    c.height = Math.round(bmp.height * f)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    return await new Promise((res) => c.toBlob((b) => res(b ?? file), 'image/jpeg', 0.8))
  } catch {
    return file
  }
}

/** Übersetzt Datenbank-Fehler in verständliche Meldungen. */
export function fehlertext(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e)
  if (m.includes('arbeitszeiten_eine_offene')) return 'Es läuft bereits eine Schicht.'
  if (m.includes('pausen_eine_offene')) return 'Es läuft bereits eine Pause.'
  if (m.includes('kontrollen_eine_aktive')) return 'Es läuft bereits eine Kontrolle.'
  if (m.includes('Invalid login credentials')) return 'E-Mail oder Passwort falsch.'
  if (m.includes('keinem aktiven Mitarbeiter') || m.includes('Database error saving new user')) return 'Diese E-Mail ist nicht freigeschaltet. Bitte die Leitung, Sie in KIMA anzulegen.'
  if (m.includes('already registered')) return 'Für diese E-Mail gibt es schon einen Zugang. Bitte anmelden.'
  if (m.includes('Failed to fetch')) return 'Keine Verbindung. Bitte Internet prüfen.'
  return m
}
