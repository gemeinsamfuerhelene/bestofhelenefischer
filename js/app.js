// Gemeinsame Funktionen für alle Seiten
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, SITE_NAME, CONTACT_EMAIL, LINKS } from './config.js';
export { CONTACT_EMAIL };

export const configured = SUPABASE_URL.startsWith('https://') && !SUPABASE_URL.includes('DEIN-PROJEKT');
export const supabase = createClient(
  configured ? SUPABASE_URL : 'https://example.supabase.co',
  configured ? SUPABASE_ANON_KEY : 'nicht-konfiguriert'
);

// ---------- kleine Helfer ----------
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function safeUrl(u) {
  if (!u) return '';
  try { const x = new URL(u, location.href); return ['http:', 'https:'].includes(x.protocol) ? x.href : ''; }
  catch { return ''; }
}
export function fmtDate(d, opts = { day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!d) return '';
  return new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('de-DE', opts);
}
// Heutiges Datum nach deutscher Zeit (YYYY-MM-DD)
export const heuteISO = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
// 🎭 Eine Bühne für alle Fenster: Pop-ups (Karten, Tickets, Herzen, Rang) warten, bis Vorschaltseiten,
//    Neujahrs-Präsentation & Co. zu sind – so überlappt nie etwas.
export const BUEHNE = '.intro, .nji, .prs, .prs-wandel, .rg-feier, .gs-overlay';
export const buehneBelegt = (mitPopups = true) => !!window.__praesiAusstehend || !!document.querySelector(BUEHNE + (mitPopups ? ', .sp-hintergrund' : ''));
export async function aufBuehneWarten(mitPopups = true, maxSek = 600) {
  for (let i = 0; i < maxSek * 2 && buehneBelegt(mitPopups); i++) await new Promise(r => setTimeout(r, 500));
}
// ✨ Ab 1.1.2027 heißen die Kartenpunkte „Sternenstaub“ (update-146)
export const sternenstaubZeit = () => heuteISO() >= '2027-01-01';
export const pktWort = (dativ = false) => sternenstaubZeit() ? 'Sternenstaub' : dativ ? 'Punkten' : 'Punkte';
export const stars = n => n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '';
export function nl2p(text) {
  return esc(text).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
}
// Fan-Fotos sind privat: Mitglieder bekommen zeitlich begrenzte Links (1 Stunde)
export async function fanbildUrls(pfade) {
  if (!pfade.length) return {};
  const { data } = await supabase.storage.from('fanbilder').createSignedUrls(pfade, 3600);
  return Object.fromEntries((data || []).filter(d => d.signedUrl).map(d => [d.path, d.signedUrl]));
}
export const msgHtml = (text, type = 'info') => `<div class="notice ${type}">${esc(text)}</div>`;

// ---------- Anonyme Statistik (ohne Cookies, ohne IP, ohne Personenbezug) ----------
let istAdmin = false;
export function zaehle(art, name) {
  if (!configured || istAdmin) return;           // eigene Besuche als Admin zählen nicht
  supabase.rpc('statistik_zaehlen', { p_art: art, p_name: name }).then(() => {}, () => {});
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-stat]');
  if (el) zaehle('link', el.dataset.stat);
});

