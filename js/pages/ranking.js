// „Mein Ranking“ – persönliche Top 20, nur für Admins sichtbar.
// Songs kommen aus den Titellisten der Diskografie. Ziehen am Griff (≡)
// oder mit den Pfeilen sortieren; gespeichert wird automatisch.
import { supabase, initLayout, getProfile, esc, msgHtml } from '../app.js';

const TOP = 20;
const ALLE = 'Alle Studioalben';
const root = document.getElementById('ranking');

await initLayout({ requireLogin: true });
const profile = await getProfile();
if (!profile?.is_admin) { location.replace('index.html'); throw new Error('kein Admin'); }

// ---------- Songs aus der Titelliste lesen (wie beim Fan-Voting) ----------
const KOPFZEILE = /^(cd|disc|disk|dvd|blu-?ray|bonus|bonustitel|bonustracks?|seite\s*[ab12])\s*[0-9]*\s*:?$/i;
function songsAus(trackliste) {
  const gesehen = new Set(), raus = [];
  for (let z of String(trackliste || '').split('\n')) {
    z = z.trim();
    if (!z || KOPFZEILE.test(z)) continue;
    const song = z.replace(/^\s*\d{1,3}\s*[.):\-–]?\s*/, '').replace(/\s*[([]?\d{1,2}:\d{2}[)\]]?\s*$/, '').trim();
    if (song && !gesehen.has(song.toLowerCase())) { gesehen.add(song.toLowerCase()); raus.push(song); }
  }
  return raus;
}

const { data: releases, error } = await supabase.from('releases')
  .select('titel,typ,erscheinungsdatum,cover_url,trackliste')
  .not('trackliste', 'is', null).order('erscheinungsdatum', { ascending: false });
const alben = (releases || []).filter(r => songsAus(r.trackliste).length);

if (error || !alben.length) {
  root.innerHTML = `<h1>Mein Ranking</h1>${msgHtml(error ? 'Die Diskografie konnte nicht geladen werden.' : 'Es gibt noch keine Alben mit Titelliste in der Diskografie.', 'warn')}`;
  throw new Error('keine Alben');
}

function songsFuer(album) {
  if (album !== ALLE) return songsAus(alben.find(a => a.titel === album)?.trackliste);
  const gesehen = new Set(), raus = [];
  for (const a of [...alben].filter(a => a.typ === 'Standard-Album').reverse())
    for (const s of songsAus(a.trackliste)) if (!gesehen.has(s.toLowerCase())) { gesehen.add(s.toLowerCase()); raus.push(s); }
  return raus;
}

// ---------- Oberfläche ----------
const startAlbum = (() => { try { return localStorage.getItem('ranking-album'); } catch { return null; } })();
const optionen = [...alben.map(a => a.titel), ...(alben.some(a => a.typ === 'Standard-Album') ? [ALLE] : [])];
let album = optionen.includes(startAlbum) ? startAlbum : optionen[0];
let reihe = [];

