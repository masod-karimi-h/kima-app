# KIMA – Testversion 0.1

React + TypeScript + Vite, PWA (installierbar, Update-Hinweis), Backend Supabase `kima-test` (Frankfurt).

## Lokal starten
    npm install
    npm run dev

## Veröffentlichen (kostenlos, Netlify)
    npm run build
Ordner `dist` auf https://app.netlify.com/drop ziehen. `_redirects` ist enthalten (Unterseiten funktionieren).

## Benutzer anlegen
Supabase → Projekt kima-test → Authentication → Users → Add user → Create new user
(E-Mail wie in der Mitarbeiterliste, „Auto Confirm User“ an). Das Profil wird automatisch verknüpft.
Unter Authentication → URL Configuration die Netlify-Adresse als Site URL eintragen (für „Passwort vergessen“).

## Funktionen
- Mitarbeiter: Schicht starten/Pause/Feierabend, Objektkontrolle Schritt für Schritt (OK/Problem/Kritisch, Foto, Kommentar), Mängel bearbeiten, Störungen melden, SOS/Notfall mit GPS, eigene Arbeitszeiten
- Leitung (Admin/Objektleiter): Betriebsübersicht (KPIs), aktive Notfälle, Team live, Urlaub/Krank setzen, Arbeitszeiten aller + CSV-Export, Kontrollhistorie, Berichte freigeben, Bericht als PDF (Drucken)
- Sicherheit: Rechte in der Datenbank (RLS), Audit-Log, Fotos privat im Storage