// ---------- Fehlermeldungen auf Deutsch ----------
const FEHLER = [
  [/captcha/i, 'Die Sicherheitsprüfung („Bist du ein Mensch?“) ist abgelaufen oder fehlgeschlagen. Bitte warte kurz, bis sie fertig ist, und versuch es nochmal.'],
  [/Begriffe, die bei uns nicht erlaubt|sperrwort/i, 'Dein Text enthält Begriffe, die bei uns nicht erlaubt sind – zum Beispiel rassistische, diskriminierende oder homophobe Ausdrücke. Bitte formuliere ihn respektvoll.'],
  [/voting_eine_stimme/i, 'Du hast bereits abgestimmt – lade die Seite neu, um deine Stimme zu ändern.'],
  [/drei verschiedene Songs/i, 'Bitte wähle drei verschiedene Songs.'],
  [/nur Songs aus der Liste/i, 'Bitte wähle nur Songs aus der Liste.'],
  [/noch nicht begonnen/i, 'Das Voting hat noch nicht begonnen.'],
  [/bereits beendet/i, 'Das Voting ist bereits beendet.'],
  [/chat_meldung_einmal/i, 'Du hast diese Nachricht bereits gemeldet – danke!'],
  [/Nachricht gibt es nicht mehr/i, 'Diese Nachricht gibt es nicht mehr.'],
  [/Eigene Nachrichten kannst du nicht melden/i, 'Eigene Nachrichten kannst du nicht melden.'],
  [/sehr viele Meldungen/i, 'Du hast in kurzer Zeit sehr viele Meldungen geschickt. Bitte versuche es später erneut.'],
  [/Bitte warte noch (\d+) Sekunden/i, m => `Bitte warte noch ${m[1]} Sekunden, bevor du die nächste Nachricht schickst.`],
  [/Bitte warte einen Moment/i, 'Bitte warte einen Moment, bevor du die nächste Nachricht schickst.'],
  [/kleine Pause/i, 'Du hast in kurzer Zeit sehr viele Nachrichten geschrieben. Bitte mach eine kleine Pause.'],
  [/invalid login credentials/i, 'E-Mail-Adresse oder Passwort ist nicht korrekt.'],
  [/email not confirmed/i, 'Bitte bestätige zuerst deine E-Mail-Adresse. Den Link dazu haben wir dir per E-Mail geschickt.'],
  [/user already registered|already been registered/i, 'Mit dieser E-Mail-Adresse gibt es bereits ein Konto. Bitte melde dich an oder setze dein Passwort zurück.'],
  [/password should be at least|password is too short/i, 'Das Passwort ist zu kurz. Bitte verwende mindestens 10 Zeichen.'],
  [/weak password|password is known to be weak|pwned/i, 'Dieses Passwort ist zu unsicher oder bereits bekannt geworden. Bitte wähle ein anderes.'],
  [/should be different from the old/i, 'Das neue Passwort muss sich vom bisherigen unterscheiden.'],
  [/unable to validate email|invalid email|email address .* is invalid/i, 'Bitte gib eine gültige E-Mail-Adresse ein.'],
  [/email address not authorized/i, 'An diese E-Mail-Adresse kann derzeit keine Mail verschickt werden. Bitte kontaktiere uns.'],
  [/rate limit|too many requests|security purposes/i, 'Zu viele Versuche in kurzer Zeit. Bitte warte einige Minuten und versuche es dann erneut.'],
  [/signups not allowed|signup is disabled/i, 'Registrierungen sind im Moment deaktiviert.'],
  [/jwt expired|session.*(missing|expired)|not authenticated/i, 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.'],
  [/failed to fetch|network/i, 'Keine Verbindung zum Server. Bitte prüfe deine Internetverbindung.'],
  [/duplicate key.*username|23505/i, 'Dieser Benutzername ist leider schon vergeben.'],
];
export function deFehler(err) {
  const text = `${err?.message || err || ''} ${err?.code || ''}`;
  for (const [muster, de] of FEHLER) {
    const m = text.match(muster);
    if (m) return typeof de === 'function' ? de(m) : de;
  }
  return 'Da ist leider etwas schiefgelaufen. Bitte versuche es erneut' + (CONTACT_EMAIL ? ` oder schreib uns an ${CONTACT_EMAIL}.` : '.');
}

// ---------- Anmeldung ----------
let userP, profileP;
export function getUser() {
  return userP ??= supabase.auth.getSession().then(({ data }) => data.session?.user ?? null).catch(() => null);
}
export function getProfile() {
  return profileP ??= getUser().then(async u => {
    if (!u) return null;
    // update-25: eigenes Profil per mein_profil(); vorher direkt aus der Tabelle
    const r = await supabase.rpc('mein_profil');
    if (!r.error) return r.data;
    const { data } = await supabase.from('profiles').select('*').eq('id', u.id).maybeSingle();
    return data;
  });
}

// ---------- Bilder ----------
export async function uploadImage(bucket, file, ordner) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error(`"${file.name}": Nur JPG, PNG oder WebP erlaubt.`);
  if (file.size > 5 * 1024 * 1024) throw new Error(`"${file.name}" ist größer als 5 MB.`);
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const pfad = `${ordner}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(pfad, file, { contentType: file.type });
  if (error) throw error;
  return pfad;
}
export async function deleteBerichtBilder(berichtId) {
  const { data } = await supabase.from('berichte_bilder').select('pfad').eq('bericht_id', berichtId);
  if (data?.length) await supabase.storage.from('fanbilder').remove(data.map(b => b.pfad));
}

// ---------- wiederverwendbare Bausteine ----------
/** Bis zu zwei Knöpfe unter einer News (z. B. „Jetzt streamen“ / „Jetzt kaufen“ / „Zum Fan-Chat“) */
export function newsKnoepfe(n, klein = false) {
  const k = [[n.knopf1_text, n.knopf1_url], [n.knopf2_text, n.knopf2_url]]
    .map(([t, u]) => [t && String(t).trim(), safeUrl(u)]).filter(([t, u]) => t && u);
  if (!k.length) return '';
  return `<div class="news-knoepfe">${k.map(([t, u], i) => {
    const extern = new URL(u).origin !== location.origin;
    return `<a class="btn${klein ? ' btn-small' : ''}${i ? ' btn-ghost' : ''}" href="${esc(u)}"${extern
      ? ` target="_blank" rel="noopener" data-stat="${esc(/kauf|shop/i.test(t) ? 'Album kaufen' : /stream|hör/i.test(t) ? 'Album streamen' : '')}" aria-label="${esc(t)} (öffnet in neuem Tab)"` : ''}>${esc(t)}</a>`;
  }).join('')}</div>`;
}

// ---------- News: Thema erkennen & kleine Infografik ----------
const NEWS_THEMEN = [
  // Song Contest vor allem anderen – sonst greift „Song“ → Musik
  { key: 'contest', label: 'Song Contest', re: /song[- ]?contest/i,
    icon: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3M8 21h8"/>' },
  // Sammelalbum vor „Musik“ prüfen – sonst greift das Wort „Album“
  { key: 'fanwelt', label: 'Neu in der Fanwelt', re: /sammelalbum|sammelkarte|steckbrief|mitgliederliste/i,
    icon: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>' },
  { key: 'musik',   label: 'Musik',          re: /album|single|song|cd\b|vinyl|stream|tracklist|deluxe/i,
    icon: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>' },
  { key: 'tv',      label: 'TV-Tipp',        re: /\btv\b|voice|show|sendung|fernseh|zdf|ard|sat\.?1|rtl|joyn|mediathek/i,
    icon: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 3l4 3 4-3M8 21h8"/>' },
  { key: 'live',    label: 'Live',           re: /konzert|tour|ticket|stadion|arena|bühne|live/i,
    icon: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3M8 21h8"/>' },
  { key: 'fanwelt', label: 'Neu in der Fanwelt', re: /fanwelt|fanpass|top-liste|ranking|mein bereich|fan-chat|chat|funktion|neu auf der seite|gästebuch|profil/i,
    icon: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>' },
];
const NEWS_STANDARD = { key: 'news', label: 'News', icon: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 9h8M8 13h8M8 17h5"/>' };
export function newsThema(n) {
  const titel = n.titel || '', alles = titel + ' ' + (n.inhalt || '');
  return NEWS_THEMEN.find(t => t.re.test(titel)) || NEWS_THEMEN.find(t => t.re.test(alles)) || NEWS_STANDARD;
}
function newsKopf(n, th) {
  const d = n.created_at ? new Date(n.created_at) : null;
  const bild = safeUrl(n.bild_url);
  const grafik = `<div class="news-grafik news-${th.key}"${bild ? ' hidden' : ''} aria-hidden="true">
      <svg class="news-welle" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M-10 108 C 70 118, 140 92, 210 100 S 330 118, 410 88"/></svg>
      ${th.key === 'contest' ? '<img class="news-logo" src="img/hfsc-herz.svg" alt="">' : `<span class="news-icon"><svg viewBox="0 0 24 24">${th.icon}</svg></span>`}
      ${d ? `<span class="news-datum"><b>${d.toLocaleDateString('de-DE', { day: '2-digit' })}</b>${d.toLocaleDateString('de-DE', { month: 'short' }).replace('.', '')}</span>` : ''}
    </div>`;
  return `<div class="news-kopf">
    ${bild ? `<img class="news-bild" src="${esc(bild)}" alt="" loading="lazy" onerror="this.nextElementSibling.hidden=false;this.remove()">` : ''}
    ${grafik}
    <span class="news-thema">${esc(th.label)}</span>
  </div>`;
}

/** News-Karte. Mit { gross: true } als breite Aufmacher-Karte (Bild links, Text rechts). */
// ---------- News: gelesen / neu für dich ----------
export const NEU_TAGE = 30;            // ältere News zählen nie als „neu“ – sie stehen direkt im Archiv
export async function newsGelesenLaden() {
  const { data, error } = await supabase.from('news_gelesen').select('news_id').limit(2000);
  return error ? null : new Set((data || []).map(r => Number(r.news_id)));   // null = Funktion noch nicht eingerichtet
}
export function newsIstNeu(n, gelesen) {
  return !!gelesen && !gelesen.has(Number(n.id)) && Date.now() - new Date(n.created_at).getTime() < NEU_TAGE * 864e5;
}
export async function newsAlsGelesen(ids) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !ids.length) return;
  await supabase.from('news_gelesen').upsert(ids.map(id => ({ user_id: user.id, news_id: Number(id) })), { onConflict: 'user_id,news_id', ignoreDuplicates: true });
}

export function newsCard(n, opt) {
  const gross = typeof opt === 'object' && opt?.gross;
  const neu = typeof opt === 'object' && opt?.neu;
  const gast = typeof opt === 'object' && opt?.gast;      // Leseprobe für Gäste
  const max = gross ? 420 : 160;
  const kurz = gast ? (n.auszug || '') : n.inhalt.length > max ? n.inhalt.slice(0, max).replace(/\s+\S*$/, '') + ' …' : n.inhalt;
  if (gast) n = { ...n, inhalt: n.auszug || '' };
  const th = newsThema(n);
  return `<article class="card news-karte${gross ? ' news-gross' : ''}">
    <a class="news-kopf-link" href="news.html?id=${n.id}" tabindex="-1" aria-hidden="true">${newsKopf(n, th)}</a>
    <div class="card-body">
      <p class="meta">${neu ? '<span class="news-neu">Neu</span> ' : ''}${fmtDate(n.created_at)}</p>
      <h3><a href="news.html?id=${n.id}">${esc(n.titel)}</a></h3>
      <p class="news-text${gast ? ' news-leseprobe' : ''}">${esc(kurz)}</p>
      <div class="news-fuss">
        ${gast ? '' : newsKnoepfe(n, true)}
        <a class="news-weiter" href="news.html?id=${n.id}">${gast ? '🔒 Weiterlesen als Mitglied' : 'Weiterlesen'} <span aria-hidden="true">→</span></a>
      </div>
    </div></article>`;
}

export function konzertItem(k) {
  const d = new Date(k.datum + 'T12:00:00');
  const ticket = safeUrl(k.ticket_url);
  const vergangen = k.datum < new Date().toISOString().slice(0, 10);
  return `<article class="konzert">
    <div class="datum-badge">
      <span class="tag">${d.toLocaleDateString('de-DE', { day: '2-digit' })}</span>
      <span class="monat">${d.toLocaleDateString('de-DE', { month: 'short' })}</span>
      <span class="jahr">${d.getFullYear()}</span>
    </div>
    <div class="konzert-info">
      <h3>${esc(k.stadt)}${k.location ? ` · ${esc(k.location)}` : ''}</h3>
      <p class="meta">${[k.tour, k.land, k.uhrzeit && k.uhrzeit + ' Uhr'].filter(Boolean).map(esc).join(' · ')}</p>
      ${k.hinweis ? `<p>${esc(k.hinweis)}</p>` : ''}
    </div>
    <div class="konzert-actions">
      ${ticket && !vergangen ? `<a class="btn btn-small" href="${esc(ticket)}" target="_blank" rel="noopener">Tickets</a>` : ''}
    </div></article>`;
}

// ---------- Werbung ----------
export async function renderAds() {
  const slots = [...document.querySelectorAll('[data-ad-slot]')];
  if (!slots.length || !configured) return;
  const { data } = await supabase.from('werbung').select('id,titel,bild_url,ziel_url,platz').eq('aktiv', true);
  if (!data?.length) return;
  for (const slot of slots) {
    const pool = data.filter(a => a.platz === slot.dataset.adSlot);
    if (!pool.length) continue;
    const ad = pool[Math.floor(Math.random() * pool.length)];
    const href = safeUrl(ad.ziel_url), bild = safeUrl(ad.bild_url);
    if (!href) continue;
    slot.innerHTML = `<a class="ad" href="${esc(href)}" target="_blank" rel="sponsored noopener">
      <span class="ad-label">Anzeige</span>
      ${bild ? `<img src="${esc(bild)}" alt="${esc(ad.titel)}" loading="lazy">` : `<span class="ad-text">${esc(ad.titel)}</span>`}
    </a>`;
    slot.querySelector('a').addEventListener('click', () => { supabase.rpc('werbung_klick', { ad_id: ad.id }); });
  }
}

// ---------- Datenschutz-Versprechen (Startseite & Anmeldung) ----------
const ICON = {
  eu: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2 2"/>',
  hand: '<path d="M4 12l5 5L20 6"/>',
  box: '<path d="M4 7h16v13H4zM9 11h6"/><path d="M3 4h18v3H3z"/>',
  bin: '<path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
};
const svg = k => `<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
export function trustHtml() {
  const punkte = [
    ['eu', 'Server in der EU', 'Deine Daten liegen in einem Rechenzentrum in Irland und unterliegen der DSGVO.'],
    ['lock', 'Verschlüsselte Verbindung', 'Alle Daten werden ausschließlich verschlüsselt (HTTPS) übertragen.'],
    ['key', 'Passwort bleibt geheim', 'Passwörter werden nur verschlüsselt gespeichert – auch wir können sie nicht lesen.'],
    ['hand', 'Keine Weitergabe, kein Tracking', 'Wir verkaufen keine Daten, setzen keine Tracking- oder Werbe-Cookies und geben nichts an Dritte weiter.'],
    ['box', 'Nur das Nötigste', 'Wir fragen nur nach E-Mail-Adresse, Benutzername und Land. Alles andere ist freiwillig.'],
    ['bin', 'Jederzeit löschbar', 'In deinem Profil kannst du deine Daten herunterladen und dein Konto mit einem Klick endgültig löschen.'],
  ];
  return `<div class="trust-grid">${punkte.map(([i, t, d]) => `<div class="trust-item"><span class="trust-icon">${svg(i)}</span><div><strong>${t}</strong><p>${d}</p></div></div>`).join('')}</div>
    <p class="trust-kontakt">Kommt dir etwas komisch vor oder hast du Fragen zu deinen Daten? Schreib uns jederzeit an
    ${CONTACT_EMAIL ? `<a href="mailto:${esc(CONTACT_EMAIL)}">${esc(CONTACT_EMAIL)}</a>` : 'die Adresse im Impressum'} – wir antworten persönlich.</p>`;
}

// ---------- Offizielle Links (Streaming, Shop, Social Media) ----------
const I = {
  play: '<path d="M8 5v14l11-7z"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  extern: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
};
const ic = (k, fill = false) => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;
const ext = (u, cls, inner, label, stat = '') => `<a class="${cls}" href="${esc(safeUrl(u))}" target="_blank" rel="noopener"${stat ? ` data-stat="${esc(stat)}"` : ''} aria-label="${esc(label)} (öffnet in neuem Tab)">${inner}</a>`;

/** Buttons: Album streamen + offizieller Shop */
export function albumButtonsHtml(cls = 'btn') {
  if (!LINKS) return '';
  return `<div class="album-buttons">
    ${LINKS.streaming.map(l => ext(l.url, cls, `${ic('play', true)}<span>${esc(l.name)}</span>`, `${l.name}`, l.name)).join('')}
    ${LINKS.shop ? ext(LINKS.shop.url, cls + ' btn-ghost', `${ic('bag')}<span>${esc(LINKS.shop.name)}</span>`, LINKS.shop.name, LINKS.shop.name) : ''}
  </div>`;
}
/** Leiste mit den offiziellen Kanälen */
export function socialHtml() {
  if (!LINKS?.social?.length) return '';
  return `<div class="social-links">${LINKS.social.map(l => ext(l.url, 'social-link', `<span>${esc(l.name)}</span>${ic('extern')}`, `Helene Fischer bei ${l.name}`, l.name)).join('')}</div>`;
}

// ---------- Kopf- und Fußbereich ----------
// Oben immer sichtbar (für Mitglieder) – alles andere steckt im Klapp-Menü
const SCHNELL = [['index.html', 'Start'], ['news.html', 'News'], ['chat.html', 'Fan-Chat']];
// WIR SAMMELN: solange false, sehen nur Admins das Sammelalbum (Menü, Seite, Pop-ups).
// Zum Freischalten für alle Fans einfach auf true setzen.
export const SAMMELALBUM_FUER_ALLE = true;

// 🎁 Verlosung im Menü zeigen (vom 20.12. bis kurz nach der Ziehung)
const VERLOSUNG_LAEUFT = () => { const t = heuteISO(); return t >= '2026-12-20' && t <= '2027-01-10'; };

const MENUE = [
  ['Helene', [
    ['konzerte.html', 'Termine', 'Live-Konzerte & TV-Auftritte'],
    ['diskografie.html', 'Diskografie', 'Alle Alben, Songs & Links'],
    ['charts.html', 'Erfolge', 'Charts, Gold & Platin, Musikpreise'],
    ['fleetopia.html', '⚓ Fleetopia 2027', 'Helenes Finale in Málaga'],
  ]],
  ['Fans', [
    ['erlebnisse.html', 'Fan-Erlebnisse', 'Konzertberichte & Fotos'],
    ['chat.html', 'Fan-Chat', 'Live mit anderen Fans schreiben'],
    ['postfach.html', '✉️ Postfach', 'Private Nachrichten an Team & Freunde'],
    ['gaestebuch.html', 'Gästebuch', 'Grüße an alle'],
  ]],
  ['Magazin', [
    ['news.html', 'News', 'Neuigkeiten rund um Helene'],
    ['hinter-den-zeilen.html', 'Hinter den Zeilen', 'Songwriter erzählen'],
    ['ueber-uns.html', 'Über uns', 'Wer hinter der Fanwelt steckt'],
  ]],
];

/**
 * Baut Kopf- und Fußbereich.
 * initLayout({ requireLogin: true }) leitet nicht angemeldete Besucher zur Anmeldung um.
 */
export async function initLayout({ requireLogin = false } = {}) {
  const page = location.pathname.split('/').pop() || 'index.html';
  // Einladungslink (…?einladung=CODE) merken – auch wenn der Gast erst später auf „Registrieren“ klickt
  try { const ein = new URLSearchParams(location.search).get('einladung'); if (ein) localStorage.setItem('fanwelt-einladung', ein.slice(0, 12)); } catch {}
  // ✒️ Autoren-Link (…?autor=<code>) merken und aus der Adresszeile entfernen (update-90)
  try {
    const q = new URLSearchParams(location.search), au = q.get('autor');
    if (au && /^[0-9a-f-]{36}$/i.test(au)) {
      localStorage.setItem('fanwelt-autor', au); q.delete('autor');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    }
  } catch {}
  const [user, profile] = await Promise.all([getUser(), getProfile()]);

  // Angemeldet und ein Autoren-Link gemerkt? Dann jetzt das Konto zum Autoren-Konto machen
  let autorFehler = '';
  if (user) {
    let au = null; try { au = localStorage.getItem('fanwelt-autor'); } catch {}
    if (au) {
      const { error } = await supabase.rpc('autor_werden', { p_token: au });
      try { localStorage.removeItem('fanwelt-autor'); } catch {}
      if (!error) { if (page !== 'autoren-bereich.html') { location.replace('autoren-bereich.html'); return new Promise(() => {}); } }
      else autorFehler = error.message || 'Der Autoren-Link konnte nicht verbunden werden.';
    }
  }

  if (requireLogin && !user) {
    location.replace(`login.html?next=${encodeURIComponent(page + location.search)}`);
    return new Promise(() => {});   // Seite nicht weiter aufbauen
  }

  // Unterseiten, die im Menü unter einem gemeinsamen Punkt stehen
  const MENUE_ALIAS = { 'auszeichnungen.html': 'charts.html', 'musikpreise.html': 'charts.html', 'erfolge.html': 'charts.html', 'mitglied.html': 'mitglieder.html',
    'fanpass.html': 'mein-bereich.html', 'ranking.html': 'mein-bereich.html',
    'hall-of-fame.html': 'mein-bereich.html', 'urkunde.html': 'mein-bereich.html' };
  const menueSeite = MENUE_ALIAS[page] || page;
  const aktuell = h => h === menueSeite ? ' aria-current="page"' : '';
  const header = document.createElement('header');
  header.className = 'site-header' + (user ? ' mitglied' : '');

  if (user) {
    // Mitglieder sehen unter „Fans“ zusätzlich die Mitgliederliste
    // Weihnachtsbaum: ab 15. Dezember für alle (Team schon vorher), danach dauerhaft als Archiv
    const heute = heuteISO();
    const festzeit = heute < '2027-01-01' || heute.slice(5) >= '12-01';
    const weihnacht = heute >= '2026-12-12' || profile?.is_admin
      ? [['weihnachten.html', festzeit ? '🎄 Fanwelt-Weihnacht' : 'Weihnachtsarchiv', festzeit ? 'Gestalte deine Weihnachtskugel' : 'Unsere Weihnachtsbäume']] : [];
    // 🎆 Silvester-Countdown: 27.12. bis 6.1. (Team schon vorher)
    const neujahr = (heute >= '2026-12-27' && heute <= '2027-01-06') || profile?.is_admin
      ? [['neujahr.html', heute >= '2027-01-01' ? '🎆 Frohes neues Jahr!' : '🎆 Silvester-Countdown', 'Feuerwerk, Wünsche & Jahresrückblick']] : [];
    // Mitglieder-Menü: „Mitmachen“ bündelt alles, wo man selbst aktiv wird
    const fans = MENUE.find(([n]) => n === 'Fans')[1];
    // Aufgeräumt (1.1.2027): jede Sache hat genau EINEN Platz
    const gruppen = [
      MENUE[0],
      ['Fans', [
        ['chat.html', 'Fan-Chat', 'Live mit anderen Fans schreiben'],
        ['postfach.html', '✉️ Postfach', 'Private Nachrichten an Team & Freunde'],
        ['mitglieder.html', 'Mitglieder', 'Alle Fans & ihre Steckbriefe'],
        ['erlebnisse.html', 'Fan-Erlebnisse', 'Konzertberichte & Fotos'],
        ['gaestebuch.html', 'Gästebuch', 'Grüße an alle'],
      ]],
      ['Mitmachen', [
        ...neujahr,
        ...(festzeit && weihnacht.length ? weihnacht : []),
        ...(VERLOSUNG_LAEUFT() || profile?.is_admin ? [['verlosung.html', '🎁 Verlosung', 'Gewinne die neue Single-CD']] : []),
        // 🧩 WIR RÄTSELN: ab Neujahr für alle im Menü (Team schon vorher; freigeschaltet wird im Admin)
        ...(heute >= '2027-01-01' || profile?.is_admin ? [['raetseln.html', '🔤 WIR RÄTSELN', 'Das tägliche Fanwort']] : []),
        ['fuer-helene.html', '🗳️ Für Helene abstimmen', 'Externe Votings mit Helene'],
        ['einladen.html', '💌 Freunde einladen', 'Hol deine Freunde ins WIR'],
      ]],
      // 🎤 Unser großes Projekt bekommt eine eigene Reihe
      ['🎤 Song Contest', [
        ['song-contest.html', 'Abstimmen', 'Aktuelle Runde & Stimmzettel'],
        ['song-contest.html#ergebnisse', 'Ergebnisse', 'Qualifikanten, Punkte & Archiv'],
        ['song-contest.html#contest-news', 'Contest-News', 'Alles rund um den Contest'],
      ]],
      MENUE.find(([n]) => n === 'Magazin'),
      ['Mein Bereich', [
        ['mein-bereich.html', 'Meine Fanwelt', 'Fanpass, Top-Listen & Steckbrief'],
        // ❄️ Fanwelt-Pass: ab Neujahr für alle (Team schon vorher)
        ...(heute >= '2027-01-01' || profile?.is_admin ? [['pass.html', '❄️ Fanwelt-Pass', 'Level, Aufgaben & Belohnungen']] : []),
        ...(SAMMELALBUM_FUER_ALLE || profile?.is_admin ? [['sammelalbum.html', '✦ Sammelalbum', heute >= '2027-01-01' ? 'Karten & Sternenstaub' : 'Karten sammeln & Punkte holen']] : []),
        ['profil.html', profile?.username || 'Mein Profil', 'Profil & Einstellungen'],
        ...(profile?.ist_autor ? [['autoren-bereich.html', '✒️ Autorenbereich', 'Dein Beitrag für „Hinter den Zeilen“']] : []),
        ...(profile?.is_admin ? [['admin.html', 'Admin', 'Verwaltung & Statistik']] : []),
        ['#abmelden', 'Abmelden', 'Bis bald!'],
      ]],
      // 🗂️ Archiv: vergangene Aktionen zum Nachschauen
      ...(!festzeit && weihnacht.length ? [['🗂️ Archiv', [
        ['weihnachten.html', '🎄 Weihnachten 2026', 'Unsere Weihnachtsbäume & Kugeln'],
        ...(heute > '2027-01-06' ? [['neujahr.html', '🎆 Silvester 2026', 'Feuerwerk, Wünsche & Rückblick']] : []),
      ]]] : [])];
    const hier = gruppen.findIndex(([, l]) => l.some(([h]) => h === menueSeite));
    header.innerHTML = `
      <div class="container header-inner">
        <a class="logo" href="index.html"><span class="logo-mark">✦</span>${esc(SITE_NAME)}</a>
        <nav class="main-nav" aria-label="Hauptmenü">
          <span class="nav-schnell">${SCHNELL.map(([h, l]) => `<a href="${h}"${aktuell(h)}>${l}</a>`).join('')}</span>
          <a class="post-knopf${menueSeite === 'postfach.html' ? ' aktiv' : ''}" href="postfach.html" aria-label="Postfach" title="Postfach">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>
            <span class="post-zahl" hidden></span></a>
          <button class="konto-knopf" type="button" aria-expanded="false" aria-controls="konto-panel" aria-label="Mein Konto öffnen">
            <span class="konto-ring" aria-hidden="true"><b>${esc((profile?.username || '?').slice(0, 1).toUpperCase())}</b></span>
            <span class="konto-text"><span class="konto-name">${esc(profile?.username || 'Mein Konto')}</span><span class="konto-balken" hidden><i></i></span></span></button>
          <button class="menue-knopf" type="button" aria-expanded="false" aria-controls="menue-panel" aria-label="Menü öffnen">
            <span class="menue-striche" aria-hidden="true"><i></i><i></i><i></i></span><span class="menue-wort">Menü</span></button>
        </nav>
      </div>
      <div class="konto-panel" id="konto-panel" hidden></div>
      <div class="menue-panel" id="menue-panel" hidden>
        <div class="container menue-raster">
          ${gruppen.map(([titel, links], i) => `<details class="menue-gruppe"${i === hier ? ' data-hier' : ''}>
            <summary>${esc(titel)}</summary>
            <ul>${links.map(([h, l, t]) => `<li><a href="${h}"${aktuell(h)}${h === '#abmelden' ? ' class="logout"' : ''}>
              <span class="menue-name">${esc(l)}</span><span class="menue-text">${esc(t)}</span></a></li>`).join('')}</ul>
          </details>`).join('')}
        </div>
      </div>`;
    document.body.prepend(header);

    // „Mein Bereich“: Reiter oben auf der Seite statt vieler Menüpunkte (wie bei „Erfolge“)
    const MEIN_REITER = [
      ['mein-bereich.html', '🏠', 'Meine Fanwelt'],
      ...(heuteISO() >= '2027-01-01' || profile?.is_admin ? [['pass.html', '❄️', 'Fanwelt-Pass']] : []),
      ...(SAMMELALBUM_FUER_ALLE || profile?.is_admin ? [['sammelalbum.html', '✦', 'Sammelalbum'], ['hall-of-fame.html', '🏆', 'Hall of Fame']] : []),
      ['fanpass.html', '🎫', 'Fanpass'],
      ['ranking.html', '🎵', 'Top-Listen'],
      ['profil.html#steckbrief', '📇', 'Steckbrief'],
      ['einladen.html', '💌', 'Freunde einladen'],
    ];
    const hauptbereich = document.querySelector('main');
    if (hauptbereich && MEIN_REITER.some(([h]) => h === page)) {
      const nav = document.createElement('nav');
      nav.className = 'erfolge-tabs mein-tabs';
      nav.setAttribute('aria-label', 'Mein Bereich');
      nav.innerHTML = MEIN_REITER.map(([h, i, l]) => `<a href="${h}"${h === page ? ' aria-current="page"' : ''}><span aria-hidden="true">${i}</span> ${l}</a>`).join('');
      hauptbereich.prepend(nav);
    }

    const knopf = header.querySelector('.menue-knopf');
    const panel = header.querySelector('.menue-panel');
    const gruppenEl = [...panel.querySelectorAll('.menue-gruppe')];
    const breit = matchMedia('(min-width: 761px)');
    const aufklappen = () => gruppenEl.forEach(g => { g.open = breit.matches || g.hasAttribute('data-hier'); });
    aufklappen();
    breit.addEventListener?.('change', aufklappen);
    // Am großen Bildschirm stehen alle Gruppen offen nebeneinander
    gruppenEl.forEach(g => g.querySelector('summary').addEventListener('click', e => { if (breit.matches) e.preventDefault(); }));
    const setzen = auf => {
      panel.hidden = !auf;
      knopf.setAttribute('aria-expanded', auf);
      knopf.querySelector('.menue-wort').textContent = auf ? 'Schließen' : 'Menü';
      knopf.setAttribute('aria-label', auf ? 'Menü schließen' : 'Menü öffnen');
      header.classList.toggle('menue-offen', auf);
      if (auf) panel.querySelector('a')?.focus({ preventScroll: true });
    };
    knopf.onclick = () => { setzen(panel.hidden); header.dispatchEvent(new Event('menue:auf')); };
    header.addEventListener('konto:auf', () => { if (!panel.hidden) setzen(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { setzen(false); knopf.focus(); } });
    document.addEventListener('click', e => { if (!panel.hidden && !header.contains(e.target)) setzen(false); });
  } else {
    header.innerHTML = `
      <div class="container header-inner">
        <a class="logo" href="index.html"><span class="logo-mark">✦</span>${esc(SITE_NAME)}</a>
        <button class="nav-toggle" aria-label="Menü öffnen" aria-expanded="false">☰</button>
        <nav class="main-nav"><a href="index.html"${aktuell('index.html')}>Start</a>
          <a href="news.html"${aktuell('news.html')}>News</a>
          ${VERLOSUNG_LAEUFT() ? `<a href="verlosung.html"${aktuell('verlosung.html')}>🎁 Verlosung</a>` : `<a href="song-contest.html"${aktuell('song-contest.html')}>🎤 Song Contest</a>`}
          <a href="ueber-uns.html"${aktuell('ueber-uns.html')}>Über uns</a>
          <span class="nav-auth"><a href="login.html"${aktuell('login.html')}>Anmelden</a>
          <a class="btn btn-small" href="login.html#registrieren">Registrieren</a></span></nav>
      </div>`;
    document.body.prepend(header);
    const toggle = header.querySelector('.nav-toggle');
    toggle.onclick = () => toggle.setAttribute('aria-expanded', header.classList.toggle('open'));
  }
  header.querySelector('.logout')?.addEventListener('click', async e => {
    e.preventDefault();
    await supabase.auth.signOut();
    location.href = 'index.html';
  });

  if (!configured) {
    const b = document.createElement('div');
    b.className = 'container';
    b.innerHTML = msgHtml('Supabase ist noch nicht verbunden: Trage Project URL und anon key in js/config.js ein (siehe README).', 'warn');
    header.after(b);
  }

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `<div class="container footer-grid">
    <div>
      <p><strong>Inoffizielle Fanseite.</strong> Diese Seite wird von Fans betrieben und steht in keiner Verbindung zu Helene Fischer, ihrem Management oder ihrer Plattenfirma.</p>
      <p>Fans aus Deutschland, Österreich, der Schweiz, den Niederlanden und von überall sind herzlich willkommen.</p>
      <p class="footer-safe">🏳️‍🌈 <strong>Safe Space:</strong> In der Fanwelt sind alle willkommen – egal, wen du liebst, woher du kommst oder wie du dich fühlst. Hass und Diskriminierung haben hier keinen Platz.</p>
    </div>
    <div class="footer-offiziell">
      <p><strong>Helene Fischer offiziell</strong></p>
      ${socialHtml()}
      <p class="meta" style="font-size:.8rem">Links zu den offiziellen Kanälen der Künstlerin.</p>
    </div>
    <div>
      <p><strong>Fragen oder Bedenken zu deinen Daten?</strong><br>Schreib uns jederzeit: ${CONTACT_EMAIL ? `<a href="mailto:${esc(CONTACT_EMAIL)}">${esc(CONTACT_EMAIL)}</a>` : 'siehe Impressum'}</p>
      <p><a class="footer-wa" href="https://whatsapp.com/channel/0029Vb9lHWdBA1evwLpd3T1k" target="_blank" rel="noopener">💬 Fanwelt-Kanal auf WhatsApp folgen</a><br><span class="meta" style="font-size:.8rem">Deine Nummer bleibt dabei unsichtbar.</span></p>
      <p><a href="ueber-uns.html">Über uns</a> · <a href="impressum.html">Impressum</a> · <a href="datenschutz.html">Datenschutz</a></p>
    </div>
  </div>`;
  document.body.append(footer);

  renderAds();
  if (profile && 'mitgliederinfo_gefragt' in profile && !profile.mitgliederinfo_gefragt && page !== 'login.html') mitgliederinfoFragen(profile);

  // Statistik: Seitenaufruf und – wenn von außen gekommen – ein neuer Besuch
  istAdmin = !!profile?.is_admin;
  const seite = page.replace('.html', '') === 'index' || page === '' ? 'start' : page.replace('.html', '');
  zaehle('seite', seite);
  let vonAussen = true;
  try { vonAussen = !document.referrer || new URL(document.referrer).host !== location.host; } catch {}
  if (vonAussen) zaehle('besuch', 'Besuch');

  // Admin: offene Chat-Meldungen als Zähler am Menüpunkt „Admin“
  if (profile?.is_admin && configured) {
    supabase.from('chat_meldungen').select('id', { count: 'exact', head: true }).eq('erledigt', false).then(({ count }) => {
      if (!count) return;
      header.querySelector('a[href="admin.html"] .menue-name')?.insertAdjacentHTML('beforeend', `<span class="nav-badge" title="Offene Chat-Meldungen" aria-label="${count} offene Meldungen">${count}</span>`);
      header.querySelector('.menue-knopf')?.insertAdjacentHTML('beforeend', `<span class="nav-badge menue-punkt" title="Offene Chat-Meldungen" aria-label="${count} offene Meldungen">${count}</span>`);
    }, () => {});
  }
  if (user && configured) import('./konto.js').then(m => m.starten(user, profile, header)).catch(() => {});   // 👤 Konto-Knopf mit Fanwelt-Pass (update-146)
  if (user && configured) import('./praesentation.js').then(m => m.starten(user, profile, page)).catch(() => {});   // ❄️ Neujahrs-Präsentation 2027
  if (user && configured) import('./chat-hinweis.js').then(m => m.starten(user, page)).catch(() => {});
  if (user && configured) {   // 🎂 Geburtstage: einmal am Tag die Gratulation im Fan-Chat anstoßen
    const tag = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
    let schon = null; try { schon = localStorage.getItem('fanwelt-geb-tick'); } catch {}
    if (schon !== tag) supabase.rpc('geburtstag_tick').then(({ error }) => { if (!error) try { localStorage.setItem('fanwelt-geb-tick', tag); } catch {} }, () => {});
  }
  if (configured) import('./menue-neu.js').then(m => m.starten(user, page)).catch(() => {});
  if (user && configured) import('./gaestebuch-hinweis.js').then(m => m.starten(user, page)).catch(() => {});
  if (user && configured) {
    if (SAMMELALBUM_FUER_ALLE || profile?.is_admin) import('./sammelalbum-popup.js').then(m => m.starten()).catch(() => {});
    else supabase.rpc('sammel_besuch').then(() => {}, () => {});   // still: nur Besuchstage mitzählen
    setTimeout(() => import('./herzen-hinweis.js').then(m => m.starten()).catch(() => {}), 1500);   // neue Herzen für eigene Erlebnisse
    setTimeout(() => import('./fanticket-popup.js').then(m => m.starten()).catch(() => {}), 2500);   // 🎟️ neue Fantickets (update-133)
  }

  if (autorFehler) document.querySelector('main')?.insertAdjacentHTML('afterbegin', `<div class="notice warn">✒️ ${esc(autorFehler)}</div>`);
  // 🎤 Song Contest: Erinnerung, solange die Stimme der laufenden Runde fehlt
  if (user) import('./hfsc-erinnerung.js').then(m => m.contestErinnerung(user, profile)).catch(() => {});
  return { user, profile };
}

// ---------- Einmalige Frage: Exklusive Mitgliederinfo per E-Mail? ----------
function mitgliederinfoFragen(profile) {
  const box = document.createElement('aside');
  box.className = 'mi-frage';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Exklusive Mitgliederinfo');
  box.innerHTML = `<p class="mi-titel">📬 Exklusive Mitgliederinfo</p>
    <p>Möchtest du per E-Mail erfahren, wenn es in der Fanwelt etwas Neues gibt – Votings, Aktionen wie den Fanpass und alles Wichtige? Höchstens etwa einmal im Monat, jederzeit abbestellbar.</p>
    <div class="actions"><button class="btn btn-small" type="button" data-mi="ja">Ja, gerne</button><button class="btn btn-ghost btn-small" type="button" data-mi="nein">Nein, danke</button></div>
    <p class="meta">Du kannst das jederzeit in deinem Profil ändern.</p>`;
  document.body.append(box);
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-mi]'); if (!b) return;
    const ja = b.dataset.mi === 'ja';
    box.querySelectorAll('button').forEach(x => { x.disabled = true; });
    const { error } = await supabase.from('profiles').update({ mitgliederinfo: ja, mitgliederinfo_gefragt: true }).eq('id', profile.id);
    box.innerHTML = error ? '<p>Das hat leider nicht geklappt – du kannst es in deinem Profil einstellen.</p>'
      : `<p>${ja ? 'Danke! Du bekommst ab jetzt die exklusive Mitgliederinfo. ❤️' : 'Alles klar – wir fragen nicht noch einmal.'}</p>`;
    setTimeout(() => box.remove(), 3500);
  });
}

