import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { statusText } from '../lib/format'
import { fotoUrl } from '../lib/supabase'

// ---------- Icons (inline, keine Abhängigkeit) ----------
const P = (d: string) => (p: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={p.className}>
    {d.split('|').map((x, i) => <path key={i} d={x} />)}
  </svg>
)
export const Icon = {
  home: P('M3 10.5 12 3l9 7.5|M5 9.5V21h14V9.5|M9.5 21v-6h5v6'),
  check: P('M20 6 9 17l-5-5'),
  clip: P('M9 3h6a1 1 0 0 1 1 1v2H8V4a1 1 0 0 1 1-1z|M16 5h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2|M9 13l2 2 4-4'),
  alert: P('M12 9v4|M12 17h.01|M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'),
  file: P('M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z|M14 3v5h5|M9 13h6|M9 17h6'),
  users: P('M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2|M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z|M22 21v-2a4 4 0 0 0-3-3.9|M16 3.1a4 4 0 0 1 0 7.8'),
  clock: P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z|M12 7v5l3 2'),
  wrench: P('M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z'),
  more: P('M4 6h16|M4 12h16|M4 18h16'),
  x: P('M18 6 6 18|M6 6l12 12'),
  camera: P('M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z|M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'),
  play: P('M6 4l14 8-14 8z'),
  pause: P('M8 5v14|M16 5v14'),
  stop: P('M6 6h12v12H6z'),
  back: P('M15 18l-6-6 6-6'),
  logout: P('M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4|M16 17l5-5-5-5|M21 12H9'),
  building: P('M3 21h18|M5 21V7l7-4 7 4v14|M9 9h1|M14 9h1|M9 13h1|M14 13h1|M10 21v-4h4v4'),
  print: P('M6 9V2h12v7|M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2|M6 14h12v8H6z'),
  plus: P('M12 5v14|M5 12h14'),
  cart: P('M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L21 8H6|M9 21h.01|M18 21h.01'),
  gear: P('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z')
}

// ---------- Badge ----------
const tone: Record<string, string> = {
  aktiv: 'b-ok', ok: 'b-ok', erledigt: 'b-ok', freigegeben: 'b-ok', beendet: 'b-mute',
  pause: 'b-warn', in_arbeit: 'b-info', entwurf: 'b-warn', problem: 'b-warn', normal: 'b-info', mittel: 'b-info', hoch: 'b-warn',
  kritisch: 'b-bad', offen: 'b-bad', krank: 'b-bad',
  urlaub: 'b-info', feierabend: 'b-mute', verworfen: 'b-mute', abgebrochen: 'b-mute', niedrig: 'b-mute', archiviert: 'b-mute'
}
export const Badge = ({ s, text }: { s: string; text?: string }) => (
  <span className={`badge ${tone[s] ?? 'b-mute'}`}>{text ?? statusText[s] ?? s}</span>
)

export const Spinner = () => <div className="spinner" aria-label="Lädt" />

export const Empty = ({ icon: I = Icon.check, text }: { icon?: (p: { className?: string }) => JSX.Element; text: string }) => (
  <div className="empty"><I /><p>{text}</p></div>
)

export const Avatar = ({ v, n }: { v?: string | null; n?: string | null }) => (
  <div className="avatar">{((v?.[0] ?? '') + (n?.[0] ?? '')).toUpperCase() || '?'}</div>
)

// ---------- Sheet / Modal ----------
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ marginBottom: 16 }}>
          <h2>{title}</h2>
          <button className="btn ghost" onClick={onClose} aria-label="Schließen"><Icon.x className="" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

// ---------- Toast ----------
const ToastCtx = createContext<(m: string, err?: boolean) => void>(() => {})
export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ m: string; err: boolean } | null>(null)
  const show = useCallback((m: string, err = false) => {
    setT({ m, err })
    setTimeout(() => setT(null), err ? 4500 : 2500)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && <div className={`toast ${t.err ? 'err' : ''}`} role="status">{t.m}</div>}
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

// ---------- Foto aus Storage ----------
export function Foto({ pfad, alt = '' }: { pfad: string; alt?: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => { fotoUrl(pfad).then(setUrl) }, [pfad])
  if (!url) return <div className="photo-add" />
  return <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={alt} /></a>
}

// ---------- Foto-Auswahl (Kamera) ----------
export function FotoInput({ files, setFiles, max = 3 }: { files: File[]; setFiles: (f: File[]) => void; max?: number }) {
  return (
    <div className="photos">
      {files.map((f, i) => (
        <img key={i} src={URL.createObjectURL(f)} alt="" onClick={() => setFiles(files.filter((_, j) => j !== i))} title="Entfernen" />
      ))}
      {files.length < max && (
        <label className="photo-add" aria-label="Foto aufnehmen">
          <Icon.camera />
          <input type="file" accept="image/*" capture="environment" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) setFiles([...files, f]); e.target.value = '' }} />
        </label>
      )}
    </div>
  )
}
