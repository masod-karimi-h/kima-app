import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Firma, Profil } from './types'

interface AuthState {
  session: Session | null
  profil: Profil | null
  firma: Firma | null
  laedt: boolean
  fehlt: boolean // eingeloggt, aber kein KIMA-Profil
  istLeitung: boolean
  abmelden: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profil, setProfil] = useState<Profil | null>(null)
  const [firma, setFirma] = useState<Firma | null>(null)
  const [laedt, setLaedt] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    let abbruch = false
    async function laden() {
      if (!session) {
        setProfil(null); setFirma(null); setLaedt(false)
        return
      }
      setLaedt(true)
      const { data: p } = await supabase
        .from('profiles')
        .select('id,company_id,code,vorname,nachname,email,rolle,abwesenheit,aktiv')
        .eq('auth_user_id', session.user.id)
        .maybeSingle()
      let f: Firma | null = null
      if (p) {
        const r = await supabase.from('companies').select('id,code,name,adresse,logo_path').eq('id', p.company_id).maybeSingle()
        f = r.data as Firma | null
      }
      if (!abbruch) {
        setProfil(p as Profil | null); setFirma(f); setLaedt(false)
      }
    }
    laden()
    return () => { abbruch = true }
  }, [session?.user.id])

  const istLeitung = !!profil && ['admin', 'objektleiter', 'management'].includes(profil.rolle)

  return (
    <Ctx.Provider
      value={{
        session, profil, firma, laedt,
        fehlt: !!session && !laedt && !profil,
        istLeitung,
        abmelden: async () => { await supabase.auth.signOut() }
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth außerhalb von AuthProvider')
  return c
}
