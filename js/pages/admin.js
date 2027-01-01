import { supabase, initLayout, getProfile, esc, fmtDate, uploadImage, msgHtml, deleteBerichtBilder, heuteISO } from '../app.js';
import { ABSCHNITTE, EINVERSTAENDNIS, BILDNACHWEIS } from '../fragen.js';

await initLayout({ requireLogin: true });

const root = document.getElementById('admin');
const jahr = d => d ? new Date(d).getFullYear() : '';
const kurz = (t, n = 120) => esc(t && t.length > n ? t.slice(0, n) + '…' : t);

// ---------------------------------------------------------------------
//  Welche Tabellen gibt es, welche Felder haben sie?
//  t: text (Standard) | textarea | date | number | url | checkbox | select | ref | image
// ---------------------------------------------------------------------
const TABLES = {
  statistik: { label: 'Statistik', custom: true, zeigen: body => statistikZeigen(body) },
  meldungen: { label: 'Chat-Meldungen', custom: true, zeigen: body => meldungenZeigen(body) },
  freunde: { label: '💌 Freunde-Einladungen', custom: true, zeigen: body => freundeZeigen(body) },
  fleetopia: { label: '⚓ Themenwelt', custom: true, zeigen: body => import('../admin-fleetopia.js').then(m => m.zeigen(body)) },
  fleetopia_schiffe: {
    label: 'Fleetopia-Schiffe', order: 'reihenfolge',
    fields: [
      { n: 'name', l: 'Schiff', req: 1, hint: 'z. B. „Mein Schiff 3“ – genau so schreiben, damit die Route auf der Karte passt' },
      { n: 'reise_titel', l: 'Name der Reise', hint: 'laut Mein Schiff, ohne „Fleetopia:“' },
      { n: 'start_datum', l: 'Reisebeginn', t: 'date', req: 1 },
      { n: 'end_datum', l: 'Reiseende', t: 'date', req: 1 },
      { n: 'naechte', l: 'Nächte', t: 'number' },
      { n: 'start_hafen', l: 'Starthafen', req: 1 },
      { n: 'end_hafen', l: 'Zielhafen', req: 1 },
      { n: 'haefen', l: 'Angefahrene Häfen', hint: 'in Reihenfolge, durch Komma getrennt, z. B. „Cádiz, Lissabon, Gibraltar, Málaga“' },
      { n: 'besonderheit', l: 'Besonderheit', hint: 'eine Zeile, z. B. „Helenes Patenschiff“' },
      { n: 'reise_url', l: 'Offizielle Reiseseite', t: 'url', hint: 'nur zur Info – Buchungslinks laufen über die Affiliate-Verwaltung' },
      { n: 'farbe', l: 'Farbe auf der Karte', t: 'select', opts: ['Gold', 'Rosé', 'Himmelblau'], werte: ['gold', 'rose', 'blau'], def: 'Gold' },
      { n: 'reihenfolge', l: 'Reihenfolge', t: 'number', def: '0' },
      { n: 'quelle', l: 'Quelle', hint: 'z. B. „meinschiff.com“' },
      { n: 'geprueft_am', l: 'Geprüft am', t: 'date' },
    ],
    row: r => `<strong>${esc(r.name)}</strong> <span class="meta">${esc(r.start_datum || '')} – ${esc(r.end_datum || '')} · ${esc(r.start_hafen || '')} → ${esc(r.end_hafen || '')}</span>`,
  },
  fleetopia_faq: {
    label: 'Fleetopia-FAQ', order: 'reihenfolge',
    fields: [
      { n: 'frage', l: 'Frage', req: 1 },
      { n: 'antwort', l: 'Antwort', t: 'textarea', req: 1 },
      { n: 'reihenfolge', l: 'Reihenfolge', t: 'number', def: '0' },
    ],
    row: r => `<strong>${esc(r.frage)}</strong>`,
  },
  affiliate: { label: '🛒 Affiliate-Links', custom: true, zeigen: body => import('../admin-affiliate.js').then(m => m.zeigen(body)) },
  songcontest: { label: '🎤 Song Contest', custom: true, zeigen: body => import('../admin-songcontest.js').then(m => m.zeigen(body)) },
  verlosung: { label: '🎁 Verlosung', custom: true, zeigen: body => verlosungZeigen(body) },
  geburtstage: { label: '🎂 Geburtstage', custom: true, zeigen: body => geburtstageZeigen(body) },
  fantickets: { label: '🎟️ Fantickets', custom: true, zeigen: body => import('../admin-fantickets.js').then(m => m.zeigen(body)) },
  raetseln: { label: '🧩 WIR RÄTSELN', custom: true, zeigen: body => import('../admin-raetseln.js').then(m => m.zeigen(body)) },
  votingsextern: { label: '🗳️ Für Helene abstimmen', custom: true, zeigen: body => import('../admin-votings-extern.js').then(m => m.zeigen(body)) },
  postfach: { label: '✉️ Postfach-Meldungen', custom: true, zeigen: body => import('../admin-postfach.js').then(m => m.zeigen(body)) },
  fanweltpass: { label: '❄️ Fanwelt-Pass', custom: true, zeigen: body => import('../admin-pass.js').then(m => m.zeigen(body)) },
  sammelkarten: {
    label: 'Sammelkarten', order: 'reihenfolge', desc: false,
    keinLoeschen: 'Sammelkarten werden nie gelöscht – die Fans behalten ihre Karten und ihren Sternenstaub. Zum Ausblenden „Aktiv“ abwählen.',
    fields: [
      { n: 'titel', l: 'Titel', req: 1, hint: 'z. B. ein Songtitel' },
      { n: 'untertitel', l: 'Emotionaler Untertitel', hint: 'z. B. Dein erster Schritt in die Fanwelt' },
      { n: 'beschreibung', l: 'Beschreibung / Freischaltbedingung für Fans', t: 'textarea' },
      { n: 'kategorie_id', l: 'Kategorie', t: 'kategorie', req: 1 },
      { n: 'edition_id', l: 'Edition', t: 'edition', hint: 'leer = Grund-Edition' },
      { n: 'bedingung', l: 'Wird freigeschaltet durch', t: 'select', req: 1, def: 'Manuell durch den Admin',
        opts: ['Registrierung', 'Tage Mitglied', 'Fanpass-Nummer bis …', 'Besuchstage (je Tag 1)', 'Besuchstage in Folge', 'Besuch im Aktionszeitraum',
               'Vollständige Top-Listen', 'Fan-Votings', 'Konzerterlebnisse (max. 2 je Tour)', 'Verschiedene Tourneen', 'Chat-Nachrichten', 'Gästebuch-Einträge',
               'Profil vollständig', 'Manuell durch den Admin',
               'Album: vollständige Top-Liste', 'Album: Top-Liste geteilt', 'Album: Lieblingssong im Profil', 'Album: Fan-Voting', 'Tournee: Konzerterlebnis', 'Quiz (kommt mit Etappe 3)', 'Edition komplett (goldene Karte)',
               'Bereiche entdeckt', 'News gelesen', 'Hinter-den-Zeilen-Beiträge gelesen', 'Steckbriefe angeschaut', 'Fanpass gespeichert', 'Besuch nachts (0–4 Uhr)', 'Besuch früh (5–7 Uhr)', 'Wochenende (Sa + So)', 'Tage mit Chat-Nachrichten', 'Steckbrief komplett', 'Lieblingssongs gewählt', 'Hall of Fame: Monatsplatz bis …',
               'Eingeladene Fans (aktiv)', 'Über Einladung registriert', 'Geburtstag (Besuch am Ehrentag)', 'Karten gesammelt', 'Punkte gesamt', '@-Erwähnungen im Chat', 'Geburtstagsgruß im Chat',
               'Song Contest: Region gewählt', 'Song Contest: Stimmzettel', 'Song Contest: Vorrunden', 'Song Contest: Halbfinale', 'Song Contest: Finale', 'Song Contest: alle Runden', 'Song Contest: 12 Punkte an Sieger',
               'Chat im Zeitfenster (Text: HH:MM-HH:MM, Tage = Aktionszeitraum)', 'Besuchstage im Aktionszeitraum'],
        werte: ['registriert', 'mitglied_tage', 'fanpass_nummer', 'besuchstage', 'besuch_serie', 'besuch_im_zeitraum', 'toplisten', 'voting',
                'erlebnisse', 'touren', 'chat', 'gaestebuch', 'profil', 'manuell',
                'topliste_album', 'topliste_geteilt_album', 'lieblingssong_album', 'voting_album', 'tour', 'quiz', 'edition_komplett',
                'seiten', 'news', 'artikel', 'steckbriefe', 'fanpass', 'nachteule', 'fruehaufsteher', 'wochenende', 'chattage', 'steckbrief_komplett', 'lieblingssongs', 'hof_platz',
                'eingeladen', 'eingeladen_worden', 'geburtstag', 'karten', 'punkte_gesamt', 'erwaehnungen', 'geburtstagsgruss',
                'hfsc_region', 'hfsc_stimmen', 'hfsc_vorrunden', 'hfsc_halbfinale', 'hfsc_finale', 'hfsc_alle', 'hfsc_douze',
                'chat_zeitfenster', 'besuche_im_zeitraum'] },
      { n: 'bedingung_text', l: 'Album / Tournee', hint: 'nur bei Album- und Tour-Bedingungen: genauer Albumtitel, z. B. Farbenspiel' },
      { n: 'bedingung_wert', l: 'Benötigte Anzahl', t: 'number', req: 1, def: 1, hint: 'z. B. 30 Tage, 3 Top-Listen; bei Fanpass: höchste Nummer' },
      { n: 'punkte', l: 'Punkte', t: 'number', req: 1, def: 10 },
      { n: 'seltenheit', l: 'Seltenheit', t: 'select', req: 1, def: 'Gewöhnlich', opts: ['Gewöhnlich', 'Selten', 'Episch', 'Legendär'] },
      { n: 'bild_url', l: 'Kartengrafik', t: 'image', hint: 'leer = Platzhalter im Fanwelt-Stil; am besten Hochformat 5:7' },
      { n: 'gueltig_von', l: 'Aktion von', t: 'date', hint: 'nur für zeitlich begrenzte Karten' },
      { n: 'gueltig_bis', l: 'Aktion bis', t: 'date' },
      { n: 'reihenfolge', l: 'Reihenfolge', t: 'number', def: 100, hint: 'kleinere Zahl = weiter vorne' },
      { n: 'aktiv', l: 'Aktiv (kann gesammelt werden)', t: 'checkbox', def: true },
    ],
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${esc(r.seltenheit)} · ${r.punkte} Punkte · ${esc(BEDINGUNG[r.bedingung] || r.bedingung)}${r.bedingung_text ? ' „' + esc(r.bedingung_text) + '“' : ''}${r.bedingung_wert > 1 || r.bedingung === 'fanpass_nummer' ? ' ' + r.bedingung_wert : ''}${r.gueltig_von || r.gueltig_bis ? ` · Aktion ${r.gueltig_von ? fmtDate(r.gueltig_von) : ''} – ${r.gueltig_bis ? fmtDate(r.gueltig_bis) : ''}` : ''}${r.aktiv ? '' : ' · <span class="badge-off">inaktiv</span>'}</span>${r.untertitel ? `<p>${esc(r.untertitel)}</p>` : ''}`,
  },
  sammel_kategorien: {
    label: 'Karten-Kategorien', order: 'reihenfolge', desc: false,
    fields: [
      { n: 'name', l: 'Name', req: 1 },
      { n: 'icon', l: 'Symbol (Emoji)', hint: 'z. B. 🎵 – erscheint auf Platzhalter-Karten' },
      { n: 'farbe', l: 'Kartenfarbe', t: 'color', def: '#b8121c', hint: 'Hintergrund aller Karten dieser Kategorie' },
      { n: 'reihenfolge', l: 'Reihenfolge', t: 'number', def: 100 },
      { n: 'aktiv', l: 'Aktiv', t: 'checkbox', def: true },
    ],
    row: r => `<span class="sk-farbpunkt" style="background:${/^#[0-9a-f]{6}$/i.test(r.farbe || '') ? r.farbe : '#b8121c'}"></span><strong>${esc(r.icon || '')} ${esc(r.name)}</strong> <span class="meta">Position ${r.reihenfolge}${r.aktiv ? '' : ' · <span class="badge-off">inaktiv</span>'}</span>`,
  },
  sammel_editionen: {
    label: 'Karten-Editionen', order: 'reihenfolge', desc: false,
    fields: [
      { n: 'name', l: 'Name', req: 1, hint: 'z. B. Rausch oder 360° Tour' },
      { n: 'kurz', l: 'Kurzname auf der Karte', hint: 'z. B. RAUSCH – höchstens 24 Zeichen' },
      { n: 'album', l: 'Album (genauer Titel aus der Diskografie)' },
      { n: 'farbe', l: 'Farbe der Edition', t: 'color', def: '#b8121c' },
      { n: 'reihenfolge', l: 'Reihenfolge', t: 'number', def: 100 },
      { n: 'aktiv', l: 'Aktiv (für Fans sichtbar)', t: 'checkbox', def: true },
    ],
    row: r => `<span class="sk-farbpunkt" style="background:${/^#[0-9a-f]{6}$/i.test(r.farbe || '') ? r.farbe : '#b8121c'}"></span><strong>${esc(r.name)}</strong> <span class="meta">${esc(r.kurz || '')}${r.aktiv ? '' : ' · <span class="badge-off">inaktiv</span>'}</span>`,
  },
  sammel_verwaltung: { label: 'Karten vergeben', custom: true, zeigen: body => sammelVerwaltung(body) },
  news: {
    label: 'News', order: 'created_at', desc: true,
    fields: [
      { n: 'titel', l: 'Titel', req: 1 },
      { n: 'inhalt', l: 'Text', t: 'textarea', req: 1 },
      { n: 'bild_url', l: 'Bild', t: 'image' },
      { n: 'knopf1_text', l: 'Knopf 1 – Beschriftung', hint: 'z. B. Jetzt streamen (leer = kein Knopf)' },
      { n: 'knopf1_url', l: 'Knopf 1 – Link', hint: 'z. B. https://… oder chat.html' },
      { n: 'knopf2_text', l: 'Knopf 2 – Beschriftung', hint: 'z. B. Jetzt kaufen' },
      { n: 'knopf2_url', l: 'Knopf 2 – Link' },
      { n: 'youtube_urls', l: '📺 YouTube-Videos (offiziell)', t: 'textarea', hint: 'Ein YouTube-Link pro Zeile, z. B. https://www.youtube.com/watch?v=… – erscheinen in der News als Player, der erst nach Klick lädt. Nur offizielle Videos!' },
      { n: 'veroeffentlicht', l: 'Veröffentlicht', t: 'checkbox', def: true },
    ],
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${fmtDate(r.created_at)}${r.veroeffentlicht ? '' : ' · <span class="badge-off">Entwurf</span>'}</span>`,
  },
  video_kachel: {
    label: '📺 YouTube-Kachel', order: 'id', desc: false, nurBearbeiten: true, keinLoeschen: 'Die Kachel kann nicht gelöscht werden – zum Ausblenden „Auf der Startseite zeigen“ abwählen.',
    fields: [
      { n: 'aktiv', l: 'Auf der Startseite zeigen', t: 'checkbox' },
      { n: 'titel', l: 'Überschrift', req: 1 },
      { n: 'text', l: 'Kurzer Text', t: 'textarea' },
      { n: 'video_urls', l: 'Playlist-Link ODER einzelne Videos (ein YouTube-Link pro Zeile, max. 3)', t: 'textarea', hint: 'Ein Playlist-Link (…playlist?list=PL…) zeigt die ganze Playlist zum Durchklicken. Hat Vorrang vor der Kanal-ID. Nur offizielle Videos!' },
      { n: 'kanal_id', l: 'Kanal-ID (beginnt mit UC …)', hint: 'Dann zeigt die Kachel automatisch die neuesten Uploads. Auf YouTube: Kanal öffnen → „Mehr“ → „Kanal teilen“ → „Kanal-ID kopieren“.' },
      { n: 'kanal_url', l: 'Link zum Kanal (für den Knopf)', hint: 'z. B. https://www.youtube.com/@…' },
      { n: 'bis', l: 'Sichtbar bis (optional)', t: 'date' },
    ],
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${r.aktiv ? '✓ sichtbar' : '⏸ aus'}${r.bis ? ' · bis ' + esc(r.bis) : ''}</span>`,
  },
  konzerte: {
    label: 'Live-Termine', order: 'datum', desc: true,
    fields: [
      { n: 'datum', l: 'Datum', t: 'date', req: 1 },
      { n: 'uhrzeit', l: 'Uhrzeit', hint: 'z. B. 20:00' },
      { n: 'stadt', l: 'Stadt', req: 1 },
      { n: 'location', l: 'Location / Halle' },
      { n: 'land', l: 'Land', def: 'Deutschland' },
      { n: 'tour', l: 'Tour / Anlass', hint: 'z. B. 360° Stadion Tour, Festival, Gala' },
      { n: 'ticket_url', l: 'Ticket-Link', t: 'url' },
      { n: 'hinweis', l: 'Hinweis', t: 'textarea' },
    ],
    row: r => `<span class="art-badge live">LIVE</span> <strong>${fmtDate(r.datum)} – ${esc(r.stadt)}</strong> <span class="meta">${esc(r.location || '')} ${esc(r.tour || '')}</span>`,
  },
  tv_termine: {
    label: 'TV-Termine', order: 'datum', desc: true,
    fields: [
      { n: 'datum', l: 'Datum', t: 'date', req: 1 },
      { n: 'uhrzeit', l: 'Uhrzeit', hint: 'z. B. 20:15' },
      { n: 'sender', l: 'Sender', req: 1, hint: 'z. B. ZDF, ARD, ORF 2, SRF 1' },
      { n: 'sendung', l: 'Show / Sendung', req: 1, hint: 'z. B. Die Helene Fischer Show' },
      { n: 'art', l: 'Art (freiwillig)', t: 'select', opts: ['Auftritt', 'Eigene Show', 'Interview', 'Dokumentation', 'Wiederholung', 'Sonstiges'] },
      { n: 'hinweis', l: 'Hinweis (freiwillig)', t: 'textarea' },
      { n: 'mediathek_url', l: 'Mediathek-Link (freiwillig)', t: 'url' },
    ],
    row: r => `<span class="art-badge tv">TV</span> <strong>${fmtDate(r.datum)}${r.uhrzeit ? ', ' + esc(r.uhrzeit) + ' Uhr' : ''} – ${esc(r.sendung)}</strong> <span class="meta">${esc(r.sender)}${r.art ? ' · ' + esc(r.art) : ''}</span>`,
  },
  releases: {
    label: 'Diskografie', order: 'erscheinungsdatum', desc: true,
    fields: [
      { n: 'titel', l: 'Titel', req: 1 },
      { n: 'typ', l: 'Kategorie', t: 'select', req: 1, opts: ['Standard-Album', 'Live-Album', 'Kompilation', 'Besondere Ausgabe', 'Singleauskopplung', 'DVD & Blu-ray'], werte: ['Standard-Album', 'Live-Album', 'Kompilation', 'Besondere Ausgabe', 'Single/Maxi-CD', 'DVD & Blu-ray'] },
      { n: 'erscheinungsdatum', l: 'Erscheinungsdatum', t: 'date' },
      { n: 'label', l: 'Plattenlabel' },
      { n: 'cover_url', l: 'Cover', t: 'image', hint: 'quadratisch, z. B. 1000 × 1000 Pixel' },
      { n: 'kauf_url', l: 'Link „CD / Vinyl kaufen“', t: 'url', hint: 'z. B. Albumseite im offiziellen Shop' },
      { n: 'stream_url', l: 'Link „Jetzt streamen“', t: 'url', hint: 'z. B. Spotify oder ein Link, der alle Dienste anbietet' },
      { n: 'spotify_url', l: 'Spotify-Album-Link (für „Reinhören“ beim Song Contest)', t: 'url', hint: 'In Spotify beim Album: ⋯ → Teilen → Albumlink kopieren, z. B. https://open.spotify.com/album/…' },
      { n: 'beschreibung', l: 'Beschreibung', t: 'textarea' },
      { n: 'trackliste', l: 'Titelliste', t: 'textarea', hint: 'ein Titel pro Zeile, z. B. „Atemlos durch die Nacht (3:39)“' },
      { n: 'mitwirkende', l: 'Mitwirkende', t: 'textarea', hint: 'eine Person pro Zeile: Name – Rolle, z. B. „Jean Frankfurter – Produktion“' },
      { n: 'credits', l: '© Credits', t: 'textarea', hint: 'z. B. „℗ 2013 Polydor, a division of Universal Music GmbH“' },
    ],
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${esc(r.typ)} · ${jahr(r.erscheinungsdatum)}</span>`,
  },
  chartplatzierungen: {
    label: 'Charts', order: 'datum', desc: true,
    fields: [
      { n: 'datum', l: 'Chartwoche', t: 'date', req: 1, hint: 'der Freitag, an dem die Charts veröffentlicht wurden' },
      { n: 'land', l: 'Land', t: 'select', req: 1, opts: ["Deutschland", "Österreich", "Schweiz", "Niederlande", "Belgien (Flandern)", "Belgien (Wallonie)", "Luxemburg", "Dänemark", "Schweden", "Norwegen", "Polen", "Tschechien", "Ungarn", "Italien", "Frankreich", "Großbritannien", "Europa / weitere"], werte: ["DE", "AT", "CH", "NL", "BE-VL", "BE-WA", "LU", "DK", "SE", "NO", "PL", "CZ", "HU", "IT", "FR", "UK", "EU"], def: 'Deutschland' },
      { n: 'chart', l: 'Chart', def: 'Offizielle Deutsche Charts', hint: 'Name der Charts, z. B. „Ö3 Austria Top 40“, „Dutch Charts“, „Ultratop Flandern“ – wird über der Tabelle angezeigt' },
      { n: 'typ', l: 'Album oder Single', t: 'select', req: 1, opts: ['Album', 'Single'], def: 'Album' },
      { n: 'release_id', l: 'Veröffentlichung', t: 'ref', hint: 'optional – verknüpft mit der Diskografie' },
      { n: 'titel', l: 'Titel', req: 1, hint: 'immer gleich schreiben, damit der Verlauf zusammenpasst' },
      { n: 'cover_url', l: 'Cover', t: 'image', hint: 'optional – ohne eigenes Cover wird das Cover aus der Diskografie genommen' },
      { n: 'position', l: 'Aktuelle Platzierung', t: 'number', req: 1 },
      { n: 'vorwoche', l: 'Vorwoche', t: 'number', hint: 'leer lassen bei Neu- oder Wiedereinstieg' },
      { n: 'peak', l: 'Höchstplatzierung (Peak)', t: 'number' },
      { n: 'wochen', l: 'Chartwochen (insgesamt)', t: 'number' },
      { n: 'bewegung', l: 'Chartbewegung', t: 'select', opts: ['Aufgestiegen', 'Abgestiegen', 'Unverändert', 'Neueinstieg', 'Wiedereinstieg'] },
      { n: 'quelle_url', l: 'Link zur offiziellen Chartseite', t: 'url', hint: 'optional, z. B. die Seite des Albums auf offiziellecharts.de' },
      { n: 'hinweis', l: 'Hinweis', hint: 'optional, z. B. „erstes Nummer-1-Album seit Rausch“' },
      { n: 'entwurf', l: 'Entwurf – noch nicht auf der Seite zeigen', t: 'checkbox' },
    ],
    row: r => `${r.entwurf ? '<span class="badge-off">Entwurf</span> ' : ''}<strong>#${r.position} – ${esc(r.titel)}</strong> <span class="meta">${esc(r.typ)} · ${esc(r.land)}${r.bewegung ? ' · ' + esc(r.bewegung) : ''}${r.vorwoche ? ' · VW ' + r.vorwoche : ''}${r.peak ? ' · Peak ' + r.peak : ''}${r.wochen ? ' · ' + r.wochen + ' Wo.' : ''}</span>`,
    gruppe: r => r.datum,   // im Adminbereich nach Chartwoche gruppiert
  },
  musikpreise: {
    label: 'Musikpreise', order: 'jahr', desc: true,
    fields: [
      { n: 'jahr', l: 'Jahr', t: 'number', req: 1 },
      { n: 'preis', l: 'Preis', req: 1, hint: 'z. B. Echo, Goldene Henne, Bambi – gleiche Schreibweise = gleiche Gruppe' },
      { n: 'kategorie', l: 'Kategorie', hint: 'z. B. Album des Jahres' },
      { n: 'werk', l: 'Für (Album, Song, Show)', hint: 'ohne Anführungszeichen' },
      { n: 'hinweis', l: 'Hinweis', hint: 'z. B. mit Florian Silbereisen' },
      { n: 'quelle_url', l: 'Quelle (Link)', hint: 'https://…' },
    ],
    row: r => `<strong>${r.jahr} – ${esc(r.preis)}</strong> <span class="meta">${esc([r.kategorie, r.werk].filter(Boolean).join(' · '))}</span>`,
  },
  auszeichnungen: {
    // Aufbau wie die Tabelle auf der Seite: Titel · Jahr · Format · Auszeichnung · Firma · Label · Quelle
    label: 'Gold & Platin', order: 'jahr', desc: true, select: '*, releases(titel)',
    fields: [
      { n: 'land', l: 'Land', t: 'select', req: 1, def: 'Deutschland', opts: ['Deutschland', 'Österreich', 'Schweiz'], werte: ['DE', 'AT', 'CH'] },
      { n: 'release_id', l: 'Titel aus der Diskografie', t: 'ref', hint: 'oder im nächsten Feld einen freien Titel eintragen' },
      { n: 'titel', l: 'Titel (frei)', hint: 'nur, wenn das Produkt nicht in der Diskografie steht' },
      { n: 'jahr', l: 'Jahr', t: 'number', req: 1, hint: 'Jahr der Auszeichnung, z. B. 2023' },
      { n: 'format', l: 'Format', t: 'select', req: 1, opts: ['Album', 'Single', 'Musik-Video (DVD/Blu-ray)', 'Sonstiges'] },
      { n: 'stufe', l: 'Auszeichnung', t: 'select', req: 1, opts: ['Gold', 'Platin', 'Diamant'] },
      { n: 'anzahl', l: 'Anzahl', t: 'number', def: 1, hint: 'z. B. 13 für 13× Platin' },
      { n: 'firma', l: 'Firma', hint: 'z. B. Universal Music' },
      { n: 'label', l: 'Label', hint: 'z. B. Polydor' },
      { n: 'quelle_url', l: 'Quelle', t: 'url', hint: 'Link zum Eintrag in der offiziellen Datenbank (BVMI bzw. IFPI)' },
    ],
    row: r => `<strong>${esc(r.titel || r.releases?.titel || '?')}</strong> <span class="meta">${esc(r.land || 'DE')} · ${r.jahr || ''} · ${esc(r.format || '')} · ${r.anzahl > 1 ? r.anzahl + '× ' : ''}${esc(r.stufe)}${r.firma ? ' · ' + esc(r.firma) : ''}${r.label ? ' · ' + esc(r.label) : ''}</span>`,
  },
  autoren: {
    label: 'Hinter den Zeilen', order: 'created_at', desc: true,
    fields: [
      { n: 'name', l: 'Name', req: 1 },
      { n: 'rolle', l: 'Rolle', hint: 'z. B. Songwriterin, Komponist' },
      { n: 'songs', l: 'Song(s) für Helene', hint: 'z. B. „Berühr mich“, „Warum“' },
      { n: 'bild_url', l: 'Foto', t: 'image', hint: 'am besten Hochformat; nur mit Einverständnis & Bildnachweis' },
      { n: 'bildnachweis', l: 'Bildnachweis', hint: 'z. B. Foto: © Max Mustermann' },
      { n: 'einleitung', l: 'Einleitung', t: 'textarea', hint: 'ein paar Sätze von dir über die Person' },
      { n: 'interview', l: 'Interview', t: 'textarea', hint: 'Fragen mit „## “ am Zeilenanfang, darunter die Antwort. Tipp: Im Reiter „Fragebogen-Links“ auf „Als Beitrag übernehmen“ klicken.' },
      { n: 'links', l: 'Links', t: 'textarea', hint: 'einer pro Zeile, z. B. https://instagram.com/… (nur mit Einverständnis)' },
      { n: 'veroeffentlicht', l: 'Veröffentlicht (für Mitglieder sichtbar)', t: 'checkbox', def: false },
    ],
    row: r => `<strong>${esc(r.name)}</strong> <span class="meta">${esc(r.songs || '')}</span> ${r.veroeffentlicht ? '' : '<span class="badge-off">Entwurf</span>'}`,
  },
  song_autoren: {
    label: 'Song-Autoren', order: 'autor', desc: false,
    fields: [
      { n: 'autor', l: 'Songwriter/in', req: 1, hint: 'eine Person pro Eintrag – Co-Autoren bekommen jeweils einen eigenen Eintrag mit denselben Songs' },
      { n: 'instagram', l: 'Instagram', hint: 'z. B. @name – nur öffentliche Profile' },
      { n: 'songs', l: 'Songs', t: 'textarea', req: 1, hint: 'ein Song pro Zeile, genau wie in der Titelliste – auf den Top-Listen erscheinen beim Platz-1-Song alle eingetragenen Songwriter' },
    ],
    row: r => `<strong>${esc(r.autor)}</strong> ${r.instagram ? `<span class="meta">${esc(r.instagram)}</span>` : ''} <span class="meta">· ${String(r.songs || '').split('\n').filter(s => s.trim()).length} Songs</span>`,
  },
  einladungen: { label: '✒️ Autoren-Zugänge', custom: true, zeigen: body => einladungenZeigen(body) },
  weihnachtskugeln: { label: 'Weihnachtskugeln', custom: true, zeigen: body => weihnachtenZeigen(body) },
  voting: { label: 'Voting', custom: true, zeigen: body => votingZeigen(body) },
  sicherung: { label: 'Datensicherung', custom: true, zeigen: body => sicherungZeigen(body) },
  werbung: {
    label: 'Werbung', order: 'created_at', desc: true,
    fields: [
      { n: 'titel', l: 'Titel / Alternativtext', req: 1 },
      { n: 'bild_url', l: 'Banner-Bild', t: 'image', hint: 'ohne Bild wird der Titel als Text-Anzeige gezeigt' },
      { n: 'ziel_url', l: 'Ziel-Link', t: 'url', req: 1 },
      { n: 'platz', l: 'Platzierung', t: 'select', req: 1, opts: ['oben', 'unten'] },
      { n: 'aktiv', l: 'Aktiv', t: 'checkbox', def: true },
    ],
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${esc(r.platz)} · ${r.aktiv ? 'aktiv' : '<span class="badge-off">inaktiv</span>'} · ${r.klicks} Klicks</span>`,
  },
  sperrwoerter: {
    label: 'Sperrwörter', order: 'created_at', desc: true,
    fields: [
      { n: 'wort', l: 'Gesperrtes Wort oder Ausdruck', req: 1, hint: 'Groß-/Kleinschreibung egal; gilt für Chat, Gästebuch, Fan-Erlebnisse und Profile' },
      { n: 'nur_ganzes_wort', l: 'Nur als ganzes Wort sperren (empfohlen – sonst auch innerhalb anderer Wörter)', t: 'checkbox', def: true },
    ],
    row: r => `<strong>${esc(r.wort)}</strong> <span class="meta">${r.nur_ganzes_wort ? 'ganzes Wort' : 'auch als Wortteil'}</span>`,
  },
  konzert_berichte: {
    label: 'Fan-Erlebnisse', order: 'created_at', desc: true, moderate: 'freigegeben', select: '*, profiles(username)',
    row: r => `<strong>${esc(r.titel)}</strong> <span class="meta">${r.konzert_stadt ? esc(r.konzert_stadt) + ', ' + fmtDate(r.konzert_datum) + ' · ' : ''}von ${esc(r.profiles?.username || '?')} · ${fmtDate(r.created_at)}${r.freigegeben ? '' : ' · <span class="badge-off">ausgeblendet</span>'}</span><p>${kurz(r.text)}</p>`,
  },
  gaestebuch: {
    label: 'Gästebuch', order: 'created_at', desc: true, moderate: 'sichtbar', select: '*, profiles(username)',
    row: r => `<strong>${esc(r.profiles?.username || '?')}</strong> <span class="meta">${fmtDate(r.created_at)}${r.sichtbar ? '' : ' · <span class="badge-off">ausgeblendet</span>'}</span><p>${kurz(r.nachricht)}</p>`,
  },
};

// ---------------------------------------------------------------------
let releaseOptions = null;
async function getReleaseOptions() {
  if (!releaseOptions) {
    const { data } = await supabase.from('releases').select('id,titel,erscheinungsdatum').order('erscheinungsdatum', { ascending: false });
    releaseOptions = data || [];
  }
  return releaseOptions;
}

let kategorieOptions = null, editionOptions = null;
async function getKategorieOptions() {
  if (!kategorieOptions) kategorieOptions = (await supabase.from('sammel_kategorien').select('id,name,icon').order('reihenfolge')).data || [];
  return kategorieOptions;
}

async function feldHtml(f) {
  const id = 'f_' + f.n, req = f.req ? 'required' : '';
  const label = `<label for="${id}">${esc(f.l)}${f.req ? ' *' : ''}${f.hint ? ` <small>(${esc(f.hint)})</small>` : ''}</label>`;
  switch (f.t) {
    case 'checkbox':
      return `<label class="check"><input type="checkbox" id="${id}" name="${f.n}"${f.def ? ' checked' : ''}> ${esc(f.l)}</label>`;
    case 'textarea':
      return `<div class="field">${label}<textarea id="${id}" name="${f.n}" rows="5" ${req}></textarea></div>`;
    case 'select':
      return `<div class="field">${label}<select id="${id}" name="${f.n}" ${req}><option value="">– bitte wählen –</option>${f.opts.map((o, i) => `<option${f.werte ? ` value="${esc(f.werte[i])}"` : ''}${o === f.def ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
    case 'ref': {
      const opts = await getReleaseOptions();
      return `<div class="field">${label}<select id="${id}" name="${f.n}" ${req}><option value="">– keine –</option>${opts.map(o => `<option value="${o.id}">${esc(o.titel)}${o.erscheinungsdatum ? ` (${jahr(o.erscheinungsdatum)})` : ''}</option>`).join('')}</select></div>`;
    }
    case 'kategorie': {
      const opts = await getKategorieOptions();
      return `<div class="field">${label}<select id="${id}" name="${f.n}" ${req}><option value="">– bitte wählen –</option>${opts.map(o => `<option value="${o.id}">${esc((o.icon ? o.icon + ' ' : '') + o.name)}</option>`).join('')}</select></div>`;
    }
    case 'edition': {
      if (!editionOptions) editionOptions = (await supabase.from('sammel_editionen').select('id,name').order('reihenfolge')).data || [];
      return `<div class="field">${label}<select id="${id}" name="${f.n}"><option value="">– Grund-Edition –</option>${editionOptions.map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select></div>`;
    }
    case 'image':
      return `<div class="field">${label}<div class="image-field">
        <input id="${id}" type="url" name="${f.n}" placeholder="https://… oder unten eine Datei hochladen">
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" data-upload="${f.n}" aria-label="Bild hochladen"></div></div>`;
    default:
      return `<div class="field">${label}<input id="${id}" name="${f.n}" type="${f.t || 'text'}" ${f.t === 'number' ? 'step="1"' : ''} value="${esc(f.def ?? '')}" ${req}></div>`;
  }
}

function sammeln(form, cfg) {
  const o = {};
  for (const f of cfg.fields) {
    const el = form.elements[f.n];
    if (f.t === 'checkbox') { o[f.n] = el.checked; continue; }
    const v = el.value.trim();
    o[f.n] = v === '' ? null : (f.t === 'number' || f.t === 'ref' || f.t === 'kategorie' || f.t === 'edition') ? Number(v) : v;
  }
  return o;
}

function fuellen(form, cfg, r) {
  for (const f of cfg.fields) {
    const el = form.elements[f.n];
    if (f.t === 'checkbox') el.checked = !!r[f.n];
    else el.value = r[f.n] ?? '';
  }
}

const GRUPPEN = [
  { id: 'uebersicht', label: '📊 Übersicht', tabs: ['statistik', 'meldungen', 'postfach'] },
  { id: 'aktionen', label: '🎉 Aktionen', tabs: ['songcontest', 'raetseln', 'fanweltpass', 'fantickets', 'verlosung', 'voting', 'votingsextern', 'weihnachtskugeln', 'geburtstage', 'freunde'] },
  { id: 'inhalte', label: '📰 Inhalte', tabs: ['news', 'video_kachel', 'konzerte', 'tv_termine', 'konzert_berichte', 'gaestebuch'] },
  { id: 'musik', label: '💿 Musik', tabs: ['releases', 'chartplatzierungen', 'musikpreise', 'auszeichnungen', 'affiliate'] },
  { id: 'zeilen', label: '✒️ Hinter den Zeilen', tabs: ['autoren', 'song_autoren', 'einladungen'] },
  { id: 'fleetopia', label: '⚓ Fleetopia', tabs: ['fleetopia', 'fleetopia_schiffe', 'fleetopia_faq'] },
  { id: 'sammelalbum', label: '🃏 Sammelalbum', tabs: ['sammelkarten', 'sammel_kategorien', 'sammel_editionen', 'sammel_verwaltung'] },
  { id: 'einstellungen', label: '⚙️ Einstellungen', tabs: ['werbung', 'sperrwoerter', 'sicherung'] },
];
function gruppeZeigen(key) {
  const g = GRUPPEN.find(x => x.tabs.includes(key)) || GRUPPEN[0];
  root.querySelectorAll('.admin-gruppe').forEach(b => b.classList.toggle('active', b.dataset.gruppe === g.id));
  root.querySelectorAll('.admin-reiter .tab').forEach(b => { b.hidden = !g.tabs.includes(b.dataset.tab); b.style.order = g.tabs.indexOf(b.dataset.tab); });
}

async function tabOeffnen(key) {
  const cfg = TABLES[key];
  gruppeZeigen(key);
  if (cfg.custom) {
    root.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === key));
    history.replaceState(null, '', `?tab=${key}`);
    return cfg.zeigen(root.querySelector('.admin-body'));
  }
  root.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === key));
  history.replaceState(null, '', `?tab=${key}`);

  const body = root.querySelector('.admin-body');
  body.innerHTML = (cfg.fields
    ? `<form class="card form"><h2 class="form-title">Neu: ${esc(cfg.label)}</h2>
        ${(await Promise.all(cfg.fields.map(feldHtml))).join('')}
        <div class="actions"><button class="btn" type="submit">Speichern</button><button class="btn btn-ghost" type="reset">Abbrechen / Neu</button></div>
        <div class="msg"></div></form>`
    : `<p class="meta">Beiträge von Fans: freigeben, ausblenden oder löschen.</p>`)
    + `<div class="admin-list"></div>`;

  const form = body.querySelector('form');
  const list = body.querySelector('.admin-list');
  let rows = [], editId = null;

  async function laden() {
    list.innerHTML = '<p class="meta">Lade …</p>';
    const { data, error } = await supabase.from(key).select(cfg.select || '*')
      .order(cfg.order, { ascending: !cfg.desc, nullsFirst: false }).limit(300);
    if (error) { list.innerHTML = msgHtml(error.message, 'error'); return; }
    rows = data;
    if (cfg.gruppe && rows.length) { gruppiertZeigen(); return; }
    list.innerHTML = rows.length ? rows.map((r, i) => `<div class="admin-row" data-i="${i}">
        <div class="admin-row-main">${cfg.row(r)}</div>
        <div class="actions">
          ${cfg.fields ? '<button class="btn btn-small btn-ghost" data-act="edit">Bearbeiten</button>' : ''}
          ${cfg.moderate ? `<button class="btn btn-small btn-ghost" data-act="toggle">${r[cfg.moderate] ? 'Ausblenden' : 'Freigeben'}</button>` : ''}
          ${cfg.keinLoeschen ? '' : '<button class="btn btn-small btn-danger" data-act="del">Löschen</button>'}
        </div></div>`).join('')
      + (cfg.keinLoeschen ? `<p class="meta">🔒 ${esc(cfg.keinLoeschen)}</p>` : '')
      : '<p class="meta">Noch keine Einträge.</p>';
    if (cfg.nurBearbeiten && rows.length && editId == null) setTimeout(() => list.querySelector('[data-act="edit"]')?.click(), 0);   // einzelne Einstellungszeile: gleich öffnen
  }

  // Charts: nach Chartwoche gruppiert, neueste Woche offen, ältere eingeklappt
  function zeileHtml(r, i) {
    return `<div class="admin-row" data-i="${i}">
        <div class="admin-row-main">${cfg.row(r)}</div>
        <div class="actions">
          <button class="btn btn-small btn-ghost" data-act="edit">Bearbeiten</button>
          <button class="btn btn-small btn-ghost" data-act="naechste" title="Formular mit diesem Titel für die nächste Woche vorausfüllen">→ Nächste Woche</button>
          <button class="btn btn-small btn-danger" data-act="del">Löschen</button>
        </div></div>`;
  }
  let offeneWochen = null;
  function gruppiertZeigen() {
    const gruppen = new Map();
    rows.forEach((r, i) => { const g = cfg.gruppe(r); if (!gruppen.has(g)) gruppen.set(g, []); gruppen.get(g).push([r, i]); });
    const neueste = [...gruppen.keys()][0];
    offeneWochen ??= new Set([neueste]);
    list.innerHTML = [...gruppen].map(([datum, eintraege]) => {
      const entwuerfe = eintraege.filter(([r]) => r.entwurf).length;
      const reihe = cfg.fields.find(f => f.n === 'land')?.werte || [];
      const lr = l => (reihe.indexOf(l) + 1) || 99;
      eintraege.sort(([a], [b]) => lr(a.land) - lr(b.land) || a.typ.localeCompare(b.typ) || a.position - b.position);
      return `<details class="aw-woche" data-woche="${datum}" ${offeneWochen.has(datum) ? 'open' : ''}>
        <summary><strong>Chartwoche ${fmtDate(datum, { day: '2-digit', month: '2-digit', year: 'numeric' })}</strong>
          <span class="meta">${eintraege.length} ${eintraege.length === 1 ? 'Eintrag' : 'Einträge'}${entwuerfe ? ` · <span class="badge-off">${entwuerfe} Entwurf${entwuerfe > 1 ? 'e' : ''}</span>` : ''}</span></summary>
        <div class="aw-aktionen">
          <button class="btn btn-small" data-act="woche-kopieren" data-datum="${datum}">📋 Ganze Woche für nächste Woche kopieren</button>
          ${entwuerfe ? `<button class="btn btn-small btn-ghost" data-act="woche-frei" data-datum="${datum}">✓ Alle Entwürfe dieser Woche veröffentlichen</button>` : ''}
        </div>
        ${eintraege.map(([r, i]) => zeileHtml(r, i)).join('')}
      </details>`;
    }).join('');
    list.querySelectorAll('.aw-woche').forEach(d => d.addEventListener('toggle', () => { d.open ? offeneWochen.add(d.dataset.woche) : offeneWochen.delete(d.dataset.woche); }));
  }
  const plusWoche = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + 7); return x.toISOString().slice(0, 10); };
  const vorlage = r => ({ datum: plusWoche(r.datum), land: r.land, chart: r.chart, typ: r.typ, release_id: r.release_id, titel: r.titel, cover_url: r.cover_url,
    quelle_url: r.quelle_url, vorwoche: r.position, peak: r.peak ?? r.position, wochen: (r.wochen || 0) + 1 });

  list.addEventListener('click', async e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'woche-kopieren') {
      const datum = btn.dataset.datum, ziel = plusWoche(datum);
      const quelle = rows.filter(r => r.datum === datum);
      const schon = new Set(rows.filter(r => r.datum === ziel).map(r => `${r.titel}|${r.land}|${r.typ}`));
      const neu = quelle.filter(r => !schon.has(`${r.titel}|${r.land}|${r.typ}`)).map(r => ({ ...vorlage(r), position: r.position, entwurf: true }));
      if (!neu.length) { alert('Für die nächste Woche gibt es diese Einträge schon.'); return; }
      if (!confirm(`${neu.length} ${neu.length === 1 ? 'Eintrag' : 'Einträge'} als Entwurf für die Chartwoche ${fmtDate(ziel)} anlegen?\n\nDie Entwürfe sind für die Fans noch unsichtbar. Trag dann bei jedem den neuen Platz und die Bewegung ein und nimm den Haken „Entwurf“ heraus.`)) return;
      btn.disabled = true;
      const { error } = await supabase.from(key).insert(neu);
      if (error) { alert(error.message); btn.disabled = false; return; }
      offeneWochen = new Set([ziel]);
      return laden();
    }
    if (btn.dataset.act === 'woche-frei') {
      if (!confirm('Alle Entwürfe dieser Woche jetzt für die Fans sichtbar machen?\n\nBitte vorher prüfen, ob bei allen Platz und Bewegung stimmen.')) return;
      const { error } = await supabase.from(key).update({ entwurf: false }).eq('datum', btn.dataset.datum).eq('entwurf', true);
      if (error) alert(error.message);
      return laden();
    }
    const r = rows[btn.closest('.admin-row').dataset.i];
    if (btn.dataset.act === 'naechste') {
      editId = null; form.reset();
      fuellen(form, cfg, { ...vorlage(r), position: '', bewegung: '', hinweis: '', entwurf: false });
      form.querySelector('.form-title').textContent = `Neu: ${cfg.label} – nächste Woche für „${r.titel}“`;
      form.querySelector('.msg').innerHTML = msgHtml('Vorausgefüllt: neues Datum, Vorwoche, Peak und Chartwochen +1. Trag jetzt den neuen Platz und die Bewegung ein.', 'info');
      form.scrollIntoView({ behavior: 'smooth' });
      form.querySelector('[name=position]')?.focus({ preventScroll: true });
      return;
    }
    if (btn.dataset.act === 'edit') {
      editId = r.id;
      fuellen(form, cfg, r);
      form.querySelector('.form-title').textContent = `Bearbeiten: ${cfg.label}`;
      form.querySelector('.msg').innerHTML = '';
      form.scrollIntoView({ behavior: 'smooth' });
    } else if (btn.dataset.act === 'toggle') {
      const { error } = await supabase.from(key).update({ [cfg.moderate]: !r[cfg.moderate] }).eq('id', r.id);
      if (error) alert(error.message);
      laden();
    } else if (btn.dataset.act === 'del') {
      if (!confirm(key === 'sammelkarten' ? 'Karte wirklich löschen? Alle Mitglieder verlieren sie samt Punkten.\n\nTipp: Lieber bearbeiten und „Aktiv“ abhaken – dann bleibt sie bei allen, die sie schon haben.' : 'Wirklich löschen?')) return;
      if (key === 'konzert_berichte') await deleteBerichtBilder(r.id);
      const { error } = await supabase.from(key).delete().eq('id', r.id);
      if (error) alert(error.message);
      if (key === 'releases') releaseOptions = null;
      laden();
    }
  });

  if (form) {
    form.addEventListener('reset', () => {
      editId = null;
      form.querySelector('.form-title').textContent = `Neu: ${cfg.label}`;
    });

    form.addEventListener('change', async e => {
      const inp = e.target.closest('[data-upload]');
      if (!inp?.files?.[0]) return;
      const msg = form.querySelector('.msg');
      msg.innerHTML = '<p class="meta">Bild wird hochgeladen …</p>';
      try {
        const pfad = await uploadImage('medien', inp.files[0], key);
        form.elements[inp.dataset.upload].value = supabase.storage.from('medien').getPublicUrl(pfad).data.publicUrl;
        msg.innerHTML = msgHtml('Bild hochgeladen – jetzt noch speichern.', 'ok');
      } catch (err) {
        msg.innerHTML = msgHtml(err.message, 'error');
      }
      inp.value = '';
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const msg = form.querySelector('.msg');
      const werte = sammeln(form, cfg);
      const { error } = editId
        ? await supabase.from(key).update(werte).eq('id', editId)
        : await supabase.from(key).insert(werte);
      if (error) { msg.innerHTML = msgHtml(error.message, 'error'); return; }
      const warEdit = !!editId;
      form.reset();
      msg.innerHTML = msgHtml(warEdit ? 'Änderungen gespeichert.' : 'Eintrag angelegt.', 'ok');
      if (key === 'releases') releaseOptions = null;
      if (key === 'sammel_kategorien') kategorieOptions = null;
      if (key === 'sammel_editionen') editionOptions = null;
      laden();
    });
  }

  laden();
}