// ---------- Sammelalbum: Ereignis melden (Server prüft alles selbst) ----------
export function sammelEreignis(art, schluessel) {
  if (!configured) return;
  supabase.rpc('sammel_ereignis', { p_art: art, p_schluessel: String(schluessel) })
    .then(({ error }) => { if (!error) window.dispatchEvent(new Event('fanwelt:aktion')); }, () => {});
}
// Erst melden, wenn das Ende eines Textes wirklich im Bild war (= gelesen)
export function wennGelesen(el, fn) {
  if (!el) return;
  if (!('IntersectionObserver' in window)) { fn(); return; }
  const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: .6 });
  io.observe(el);
}

// ---------- Handy: lange Seiten in aufklappbare Abschnitte teilen ----------
// Jeder Abschnitt braucht eine Überschrift (titelSel). Auf großen Bildschirmen bleibt alles offen.
export function klappbar(abschnitte, titelSel, { offen = 0 } = {}) {
  if (!matchMedia('(max-width: 640px)').matches) return;
  [...abschnitte].forEach((el, i) => {
    const t = el.querySelector(titelSel);
    if (!t) return;
    el.classList.add('klapp');
    if (i >= offen) el.classList.add('zu');
    t.classList.add('klapp-titel');
    t.setAttribute('role', 'button'); t.tabIndex = 0;
    t.setAttribute('aria-expanded', String(i < offen));
    const umschalten = () => { const zu = el.classList.toggle('zu'); t.setAttribute('aria-expanded', String(!zu)); };
    t.addEventListener('click', umschalten);
    t.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); umschalten(); } });
  });
}