root.innerHTML = `
  <header class="rk-kopf">
    <div>
      <p class="eyebrow">Nur für dich sichtbar</p>
      <h1>Mein Ranking</h1>
      <p class="meta">Zieh die Songs am Griff <span aria-hidden="true">≡</span> nach oben oder unten – oder nutze die Pfeile. Alles oberhalb der Linie ist deine Top ${TOP}. Gespeichert wird automatisch.</p>
    </div>
    <label class="rk-wahl">Album
      <select id="rk-album">${optionen.map(o => `<option${o === album ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>
    </label>
  </header>
  <div class="rk-leiste">
    <span class="rk-status meta" id="rk-status" aria-live="polite"></span>
    <button class="btn btn-ghost btn-sm" type="button" id="rk-kopieren">Top ${TOP} kopieren</button>
    <button class="btn btn-ghost btn-sm" type="button" id="rk-reset">Zurücksetzen</button>
  </div>
  <ol class="rk-liste" id="rk-liste"></ol>`;

const liste = document.getElementById('rk-liste');
const status = document.getElementById('rk-status');

function zeichnen() {
  liste.innerHTML = reihe.map((s, i) => `
    <li class="rk-song${i < TOP ? ' rk-top' : ''}${i === TOP ? ' rk-grenze' : ''}${i < 3 ? ' rk-podest' : ''}" data-song="${esc(s)}">
      <span class="rk-griff" aria-hidden="true" title="Ziehen">≡</span>
      <span class="rk-platz">${i < TOP ? i + 1 : '–'}</span>
      <span class="rk-name">${esc(s)}</span>
      <span class="rk-pfeile">
        <button type="button" data-hoch="${i}" aria-label="${esc(s)} einen Platz nach oben"${i === 0 ? ' disabled' : ''}>↑</button>
        <button type="button" data-runter="${i}" aria-label="${esc(s)} einen Platz nach unten"${i === reihe.length - 1 ? ' disabled' : ''}>↓</button>
      </span>
    </li>`).join('');
}

// ---------- Laden & Speichern ----------
async function laden() {
  status.textContent = 'Lädt …';
  const alle = songsFuer(album);
  const { data } = await supabase.from('admin_rankings').select('songs').eq('album', album).maybeSingle();
  const gespeichert = Array.isArray(data?.songs) ? data.songs : [];
  const klein = new Set(alle.map(s => s.toLowerCase()));
  // gespeicherte Reihenfolge behalten, neue Songs hinten anhängen, gelöschte weglassen
  reihe = [...gespeichert.filter(s => klein.has(String(s).toLowerCase())),
           ...alle.filter(s => !gespeichert.some(g => String(g).toLowerCase() === s.toLowerCase()))];
  zeichnen();
  status.textContent = data ? 'Gespeichert ✓' : 'Noch nicht sortiert – leg los!';
}

let speicherTimer;
function geaendert() {
  zeichnen();
  status.textContent = 'Speichert …';
  clearTimeout(speicherTimer);
  speicherTimer = setTimeout(async () => {
    const { error } = await supabase.from('admin_rankings')
      .upsert({ album, songs: reihe, updated_at: new Date().toISOString() });
    status.textContent = error
      ? (/admin_rankings/.test(error.message || '') ? 'Bitte zuerst update-24 in Supabase ausführen.' : 'Speichern fehlgeschlagen – bitte nochmal versuchen.')
      : 'Gespeichert ✓';
  }, 700);
}

function verschieben(von, nach) {
  if (nach < 0 || nach >= reihe.length || von === nach) return;
  const [s] = reihe.splice(von, 1);
  reihe.splice(nach, 0, s);
  geaendert();
}

// ---------- Pfeile ----------
liste.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const i = Number(b.dataset.hoch ?? b.dataset.runter);
  verschieben(i, b.dataset.hoch != null ? i - 1 : i + 1);
  liste.querySelector(`[data-${b.dataset.hoch != null ? 'hoch' : 'runter'}="${b.dataset.hoch != null ? i - 1 : i + 1}"]`)?.focus();
});

// ---------- Ziehen (Maus & Finger) ----------
let zug = null;
liste.addEventListener('pointerdown', e => {
  const griff = e.target.closest('.rk-griff');
  if (!griff || zug) return;
  e.preventDefault();
  const li = griff.closest('li');
  const box = li.getBoundingClientRect();
  const geist = li.cloneNode(true);
  geist.classList.add('rk-geist');
  Object.assign(geist.style, { width: box.width + 'px', left: box.left + 'px', top: box.top + 'px' });
  document.body.append(geist);
  li.classList.add('rk-loch');
  zug = { li, geist, versatz: e.clientY - box.top, start: [...liste.children].indexOf(li), y: e.clientY, id: e.pointerId };
  griff.setPointerCapture(e.pointerId);
  scrollSchleife();
});

liste.addEventListener('pointermove', e => {
  if (!zug || e.pointerId !== zug.id) return;
  zug.y = e.clientY;
  zug.geist.style.top = (e.clientY - zug.versatz) + 'px';
  einsortieren();
});

function einsortieren() {
  const andere = [...liste.children].filter(x => x !== zug.li);
  const ziel = andere.find(x => { const r = x.getBoundingClientRect(); return zug.y < r.top + r.height / 2; });
  if (ziel) { if (zug.li.nextElementSibling !== ziel) liste.insertBefore(zug.li, ziel); }
  else if (liste.lastElementChild !== zug.li) liste.append(zug.li);
}

function scrollSchleife() {
  if (!zug) return;
  const rand = 70, h = window.innerHeight;
  if (zug.y < rand) window.scrollBy(0, -Math.ceil((rand - zug.y) / 5));
  else if (zug.y > h - rand) window.scrollBy(0, Math.ceil((zug.y - (h - rand)) / 5));
  einsortieren();
  requestAnimationFrame(scrollSchleife);
}

function loslassen(e) {
  if (!zug || e.pointerId !== zug.id) return;
  const nach = [...liste.children].indexOf(zug.li);
  zug.geist.remove();
  zug.li.classList.remove('rk-loch');
  const von = zug.start;
  zug = null;
  if (nach !== von) verschieben(von, nach); else zeichnen();
}
liste.addEventListener('pointerup', loslassen);
liste.addEventListener('pointercancel', loslassen);

// ---------- Album wechseln, Kopieren, Zurücksetzen ----------
document.getElementById('rk-album').addEventListener('change', e => {
  album = e.target.value;
  try { localStorage.setItem('ranking-album', album); } catch {}
  laden();
});

document.getElementById('rk-kopieren').addEventListener('click', async () => {
  const text = `Meine Top ${Math.min(TOP, reihe.length)} – ${album}\n\n` + reihe.slice(0, TOP).map((s, i) => `${i + 1}. ${s}`).join('\n');
  try { await navigator.clipboard.writeText(text); status.textContent = 'Kopiert – du kannst es jetzt einfügen ✓'; }
  catch { status.textContent = 'Kopieren hat nicht geklappt.'; }
});

document.getElementById('rk-reset').addEventListener('click', () => {
  if (!confirm(`Reihenfolge für „${album}“ wirklich auf die Album-Reihenfolge zurücksetzen?`)) return;
  reihe = songsFuer(album);
  geaendert();
});

laden();