// ---------------------------------------------------------------------
//  Datensicherung: alle Inhalte der Fanwelt als eine Datei herunterladen
// ---------------------------------------------------------------------
const SICHERUNG = [
  ['news', 'News'], ['releases', 'Diskografie (mit Titellisten & Songtexten)'], ['auszeichnungen', 'Gold & Platin'], ['musikpreise', 'Musikpreise'], ['song_autoren', 'Songwriter'], ['sammelkarten', 'Sammelkarten'], ['sammel_kategorien', 'Karten-Kategorien'], ['sammel_editionen', 'Karten-Editionen'],
  ['chartplatzierungen', 'Charts'], ['konzerte', 'Konzerte'], ['tv_termine', 'TV-Termine'],
  ['konzert_berichte', 'Fan-Erlebnisse'], ['berichte_bilder', 'Fotos zu Erlebnissen (nur Dateipfade)'],
  ['gaestebuch', 'Gästebuch'], ['chat_nachrichten', 'Fan-Chat'], ['chat_meldungen', 'Chat-Meldungen'],
  ['autoren', 'Hinter den Zeilen'], ['autoren_einladungen', 'Fragebogen-Links & Antworten'],
  ['votings', 'Votings'], ['sperrwoerter', 'Wortfilter'], ['werbung', 'Werbung'],
  ['profiles', 'Mitglieder (nur Benutzername & Beitrittsdatum, keine E-Mails)'],
];

