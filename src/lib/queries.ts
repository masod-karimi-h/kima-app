import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'
import { useAuth } from './auth'
import type { Anwesenheit, Bericht, Bewertung, Fortschritt, Gebaeude, Mangel, Stoerung } from './types'

async function q<T>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await p
  if (error) throw error
  return data as T
}

// ---------- Stammdaten ----------
export const useGebaeude = () =>
  useQuery({
    queryKey: ['gebaeude'],
    queryFn: () => q<Gebaeude[]>(supabase.from('gebaeude').select('id,code,name,kurzname,adresse,status').order('name')),
    staleTime: 5 * 60_000
  })

export const useNotfallKategorien = () =>
  useQuery({
    queryKey: ['notfall_kategorien'],
    queryFn: () => q<{ id: string; code: string; name: string }[]>(
      supabase.from('notfall_kategorien').select('id,code,name').eq('aktiv', true).order('name')),
    staleTime: 30 * 60_000
  })

// ---------- Anwesenheit ----------
export function useMeinStatus() {
  const { profil } = useAuth()
  return useQuery({
    queryKey: ['status', profil?.id],
    enabled: !!profil,
    queryFn: () => q<Anwesenheit | null>(supabase.from('v_anwesenheit').select('*').eq('profile_id', profil!.id).maybeSingle()),
    refetchInterval: 60_000
  })
}

export const useTeam = () =>
  useQuery({
    queryKey: ['team'],
    queryFn: () => q<Anwesenheit[]>(supabase.from('v_anwesenheit').select('*').order('vorname')),
    refetchInterval: 30_000
  })

export const useKpi = () =>
  useQuery({
    queryKey: ['kpi'],
    queryFn: () => q<Record<string, number>>(supabase.from('v_dashboard_kpi').select('*').maybeSingle()),
    refetchInterval: 60_000
  })

export interface ZeitZeile {
  id: string; beginn: string; ende: string | null; brutto_minuten: number; pausen_minuten: number
  netto_minuten: number; anzahl_pausen: number; profile_id: string; gebaeude_id: string | null
}
export function useZeiten(nurIch: boolean, tage = 14) {
  const { profil } = useAuth()
  return useQuery({
    queryKey: ['zeiten', nurIch, tage, profil?.id],
    enabled: !!profil,
    queryFn: () => {
      const ab = new Date(Date.now() - tage * 86400000).toISOString()
      let s = supabase.from('v_arbeitszeiten').select('*').gte('beginn', ab).order('beginn', { ascending: false })
      if (nurIch) s = s.eq('profile_id', profil!.id)
      return q<ZeitZeile[]>(s)
    }
  })
}

// ---------- Aktionen (RPC) ----------
export function useAktion<A extends Record<string, unknown> | void>(fn: string, invalidate: string[] = ['status', 'team', 'kpi', 'zeiten']) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (args: A) => {
      const { data, error } = await supabase.rpc(fn, (args ?? {}) as Record<string, unknown>)
      if (error) throw error
      return data as string | null
    },
    onSuccess: () => invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
  })
}

// ---------- Kontrolle ----------
export const useFortschritt = (kontrolleId?: string) =>
  useQuery({
    queryKey: ['fortschritt', kontrolleId],
    enabled: !!kontrolleId,
    queryFn: () => q<Fortschritt>(supabase.from('v_kontrolle_fortschritt').select('*').eq('kontrolle_id', kontrolleId!).single())
  })

export function useBewerten() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: { kontrolleId: string; bewertung: Bewertung; kommentar?: string; fotos?: string[] }) => {
      const { error } = await supabase.rpc('kontrollpunkt_bewerten', {
        p_kontrolle_id: a.kontrolleId, p_bewertung: a.bewertung,
        p_kommentar: a.kommentar || null, p_foto_paths: a.fotos ?? []
      })
      if (error) throw error
    },
    onSuccess: (_d, a) => {
      qc.invalidateQueries({ queryKey: ['fortschritt', a.kontrolleId] })
      qc.invalidateQueries({ queryKey: ['maengel'] })
      qc.invalidateQueries({ queryKey: ['kpi'] })
    }
  })
}

export const useKontrollenHistorie = () =>
  useQuery({
    queryKey: ['kontrollen'],
    queryFn: () => q<{ id: string; status: string; beginn: string; ende: string | null; gebaeude: { name: string } | null; profil: { vorname: string | null; nachname: string | null } | null }[]>(
      supabase.from('kontrollen')
        .select('id,status,beginn,ende,gebaeude:gebaeude_id(name),profil:profile_id(vorname,nachname)')
        .order('beginn', { ascending: false }).limit(30))
  })

// ---------- Mängel ----------
export const useMaengel = (filter: 'offen' | 'alle') =>
  useQuery({
    queryKey: ['maengel', filter],
    queryFn: () => {
      let s = supabase.from('maengel')
        .select('*,gebaeude:gebaeude_id(name,code),gemeldet:gemeldet_von(vorname,nachname)')
        .eq('geloescht', false).order('gemeldet_am', { ascending: false }).limit(200)
      if (filter === 'offen') s = s.in('status', ['offen', 'in_arbeit'])
      return q<Mangel[]>(s)
    }
  })

