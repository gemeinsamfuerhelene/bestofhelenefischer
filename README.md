# ✦ Helene Fischer Fanwelt – inoffizielle Fanseite

Statische Website (HTML/CSS/JavaScript) für **GitHub Pages** mit **Supabase** als Datenbank, Login und Bildspeicher.

## Funktionen

| Seite | Inhalt |
|---|---|
| Start | Neueste News, nächste Konzerte, neueste Fan-Erlebnisse |
| News | Beiträge, die du im Admin-Bereich schreibst |
| Konzerte | Kommende und vergangene Termine mit Ticket-Link |
| Fan-Erlebnisse | Fans schreiben Berichte, vergeben 1–5 Sterne und laden bis zu 6 Fotos hoch |
| Charts | Chartplatzierungen mit Suche und Filter (Land, Album/Single) |
| Diskografie | Alle Veröffentlichungen mit Cover, Trackliste und Auszeichnungen |
| Gold & Platin | Datenbank aller Edelmetall-Auszeichnungen mit Statistik |
| Gästebuch | Einträge von angemeldeten Fans |
| Profil | Benutzername, Lieblingssong, eigene Beiträge verwalten |
| Admin | Alles pflegen: News, Konzerte, Diskografie, Charts, Auszeichnungen, Werbung, Moderation |
| Werbung | Klickbare Banner (oben/unten), gekennzeichnet als „Anzeige“, mit Klickzähler |

---

## Einrichtung in 6 Schritten