async function alleZeilen(tabelle) {
  const zeilen = [];
  for (let von = 0; ; von += 1000) {
    const { data, error } = await supabase.from(tabelle).select(tabelle === 'profiles' ? 'id,username,is_admin,created_at' : '*').range(von, von + 999);
    if (error) throw error;
    zeilen.push(...(data || []));
    if (!data || data.length < 1000) return zeilen;
  }
}

function sicherungZeigen(body) {
  let letzte = null;
  try { letzte = localStorage.getItem('fanwelt-letzte-sicherung'); } catch {}
  body.innerHTML = `<div class="card pad sicherung">
    <h2>Datensicherung</h2>
    <p>Lädt alle Inhalte der Fanwelt als eine Datei herunter – zum Aufbewahren in deiner Cloud oder auf einem USB-Stick. Am besten einmal im Monat und nach größeren Änderungen.</p>
    <ul class="sich-liste">${SICHERUNG.map(([, l]) => `<li>${esc(l)}</li>`).join('')}<li>Voting-Ergebnisse (beendete Votings)</li></ul>
    <p class="meta">Nicht enthalten: Bilddateien (nur ihre Links), E-Mail-Adressen und Passwörter der Mitglieder, private Top-Listen und einzelne Voting-Stimmen – die bleiben aus Datenschutzgründen nur in Supabase.</p>
    <div class="notice warn">Die Datei enthält Benutzernamen und Chat-Nachrichten eurer Mitglieder. Bitte nur an einem sicheren Ort speichern und nicht weitergeben.</div>
    <div class="actions"><button class="btn" type="button" id="sich-los">Datensicherung herunterladen</button></div>
    <p class="meta" id="sich-status" aria-live="polite">${letzte ? `Letzte Sicherung von diesem Gerät: ${fmtDate(letzte)}` : 'Von diesem Gerät wurde noch keine Sicherung gemacht.'}</p>
  </div>`;
  const status = body.querySelector('#sich-status'), knopf = body.querySelector('#sich-los');
  knopf.addEventListener('click', async () => {
    knopf.disabled = true;
    const daten = { fanwelt: 'Helene Fischer Fanwelt – Datensicherung', erstellt_am: new Date().toISOString(), tabellen: {}, fehler: {} };
    let gesamt = 0;
    for (const [t, l] of SICHERUNG) {
      status.textContent = `Sichere ${l} …`;
      try { daten.tabellen[t] = await alleZeilen(t); gesamt += daten.tabellen[t].length; }
      catch (e) { daten.fehler[t] = e.message || String(e); }
    }
    status.textContent = 'Sichere Voting-Ergebnisse …';
    daten.tabellen.voting_ergebnisse = [];
    for (const v of daten.tabellen.votings || []) {
      if (new Date(v.ende_am) > new Date()) continue;
      const { data } = await supabase.rpc('voting_ergebnis', { p_voting: v.id });
      daten.tabellen.voting_ergebnisse.push({ voting_id: v.id, titel: v.titel, ergebnis: data || [] });
    }
    const tag = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(daten, null, 2)], { type: 'application/json' }));
    a.download = `Fanwelt-Sicherung ${tag}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    try { localStorage.setItem('fanwelt-letzte-sicherung', new Date().toISOString()); } catch {}
    const fehlt = Object.keys(daten.fehler);
    status.textContent = `Fertig ✓ ${gesamt.toLocaleString('de-DE')} Einträge gesichert.` + (fehlt.length ? ` Nicht gesichert werden konnte: ${fehlt.join(', ')}.` : ' Leg die Datei jetzt in deine Cloud oder auf einen USB-Stick.');
    knopf.disabled = false;
  });
}

// ---------------------------------------------------------------------
const profile = await getProfile();
if (!profile?.is_admin) {
  // Wer kein Admin ist, wird ohne Hinweis zur Startseite geschickt
  location.replace('index.html');
} else {
  // Reiter in Bereiche sortiert: oben der Bereich, darunter nur dessen Reiter
  const bekannt = new Set(GRUPPEN.flatMap(g => g.tabs));
  const sonstige = Object.keys(TABLES).filter(k => !bekannt.has(k));
  if (sonstige.length) GRUPPEN.find(g => g.id === 'einstellungen').tabs.push(...sonstige);
  root.innerHTML = `<style>