export function useMangelUpdate() {
  const qc = useQueryClient()
  const { profil } = useAuth()
  return useMutation({
    mutationFn: async (a: { id: string; status: Mangel['status']; kommentar?: string }) => {
      const patch: Record<string, unknown> = { status: a.status }
      if (a.kommentar !== undefined) patch.kommentar = a.kommentar
      if (a.status === 'erledigt') { patch.erledigt_am = new Date().toISOString(); patch.erledigt_von = profil!.id }
      const { error } = await supabase.from('maengel').update(patch).eq('id', a.id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['maengel'] }); qc.invalidateQueries({ queryKey: ['kpi'] }) }
  })
}

// ---------- Störungen ----------
export const useStoerungen = () =>
  useQuery({
    queryKey: ['stoerungen'],
    queryFn: () => q<Stoerung[]>(supabase.from('stoerungen').select('*,gebaeude:gebaeude_id(name)').order('gemeldet_am', { ascending: false }).limit(200))
  })

export function useStoerungMelden() {
  const qc = useQueryClient()
  const { profil } = useAuth()
  return useMutation({
    mutationFn: async (a: { gebaeude_id: string; kategorie: string; beschreibung: string; prioritaet: string; foto_path?: string | null }) => {
      const { error } = await supabase.from('stoerungen').insert({ ...a, company_id: profil!.company_id, gemeldet_von: profil!.id })
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['stoerungen'] }); qc.invalidateQueries({ queryKey: ['kpi'] }) }
  })
}

export function useStoerungStatus() {
  const qc = useQueryClient()
  const { profil } = useAuth()
  return useMutation({
    mutationFn: async (a: { id: string; status: Stoerung['status'] }) => {
      const patch: Record<string, unknown> = { status: a.status }
      if (a.status === 'erledigt') { patch.erledigt_am = new Date().toISOString(); patch.erledigt_von = profil!.id }
      const { error } = await supabase.from('stoerungen').update(patch).eq('id', a.id)
      if (error) throw error
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['stoerungen'] }); qc.invalidateQueries({ queryKey: ['kpi'] }) }
  })
}

// ---------- Berichte ----------
export const useBerichte = () =>
  useQuery({
    queryKey: ['berichte'],
    queryFn: () => q<Bericht[]>(supabase.from('berichte')
      .select('id,typ,status,kontrolle_id,erstellt_am,freigegeben_am,gebaeude:gebaeude_id(name,code,adresse),ersteller:erstellt_von(vorname,nachname),freigeber:freigegeben_von(vorname,nachname)')
      .order('erstellt_am', { ascending: false }).limit(100))
  })

export interface BerichtDetail {
  bericht: Bericht
  kennzahlen: { kontrollpunkte_gesamt: number; anzahl_ok: number; anzahl_problem: number; anzahl_kritisch: number; kontroll_datum: string | null }
  ergebnisse: { id: string; bewertung: Bewertung; kommentar: string | null; foto_paths: string[]; erfasst_am: string
    kp: { name: string; station: { name: string; bereich: { name: string } | null } | null } | null }[]
  kontrolle: { beginn: string; ende: string | null; profil: { vorname: string | null; nachname: string | null } | null } | null
}
export const useBerichtDetail = (id?: string) =>
  useQuery({
    queryKey: ['bericht', id],
    enabled: !!id,
    queryFn: async (): Promise<BerichtDetail> => {
      const bericht = await q<Bericht>(supabase.from('berichte')
        .select('id,typ,status,kontrolle_id,erstellt_am,freigegeben_am,gebaeude:gebaeude_id(name,code,adresse),ersteller:erstellt_von(vorname,nachname),freigeber:freigegeben_von(vorname,nachname)')
        .eq('id', id!).single())
      const kennzahlen = await q<BerichtDetail['kennzahlen']>(supabase.from('v_bericht_kennzahlen').select('*').eq('bericht_id', id!).single())
      let ergebnisse: BerichtDetail['ergebnisse'] = []
      let kontrolle: BerichtDetail['kontrolle'] = null
      if (bericht.kontrolle_id) {
        ergebnisse = await q<BerichtDetail['ergebnisse']>(supabase.from('kontroll_ergebnisse')
          .select('id,bewertung,kommentar,foto_paths,erfasst_am,kp:kontrollpunkt_id(name,station:station_id(name,bereich:bereich_id(name)))')
          .eq('kontrolle_id', bericht.kontrolle_id).order('erfasst_am'))
        kontrolle = await q<BerichtDetail['kontrolle']>(supabase.from('kontrollen').select('beginn,ende,profil:profile_id(vorname,nachname)').eq('id', bericht.kontrolle_id).single())
      }
      return { bericht, kennzahlen, ergebnisse, kontrolle }
    }
  })
