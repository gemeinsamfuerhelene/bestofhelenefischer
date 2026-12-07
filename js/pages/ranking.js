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
// 20 leere Plätze + alle Songs als „Puzzleteile“. Teile per Ziehen (Maus/Finger)
// auf einen Platz legen – oder antippen und dann den Platz antippen.
const startAlbum = (() => { try { return localStorage.getItem('ranking-album'); } catch { return null; } })();
const optionen = [...alben.map(a => a.titel), ...(alben.some(a => a.typ === 'Standard-Album') ? [ALLE] : [])];
let album = optionen.includes(startAlbum) ? startAlbum : optionen[0];
let alleSongs = [];
let plaetze = Array(TOP).fill(null);
let gewaehlt = null;   // angetipptes Teil: { song, von: 'pool' | Platzindex }

root.innerHTML = `
  <header class="rk-kopf">
    <div>
      <p class="eyebrow">Nur für dich sichtbar</p>
      <h1>Mein Ranking</h1>
      <p class="meta">Zieh die Songs wie Puzzleteile auf deine Plätze – oder tippe einen Song an und dann den Platz. Teile auf einem Platz kannst du weiterschieben, tauschen oder mit × zurücklegen. Gespeichert wird automatisch.</p>
    </div>
    <label class="rk-wahl">Album
      <select id="rk-album">${optionen.map(o => `<option${o === album ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>
    </label>
  </header>
  <div class="rk-leiste">
    <span class="rk-status meta" id="rk-status" aria-live="polite"></span>
    <button class="btn btn-ghost btn-sm" type="button" id="rk-kopieren">Top ${TOP} kopieren</button>
    <button class="btn btn-ghost btn-sm" type="button" id="rk-reset">Alles leeren</button>
  </div>
  <div class="rk-feld">
    <ol class="rk-plaetze" id="rk-plaetze"></ol>
    <section class="rk-pool-box" aria-label="Songs">
      <p class="rk-pool-titel"><span>Songs</span> <span class="meta" id="rk-zahl"></span></p>
      <div class="rk-pool" id="rk-pool"></div>
    </section>
  </div>`;

const platzListe = document.getElementById('rk-plaetze');
const pool = document.getElementById('rk-pool');
const status = document.getElementById('rk-status');

const teil = (s, von) => `<span class="rk-teil${gewaehlt && gewaehlt.song === s ? ' gewaehlt' : ''}" role="button" tabindex="0" data-song="${esc(s)}" data-von="${von}">${esc(s)}</span>`;

function zeichnen() {
  platzListe.innerHTML = plaetze.map((s, i) => `
    <li class="rk-slot${s ? ' voll' : ''}${i < 3 ? ' rk-podest' : ''}" data-platz="${i}">
      <span class="rk-platz">${i + 1}</span>
      ${s ? teil(s, i) + `<button class="rk-weg" type="button" data-weg="${i}" aria-label="${esc(s)} zurücklegen">×</button>`
          : `<span class="rk-leer">${gewaehlt ? 'Hier ablegen' : 'frei'}</span>`}
    </li>`).join('');
  const frei = alleSongs.filter(s => !plaetze.includes(s));
  pool.innerHTML = frei.length ? frei.map(s => teil(s, 'pool')).join('') : '<p class="meta rk-pool-leer">Alle Songs sind verteilt 🎉</p>';
  document.getElementById('rk-zahl').textContent = `${plaetze.filter(Boolean).length} von ${Math.min(TOP, alleSongs.length)} Plätzen vergeben`;
  document.querySelector('.rk-feld').classList.toggle('rk-wahl-aktiv', !!gewaehlt);
}

// ---------- Laden & Speichern ----------
async function laden() {
  status.textContent = 'Lädt …';
  gewaehlt = null;
  alleSongs = songsFuer(album);
  const { data } = await supabase.from('admin_rankings').select('songs').eq('album', album).maybeSingle();
  const gespeichert = Array.isArray(data?.songs?.plaetze) ? data.songs.plaetze : [];
  plaetze = Array.from({ length: TOP }, (_, i) => {
    const s = gespeichert[i];
    const treffer = s && alleSongs.find(x => x.toLowerCase() === String(s).toLowerCase());
    return treffer || null;
  });
  zeichnen();
  status.textContent = plaetze.some(Boolean) ? 'Gespeichert ✓' : 'Noch leer – leg los!';
}

let speicherTimer;
function geaendert() {
  gewaehlt = null;
  zeichnen();
  status.textContent = 'Speichert …';
  clearTimeout(speicherTimer);
  speicherTimer = setTimeout(async () => {
    const { error } = await supabase.from('admin_rankings')
      .upsert({ album, songs: { plaetze }, updated_at: new Date().toISOString() });
    status.textContent = error
      ? (/admin_rankings/.test(error.message || '') ? 'Bitte zuerst update-24 in Supabase ausführen.' : 'Speichern fehlgeschlagen – bitte nochmal versuchen.')
      : 'Gespeichert ✓';
  }, 600);
}

// Teil ablegen: ziel = Platzindex oder 'pool'
function ablegen(song, von, ziel) {
  if (ziel === von) return zeichnen();
  if (ziel === 'pool') { if (von !== 'pool') plaetze[von] = null; return geaendert(); }
  const vorher = plaetze[ziel];
  plaetze[ziel] = song;
  if (von !== 'pool') plaetze[von] = vorher;          // Tauschen zwischen zwei Plätzen
  geaendert();                                        // aus dem Pool: der verdrängte Song geht automatisch zurück
}

// ---------- Antippen ----------
document.querySelector('.rk-feld').addEventListener('click', e => {
  if (gezogen) return;
  const weg = e.target.closest('[data-weg]');
  if (weg) { plaetze[Number(weg.dataset.weg)] = null; return geaendert(); }
  const t = e.target.closest('.rk-teil');
  const slot = e.target.closest('.rk-slot');
  if (gewaehlt) {
    if (t && t.dataset.song === gewaehlt.song) { gewaehlt = null; return zeichnen(); }
    if (slot) return ablegen(gewaehlt.song, gewaehlt.von, Number(slot.dataset.platz));
    if (e.target.closest('.rk-pool-box')) return ablegen(gewaehlt.song, gewaehlt.von, 'pool');
  }
  if (t) { gewaehlt = { song: t.dataset.song, von: t.dataset.von === 'pool' ? 'pool' : Number(t.dataset.von) }; zeichnen(); }
});
document.querySelector('.rk-feld').addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.rk-teil, .rk-slot')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Escape' && gewaehlt) { gewaehlt = null; zeichnen(); }
});

// ---------- Ziehen (Maus & Finger) ----------
let zug = null, gezogen = false;
document.querySelector('.rk-feld').addEventListener('pointerdown', e => {
  const t = e.target.closest('.rk-teil');
  if (!t || zug || e.button > 0) return;
  zug = { t, song: t.dataset.song, von: t.dataset.von === 'pool' ? 'pool' : Number(t.dataset.von),
          x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId, geist: null };
  gezogen = false;
});

window.addEventListener('pointermove', e => {
  if (!zug || e.pointerId !== zug.id) return;
  zug.x = e.clientX; zug.y = e.clientY;
  if (!zug.geist) {
    if (Math.hypot(zug.x - zug.x0, zug.y - zug.y0) < 6) return;   // erst ab kleiner Bewegung = Ziehen
    const box = zug.t.getBoundingClientRect();
    zug.dx = zug.x0 - box.left; zug.dy = zug.y0 - box.top;
    zug.geist = zug.t.cloneNode(true);
    zug.geist.classList.add('rk-geist');
    zug.geist.style.width = box.width + 'px';
    document.body.append(zug.geist);
    zug.t.classList.add('rk-loch');
    gezogen = true;
    scrollSchleife();
  }
  e.preventDefault();
  zug.geist.style.left = (zug.x - zug.dx) + 'px';
  zug.geist.style.top = (zug.y - zug.dy) + 'px';
  markieren();
}, { passive: false });

function zielUnter() {
  const el = document.elementFromPoint(zug.x, zug.y);
  const slot = el?.closest('.rk-slot');
  if (slot) return { el: slot, ziel: Number(slot.dataset.platz) };
  const p = el?.closest('.rk-pool-box');
  return p ? { el: p, ziel: 'pool' } : null;
}
function markieren() {
  document.querySelectorAll('.rk-drueber').forEach(x => x.classList.remove('rk-drueber'));
  zielUnter()?.el.classList.add('rk-drueber');
}

function scrollSchleife() {
  if (!zug?.geist) return;
  const rand = 80, h = window.innerHeight;
  if (zug.y < rand) window.scrollBy(0, -Math.ceil((rand - zug.y) / 4));
  else if (zug.y > h - rand && !document.elementFromPoint(zug.x, zug.y)?.closest('.rk-pool-box')) window.scrollBy(0, Math.ceil((zug.y - (h - rand)) / 4));
  markieren();
  requestAnimationFrame(scrollSchleife);
}

function loslassen(e) {
  if (!zug || e.pointerId !== zug.id) return;
  const z = zug; zug = null;
  if (!z.geist) return;                                   // nur angetippt → Klick übernimmt
  const ziel = (() => { zug = z; const r = zielUnter(); zug = null; return r; })();
  z.geist.remove();
  document.querySelectorAll('.rk-drueber').forEach(x => x.classList.remove('rk-drueber'));
  if (ziel) ablegen(z.song, z.von, ziel.ziel); else zeichnen();
  setTimeout(() => { gezogen = false; }, 0);
}
window.addEventListener('pointerup', loslassen);
window.addEventListener('pointercancel', loslassen);

// ---------- Album wechseln, Kopieren, Leeren ----------
document.getElementById('rk-album').addEventListener('change', e => {
  album = e.target.value;
  try { localStorage.setItem('ranking-album', album); } catch {}
  laden();
});

document.getElementById('rk-kopieren').addEventListener('click', async () => {
  const text = `Meine Top ${TOP} – ${album}\n\n` + plaetze.map((s, i) => s ? `${i + 1}. ${s}` : null).filter(Boolean).join('\n');
  try { await navigator.clipboard.writeText(text); status.textContent = 'Kopiert – du kannst es jetzt einfügen ✓'; }
  catch { status.textContent = 'Kopieren hat nicht geklappt.'; }
});

document.getElementById('rk-reset').addEventListener('click', () => {
  if (!confirm(`Alle Plätze für „${album}“ leeren?`)) return;
  plaetze = Array(TOP).fill(null);
  geaendert();
});

laden();