.admin-gruppen{display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:.7rem}
.admin-gruppe{padding:.55rem 1.05rem;border-radius:14px;border:1px solid var(--border);background:var(--surface);color:var(--text);cursor:pointer;font:inherit;font-weight:700;font-size:.92rem}
.admin-gruppe:hover{border-color:var(--accent)}
.admin-gruppe.active{background:linear-gradient(180deg,#f8e7a8,#d8a84a);color:#3a0409;border-color:transparent}
.admin-gruppe .nav-badge{margin-left:.3rem}
.tabs.admin-reiter{padding:.6rem .7rem;border-radius:16px;background:rgba(0,0,0,.18);border:1px solid var(--border)}
.tabs.admin-reiter .tab[hidden]{display:none}
</style>
    <div class="admin-gruppen" role="tablist" aria-label="Bereiche">${GRUPPEN.map(g => `<button class="admin-gruppe" type="button" data-gruppe="${g.id}">${g.label}</button>`).join('')}</div>
    <div class="tabs admin-reiter">${Object.entries(TABLES).map(([k, c]) => `<button class="tab" data-tab="${k}">${esc(c.label)}</button>`).join('')}</div>
    <div class="admin-body"></div>`;
  root.querySelector('.admin-gruppen').addEventListener('click', e => {
    const b = e.target.closest('[data-gruppe]'); if (!b) return;
    const g = GRUPPEN.find(x => x.id === b.dataset.gruppe);
    tabOeffnen(g.tabs.find(k => k in TABLES));
  });
  root.querySelector('.admin-reiter').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) tabOeffnen(b.dataset.tab);
  });
  // Offene Chat-Meldungen auch am Bereich „Übersicht“ anzeigen
  new MutationObserver(() => {
    const n = root.querySelector('[data-tab="meldungen"] .nav-badge')?.textContent;
    const g = root.querySelector('[data-gruppe="uebersicht"]');
    g.innerHTML = '📊 Übersicht' + (n ? ` <span class="nav-badge">${esc(n)}</span>` : '');
  }).observe(root.querySelector('[data-tab="meldungen"]'), { childList: true, subtree: true });
  const start = new URLSearchParams(location.search).get('tab');
  tabOeffnen(start in TABLES ? start : 'statistik');
}


// =====================================================================
//  STATISTIK – anonym gezählt (ohne Cookies, ohne IP, ohne Personenbezug)
// =====================================================================
var SEITEN = { start: 'Startseite', news: 'News', konzerte: 'Termine', erlebnisse: 'Fan-Erlebnisse', charts: 'Charts',
  diskografie: 'Diskografie', 'hinter-den-zeilen': 'Hinter den Zeilen', auszeichnungen: 'Gold & Platin', gaestebuch: 'Gästebuch', chat: 'Fan-Chat', login: 'Anmelden / Registrieren',
  profil: 'Profil', impressum: 'Impressum', datenschutz: 'Datenschutz' };
var LAENDER = { DE: 'Deutschland', AT: 'Österreich', CH: 'Schweiz', NL: 'Niederlande', XX: 'Anderes Land' };
var zeitraum = 30, chartArt = 'besuch';

var tagPlus = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
var zahl = n => Number(n || 0).toLocaleString('de-DE');

function balkenListe(titel, eintraege, leer) {
  const max = Math.max(1, ...eintraege.map(e => e[1]));
  const summe = eintraege.reduce((a, e) => a + e[1], 0);
  return `<section class="stat-liste">
    <h3>${titel}</h3>
    ${eintraege.length ? `<table class="balken-tabelle"><tbody>${eintraege.map(([name, wert]) => `
      <tr><th scope="row">${esc(name)}</th>
        <td class="balken-zelle"><span class="balken" style="width:${Math.max(2, wert / max * 100)}%"></span></td>
        <td class="wert">${zahl(wert)}<span class="anteil">${summe ? Math.round(wert / summe * 100) : 0} %</span></td></tr>`).join('')}
    </tbody></table>` : `<p class="meta">${leer}</p>`}
  </section>`;
}

function tagesDiagramm(tage, werte, art) {
  const W = 900, H = 220, P = { l: 44, r: 8, t: 12, b: 26 };
  const max = Math.max(1, ...werte);
  const schritt = Math.pow(10, Math.floor(Math.log10(max)));
  const oben = Math.ceil(max / schritt) * schritt;
  const bw = (W - P.l - P.r) / tage.length;
  const y = v => P.t + (H - P.t - P.b) * (1 - v / oben);
  const linien = [0, .5, 1].map(f => Math.round(oben * f));
  const label = art === 'besuch' ? 'Besuche' : 'Seitenaufrufe';
  const jedes = Math.ceil(tage.length / 8);
  return `<div class="tages-chart" data-art="${art}">
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label} pro Tag">
      ${linien.map(v => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="raster"/>
        <text x="${P.l - 8}" y="${y(v) + 4}" text-anchor="end" class="achse">${zahl(v)}</text>`).join('')}
      ${tage.map((t, i) => {
        const h = Math.max(0, y(0) - y(werte[i]));
        const x = P.l + i * bw + 1, w = Math.max(1, bw - 2);
        const r = Math.min(4, w / 2, h);
        const pfad = h > 0 ? `M${x},${y(0)} V${y(0) - h + r} Q${x},${y(0) - h} ${x + r},${y(0) - h} H${x + w - r} Q${x + w},${y(0) - h} ${x + w},${y(0) - h + r} V${y(0)} Z` : '';
        return `<g class="tag" data-tag="${t}" data-wert="${werte[i]}">
          <rect x="${P.l + i * bw}" y="${P.t}" width="${bw}" height="${H - P.t - P.b}" class="treffer"/>
          ${pfad ? `<path d="${pfad}" class="balken-svg"/>` : ''}
          ${i % jedes === 0 ? `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" class="achse">${t.slice(8, 10)}.${t.slice(5, 7)}.</text>` : ''}
        </g>`;
      }).join('')}
    </svg>
    <div class="chart-tooltip" hidden></div>
  </div>
  <details class="chart-tabelle"><summary>Als Tabelle anzeigen</summary>
    <div class="table-wrap"><table><thead><tr><th>Tag</th><th>${label}</th></tr></thead>
    <tbody>${tage.map((t, i) => `<tr><td>${fmtDate(t, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</td><td>${zahl(werte[i])}</td></tr>`).reverse().join('')}</tbody></table></div>
  </details>`;
}

async function statistikZeigen(body) {
  body.innerHTML = '<p class="meta">Statistik wird geladen …</p>';
  const heute = heuteISO();
  const von = zeitraum ? tagPlus(heute, -(zeitraum - 1)) : null;
  let q = supabase.from('statistik').select('tag,art,name,angemeldet,anzahl');
  if (von) q = q.gte('tag', von);
  const neuSeit = (t, sp = 'created_at') => { let x = supabase.from(t).select(sp); if (von) x = x.gte(sp, von); return x; };
  const [st, profile, berichte, gb, werbung, einl] = await Promise.all([
    q.limit(20000), supabase.rpc('admin_profil_statistik').then(r => r.error ? supabase.from('profiles').select('created_at,land') : r), neuSeit('konzert_berichte'),
    neuSeit('gaestebuch'), supabase.from('werbung').select('titel,klicks,aktiv'),
    supabase.rpc('einladungen_admin').then(r => r.data || [], () => []),
  ]);
  if (st.error) {
    body.innerHTML = msgHtml('Die Statistik ist noch nicht eingerichtet. Bitte führe im Supabase SQL-Editor „update-6-statistik.sql“ aus.', 'warn');
    return;
  }
  const rows = st.data || [];
  const summe = (art, f = () => true) => rows.filter(r => r.art === art && f(r)).reduce((a, r) => a + r.anzahl, 0);
  const gruppe = art => {
    const m = {};
    rows.filter(r => r.art === art).forEach(r => { m[r.name] = (m[r.name] || 0) + r.anzahl; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  const alleProfile = profile.data || [];
  const neueMitglieder = von ? alleProfile.filter(p => p.created_at >= von).length : alleProfile.length;

  // Tage für das Diagramm
  const ersterTag = von || rows.map(r => r.tag).sort()[0] || heute;
  const tage = []; for (let t = ersterTag; t <= heute; t = tagPlus(t, 1)) tage.push(t);
  const proTag = art => tage.map(t => rows.filter(r => r.art === art && r.tag === t).reduce((a, r) => a + r.anzahl, 0));

  const aufrufe = summe('seite'), aufrufeMitglieder = summe('seite', r => r.angemeldet);
  // 💌 Einladungen im Zeitraum (update-87)
  const einlZeit = (einl || []).filter(e => !von || String(e.seit).slice(0, 10) >= von);
  const einlZahl = st => einlZeit.filter(e => e.status === st).length;
  const einlAnteil = neueMitglieder ? Math.round(einlZeit.length / neueMitglieder * 100) : 0;
  const einlQuote = einlZeit.length ? Math.round(einlZahl('bestaetigt') / einlZeit.length * 100) : 0;
  const laender = Object.entries(alleProfile.reduce((m, p) => { const k = LAENDER[p.land] || 'Keine Angabe'; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);

  body.innerHTML = `
    <div class="stat-kopf">
      <div class="chips" role="group" aria-label="Zeitraum">
        ${[[7, '7 Tage'], [30, '30 Tage'], [90, '90 Tage'], [0, 'Gesamt']].map(([v, l]) => `<button class="chip${v === zeitraum ? ' active' : ''}" data-zeitraum="${v}" type="button">${l}</button>`).join('')}
      </div>
      <p class="meta">Anonym gezählt – ohne Cookies, ohne IP-Adressen. Deine eigenen Besuche als Admin werden nicht mitgezählt.</p>
    </div>

    <div class="stats">
      <div class="stat"><div class="zahl">${zahl(summe('besuch'))}</div><div class="label">Besuche</div></div>
      <div class="stat"><div class="zahl">${zahl(aufrufe)}</div><div class="label">Seitenaufrufe</div></div>
      <div class="stat"><div class="zahl">${zahl(neueMitglieder)}</div><div class="label">${zeitraum ? 'neue Mitglieder' : 'Mitglieder'} <span class="meta">(gesamt ${zahl(alleProfile.length)})</span></div></div>
      <div class="stat"><div class="zahl">${zahl((berichte.data || []).length)}</div><div class="label">neue Fan-Erlebnisse</div></div>
      <div class="stat"><div class="zahl">${zahl((gb.data || []).length)}</div><div class="label">neue Gästebuch-Einträge</div></div>
      <div class="stat"><div class="zahl">${zahl(einlZahl('bestaetigt'))}</div><div class="label">💌 aktive Fans durch Einladungen <span class="meta">(${zahl(einlZeit.length)} registriert · ${einlQuote} % aktiv geworden · ${einlAnteil} % aller neuen Mitglieder)</span></div></div>
    </div>

    <section class="stat-liste stat-chart">
      <div class="stat-chart-kopf">
        <h3>${chartArt === 'besuch' ? 'Besuche' : 'Seitenaufrufe'} pro Tag</h3>
        <div class="chips" role="group" aria-label="Kennzahl">
          <button class="chip${chartArt === 'besuch' ? ' active' : ''}" data-chart="besuch" type="button">Besuche</button>
          <button class="chip${chartArt === 'seite' ? ' active' : ''}" data-chart="seite" type="button">Seitenaufrufe</button>
        </div>
      </div>
      ${tagesDiagramm(tage, proTag(chartArt), chartArt)}
    </section>

    <div class="stat-raster">
      ${balkenListe('Wofür sich die Besucher interessieren', gruppe('seite').map(([n, w]) => [SEITEN[n] || n, w]), 'Noch keine Seitenaufrufe gezählt.')}
      ${balkenListe('Meistgeöffnete Alben', gruppe('album').slice(0, 10), 'Noch kein Album in der Diskografie geöffnet.')}
      ${balkenListe('Klicks auf offizielle Links', gruppe('link'), 'Noch keine Klicks auf Spotify, Shop & Co.')}
      ${balkenListe('Wer schaut sich um?', aufrufe ? [['Angemeldete Mitglieder', aufrufeMitglieder], ['Gäste', aufrufe - aufrufeMitglieder]] : [], 'Noch keine Daten.')}
      ${balkenListe('Mitglieder nach Land', laender, 'Noch keine Mitglieder.')}
      ${balkenListe('💌 Einladungen',
        einlZeit.length ? [['✅ Aktiv geworden (zählen)', einlZahl('bestaetigt')], ['⏳ Warten noch auf Bestätigung', einlZahl('wartet')], ['🔍 Zur Prüfung bei dir', einlZahl('pruefung')], ['✗ Abgelehnt', einlZahl('abgelehnt')]] : [],
        'Noch keine Mitglieder über Einladungen gewonnen.')}
      ${balkenListe('Werbebanner-Klicks <span class="meta">(gesamt)</span>', (werbung.data || []).filter(w => w.klicks > 0).sort((a, b) => b.klicks - a.klicks).map(w => [w.titel + (w.aktiv ? '' : ' (inaktiv)'), w.klicks]), 'Noch keine Klicks auf Werbebanner.')}
    </div>`;

  body.querySelectorAll('[data-zeitraum]').forEach(b => b.onclick = () => { zeitraum = Number(b.dataset.zeitraum); statistikZeigen(body); });
  body.querySelectorAll('[data-chart]').forEach(b => b.onclick = () => { chartArt = b.dataset.chart; statistikZeigen(body); });

  // Tooltip beim Darüberfahren
  const chart = body.querySelector('.tages-chart'), tip = chart.querySelector('.chart-tooltip');
  chart.addEventListener('mousemove', e => {
    const g = e.target.closest('.tag');
    chart.querySelectorAll('.tag.aktiv').forEach(x => x.classList.remove('aktiv'));
    if (!g) { tip.hidden = true; return; }
    g.classList.add('aktiv');
    tip.innerHTML = `<strong>${zahl(g.dataset.wert)}</strong> ${chartArt === 'besuch' ? 'Besuche' : 'Seitenaufrufe'}<br><span>${fmtDate(g.dataset.tag, { weekday: 'long', day: 'numeric', month: 'long' })}</span>`;
    const r = chart.getBoundingClientRect();
    tip.hidden = false;
    tip.style.left = Math.min(r.width - tip.offsetWidth - 4, Math.max(4, e.clientX - r.left - tip.offsetWidth / 2)) + 'px';
    tip.style.top = Math.max(0, e.clientY - r.top - tip.offsetHeight - 14) + 'px';
  });
  chart.addEventListener('mouseleave', () => { tip.hidden = true; chart.querySelectorAll('.tag.aktiv').forEach(x => x.classList.remove('aktiv')); });
  fanweltZahlen(body);
  import('../admin-fantickets.js').then(m => m.geheimeKarten(body)).catch(() => {});   // 🤫 update-133
}


// =====================================================================
//  CHAT-MELDUNGEN – von Fans gemeldete Chat-Nachrichten prüfen
// =====================================================================
var meldungFilter = 'offen';
// 🎁 Verlosung (update-95): Stand ansehen und fair ziehen
async function verlosungZeigen(body) {
  body.innerHTML = '<p class="meta">Lade …</p>';
  const { data: v, error } = await supabase.rpc('verlosung_aktuell');
  if (error) { body.innerHTML = msgHtml(/verlosung_aktuell|schema cache/i.test(error.message || '') ? 'Bitte zuerst update-95-verlosung.sql in Supabase ausführen.' : error.message, 'warn'); return; }
  if (!v) { body.innerHTML = '<p class="meta">Gerade gibt es keine Verlosung.</p>'; return; }
  const { data: s } = await supabase.rpc('verlosung_admin', { p_verlosung: v.id });
  const ende = new Date(v.ende_am), vorbei = Date.now() >= ende.getTime();
  const zeit = d => new Date(d).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short' });
  body.innerHTML = `
    <h2 class="form-title">${esc(v.titel)}</h2>
    <p><strong>Preis:</strong> ${esc(v.preis)}<br><strong>Zeitraum:</strong> ${zeit(v.start_am)} bis ${zeit(v.ende_am)} Uhr</p>
    <div class="stats">
      <div class="stat"><div class="zahl">${s?.teilnehmer ?? '–'}</div><div class="label">Teilnehmer</div></div>
      <div class="stat"><div class="zahl">${s?.lose ?? '–'}</div><div class="label">Lose im Topf</div></div>
      <div class="stat"><div class="zahl">${s?.mit_bonus ?? '–'}</div><div class="label">mit Kugel-Bonuslos</div></div>
    </div>
    ${v.gezogen ? `<div class="notice success">🎉 Gezogen: <strong>${esc(v.gewinner_name || '–')}</strong></div>` : ''}
    <div class="msg"></div>
    <div class="actions">
      ${!v.gezogen ? `<button class="btn" type="button" data-ziehen="0" ${vorbei ? '' : 'disabled'}>🍀 Jetzt ziehen</button>${vorbei ? '' : `<span class="meta">Ziehen geht ab ${zeit(v.ende_am)} Uhr.</span>`}`
        : '<button class="btn btn-ghost" type="button" data-ziehen="1">🔁 Neu ziehen (Gewinner hat sich nicht gemeldet)</button>'}
    </div>
    <p class="meta">Die Ziehung ist zufällig, gewichtet nach Losen und wird mit Uhrzeit, Losanzahl und gezogenem Los protokolliert. Das Team ist automatisch ausgeschlossen. Beim Neu-Ziehen scheiden bisherige Gewinner aus.</p>`;
  body.querySelector('[data-ziehen]')?.addEventListener('click', async e => {
    const neu = e.currentTarget.dataset.ziehen === '1';
    if (!confirm(neu ? 'Wirklich neu ziehen? Der bisherige Gewinner scheidet aus.' : 'Jetzt den Gewinner ziehen? Das geht nur einmal.')) return;
    e.currentTarget.disabled = true;
    const { data: z, error } = await supabase.rpc('verlosung_ziehen', { p_verlosung: v.id, p_neu: neu });
    const msg = body.querySelector('.msg');
    if (error) { msg.innerHTML = msgHtml(error.message, 'error'); e.currentTarget.disabled = false; return; }
    const betreff = `Du hast gewonnen! 🎉 ${v.titel} der Helene Fischer Fanwelt`;
    const text = `Hallo ${z.gewinner},\n\nherzlichen Glückwunsch! Du hast bei unserer ${v.titel} die ${v.preis} gewonnen! 🎉\n\nBitte antworte uns innerhalb von 14 Tagen auf diese E-Mail mit deiner Versandadresse (Name, Straße, PLZ, Ort, Land). Wir nutzen sie nur für den Versand und löschen sie danach.\n\nLiebe Grüße\nMike – Kogario\nHelene Fischer Fanwelt`;
    msg.innerHTML = `<div class="notice success">🎉 Gewonnen hat <strong>${esc(z.gewinner)}</strong> (Los ${z.los} von ${z.lose}, ${z.teilnehmer} Teilnehmer).<br>
      E-Mail: <strong>${esc(z.email || '–')}</strong><br>
      ${z.email ? `<a class="btn btn-small" href="mailto:${encodeURIComponent(z.email)}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}">✉️ Gewinner-Mail öffnen</a>` : ''}</div>`;
  });
}

// 🎂 Geburtstage (update-100): wer feiert bald – mit Zustimmung für Fanwelt bzw. Instagram
// 📊 Fanwelt in Zahlen (update-113): Sammelkarten, Fanpässe, Song Contest, Newsletter …
async function fanweltZahlen(body) {
  const box = document.createElement('section');
  box.className = 'stat-liste fz'; box.innerHTML = '<h3>✨ Fanwelt in Zahlen</h3><p class="meta">Lade …</p>';
  body.prepend(box);
  const { data: z, error } = await supabase.rpc('admin_fanwelt_zahlen');
  if (error) { box.innerHTML = '<h3>✨ Fanwelt in Zahlen</h3>' + msgHtml(/admin_fanwelt_zahlen|schema cache|does not exist/i.test(error.message || '') ? 'Bitte zuerst update-113-admin-fanwelt-zahlen.sql in Supabase ausführen.' : error.message, 'warn'); return; }
  const anteil = n => z.mitglieder ? ` <small>(${Math.round(n / z.mitglieder * 100)} %)</small>` : '';
  const kachel = (icon, wert, text, extra = '') => `<div class="fz-kachel"><span aria-hidden="true">${icon}</span><strong>${zahl(wert)}${extra}</strong><small>${text}</small></div>`;
  const liste = (titel, arr, f) => `<div><h4>${titel}</h4><ol class="fz-liste">${(arr || []).map(f).join('') || '<li class="meta">Noch nichts</li>'}</ol></div>`;
  box.innerHTML = `<h3>✨ Fanwelt in Zahlen <small class="meta">· Stand jetzt, unabhängig vom Zeitraum</small></h3>
    <div class="fz-raster">
      ${kachel('👥', z.mitglieder, 'Mitglieder')}
      ${kachel('🃏', z.karten_verteilt, `Karten verteilt · heute ${zahl(z.karten_heute)}`)}
      ${kachel('📖', z.sammler, 'Mitglieder sammeln', anteil(z.sammler))}
      ${kachel('⭐', z.punkte, 'Punkte insgesamt')}
      ${kachel('🏆', z.album_komplett, 'Alben komplett')}
      ${kachel('🎫', z.fanpass, 'Fanpässe gespeichert', anteil(z.fanpass))}
      ${kachel('📧', z.newsletter, 'Mitgliederinfo per E-Mail', anteil(z.newsletter))}
      ${kachel('🎂', z.geburtstage, 'Geburtstage eingetragen')}
      ${kachel('🎄', z.kugeln, 'Weihnachtskugeln')}
      ${kachel('🍀', z.verlosung, 'Lose in der Verlosung')}
      ${kachel('🗺️', z.hfsc_regionen, 'Song Contest: Region gewählt')}
      ${kachel('🎤', z.hfsc_stimmzettel, 'Song Contest: Stimmzettel')}
    </div>
    <div class="fz-listen">
      ${liste('Am häufigsten gesammelt', z.top_karten, k => `<li><span>${esc(k.titel)}</span><b>${zahl(k.n)}×</b></li>`)}
      ${liste('Am seltensten (ohne geheime & verliehene)', z.seltenste, k => `<li><span>${esc(k.titel)}</span><b>${zahl(k.n)}×</b></li>`)}
      ${liste('Top-Sammler', z.top_sammler, p => `<li><span>${esc(p.username || '–')}</span><b>${zahl(p.punkte)} P. · ${zahl(p.karten)} K.</b></li>`)}
    </div>
    <style>
      .fz-raster{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:.7rem;margin:.8rem 0 1.2rem}
      .fz-kachel{border:1px solid var(--border);border-radius:14px;padding:.8rem;background:rgba(255,255,255,.03);display:flex;flex-direction:column;gap:.15rem}
      .fz-kachel span{font-size:1.3rem}.fz-kachel strong{font-size:1.5rem}.fz-kachel strong small{font-size:.8rem;opacity:.7;font-weight:400}.fz-kachel>small{opacity:.75;font-size:.8rem}
      .fz-listen{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1rem}
      .fz-listen h4{margin:0 0 .4rem;font-size:.9rem}
      .fz-liste{margin:0;padding-left:1.2rem}.fz-liste li{display:flex;justify-content:space-between;gap:.6rem;padding:.2rem 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:.88rem}
      .fz-liste b{white-space:nowrap}
    </style>`;
}

async function geburtstageZeigen(body) {
  body.innerHTML = '<p class="meta">Lade …</p>';
  const [{ data, error }, { data: anzahl }] = await Promise.all([
    supabase.rpc('geburtstage_admin', { p_tage: 31 }), supabase.rpc('geburtstage_anzahl')]);
  if (error) { body.innerHTML = msgHtml(/geburtstage_admin|schema cache|does not exist/i.test(error.message || '') ? 'Bitte zuerst update-100-geburtstage.sql in Supabase ausführen.' : error.message, 'warn'); return; }
  const liste = data || [];
  const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
  const wann = n => n === 0 ? '<strong>🎂 Heute!</strong>' : n === 1 ? 'Morgen' : `in ${n} Tagen`;
  const instaText = g => `🎂 Happy Birthday, ${g.instagram_name || g.username}! 🥳\n\nDie ganze Helene Fischer Fanwelt wünscht dir alles Liebe zum Geburtstag – ganz viel Musik, Gänsehautmomente und einen wunderschönen Tag! ❤️\n\n#helenefischer #happybirthday #fanwelt`;
  body.innerHTML = `
    <p class="meta">${anzahl ?? '–'} Mitglieder haben ihren Geburtstag eingetragen. Hier siehst du alle, die in den nächsten 31 Tagen feiern.</p>
    ${msgHtml('Auf Instagram bzw. im WhatsApp-Kanal nur gratulieren, wenn dort ein ✓ steht – das hat das Mitglied selbst erlaubt. Den Instagram-Namen gibt es nur, wenn das Mitglied ihn im Profil eingetragen hat.', 'info')}
    ${liste.length ? `<div class="table-wrap"><table class="admin-tabelle"><thead><tr><th>Wann</th><th>Datum</th><th>Mitglied</th><th>Instagram-Name</th><th>Fanwelt</th><th>Instagram</th><th>WhatsApp</th><th></th></tr></thead><tbody>
    ${liste.map((g, i) => { const n = Number(g.in_tagen); return `<tr${n === 0 ? ' class="ei-admin-pruefen"' : ''}>
      <td>${wann(n)}</td><td>${g.tag}. ${MON[g.monat - 1]}</td><td>${esc(g.username || '–')}</td>
      <td>${esc(g.instagram_name || '–')}</td><td>${g.fanwelt ? '✓' : '–'}</td><td>${g.instagram ? '✓' : '–'}</td><td>${g.whatsapp ? '✓' : '–'}</td>
      <td>${g.instagram ? `<button class="btn btn-small" type="button" data-insta="${i}">📋 Insta-Text</button>` : ''}${g.whatsapp ? ` <button class="btn btn-small" type="button" data-wa="${i}">💬 WhatsApp-Text</button>` : ''}</td></tr>`; }).join('')}
    </tbody></table></div>` : '<p class="meta">In den nächsten 31 Tagen hat niemand Geburtstag.</p>'}
    <div class="msg"></div>`;
  const waText = g => `*🎂 Happy Birthday, ${g.username}!* 🥳\n\nDie ganze Helene Fischer Fanwelt wünscht dir alles Liebe zum Geburtstag – ganz viel Musik, Gänsehautmomente und einen wunderschönen Tag! 💛`;
  body.querySelectorAll('[data-wa]').forEach(b => b.onclick = async () => {
    const text = waText(liste[Number(b.dataset.wa)]);
    try { await navigator.clipboard.writeText(text); body.querySelector('.msg').innerHTML = msgHtml('Text kopiert – jetzt im WhatsApp-Kanal einfügen. 🎂', 'ok'); }
    catch { prompt('Text zum Kopieren:', text); }
  });
  body.querySelectorAll('[data-insta]').forEach(b => b.onclick = async () => {
    const text = instaText(liste[Number(b.dataset.insta)]);
    try { await navigator.clipboard.writeText(text); body.querySelector('.msg').innerHTML = msgHtml('Text kopiert – jetzt in Instagram einfügen. 🎂', 'ok'); }
    catch { prompt('Text zum Kopieren:', text); }
  });
}

// 💌 Einladungen (update-87): Prüffälle freigeben oder ablehnen
async function freundeZeigen(body) {
  body.innerHTML = '<p class="meta">Lade …</p>';
  const { data, error } = await supabase.rpc('einladungen_admin');
  if (error) { body.innerHTML = msgHtml(/einladungen_admin|schema cache|does not exist/i.test(error.message || '') ? 'Bitte zuerst update-87-freunde-einladen.sql in Supabase ausführen.' : error.message, 'warn'); return; }
  const liste = data || [];
  const STATUS = { wartet: '⏳ wird aktiv', pruefung: '🔍 Prüfung', bestaetigt: '✅ zählt', abgelehnt: '✗ abgelehnt' };
  const anzahl = st => liste.filter(e => e.status === st).length;
  const datum = d => d ? new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const nr = n => n ? ` <span class="meta">#${String(n).padStart(4, '0')}</span>` : '';
  body.innerHTML = `
    <p class="meta">${liste.length} Einladungen · ${anzahl('bestaetigt')} zählen · ${anzahl('wartet')} werden aktiv · <strong>${anzahl('pruefung')} warten auf deine Prüfung</strong> · ${anzahl('abgelehnt')} abgelehnt</p>
    ${msgHtml('Prüfung heißt: gleiche Internetverbindung wie das einladende Mitglied oder ein anderer Eingeladener. Familie/WG im selben WLAN → freigeben. Sieht es nach Zweitkonten aus (ähnliche Namen, gleiche Zeit, kaum Aktivität) → ablehnen.', 'info')}
    ${liste.length ? `<div class="table-wrap"><table class="admin-tabelle"><thead><tr><th>Status</th><th>Eingeladen von</th><th>Neues Mitglied</th><th>Seit</th><th>Hinweis</th><th></th></tr></thead><tbody>
    ${liste.map(e => `<tr${e.status === 'pruefung' ? ' class="ei-admin-pruefen"' : ''}>
      <td>${STATUS[e.status] || esc(e.status)}${e.status === 'wartet' && e.erledigt != null ? ` <span class="meta">(${e.erledigt}/3)</span>` : ''}</td>
      <td>${esc(e.von || '–')}${nr(e.von_nr)}</td><td>${esc(e.neu || '–')}${nr(e.neu_nr)}</td>
      <td>${datum(e.seit)}</td><td class="meta">${esc(e.grund || '')}</td>
      <td>${e.status === 'pruefung' || e.status === 'abgelehnt' ? `<button class="btn btn-small" data-ei="${e.id}" data-ok="1">Freigeben</button>` : ''}
          ${e.status === 'pruefung' || e.status === 'bestaetigt' ? `<button class="btn btn-ghost btn-small" data-ei="${e.id}" data-ok="0">Ablehnen</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>` : '<p class="meta">Noch keine Einladungen.</p>'}`;
  body.querySelectorAll('[data-ei]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    const { error } = await supabase.rpc('einladung_entscheiden', { p_id: Number(b.dataset.ei), p_ok: b.dataset.ok === '1' });
    error ? (alert(error.message), b.disabled = false) : freundeZeigen(body);
  });
}

async function meldungenZeigen(body) {
  body.innerHTML = '<p class="meta">Lade Meldungen …</p>';
  let q = supabase.from('chat_meldungen').select('*').order('created_at', { ascending: false }).limit(300);
  if (meldungFilter === 'offen') q = q.eq('erledigt', false);
  const { data, error } = await q;
  if (error) {
    body.innerHTML = /chat_meldungen|does not exist|schema cache/i.test(error.message || '')
      ? msgHtml('Die Meldungen sind noch nicht eingerichtet. Bitte führe im Supabase SQL-Editor „update-11-chat-melden.sql“ aus.', 'warn')
      : msgHtml(error.message, 'error');
    return;
  }
  // Mehrere Meldungen zur selben Nachricht zusammenfassen
  const gruppen = new Map();
  for (const m of data) {
    const k = m.nachricht_id ? 'n' + m.nachricht_id : `t${m.verfasser_id}|${m.nachricht_zeit}`;
    if (!gruppen.has(k)) gruppen.set(k, []);
    gruppen.get(k).push(m);
  }
  const offen = data.filter(m => !m.erledigt).length;
  const zeit = iso => iso ? new Date(iso).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

  body.innerHTML = `<div class="stat-kopf">
      <div class="chips" role="group" aria-label="Filter">
        <button class="chip${meldungFilter === 'offen' ? ' active' : ''}" data-mfilter="offen" aria-pressed="${meldungFilter === 'offen'}">Offen</button>
        <button class="chip${meldungFilter === 'alle' ? ' active' : ''}" data-mfilter="alle" aria-pressed="${meldungFilter === 'alle'}">Alle</button>
      </div>
      <p class="meta">Fans melden hier unpassende Chat-Nachrichten. Lösche die Nachricht oder markiere die Meldung als erledigt, wenn alles in Ordnung ist.</p>
    </div>
    ${gruppen.size ? '' : `<p class="meldung-leer meta">${meldungFilter === 'offen' ? 'Keine offenen Meldungen – im Chat ist alles friedlich. ✨' : 'Noch keine Meldungen.'}</p>`}
    <div class="meldungen">${[...gruppen.values()].map(liste => {
      const m = liste[0];
      const erledigt = liste.every(x => x.erledigt);
      const gruende = [...new Set(liste.map(x => x.grund))];
      return `<article class="meldung${erledigt ? ' erledigt' : ''}">
        <header>
          <div class="meldung-gruende">${gruende.map(g => `<span class="meldung-grund">${esc(g)}</span>`).join('')}
            <span class="meta">${liste.length === 1 ? '1 Meldung' : liste.length + ' Meldungen'}</span>
            ${erledigt ? '<span class="badge-off">erledigt</span>' : ''}</div>
          <span class="meta">${zeit(m.created_at)}</span>
        </header>
        <blockquote class="melden-zitat"><strong>${esc(m.verfasser_name || 'Gelöschtes Konto')}</strong>
          <span class="meta">· ${zeit(m.nachricht_zeit)}${m.nachricht_id ? '' : ' · Nachricht ist bereits gelöscht'}</span><br>
          ${esc(m.nachricht_text || '').replace(/\n/g, '<br>')}</blockquote>
        <ul class="meldung-melder">${liste.map(x => `<li>Gemeldet von <strong>${esc(x.melder_name || 'Fan')}</strong> – ${esc(x.grund)}${x.anmerkung ? `: „${esc(x.anmerkung)}“` : ''}</li>`).join('')}</ul>
        <div class="actions">
          ${m.nachricht_id ? `<button class="btn btn-small" data-mloeschen="${m.nachricht_id}" data-ids="${liste.map(x => x.id).join(',')}">Nachricht löschen</button>` : ''}
          ${erledigt
            ? `<button class="btn btn-small btn-ghost" data-mstatus="false" data-ids="${liste.map(x => x.id).join(',')}">Wieder öffnen</button>`
            : `<button class="btn btn-small btn-ghost" data-mstatus="true" data-ids="${liste.map(x => x.id).join(',')}">Kein Verstoß – erledigt</button>`}
        </div>
      </article>`;
    }).join('')}</div>
    <div class="msg" aria-live="polite"></div>`;

  // Zähler am Reiter
  const reiter = root.querySelector('[data-tab="meldungen"]');
  if (reiter && meldungFilter === 'offen') reiter.innerHTML = 'Chat-Meldungen' + (offen ? ` <span class="nav-badge">${offen}</span>` : '');

  const fehler = e => { body.querySelector('.msg').innerHTML = msgHtml(e.message, 'error'); };
  body.querySelectorAll('[data-mfilter]').forEach(b => b.onclick = () => { meldungFilter = b.dataset.mfilter; meldungenZeigen(body); });
  body.querySelectorAll('[data-mstatus]').forEach(b => b.onclick = async () => {
    const { error } = await supabase.from('chat_meldungen').update({ erledigt: b.dataset.mstatus === 'true' }).in('id', b.dataset.ids.split(','));
    error ? fehler(error) : meldungenZeigen(body);
  });
  body.querySelectorAll('[data-mloeschen]').forEach(b => b.onclick = async () => {
    if (!confirm('Diese Chat-Nachricht für alle löschen?')) return;
    const r1 = await supabase.from('chat_meldungen').update({ erledigt: true }).in('id', b.dataset.ids.split(','));
    if (r1.error) return fehler(r1.error);
    const r2 = await supabase.from('chat_nachrichten').delete().eq('id', b.dataset.mloeschen);
    r2.error ? fehler(r2.error) : meldungenZeigen(body);
  });
}


// =====================================================================
//  HINTER DEN ZEILEN – geheime Fragebogen-Links für Autorinnen & Autoren
// =====================================================================
var fbLink = token => new URL('login.html?autor=' + token + '#registrieren', location.href).href;   // ✒️ Autoren-Zugang (update-90)
async function einladungenZeigen(body) {
  body.innerHTML = `<form class="card form" id="einl-form">
      <h2 class="form-title">Neuer Autoren-Zugang ✒️</h2>
      <p class="meta">Jede Autorin / jeder Autor bekommt einen eigenen, geheimen Link. Darüber registrieren sie sich (oder melden sich an) und bekommen ein Konto mit der Rolle „Autor/in“.
        Im Autorenbereich füllen sie den Fragebogen aus, laden ihr Foto hoch und veröffentlichen ihren Beitrag selbst. Du kannst jeden Beitrag im Reiter „Hinter den Zeilen“ jederzeit offline nehmen.
        Der Link gilt 60 Tage (bis er mit einem Konto verbunden ist) und kann verlängert werden.</p>
      <label>Name <input name="name" required maxlength="120" placeholder="z. B. Anna Beispiel"></label>
      <label>E-Mail <span class="meta">(optional, für den Mail-Knopf)</span> <input name="email" type="email" maxlength="200"></label>
      <label>Notiz <span class="meta">(nur für dich)</span> <input name="notiz" maxlength="1000" placeholder="z. B. hat auf Instagram kommentiert"></label>
      <div class="actions"><button class="btn" type="submit">Link erstellen</button></div>
      <div class="msg" aria-live="polite"></div>
    </form>
    <div class="einl-liste"><p class="meta">Lade …</p></div>`;

  const form = body.querySelector('#einl-form');
  const liste = body.querySelector('.einl-liste');
  form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const { error } = await supabase.from('autoren_einladungen').insert({
      name: fd.get('name').trim(), email: fd.get('email').trim() || null, notiz: fd.get('notiz').trim() || null });
    if (error) { form.querySelector('.msg').innerHTML = msgHtml(/autoren_einladungen|schema cache|does not exist/i.test(error.message)
      ? 'Bitte führe zuerst „update-15-hinter-den-zeilen.sql“ in Supabase aus.' : error.message, 'error'); return; }
    form.reset();
    laden();
  };

  async function laden() {
    const { data, error } = await supabase.from('autoren_einladungen').select('*').order('created_at', { ascending: false });
    if (error) {
      liste.innerHTML = msgHtml(/autoren_einladungen|schema cache|does not exist/i.test(error.message)
        ? 'Bitte führe zuerst „update-15-hinter-den-zeilen.sql“ in Supabase aus.' : error.message, 'warn');
      return;
    }
    if (!data.length) { liste.innerHTML = '<p class="meta">Noch keine Links erstellt.</p>'; return; }
    const datum = d => d ? new Date(d).toLocaleDateString('de-DE') : '';
    liste.innerHTML = data.map(e => {
      const abgelaufen = new Date(e.gueltig_bis) < new Date();
      const status = e.user_id ? `<span class="einl-status ok">✒️ Konto verbunden${e.eingereicht_am ? ' · zuletzt gespeichert ' + datum(e.eingereicht_am) : ''}</span>`
        : e.eingereicht_am ? `<span class="einl-status ok">Ausgefüllt am ${datum(e.eingereicht_am)}</span>`
        : e.geoeffnet_am ? `<span class="einl-status">Geöffnet am ${datum(e.geoeffnet_am)}</span>`
        : '<span class="einl-status">Noch nicht geöffnet</span>';
      const link = fbLink(e.token);
      const betreff = 'Hinter den Zeilen – dein Autoren-Zugang zur Helene Fischer Fanwelt';
      const text = `Hallo ${e.name},\n\nvielen Dank, dass du bei unserer Rubrik „Hinter den Zeilen“ dabei sein möchtest! Hier ist dein persönlicher Autoren-Zugang:\n\n${link}\n\nÜber den Link registrierst du dich kostenlos (oder meldest dich an, falls du schon ein Konto hast). Danach findest du im Menü deinen Autorenbereich: Dort beantwortest du in Ruhe unsere Fragen, lädst ein Foto hoch, siehst die Vorschau deines Beitrags und veröffentlichst ihn selbst, wann du möchtest. Du kannst ihn jederzeit ändern.\n\nOb du in unserer Mitgliederliste erscheinst, entscheidest du selbst.\n\nLieber auf Papier? Im Autorenbereich gibt es den Fragebogen auch als PDF.\n\nHerzliche Grüße\nMike – Helene Fischer Fanwelt`;
      const a = e.antworten || {};
      return `<article class="card einl" data-id="${e.id}">
        <header class="einl-kopf"><div><h3>${esc(e.name)}</h3>
          <p class="meta">${e.email ? esc(e.email) + ' · ' : ''}erstellt am ${datum(e.created_at)} · ${abgelaufen ? '<strong>Link abgelaufen</strong>' : 'gültig bis ' + datum(e.gueltig_bis)}${e.notiz ? ' · ' + esc(e.notiz) : ''}</p></div>
          ${status}</header>
        <div class="einl-link"><input readonly value="${esc(link)}" aria-label="Geheimer Link für ${esc(e.name)}" onclick="this.select()">
          <button class="btn btn-small" type="button" data-kopieren="${esc(link)}">Link kopieren</button></div>
        <div class="actions">
          ${e.email ? `<a class="btn btn-small btn-ghost" href="mailto:${esc(e.email)}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}">Per E-Mail senden</a>` : ''}
          ${e.eingereicht_am ? `<button class="btn btn-small btn-ghost" type="button" data-antworten>Antworten ansehen</button>
            <button class="btn btn-small" type="button" data-uebernehmen>Als Beitrag übernehmen</button>` : ''}
          <button class="btn btn-small btn-ghost" type="button" data-verlaengern>${abgelaufen ? 'Wieder freischalten' : 'Um 60 Tage verlängern'}</button>
          <button class="btn btn-small btn-ghost" type="button" data-loeschen>Löschen</button>
        </div>
        <div class="einl-antworten" hidden>${antwortenHtml(a)}</div>
        <div class="msg" aria-live="polite"></div>
      </article>`;
    }).join('');

    liste.querySelectorAll('.einl').forEach(k => {
      const e = data.find(x => String(x.id) === k.dataset.id);
      const msg = k.querySelector('.msg');
      k.querySelector('[data-kopieren]').onclick = async ev => {
        try { await navigator.clipboard.writeText(ev.target.dataset.kopieren); ev.target.textContent = 'Kopiert ✓'; }
        catch { k.querySelector('.einl-link input').select(); }
        setTimeout(() => { ev.target.textContent = 'Link kopieren'; }, 2000);
      };
      const ant = k.querySelector('[data-antworten]');
      if (ant) ant.onclick = () => {
        const box = k.querySelector('.einl-antworten');
        box.hidden = !box.hidden;
        ant.textContent = box.hidden ? 'Antworten ansehen' : 'Antworten ausblenden';
      };
      const ueb = k.querySelector('[data-uebernehmen]');
      if (ueb) ueb.onclick = async () => {
        const a = e.antworten || {};
        const { error } = await supabase.from('autoren').insert({
          name: a.name || e.name, rolle: a.rolle || null, songs: a.songs || null,
          bildnachweis: a.ok_foto ? (a.bildnachweis || null) : null,
          interview: interviewText(a), links: a.ok_links ? (a.links || null) : null,
          veroeffentlicht: false, einladung_id: e.id,
        });
        if (error) { msg.innerHTML = msgHtml(error.message, 'error'); return; }
        msg.innerHTML = msgHtml('Übernommen! Du findest den Beitrag als Entwurf im Reiter „Hinter den Zeilen“. Dort kannst du kürzen, ein Foto hochladen und ihn veröffentlichen.', 'success');
      };
      k.querySelector('[data-verlaengern]').onclick = async () => {
        const bis = new Date(Math.max(Date.now(), new Date(e.gueltig_bis).getTime()) + 60 * 864e5).toISOString();
        const { error } = await supabase.from('autoren_einladungen').update({ gueltig_bis: bis }).eq('id', e.id);
        error ? (msg.innerHTML = msgHtml(error.message, 'error')) : laden();
      };
      k.querySelector('[data-loeschen]').onclick = async () => {
        if (!confirm(`Link und Antworten von „${e.name}“ endgültig löschen? Der Link funktioniert danach nicht mehr.`)) return;
        const { error } = await supabase.from('autoren_einladungen').delete().eq('id', e.id);
        error ? (msg.innerHTML = msgHtml(error.message, 'error')) : laden();
      };
    });
  }
  laden();
}

function antwortenHtml(a) {
  const zeilen = ABSCHNITTE.flatMap(ab => ab.fragen).concat(BILDNACHWEIS)
    .filter(f => a[f.id]).map(f => `<dt>${esc(f.frage)}</dt><dd>${esc(a[f.id]).replace(/\n/g, '<br>')}</dd>`);
  const ok = EINVERSTAENDNIS.map(c => `<li>${a[c.id] ? '✓' : '✗'} ${esc(c.text)}</li>`).join('');
  return `<dl class="einl-dl">${zeilen.join('')}</dl><ul class="einl-ok">${ok}</ul>`;
}

/** Baut aus den Antworten den Interview-Text (Fragen mit „## “) */
function interviewText(a) {
  const ohne = new Set(['name', 'rolle', 'songs', 'links']);
  return ABSCHNITTE.flatMap(ab => ab.fragen)
    .filter(f => !ohne.has(f.id) && a[f.id])
    .map(f => `## ${f.frage}\n${a[f.id]}`).join('\n\n');
}


// =====================================================================
//  FAN-VOTING – Zeitraum einstellen, Teilnehmer, Ergebnis nach Ende
// =====================================================================
var lokal = iso => { const d = new Date(iso); const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
var vtBearbeiten = null;
async function votingZeigen(body) {
  const { data: liste, error } = await supabase.from('votings').select('*').order('start_am', { ascending: false });
  if (error) {
    body.innerHTML = msgHtml(/votings|schema cache|does not exist/i.test(error.message)
      ? 'Bitte führe zuerst „update-19-voting.sql“ in Supabase aus.' : error.message, 'warn');
    return;
  }
  const e = vtBearbeiten ? liste.find(v => v.id === vtBearbeiten) : null;
  const morgen = new Date(); morgen.setHours(0, 0, 0, 0); do morgen.setDate(morgen.getDate() + 1); while (morgen.getDay() !== 1); // nächster Montag 00:00
  const woche = new Date(morgen); woche.setDate(woche.getDate() + 7); woche.setMinutes(-1); // Sonntag 23:59
  body.innerHTML = `<form class="card form" id="vt-form">
      <h2 class="form-title">${e ? 'Voting bearbeiten' : 'Neues Voting'}</h2>
      <p class="meta">Die Songs kommen automatisch aus der Titelliste des Albums in der Diskografie. Gäste sehen das Voting, abstimmen können nur Mitglieder.
        Einen Zwischenstand gibt es nicht. Nach dem Ende siehst nur du das Ergebnis – für die Fans gibst du es mit „🎉 Ergebnis veröffentlichen“ frei.</p>
      <label>Titel <input name="titel" maxlength="120" required value="${esc(e?.titel || 'Deine Top 3 aus „WIR“')}"></label>
      <label>Album (genau wie in der Diskografie) <input name="album" maxlength="200" required value="${esc(e?.album || 'WIR')}"></label>
      <div class="vt-admin-zeit">
        <label>Start <input name="start_am" type="datetime-local" required value="${lokal(e?.start_am || morgen)}"></label>
        <label>Ende <input name="ende_am" type="datetime-local" required value="${lokal(e?.ende_am || woche)}"></label>
      </div>
      <label>Beschreibung <span class="meta">(optional)</span><textarea name="beschreibung" rows="3" maxlength="1500">${esc(e?.beschreibung || '')}</textarea></label>
      <div class="actions"><button class="btn" type="submit">${e ? 'Speichern' : 'Voting anlegen'}</button>
        ${e ? '<button class="btn btn-ghost" type="button" id="vt-abbrechen">Abbrechen</button>' : ''}</div>
      <div class="msg" aria-live="polite"></div>
    </form>
    <div class="vt-admin-liste">${liste.length ? '' : '<p class="meta">Noch kein Voting angelegt.</p>'}</div>`;

  const form = body.querySelector('#vt-form');
  body.querySelector('#vt-abbrechen')?.addEventListener('click', () => { vtBearbeiten = null; votingZeigen(body); });
  form.onsubmit = async ev => {
    ev.preventDefault();
    const fd = new FormData(form);
    const werte = { titel: fd.get('titel').trim(), album: fd.get('album').trim(), beschreibung: fd.get('beschreibung').trim() || null,
      start_am: new Date(fd.get('start_am')).toISOString(), ende_am: new Date(fd.get('ende_am')).toISOString() };
    if (new Date(werte.ende_am) <= new Date(werte.start_am)) { form.querySelector('.msg').innerHTML = msgHtml('Das Ende muss nach dem Start liegen.', 'warn'); return; }
    const { error } = e ? await supabase.from('votings').update(werte).eq('id', e.id) : await supabase.from('votings').insert(werte);
    if (error) { form.querySelector('.msg').innerHTML = msgHtml(error.message, 'error'); return; }
    vtBearbeiten = null;
    votingZeigen(body);
  };

  const box = body.querySelector('.vt-admin-liste');
  const zeit = d => new Date(d).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
  for (const v of liste) {
    const jetzt = Date.now(), s = new Date(v.start_am).getTime(), en = new Date(v.ende_am).getTime();
    const status = jetzt < s ? 'geplant' : jetzt < en ? 'läuft' : 'beendet';
    const [{ data: songs }, { data: anzahl }, erg] = await Promise.all([
      supabase.rpc('voting_songs', { p_voting: v.id }),
      supabase.rpc('voting_teilnehmer', { p_voting: v.id }),
      status === 'beendet' ? supabase.rpc('voting_ergebnis', { p_voting: v.id }) : Promise.resolve({ data: null }),
    ]);
    const el = document.createElement('article');
    el.className = 'card einl';
    el.innerHTML = `<header class="einl-kopf"><div><h3>${esc(v.titel)}</h3>
        <p class="meta">Album „${esc(v.album)}“ · ${zeit(v.start_am)} bis ${zeit(v.ende_am)}</p></div>
        <span class="einl-status${status === 'läuft' ? ' ok' : ''}">${status === 'läuft' ? 'Läuft gerade' : status === 'geplant' ? 'Geplant' : 'Beendet'}</span></header>
      <p><strong>${anzahl ?? 0}</strong> ${anzahl === 1 ? 'Mitglied hat' : 'Mitglieder haben'} abgestimmt.${status !== 'beendet' ? ' <span class="meta">(Den Zwischenstand sieht niemand – auch du nicht.)</span>' : ''}</p>
      <details class="vt-admin-songs"><summary>${songs?.length || 0} Songs erkannt – Liste prüfen</summary>
        ${songs?.length ? `<ol>${songs.map(x => `<li>${esc(x.song)}</li>`).join('')}</ol>`
          : msgHtml(`Keine Songs gefunden. Gibt es in der Diskografie ein Album mit dem Titel „${v.album}“ und ist dort die Titelliste eingetragen?`, 'warn')}
      </details>
      ${erg?.data?.length ? `<div class="table-wrap"><table class="vt-tabelle"><thead><tr><th>Platz</th><th>Song</th><th class="vt-zahl">Punkte</th><th class="vt-zahl">1. / 2. / 3.</th></tr></thead>
        <tbody>${erg.data.map(r => `<tr><td class="vt-rang">${r.platz}</td><td>${esc(r.song)}</td><td class="vt-zahl"><strong>${r.punkte}</strong></td><td class="vt-zahl meta">${r.erste} / ${r.zweite} / ${r.dritte}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${status === 'beendet' ? `<p class="vt-admin-frei ${v.ergebnis_frei ? 'ok' : ''}">${v.ergebnis_frei ? '✓ Das Ergebnis ist für alle sichtbar.' : '🔒 Das Ergebnis ist noch geheim – nur du siehst es.'}</p>` : ''}
      <div class="actions">
        ${status === 'beendet' ? `<button class="btn btn-small${v.ergebnis_frei ? ' btn-ghost' : ''}" type="button" data-frei>${v.ergebnis_frei ? 'Ergebnis wieder verbergen' : '🎉 Ergebnis veröffentlichen'}</button>` : ''}
        ${erg?.data?.length ? '<button class="btn btn-small btn-ghost" type="button" data-csv>Ergebnis als Tabelle (CSV) laden</button>' : ''}
        <a class="btn btn-small btn-ghost" href="voting.html" target="_blank" rel="noopener">Seite ansehen</a>
        <button class="btn btn-small btn-ghost" type="button" data-bearbeiten>Bearbeiten</button>
        <button class="btn btn-small btn-ghost" type="button" data-loeschen>Löschen</button>
      </div><div class="msg" aria-live="polite"></div>`;
    el.querySelector('[data-frei]')?.addEventListener('click', async () => {
      if (!v.ergebnis_frei && !confirm('Ergebnis jetzt für alle Fans veröffentlichen? Danach steht die Top 20 auf der Voting-Seite.')) return;
      const { error } = await supabase.from('votings').update({ ergebnis_frei: !v.ergebnis_frei }).eq('id', v.id);
      error ? (el.querySelector('.msg').innerHTML = msgHtml(error.message, 'error')) : votingZeigen(body);
    });
    el.querySelector('[data-bearbeiten]').onclick = () => { vtBearbeiten = v.id; votingZeigen(body); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    el.querySelector('[data-loeschen]').onclick = async () => {
      if (!confirm(`Voting „${v.titel}“ samt allen Stimmen endgültig löschen?`)) return;
      const { error } = await supabase.from('votings').delete().eq('id', v.id);
      error ? (el.querySelector('.msg').innerHTML = msgHtml(error.message, 'error')) : votingZeigen(body);
    };
    el.querySelector('[data-csv]')?.addEventListener('click', () => {
      const zeilen = [['Platz', 'Song', 'Punkte', 'Platz 1', 'Platz 2', 'Platz 3'], ...erg.data.map(r => [r.platz, r.song, r.punkte, r.erste, r.zweite, r.dritte])];
      const csv = '\ufeff' + zeilen.map(z => z.map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = `Voting-Ergebnis-${v.album}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    box.append(el);
  }
}

// =====================================================================
//  SAMMELALBUM – Statistik, Karten von Hand vergeben/entziehen, Punkte korrigieren
// =====================================================================
var BEDINGUNG = { registriert: 'Registrierung', mitglied_tage: 'Tage Mitglied', fanpass_nummer: 'Fanpass bis Nr.', besuchstage: 'Besuchstage',
  besuch_serie: 'Besuchstage in Folge', besuch_im_zeitraum: 'Besuch im Aktionszeitraum', toplisten: 'Top-Listen', voting: 'Fan-Votings',
  topliste_album: 'Top-Liste', topliste_geteilt_album: 'Liste geteilt', lieblingssong_album: 'Lieblingssong', voting_album: 'Album-Voting', tour: 'Tournee', quiz: 'Quiz', edition_komplett: 'Edition komplett',
  seiten: 'Bereiche', news: 'News gelesen', artikel: 'Beiträge gelesen', steckbriefe: 'Steckbriefe', fanpass: 'Fanpass', nachteule: 'Nachteule', fruehaufsteher: 'Frühaufsteher', wochenende: 'Wochenende', chattage: 'Chat-Tage', steckbrief_komplett: 'Steckbrief komplett', lieblingssongs: 'Lieblingssongs', hof_platz: 'HoF-Platz bis',
  erlebnisse: 'Konzerterlebnisse', touren: 'Tourneen', chat: 'Chat-Nachrichten', gaestebuch: 'Gästebuch-Einträge', profil: 'Profil vollständig', manuell: 'manuell',
  eingeladen: 'Eingeladene Fans', eingeladen_worden: 'Eingeladen worden', geburtstag: 'Geburtstag', karten: 'Karten gesammelt', punkte_gesamt: 'Punkte gesamt', erwaehnungen: '@-Erwähnungen', geburtstagsgruss: 'Geburtstagsgruß',
  hfsc_region: 'Contest: Region', hfsc_stimmen: 'Contest: Stimmzettel', hfsc_vorrunden: 'Contest: Vorrunden', hfsc_halbfinale: 'Contest: Halbfinale', hfsc_finale: 'Contest: Finale', hfsc_alle: 'Contest: alle Runden', hfsc_douze: 'Contest: 12 an Sieger',
  chat_zeitfenster: 'Chat im Zeitfenster', besuche_im_zeitraum: 'Besuchstage im Zeitraum' };

async function sammelVerwaltung(body) {
  body.innerHTML = '<p class="meta">Lade …</p>';
  const [{ data: st, error }, { data: alleKarten }] = await Promise.all([
    supabase.rpc('sammel_admin_statistik'),
    supabase.from('sammelkarten').select('id,titel,seltenheit,punkte,aktiv').order('reihenfolge'),
  ]);
  if (error) { body.innerHTML = msgHtml('Bitte zuerst update-48-sammelalbum.sql in Supabase ausführen. (' + error.message + ')', 'warn'); return; }
  body.innerHTML = `
    <div class="stats">
      <div class="stat"><div class="zahl">${zahl(st.sammler)}</div><div class="label">von ${zahl(st.mitglieder)} Mitgliedern sammeln</div></div>
      <div class="stat"><div class="zahl">${zahl(st.karten.reduce((s, k) => s + k.anzahl, 0))}</div><div class="label">Karten vergeben</div></div>
      <div class="stat"><div class="zahl">${zahl(st.heute)}</div><div class="label">heute freigeschaltet</div></div>
    </div>
    <section class="card form">
      <h2 class="form-title">Mitglied suchen</h2>
      <div class="field"><label for="sv-suche">Benutzername</label><input id="sv-suche" type="search" placeholder="Name eingeben – leer = alle nach Punkten"></div>
      <div id="sv-mitglieder"></div>
      <div id="sv-detail"></div>
    </section>
    ${balkenListe('Wie oft wurde welche Karte vergeben?', st.karten.map(k => [`${k.titel}${k.aktiv ? '' : ' (inaktiv)'}`, k.anzahl]), 'Noch keine Karten.')}`;

  const liste = body.querySelector('#sv-mitglieder'), detail = body.querySelector('#sv-detail');
  let gewaehlt = null;
  async function suchen() {
    const { data, error: e } = await supabase.rpc('sammel_admin_mitglieder', { p_suche: body.querySelector('#sv-suche').value.trim() });
    if (e) { liste.innerHTML = msgHtml(e.message, 'error'); return; }
    liste.innerHTML = data.length ? `<div class="admin-list">${data.slice(0, 30).map(m => `<div class="admin-row"><div class="admin-row-main">
        <strong>${esc(m.username || '(ohne Namen)')}</strong> <span class="meta">${m.nummer ? '#' + String(m.nummer).padStart(4, '0') + ' · ' : ''}${zahl(m.punkte)} Punkte · ${m.karten} Karten</span></div>
        <div class="actions"><button class="btn btn-small btn-ghost" data-mitglied="${m.id}" data-name="${esc(m.username || '')}">Öffnen</button></div></div>`).join('')}</div>`
      : '<p class="meta">Niemand gefunden.</p>';
  }
  async function oeffnen(id, name, springen = true) {
    gewaehlt = { id, name };
    // Gewähltes Mitglied in der Liste markieren und die Details gleich darunter anzeigen
    liste.querySelectorAll('.admin-row').forEach(r => r.classList.toggle('sv-gewaehlt', r.querySelector(`[data-mitglied="${id}"]`) !== null));
    detail.innerHTML = '<p class="meta">Lade Karten …</p>';
    if (springen) detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const { data, error: e } = await supabase.rpc('sammel_admin_karten_von', { p_user: id });
    if (e) { detail.innerHTML = msgHtml('Konnte die Karten nicht laden: ' + e.message, 'error'); return; }
    const hat = new Set(data.karten.map(k => k.id));
    const f = data.fortschritt || {};
    detail.innerHTML = `<hr><div class="sv-kopf"><h3>${esc(name || '(ohne Namen)')}</h3><button class="btn btn-small btn-ghost" type="button" data-sv="hoch">↑ Zur Mitgliederliste</button></div>
      <p class="meta">Besuchstage ${f.besuchstage ?? 0} · Serie ${f.besuch_serie ?? 0} · Top-Listen ${f.toplisten ?? 0} · Votings ${f.voting ?? 0} · Konzerte ${f.erlebnisse ?? 0} · Chat ${f.chat ?? 0} · Gästebuch ${f.gaestebuch ?? 0}</p>
      <div class="field"><label for="sv-karte">Sondertrophäe / Karte von Hand vergeben</label>
        <select id="sv-karte"><option value="">– Karte wählen –</option>${(alleKarten || []).filter(k => !hat.has(k.id)).map(k => `<option value="${k.id}">${esc(k.titel)} (${esc(k.seltenheit)}, ${k.punkte} P.)</option>`).join('')}</select></div>
      <div class="actions"><button class="btn btn-small" data-sv="vergeben">Vergeben</button></div>
      <h4>Gesammelte Karten (${data.karten.length})</h4>
      <div class="admin-list">${data.karten.map(k => `<div class="admin-row"><div class="admin-row-main"><strong>${esc(k.titel)}</strong>
        <span class="meta">${k.punkte} P. · ${fmtDate(k.am)}${k.rueckwirkend ? ' · rückwirkend' : ''}${k.manuell ? ' · von Hand' : ''}</span></div>
        <div class="actions"><button class="btn btn-small btn-danger" data-entziehen="${k.id}">Entziehen</button></div></div>`).join('') || '<p class="meta">Noch keine.</p>'}</div>
      <h4>Punkte korrigieren</h4>
      <div class="field"><label for="sv-punkte">Punkte (negativ = abziehen)</label><input id="sv-punkte" type="number" step="1" placeholder="z. B. -25"></div>
      <div class="field"><label for="sv-grund">Grund</label><input id="sv-grund" maxlength="300" placeholder="z. B. doppelt gezählter Bericht"></div>
      <div class="actions"><button class="btn btn-small" data-sv="korrektur">Korrektur speichern</button></div>
      ${data.korrekturen.length ? `<ul>${data.korrekturen.map(c => `<li>${c.punkte > 0 ? '+' : ''}${c.punkte} – ${esc(c.grund || '')} <span class="meta">${fmtDate(c.am)}</span></li>`).join('')}</ul>` : ''}
      <div class="msg"></div>`;
  }

  let t;
  body.querySelector('#sv-suche').addEventListener('input', () => { clearTimeout(t); t = setTimeout(suchen, 300); });
  body.addEventListener('click', async e => {
    const m = e.target.closest('[data-mitglied]');
    if (m) return oeffnen(m.dataset.mitglied, m.dataset.name);
    if (!gewaehlt) return;
    const ent = e.target.closest('[data-entziehen]');
    const msg = () => detail.querySelector('.msg');
    if (ent) {
      if (!confirm('Karte wirklich entziehen? Die Punkte gehen mit.')) return;
      const { error: x } = await supabase.rpc('sammel_admin_entziehen', { p_user: gewaehlt.id, p_karte: Number(ent.dataset.entziehen) });
      if (x) return alert(x.message);
      return oeffnen(gewaehlt.id, gewaehlt.name, false);
    }
    const a = e.target.closest('[data-sv]')?.dataset.sv;
    if (a === 'hoch') { body.querySelector('#sv-suche').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (a === 'vergeben') {
      const k = Number(detail.querySelector('#sv-karte').value);
      if (!k) return;
      const { error: x } = await supabase.rpc('sammel_admin_vergeben', { p_user: gewaehlt.id, p_karte: k });
      if (x) { msg().innerHTML = msgHtml(x.message, 'error'); return; }
      await oeffnen(gewaehlt.id, gewaehlt.name, false);
      msg().innerHTML = msgHtml('Karte vergeben – das Mitglied sieht beim nächsten Besuch das Pop-up.', 'ok');
    } else if (a === 'korrektur') {
      const p = Number(detail.querySelector('#sv-punkte').value);
      if (!p) return;
      const { error: x } = await supabase.rpc('sammel_admin_korrektur', { p_user: gewaehlt.id, p_punkte: p, p_grund: detail.querySelector('#sv-grund').value.trim() });
      if (x) { msg().innerHTML = msgHtml(x.message, 'error'); return; }
      await oeffnen(gewaehlt.id, gewaehlt.name, false);
      msg().innerHTML = msgHtml('Korrektur gespeichert.', 'ok');
    }
  });
  suchen();
}

// ---------------------------------------------------------------------
//  FANWELT-WEIHNACHT – Kugeln ansehen und moderieren
// ---------------------------------------------------------------------
async function weihnachtenZeigen(body) {
  const { kugelCanvas } = await import('../weihnachtskugel.js');
  const { data: zeitplan } = await supabase.from('weihnachten').select('*').order('jahr', { ascending: false });
  const jahr = zeitplan?.[0]?.jahr;
  if (!jahr) { body.innerHTML = msgHtml('Bitte zuerst update-67-weihnachten.sql in Supabase ausführen.', 'error'); return; }
  const w = zeitplan[0], uhr = d => new Date(d).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  let filter = 'alle';
  async function laden() {
    const { data, error } = await supabase.from('weihnachtskugeln').select('*').eq('jahr', jahr).order('created_at', { ascending: false });
    if (error) { body.innerHTML = msgHtml(error.message, 'error'); return; }
    const ids = [...new Set((data || []).map(k => k.user_id))];
    const { data: profile } = ids.length ? await supabase.from('profiles').select('id,username,mitgliedsnummer').in('id', ids) : { data: [] };
    const wer = Object.fromEntries((profile || []).map(p => [p.id, p]));
    const liste = (data || []).filter(k => filter === 'alle' || (filter === 'aus' ? k.ausgeblendet : !k.ausgeblendet));
    const aus = (data || []).filter(k => k.ausgeblendet).length;
    body.innerHTML = `<div class="card">
        <h2 class="form-title">Fanwelt-Weihnacht ${jahr}</h2>
        <p class="meta">Gestalten: ${uhr(w.start)} bis ${uhr(w.einsendeschluss)} · Enthüllung: <strong>${uhr(w.enthuellung)} Uhr</strong> · Archiv ab ${uhr(w.archiv_ab)}</p>
        <p><strong>${(data || []).length}</strong> Kugeln gestaltet${aus ? ` · ${aus} ausgeblendet` : ''}. Ausgeblendete Kugeln hängen nicht am Baum und werden nicht mitgezählt.</p>
        <p class="meta">Bitte vor der Enthüllung einmal alle Botschaften durchsehen. Die Vorschau des Baums findest du auf der Weihnachtsseite unter „Nur fürs Team“.</p>
        <div class="chips">${[['alle', 'Alle'], ['an', 'Sichtbar'], ['aus', 'Ausgeblendet']].map(([k, l]) => `<button class="chip${filter === k ? ' active' : ''}" data-filter="${k}">${l}</button>`).join('')}</div>
      </div>
      <div class="wk-liste">${liste.map(k => `<article class="admin-row wk-zeile${k.ausgeblendet ? ' wk-aus' : ''}" data-id="${k.id}">
          <span class="wk-bild" data-kugel='${esc(JSON.stringify({ farbe: k.farbe, farbe2: k.farbe2, muster: k.muster, verzierung: k.verzierung, kappe: k.kappe, aufkleber: k.aufkleber || [] }))}'></span>
          <div class="admin-row-main"><strong>${esc(wer[k.user_id]?.username || '?')}</strong>
            <span class="meta">#${String(wer[k.user_id]?.mitgliedsnummer ?? '').padStart(4, '0')} · ${k.name_zeigen ? `Name am Baum: „${esc(k.name || wer[k.user_id]?.username || '')}“` : 'anonym am Baum'} · ${uhr(k.updated_at)}${k.ausgeblendet ? ' · <span class="badge-off">ausgeblendet</span>' : ''}</span>
            <p class="wk-text">„${esc(k.botschaft)}“</p></div>
          <div class="admin-row-actions">
            <button class="btn btn-small btn-ghost" data-wk="toggle">${k.ausgeblendet ? 'Wieder einblenden' : 'Ausblenden'}</button>
            <button class="btn btn-small btn-ghost" data-wk="loeschen">Löschen</button>
          </div></article>`).join('') || '<p class="meta">Keine Kugeln in dieser Ansicht.</p>'}</div>`;
    body.querySelectorAll('.wk-bild').forEach(el => { const c = kugelCanvas(JSON.parse(el.dataset.kugel), 96); el.append(c); });
    body.querySelector('.chips').onclick = e => { const b = e.target.closest('[data-filter]'); if (b) { filter = b.dataset.filter; laden(); } };
    body.querySelector('.wk-liste').onclick = async e => {
      const b = e.target.closest('[data-wk]'); if (!b) return;
      const id = Number(b.closest('[data-id]').dataset.id), k = data.find(x => x.id === id);
      if (b.dataset.wk === 'toggle') {
        const { error } = await supabase.from('weihnachtskugeln').update({ ausgeblendet: !k.ausgeblendet }).eq('id', id);
        if (error) return alert(error.message);
      } else {
        if (!confirm('Diese Kugel endgültig löschen? Das Mitglied kann danach (bis zum Einsendeschluss) eine neue gestalten.')) return;
        const { error } = await supabase.from('weihnachtskugeln').delete().eq('id', id);
        if (error) return alert(error.message);
      }
      laden();
    };
  }
  laden();
}

// ---------- 📱 Admin-Tabellen auf dem Handy als Kärtchen ----------
(() => {
  const st = document.createElement('style');
  st.textContent = `@media (max-width:700px){
.table-wrap:has(.admin-tabelle){overflow:visible;border:0;background:none}
.admin-tabelle,.admin-tabelle tbody,.admin-tabelle tr,.admin-tabelle td{display:block;width:100%}
.admin-tabelle thead{display:none}
.admin-tabelle tr{margin:0 0 .8rem;padding:.7rem .95rem;border:1px solid var(--border,rgba(255,255,255,.15));border-radius:14px;background:var(--surface,rgba(255,255,255,.04))}
.admin-tabelle tr.ei-admin-pruefen{border-color:#e9c46a;box-shadow:0 0 0 1px rgba(233,196,106,.35) inset;background:rgba(233,196,106,.12)}
.admin-tabelle tr td{background:none!important}
.admin-tabelle td{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:.32rem 0;border:0;text-align:right}
.admin-tabelle td::before{content:attr(data-label);flex:none;text-align:left;font-size:.72rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;opacity:.65}
.admin-tabelle td:not([data-label])::before,.admin-tabelle td[data-label=""]::before{content:none}
.admin-tabelle td[data-label=""]{justify-content:flex-end;flex-wrap:wrap;padding-top:.55rem}
.admin-tabelle td:empty{display:none}}`;
  document.head.append(st);
  const beschriften = () => document.querySelectorAll('.admin-tabelle:not([data-beschriftet])').forEach(t => {
    const koepfe = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
    t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => td.setAttribute('data-label', koepfe[i] || '')));
    t.dataset.beschriftet = '1';
  });
  new MutationObserver(beschriften).observe(document.body, { childList: true, subtree: true });
  beschriften();
})();