### 1. Supabase-Projekt anlegen
1. Auf [supabase.com](https://supabase.com) kostenlos registrieren → **New project**.
2. Region in der EU wählen, z. B. **West EU (Ireland)** oder **Central EU (Frankfurt)** (wichtig für die DSGVO).
3. Ein sicheres Datenbank-Passwort vergeben und notieren.

### 2. Datenbank einrichten
1. Im Supabase-Projekt links auf **SQL Editor** → **New query**.
2. Den kompletten Inhalt von `supabase/schema.sql` hineinkopieren → **Run**.
3. Es sollte „Success“ erscheinen. Damit sind alle Tabellen, Sicherheitsregeln und Bild-Speicher angelegt.

### 3. Website mit Supabase verbinden
1. In Supabase: **Project Settings → API** (bzw. **Data API / API Keys**).
2. **Project URL** und den **anon public** Key kopieren.
3. In der Datei `js/config.js` eintragen.

> Der anon-Key darf öffentlich im Code stehen – die Datenbank schützt sich selbst über Row Level Security.
> **Niemals** den `service_role`-Key verwenden!

### 4. Auf GitHub veröffentlichen
1. Auf [github.com](https://github.com) ein neues **öffentliches** Repository anlegen, z. B. `helene-fanwelt`.
2. **Add file → Upload files** → alle Dateien und Ordner aus diesem Paket hineinziehen → **Commit changes**.
3. **Settings → Pages** → *Source:* „Deploy from a branch“, *Branch:* `main`, Ordner `/ (root)` → **Save**.
4. Nach 1–2 Minuten ist die Seite erreichbar unter `https://DEIN-NAME.github.io/helene-fanwelt/`.

### 5. Login-Links einstellen
In Supabase: **Authentication → URL Configuration**
- **Site URL:** `https://DEIN-NAME.github.io/helene-fanwelt/`
- **Redirect URLs:** `https://DEIN-NAME.github.io/helene-fanwelt/**`

Optional unter **Authentication → Emails** die Bestätigungs-Mails auf Deutsch übersetzen.

### 6. Dich selbst zum Admin machen
1. Auf deiner Seite über **Anmelden → Registrieren** ein Konto anlegen und die E-Mail bestätigen.
2. Im Supabase **SQL Editor** ausführen (E-Mail anpassen):
   ```sql
   update public.profiles set is_admin = true
   where id = (select id from auth.users where email = 'deine@email.de');
   ```
3. Seite neu laden – oben im Menü erscheint **Admin**. Dort pflegst du alle Inhalte.

---

## Lokal testen (optional)
Die Seite nutzt JavaScript-Module und muss deshalb über einen kleinen Webserver geöffnet werden (nicht per Doppelklick):
```bash
cd helene-fanwelt
python3 -m http.server 8000
```
Dann `http://localhost:8000` öffnen und `http://localhost:8000/**` zusätzlich bei den Redirect URLs in Supabase eintragen.

## Projektstruktur
```
index.html, news.html, konzerte.html, erlebnisse.html, charts.html,
diskografie.html, auszeichnungen.html, gaestebuch.html,
login.html, profil.html, admin.html, impressum.html, datenschutz.html
css/style.css          – komplettes Design (Farben oben in :root anpassbar)
js/config.js           – DEINE Supabase-Zugangsdaten
js/app.js              – gemeinsame Funktionen, Menü, Werbung
js/pages/*.js          – Logik der einzelnen Seiten
supabase/schema.sql    – Datenbank, Sicherheitsregeln, Bild-Speicher
```

## Sicherheit – wer darf was?
- **Alle Besucher:** alles lesen.
- **Angemeldete Fans:** Erlebnisse + Fotos teilen, ins Gästebuch schreiben, eigene Beiträge löschen, Profil bearbeiten. Fotos landen nur im eigenen Ordner.
- **Admins:** alle Inhalte anlegen/ändern/löschen, Fan-Beiträge ausblenden oder löschen.
- Niemand kann sich selbst zum Admin machen – das geht nur über den SQL-Editor.

---

## Update 2: Mitgliederbereich (nur für angemeldete Fans)

Ohne Anmeldung ist nur noch die **Startseite** (mit Vorstellung, Anmeldung, Impressum und Datenschutz) sichtbar. Alle Inhalte sind ausschließlich für Mitglieder – das wird von der **Datenbank selbst** durchgesetzt, nicht nur von der Website. Fan-Fotos sind privat und nur angemeldet abrufbar.

1. Im Supabase **SQL Editor** den Inhalt von `supabase/update-2-mitgliederbereich.sql` ausführen.
2. In `js/config.js` bei `CONTACT_EMAIL` deine Kontaktadresse eintragen.
3. In `impressum.html` und `datenschutz.html` die gelb markierten Platzhalter ausfüllen.
4. In Supabase unter **Authentication → Sign In / Providers → Email**: Mindestlänge für Passwörter auf **10** setzen und „Confirm email“ eingeschaltet lassen.
5. In Supabase unter **Authentication → URL Configuration** als *Site URL* die Startseite eintragen.

## E-Mail-Versand (wichtig vor dem Start!)

Der eingebaute Supabase-Mailversand schickt Bestätigungs-Mails **nur an Mitglieder deines Supabase-Teams** und nur wenige pro Stunde. Damit sich Fans registrieren können, brauchst du einen eigenen Mail-Dienst („Custom SMTP“). Empfehlung: **Brevo** (Firmensitz Paris, DSGVO-konform, kostenloser Tarif).

1. Am besten zuerst eine **eigene Domain** besorgen (z. B. `helene-fanwelt.de`, ca. 1 € im Monat). Ohne eigene Domain landen Mails oft im Spam. Mit eigener Domain wirkt auch die Absenderadresse seriös, z. B. `no-reply@helene-fanwelt.de`.
2. Bei Brevo registrieren, die Domain unter **Senders, Domains & Dedicated IPs → Domains** hinzufügen und authentifizieren (Brevo zeigt die DNS-Einträge an, die du bei deinem Domain-Anbieter einträgst).
3. In Brevo unter **SMTP & API → SMTP** einen **SMTP-Schlüssel** erzeugen.
4. In Supabase: **Authentication → Emails → SMTP Settings** → „Enable custom SMTP“:
   - Sender email: `no-reply@deine-domain.de` · Sender name: `Helene Fischer Fanwelt`
   - Host: `smtp-relay.brevo.com` · Port: `587`
   - Username: dein Brevo-SMTP-Login · Password: der SMTP-Schlüssel
5. Danach unter **Authentication → Emails → Templates** die deutschen Vorlagen aus `supabase/email-vorlagen.md` eintragen.
6. Mit einer eigenen Test-Adresse registrieren und prüfen, ob die Mail ankommt.

---

## ⚠️ Rechtliches (bitte vor dem Start lesen – keine Rechtsberatung)
- **Impressum & Datenschutz:** Die Seiten `impressum.html` und `datenschutz.html` enthalten Platzhalter (gelb markiert). Bitte mit echten Angaben ausfüllen, am besten über einen Generator (z. B. e-recht24.de). Mit Werbung ist die Seite geschäftsmäßig – dann ist ein Impressum Pflicht.
- **Inoffiziell kennzeichnen:** Der Hinweis „Inoffizielle Fanseite“ steht bereits im Footer. Bitte kein offizielles Logo oder Artwork von Helene Fischer verwenden.
- **Bildrechte:** Nur Fotos/Cover/Banner verwenden, an denen du die Rechte hast oder die du nutzen darfst. Fans bestätigen beim Upload, dass sie ihre Fotos selbst gemacht haben.
- **Werbung:** Banner werden automatisch als „Anzeige“ gekennzeichnet. Wenn du später Google AdSense o. Ä. nutzen willst, brauchst du ein Cookie-Banner (Einwilligung).
- **Moderation:** Fan-Beiträge sind sofort sichtbar. Im Admin-Bereich unter „Fan-Erlebnisse“ und „Gästebuch“ kannst du sie ausblenden oder löschen.
- **Schriftarten:** Es werden bewusst keine Google Fonts geladen (DSGVO).
