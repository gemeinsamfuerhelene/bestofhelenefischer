// „Meine Top-Listen“ – persönliche Rankings für alle Mitglieder.
// Jede Liste ist privat, bis das Mitglied sie fürs eigene Profil freigibt.
// Songs kommen aus den Titellisten der Diskografie. Ziehen am Griff (≡)
// oder mit den Pfeilen sortieren; gespeichert wird automatisch.
import { supabase, initLayout, getProfile, esc, msgHtml } from '../app.js';

const TOP = 20;              // nur für „Alle Studioalben“ – einzelne Alben haben so viele Plätze wie Songs
const ALLE = 'Alle Studioalben';
const root = document.getElementById('ranking');

await initLayout({ requireLogin: true });
const profile = (await getProfile()) || {};
let oeffentlich = false;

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

// Hauptautoren der Songs (update-34) – Vorschlag für den Platz-1-Song
const AUTOREN = new Map();
{
  const { data } = await supabase.from('song_autoren').select('autor,instagram,songs').order('id');
  for (const a of data || []) for (const s of String(a.songs || '').split('\n').map(x => x.trim().toLowerCase()).filter(Boolean))
    { const l = AUTOREN.get(s) || []; if (!l.some(x => x.autor === a.autor)) l.push({ autor: a.autor, insta: a.instagram ? '@' + a.instagram.replace(/^@/, '') : '' }); AUTOREN.set(s, l); }
}
// Alle Songwriter eines Songs – jeder Song hat meist mehrere, alle werden genannt
const autorVorschlag = () => {
  const l = (plaetze[0] && AUTOREN.get(plaetze[0].toLowerCase())) || [];
  return l.length ? { namen: l.map(a => a.autor), instas: l.map(a => a.insta).filter(Boolean) } : null;
};
const eigenerAutor = () => !!extra.autor && !!plaetze[0] && extra.autor_fuer === plaetze[0];
const trennen = (t, re) => String(t || '').split(re).map(x => x.trim()).filter(Boolean);
const autorJetzt = () => eigenerAutor()
  ? { namen: trennen(extra.autor, /\s*(?:,|&|\bund\b)\s*/), instas: trennen(extra.autor_insta, /[\s,]+/).map(i => '@' + i.replace(/^@+/, '')) }
  : (autorVorschlag() || { namen: [], instas: [] });
// „A“, „A & B“, „A, B & C“, ab vier: „A, B, C u. a.“
const namenText = n => n.length <= 1 ? (n[0] || '') : n.length <= 3 ? n.slice(0, -1).join(', ') + ' & ' + n[n.length - 1] : n.slice(0, 3).join(', ') + ' u. a.';

if (error || !alben.length) {
  root.innerHTML = `<h1>Meine Top-Listen</h1>${msgHtml(error ? 'Die Diskografie konnte nicht geladen werden.' : 'Es gibt noch keine Alben mit Titelliste in der Diskografie.', 'warn')}`;
  throw new Error('keine Alben');
}

function songsFuer(album) {
  if (album !== ALLE) return songsAus(alben.find(a => a.titel === album)?.trackliste);
  const gesehen = new Set(), raus = [];
  for (const a of [...alben].filter(a => a.typ === 'Standard-Album').reverse())
    for (const s of songsAus(a.trackliste)) if (!gesehen.has(s.toLowerCase())) { gesehen.add(s.toLowerCase()); raus.push(s); }
  return raus;
}

// Farbwelten fürs Bild (pro Album wählbar und gespeichert)
const FARBEN = [['WIR-Rot', '#b5121b'], ['Bordeaux', '#6d0f2a'], ['Rosé', '#c2456e'], ['Violett', '#5b2a86'], ['Nachtblau', '#1d2f6f'],
  ['Himmelblau', '#2f7fc1'], ['Türkis', '#0f8b8d'], ['Smaragd', '#1e6b4f'], ['Gold', '#8c6a12'], ['Kupfer', '#b5562b'], ['Graphit', '#2b2b33']];
const STANDARD_FARBE = '#b5121b';

// ---------- Oberfläche ----------
// Leere Plätze (so viele wie Songs) + alle Songs als „Puzzleteile“. Teile per Ziehen (Maus/Finger)
// auf einen Platz legen – oder antippen und dann den Platz antippen.
const startAlbum = new URLSearchParams(location.search).get('album') || (() => { try { return localStorage.getItem('ranking-album'); } catch { return null; } })();
const optionen = alben.map(a => a.titel);   // „Alle Studioalben“ gibt es nicht mehr – jedes Album wird einzeln gerankt
let album = optionen.includes(startAlbum) ? startAlbum : optionen[0];
let alleSongs = [];
let anzahl = TOP;           // Plätze = Anzahl Songs (bei „Alle Studioalben“ höchstens 20)
let plaetze = Array(TOP).fill(null);
let extra = { name: '', insta: '', text: '', sterne: 0, farbe: '', autor: '', autor_insta: '', autor_fuer: '' };
let gewaehlt = null;   // angetipptes Teil: { song, von: 'pool' | Platzindex }

root.innerHTML = `
  <header class="rk-kopf">
    <div>
      <p class="eyebrow" id="rk-sicht">Nur für dich sichtbar</p>
      <h1>Meine Top-Listen</h1>
      <p class="meta">Zieh die Songs wie Puzzleteile auf deine Plätze – oder tippe einen Song an und dann den Platz. Teile auf einem Platz kannst du weiterschieben, tauschen oder mit × zurücklegen. Gespeichert wird automatisch.</p>
    </div>
    <div class="rk-wahl-box">
      <label class="rk-wahl">Album
        <select id="rk-album">${optionen.map(o => `<option${o === album ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>
      </label>
      <label class="check rk-oeffentlich"><input type="checkbox" id="rk-oeffentlich"> Auf meinem Profil zeigen</label>
    </div>
  </header>
  <div class="rk-leiste">
    <span class="rk-status meta" id="rk-status" aria-live="polite"></span>
    <button class="btn btn-ghost btn-sm" type="button" id="rk-kopieren">Liste kopieren</button>
    <button class="btn btn-ghost btn-sm" type="button" id="rk-reset">Alles leeren</button>
  </div>
  <div class="rk-feld">
    <ol class="rk-plaetze" id="rk-plaetze"></ol>
    <section class="rk-pool-box" aria-label="Songs">
      <p class="rk-pool-titel"><span>Songs</span> <span class="meta" id="rk-zahl"></span></p>
      <div class="rk-pool" id="rk-pool"></div>
    </section>
  </div>
  <section class="card rk-bild" aria-labelledby="rk-bild-titel">
    <h2 id="rk-bild-titel">Dein Ranking als Bild</h2>
    <p class="meta">Im „WIR“-Stil zum Teilen auf Instagram oder WhatsApp. Das Bild entsteht direkt hier – es wird nichts hochgeladen.</p>
    <form class="form rk-bild-form" id="rk-form" onsubmit="return false">
      <label>Name <input name="name" maxlength="40" autocomplete="off"></label>
      <label>Instagram <span class="meta">(optional)</span> <input name="insta" maxlength="31" placeholder="@deinname" autocomplete="off"></label>
      <fieldset class="rk-sterne-feld"><legend>Wie viele Sterne gibst du dem Album insgesamt?</legend>
        <div class="rk-sterne" id="rk-sterne">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-stern="${n}" aria-label="${n} von 5 Sternen">★</button>`).join('')}</div>
      </fieldset>
      <fieldset class="rk-autor rk-breit"><legend>✍️ Songwriter deines Platz-1-Songs</legend>
        <p class="meta" id="rk-autor-info">Leg zuerst einen Song auf Platz 1.</p>
        <div class="rk-autor-felder">
          <label>Name <input name="autor" maxlength="160" autocomplete="off"></label>
          <label>Instagram <input name="autor_insta" maxlength="160" placeholder="@name @name2" autocomplete="off"></label>
        </div>
      </fieldset>
      <label>Format <select name="format"><option value="story">Story (1080 × 1920)</option><option value="post">Beitrag (1080 × 1350)</option></select></label>
      <label class="rk-breit">Ein paar Worte dazu <span class="meta">(optional, max. 220 Zeichen)</span>
        <textarea name="text" maxlength="220" rows="3" placeholder="z. B. Mir fiel die Entscheidung echt schwer – jeder Song erzählt seine eigene Geschichte …"></textarea></label>
      <fieldset class="rk-farbe-feld rk-breit"><legend>Farbe passend zum Album</legend>
        <div class="rk-farben" id="rk-farben">
          ${FARBEN.map(([n, f]) => `<button type="button" class="rk-farbe" data-farbe="${f}" style="--f:${f}" aria-label="${n}" title="${n}"></button>`).join('')}
          <label class="rk-farbe rk-eigene" title="Eigene Farbe"><input type="color" id="rk-farbwahl" aria-label="Eigene Farbe wählen"><span aria-hidden="true">+</span></label>
        </div>
        <button class="link-knopf" type="button" id="rk-cover-farbe">Farbe aus dem Albumcover übernehmen</button>
      </fieldset>
    </form>
    <div class="rk-vorschau">
      <p class="rk-vorschau-titel">Vorschau <span class="meta">– zum Vergrößern antippen</span></p>
      <canvas id="rk-canvas" width="1080" height="1920" aria-label="Vorschau deines Ranking-Bildes"></canvas>
      <button class="btn" type="button" id="rk-bild-los">Bild herunterladen</button>
      <p class="rk-tipp" id="rk-tipp" hidden></p>
      <button class="btn btn-ghost btn-sm" type="button" id="rk-text-kopieren">Text zum Posten kopieren</button>
    </div>
  </section>`;

const platzListe = document.getElementById('rk-plaetze');
const pool = document.getElementById('rk-pool');
const status = document.getElementById('rk-status');

const teil = (s, von) => `<span class="rk-teil${gewaehlt && gewaehlt.song === s ? ' gewaehlt' : ''}" role="button" tabindex="0" data-song="${esc(s)}" data-von="${von}">${esc(s)}</span>`;

function zeichnen() {
  vorschauPlanen();
  platzListe.innerHTML = plaetze.map((s, i) => `
    <li class="rk-slot${s ? ' voll' : ''}${i < 3 ? ' rk-podest' : ''}" data-platz="${i}">
      <span class="rk-platz">${i + 1}</span>
      ${s ? teil(s, i) + `<button class="rk-weg" type="button" data-weg="${i}" aria-label="${esc(s)} zurücklegen">×</button>`
          : `<span class="rk-leer">${gewaehlt ? 'Hier ablegen' : 'frei'}</span>`}
    </li>`).join('');
  const frei = alleSongs.filter(s => !plaetze.includes(s));
  pool.innerHTML = frei.length ? frei.map(s => teil(s, 'pool')).join('') : '<p class="meta rk-pool-leer">Alle Songs sind verteilt 🎉</p>';
  document.getElementById('rk-zahl').textContent = `${plaetze.filter(Boolean).length} von ${anzahl} Plätzen vergeben`;
  document.querySelector('.rk-feld').classList.toggle('rk-wahl-aktiv', !!gewaehlt);
  if (typeof autorZeigen === 'function' && document.getElementById('rk-autor-info')) autorZeigen();
}

// ---------- Laden & Speichern ----------
const speichern = () => supabase.from('rankings')
  .upsert({ album, songs: { plaetze, ...extra }, oeffentlich, updated_at: new Date().toISOString() }, { onConflict: 'user_id,album' })
  .then(r => { if (!r.error) window.dispatchEvent(new Event('fanwelt:aktion')); return r; });   // Sammelalbum prüft neue Karten

function sichtZeigen() {
  document.getElementById('rk-oeffentlich').checked = oeffentlich;
  document.getElementById('rk-sicht').textContent = oeffentlich ? 'Auf deinem Profil sichtbar für Mitglieder' : 'Nur für dich sichtbar';
}
document.getElementById('rk-oeffentlich').addEventListener('change', e => {
  oeffentlich = e.target.checked;
  sichtZeigen();
  geaendertOhneNeuzeichnen();
});
async function laden() {
  status.textContent = 'Lädt …';
  gewaehlt = null;
  alleSongs = songsFuer(album);
  const { data } = await supabase.from('rankings').select('songs,oeffentlich').eq('album', album).maybeSingle();
  oeffentlich = !!data?.oeffentlich;
  sichtZeigen();
  const gespeichert = Array.isArray(data?.songs?.plaetze) ? data.songs.plaetze : [];
  anzahl = album === ALLE ? Math.min(TOP, alleSongs.length) : alleSongs.length;   // Live-/Deluxe-Alben: alle Songs rankbar
  extra = { name: data?.songs?.name ?? profile.username ?? '', insta: data?.songs?.insta ?? profile.instagram ?? '', text: data?.songs?.text ?? '', sterne: Number(data?.songs?.sterne) || 0, farbe: data?.songs?.farbe || '', autor: data?.songs?.autor ?? '', autor_insta: data?.songs?.autor_insta ?? '', autor_fuer: data?.songs?.autor_fuer ?? '' };
  formFuellen();
  plaetze = Array.from({ length: anzahl }, (_, i) => {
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
    speicherTimer = null;
    const { error } = await speichern();
    status.textContent = error
      ? (/rankings/.test(error.message || '') ? 'Die Top-Listen werden gerade eingerichtet – bitte versuch es später nochmal.' : 'Speichern fehlgeschlagen – bitte nochmal versuchen.')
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
document.getElementById('rk-album').addEventListener('change', async e => {
  // Noch nicht gespeicherte Änderungen zuerst für das ALTE Album sichern
  if (speicherTimer || extraTimer) {
    clearTimeout(speicherTimer); clearTimeout(extraTimer); speicherTimer = extraTimer = null;
    await speichern();
  }
  album = e.target.value;
  try { localStorage.setItem('ranking-album', album); } catch {}
  laden();
});

document.getElementById('rk-kopieren').addEventListener('click', async () => {
  const text = `Meine Top ${anzahl} – ${album}\n\n` + plaetze.map((s, i) => s ? `${i + 1}. ${s}` : null).filter(Boolean).join('\n');
  try { await navigator.clipboard.writeText(text); status.textContent = 'Kopiert – du kannst es jetzt einfügen ✓'; }
  catch { status.textContent = 'Kopieren hat nicht geklappt.'; }
});

document.getElementById('rk-reset').addEventListener('click', () => {
  if (!confirm(`Alle Plätze für „${album}“ leeren?`)) return;
  plaetze = Array(anzahl).fill(null);
  geaendert();
});


// =====================================================================
//  Bild im „WIR“-Stil (Canvas)
// =====================================================================
const form = document.getElementById('rk-form');
const canvas = document.getElementById('rk-canvas');
const ctx = canvas.getContext('2d');
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive';
const ROT = '#a3101a';

function formFuellen() {
  form.name.value = extra.name; form.insta.value = extra.insta; form.text.value = extra.text;
  autorZeigen();
  sterneZeigen();
  farbeZeigen();
  if (!extra.farbe) coverFarbe(false);
}
function farbeZeigen() {
  const f = (extra.farbe || STANDARD_FARBE).toLowerCase();
  document.querySelectorAll('#rk-farben .rk-farbe[data-farbe]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.farbe === f)));
  const eigen = document.querySelector('.rk-eigene');
  const istEigen = !FARBEN.some(([, x]) => x === f);
  eigen.classList.toggle('an', istEigen);
  eigen.style.setProperty('--f', istEigen ? f : 'transparent');
  document.getElementById('rk-farbwahl').value = f;
}
function farbeSetzen(f, speichern = true) {
  extra.farbe = f;
  farbeZeigen();
  if (speichern) speichernExtra(); else vorschauPlanen();
}
document.getElementById('rk-farben').addEventListener('click', e => {
  const b = e.target.closest('[data-farbe]'); if (b) farbeSetzen(b.dataset.farbe);
});
document.getElementById('rk-farbwahl').addEventListener('input', e => farbeSetzen(e.target.value));
document.getElementById('rk-cover-farbe').addEventListener('click', () => coverFarbe(true));

// Durchschnittliche, kräftige Farbe aus dem Cover lesen
async function coverFarbe(gezielt) {
  const r = alben.find(a => a.titel === album);
  const url = r?.cover_url;
  if (!url) { if (gezielt) status.textContent = 'Für dieses Album ist kein Cover hinterlegt.'; return; }
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 40;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, 40, 40);
    const d = x.getImageData(0, 0, 40, 40).data;
    let R = 0, G = 0, B = 0, W = 0;
    for (let i = 0; i < d.length; i += 4) {
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      const w = (mx - mn) / 255 * (mx > 40 && mx < 245 ? 1 : .1) + .02;   // kräftige Töne zählen mehr
      R += d[i] * w; G += d[i + 1] * w; B += d[i + 2] * w; W += w;
    }
    const hex = '#' + [R, G, B].map(v => Math.round(v / W).toString(16).padStart(2, '0')).join('');
    if (album === r.titel) farbeSetzen(abdunkeln(hex), gezielt);
    if (gezielt) status.textContent = 'Farbe aus dem Cover übernommen ✓';
  } catch {
    if (gezielt) status.textContent = 'Die Farbe konnte aus diesem Cover nicht gelesen werden – wähle einfach eine aus.';
  }
}

// ---------- Farbrechnungen ----------
function hexZuHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  }
  return [h, s * 100, l * 100];
}
const hsl = (h, s, l) => `hsl(${h.toFixed(0)}, ${Math.max(0, Math.min(100, s)).toFixed(0)}%, ${Math.max(0, Math.min(100, l)).toFixed(0)}%)`;
function abdunkeln(hex) {                      // damit weiße Schrift immer gut lesbar bleibt
  const [h, s, l] = hexZuHsl(hex);
  const L = Math.min(l, 42), S = Math.max(s, 35);
  const c = (1 - Math.abs(2 * L / 100 - 1)) * S / 100, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = L / 100 - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
function palette(hex) {
  const [h, s, l] = hexZuHsl(hex || STANDARD_FARBE);
  const gelb = h > 35 && h < 75;                 // Gelb/Gold wirkt schnell zu hell für weiße Schrift
  const L = gelb ? Math.min(l, 30) : l;
  return { hell: hsl(h, s + 5, Math.min(L + 13, gelb ? 40 : 60)), mitte: hsl(h, s, L), dunkel: hsl(h, s, L * .45), text: hsl(h, Math.max(s, 50), Math.min(L, 36)) };
}
function sterneZeigen() {
  document.querySelectorAll('#rk-sterne button').forEach(b => b.classList.toggle('an', Number(b.dataset.stern) <= extra.sterne));
}
document.getElementById('rk-sterne').addEventListener('click', e => {
  const b = e.target.closest('[data-stern]'); if (!b) return;
  const n = Number(b.dataset.stern);
  extra.sterne = extra.sterne === n ? 0 : n;     // nochmal tippen = keine Sterne
  sterneZeigen(); speichernExtra();
});
form.addEventListener('input', e => {
  if (e.target.name === 'format') return vorschauPlanen();
  extra.name = form.name.value.trim(); extra.insta = form.insta.value.trim().replace(/^@?/, form.insta.value.trim() ? '@' : ''); extra.text = form.text.value.trim();
  if (e.target.name === 'autor' || e.target.name === 'autor_insta') {
    extra.autor = form.autor.value.trim();
    extra.autor_insta = trennen(form.autor_insta.value, /[\s,]+/).map(i => '@' + i.replace(/^@+/, '')).join(' ');
    extra.autor_fuer = plaetze[0] || '';
    if (!extra.autor) extra.autor_insta = '';
    autorZeigen(false);
  }
  speichernExtra();
});
form.format.addEventListener('change', vorschauPlanen);
let extraTimer;
function speichernExtra() { clearTimeout(extraTimer); extraTimer = setTimeout(geaendertOhneNeuzeichnen, 500); vorschauPlanen(); }
function geaendertOhneNeuzeichnen() {
  extraTimer = null;
  status.textContent = 'Speichert …';
  speichern().then(({ error }) => { status.textContent = error ? 'Speichern fehlgeschlagen – bitte nochmal versuchen.' : 'Gespeichert ✓'; });
}

// Autor-Felder: eigener Eintrag hat Vorrang, sonst Vorschlag aus „Song-Autoren“
function autorZeigen(felder = true) {
  const v = autorVorschlag(), a = autorJetzt();
  if (felder) { form.autor.value = eigenerAutor() ? extra.autor : ''; form.autor_insta.value = eigenerAutor() ? extra.autor_insta : ''; }
  form.autor.placeholder = v ? v.namen.join(', ') : 'z. B. Name, Name';
  form.autor_insta.placeholder = v?.instas.length ? v.instas.join(' ') : '@name @name2';
  const info = document.getElementById('rk-autor-info');
  info.textContent = !plaetze[0] ? 'Leg zuerst einen Song auf Platz 1.'
    : eigenerAutor() ? `Dein eigener Eintrag für „${plaetze[0]}“ – erscheint auf deinem Bild.${v ? ` Bei uns hinterlegt: ${namenText(v.namen)}.` : ''}`
    : v ? `„${plaetze[0]}“ wurde geschrieben von ${namenText(v.namen)} – steht schon auf deinem Bild. Du kannst es überschreiben.`
    : `Wer hat „${plaetze[0]}“ geschrieben? Trag die Namen (mit Komma getrennt) und, wenn du magst, ihr Instagram ein – dann stehen sie auf deinem Bild.`;
  // Eigener Eintrag vorhanden, aber wir kennen die Songwriter: Knopf zum Zurücksetzen
  if (eigenerAutor() && v) {
    const k = document.createElement('button');
    k.type = 'button'; k.className = 'btn btn-ghost btn-sm rk-autor-zurueck'; k.textContent = 'Hinterlegte Songwriter verwenden';
    k.addEventListener('click', () => { extra.autor = ''; extra.autor_insta = ''; extra.autor_fuer = ''; autorZeigen(); speichernExtra(); });
    info.append(' ', k);
  }
  const tipp = document.getElementById('rk-tipp');
  tipp.hidden = !a.instas.length;
  tipp.innerHTML = a.instas.length ? `💡 Markiere beim Posten auch ${a.instas.map(i => `<strong>${esc(i)}</strong>`).join(' ')} – so sehen die Songwriter, wie sehr ihr den Song liebt! Am einfachsten: „Text zum Posten kopieren“ – da sind alle Markierungen schon drin. 🤍` : '';
}

// Fertiger Beitragstext mit Markierungen – einfach bei Instagram einfügen
function postText() {
  const a = autorJetzt(), titel = album === ALLE ? 'allen Studioalben' : `„${album}“`;
  const zeilen = [`Meine Top ${anzahl} aus ${titel} 🎶❤️`];
  if (plaetze[0]) zeilen.push('', `🥇 Platz 1: ${plaetze[0]}`);
  if (plaetze[0] && a.namen.length) zeilen.push(`✍️ Geschrieben von ${namenText(a.namen)} – danke für diesen Song!`);
  if (plaetze[0] && a.instas.length) zeilen.push(a.instas.join(' '));
  if (extra.text) zeilen.push('', `„${extra.text}“`);
  zeilen.push('', 'Puzzle deine eigene Top-Liste auf helene-fanwelt.de 🧩', '@helene_fischer_fanwelt', '', '#HeleneFischer #Fanwelt #TopListe');
  return zeilen.join('\n');
}
document.getElementById('rk-text-kopieren').addEventListener('click', async e => {
  const knopf = e.currentTarget, alt = 'Text zum Posten kopieren';
  try { await navigator.clipboard.writeText(postText()); knopf.textContent = 'Kopiert ✓ – jetzt bei Instagram einfügen'; }
  catch { prompt('Text zum Kopieren:', postText()); }
  setTimeout(() => { knopf.textContent = alt; }, 3000);
});

let vorschauTimer;
function vorschauPlanen() { clearTimeout(vorschauTimer); vorschauTimer = setTimeout(zeichneBild, 120); }

function gesperrt(text, x, y, abstand) {           // Text mit Buchstabenabstand
  let px = x;
  for (const ch of text) { ctx.fillText(ch, px, y); px += ctx.measureText(ch).width + abstand; }
  return px - abstand;
}
function breiteGesperrt(text, abstand) { let w = 0; for (const ch of text) w += ctx.measureText(ch).width + abstand; return w - abstand; }
function kuerzen(text, max) {
  if (ctx.measureText(text).width <= max) return text;
  while (text.length > 1 && ctx.measureText(text + ' …').width > max) text = text.slice(0, -1);
  return text.trimEnd() + ' …';
}
function umbrechen(text, max, zeilenMax) {
  const worte = text.split(/\s+/), zeilen = [];
  let z = '';
  for (const w of worte) {
    const t = z ? z + ' ' + w : w;
    if (ctx.measureText(t).width > max && z) { zeilen.push(z); z = w; } else z = t;
  }
  if (z) zeilen.push(z);
  if (zeilen.length > zeilenMax) { zeilen.length = zeilenMax; zeilen[zeilenMax - 1] = kuerzen(zeilen[zeilenMax - 1] + ' …', max); }
  return zeilen;
}
function rund(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function stern(cx, cy, r, voll) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r;
    ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  if (voll) { ctx.fillStyle = '#ffffff'; ctx.fill(); }
  else { ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.5; ctx.stroke(); }
}

async function zeichneBild() {
  const story = form.format.value !== 'post';
  const W = 1080, H = story ? 1920 : 1350, P = 80;
  canvas.width = W; canvas.height = H;
  try { await document.fonts.load(`60px ${SCRIPT}`); } catch {}

  // Hintergrund
  const g = ctx.createRadialGradient(W * .75, H * .14, 0, W * .75, H * .14, H * .75);
  const pal = palette(extra.farbe);
  g.addColorStop(0, pal.hell); g.addColorStop(.5, pal.mitte); g.addColorStop(1, pal.dunkel);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  const fussH = story ? 210 : 150;
  // Welle
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  const wy = H - fussH - 26;
  ctx.beginPath(); ctx.moveTo(-40, wy + 6);
  ctx.bezierCurveTo(180, wy + 24, 380, wy - 10, 560, wy); ctx.bezierCurveTo(740, wy + 10, 860, wy + 24, 1120, wy - 22); ctx.stroke();

  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'alphabetic';
  // Kopf
  let y = story ? 120 : 96;
  ctx.font = `400 22px ${SANS}`;
  const kx = gesperrt('HELENE FISCHER FANWELT', P, y, 9);
  ctx.fillRect(kx + 24, y - 8, W - P - kx - 24, 1.5);

  y += story ? 92 : 70;
  ctx.font = `600 ${story ? 28 : 24}px ${SANS}`;
  gesperrt(`MEINE TOP ${anzahl} AUS`, P, y, 8);

  // Albumtitel in Schreibschrift – mit echten Schriftmaßen, damit nichts über den Rand ragt
  const name = album === album.toUpperCase() ? album.charAt(0) + album.slice(1).toLowerCase() : album;
  const titel = album === ALLE ? 'allen Studioalben' : `„${name}“`;
  const breiteMax = W - 2 * P;
  const masse = t => { const m = ctx.measureText(t); return { l: m.actualBoundingBoxLeft || 0, r: m.actualBoundingBoxRight || m.width, auf: m.actualBoundingBoxAscent || gr * .75, ab: m.actualBoundingBoxDescent || gr * .25 }; };
  const passt = t => { const m = masse(t); return m.l + m.r <= breiteMax; };
  let gr = story ? 150 : 118;
  const minGr = story ? 64 : 52;
  const setze = g => { gr = g; ctx.font = `400 ${gr}px ${SCRIPT}`; };
  setze(gr);
  while (!passt(titel) && gr > minGr) setze(gr - 3);
  let zeilen = [titel];
  if (!passt(titel)) {
    // Sehr lange Titel: auf zwei Zeilen verteilen (Umbruch beim Leerzeichen nahe der Mitte)
    const worte = titel.split(' ');
    let best = null;
    for (let i = 1; i < worte.length; i++) {
      const z = [worte.slice(0, i).join(' '), worte.slice(i).join(' ')];
      const w = Math.max(...z.map(t => { const m = masse(t); return m.l + m.r; }));
      if (!best || w < best.w) best = { z, w };
    }
    if (best) {
      zeilen = best.z;
      setze(story ? 120 : 96);
      while (!zeilen.every(passt) && gr > 40) setze(gr - 3);
      zeilen = zeilen.map(t => { while (!passt(t) && t.length > 4) t = t.slice(0, -2).trimEnd() + '…'; return t; });
    } else {
      while (!passt(zeilen[0]) && zeilen[0].length > 4) zeilen[0] = zeilen[0].slice(0, -2).trimEnd() + '…';
    }
  }
  zeilen.forEach((t, i) => {
    const m = masse(t);
    y += (i ? gr * .12 : 18) + m.auf;                 // Abstand nach echter Höhe
    ctx.fillText(t, P + m.l, y);                     // linke Schwünge nach innen schieben
    y += m.ab;
  });

  // Name · Instagram · Sterne
  y += story ? 52 : 40;
  // Wer hat gerankt: Name + Instagram gut sichtbar (Werbung für den eigenen Kanal)
  const maxW = W - 2 * P - (extra.sterne ? 300 : 0);
  let x = P;
  if (extra.name) {
    ctx.font = `400 ${story ? 34 : 28}px ${SANS}`;
    const von = 'Ranking von ';
    ctx.fillText(von, x, y); x += ctx.measureText(von).width;
    ctx.font = `600 ${story ? 34 : 28}px ${SANS}`;
    const n = kuerzen(extra.name, maxW - (x - P));
    ctx.fillText(n, x, y); x += ctx.measureText(n).width;
  }
  if (extra.insta) {
    const ig = story ? 30 : 25;                       // kleines Instagram-Symbol
    let ix = extra.name ? x + 26 : P, iy = y - ig + 4;
    if (extra.name && ix + ig + 14 + ctx.measureText(extra.insta).width > P + maxW) { ix = P; y += story ? 50 : 40; iy = y - ig + 4; }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    rund(ix, iy, ig, ig, ig * .3); ctx.stroke();
    ctx.beginPath(); ctx.arc(ix + ig / 2, iy + ig / 2, ig * .23, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ix + ig * .76, iy + ig * .24, ig * .06, 0, Math.PI * 2); ctx.fill();
    ctx.font = `600 ${story ? 34 : 28}px ${SANS}`;
    ctx.fillText(kuerzen(extra.insta, P + maxW - (ix + ig + 14)), ix + ig + 14, y);
  }
  if (extra.sterne) {
    const r = story ? 22 : 19, sx = W - P - r;
    for (let i = 4; i >= 0; i--) stern(sx - (4 - i) * r * 2.5, y - r * .7, r, i < extra.sterne);
  }

  // Podest 1–3
  y += story ? 46 : 32;
  const reihenH = story ? 100 : 76, luecke = story ? 16 : 12;
  for (let i = 0; i < Math.min(3, anzahl); i++) {
    ctx.fillStyle = '#ffffff'; rund(P, y, W - 2 * P, reihenH, 18); ctx.fill();
    ctx.fillStyle = pal.text;
    ctx.font = `400 ${story ? 58 : 46}px ${SANS}`;
    ctx.textAlign = 'center'; ctx.fillText(String(i + 1), P + 62, y + reihenH * .68); ctx.textAlign = 'left';
    ctx.fillRect(P + 116, y + 20, 1.5, reihenH - 40);
    ctx.font = `600 ${story ? 40 : 32}px ${SANS}`;
    ctx.fillText(kuerzen(plaetze[i] || '—', W - 2 * P - 170), P + 146, y + reihenH * .64);
    y += reihenH + luecke;
  }

  // Hauptautor/in des Platz-1-Songs (zum Markieren auf Instagram)
  const au = autorJetzt();
  if (plaetze[0] && au.namen.length) {
    y += story ? 6 : 2;
    const fsA = story ? 28 : 23;
    ctx.fillStyle = '#ffffff';
    ctx.font = `400 ${fsA}px ${SANS}`;
    const vor = '✍ Platz 1 geschrieben von ';
    let ax = P; ctx.fillText(vor, ax, y + fsA); ax += ctx.measureText(vor).width;
    ctx.font = `700 ${fsA}px ${SANS}`;
    const rest2 = namenText(au.namen);
    if (ctx.measureText(rest2).width <= W - P - ax) ctx.fillText(rest2, ax, y + fsA);
    else { y += fsA + 10; ctx.fillText(kuerzen(rest2, W - 2 * P), P, y + fsA); }   // zu lang: Namen in eine eigene Zeile
    y += fsA + (story ? 26 : 16);
  }

  // Plätze 4 bis Ende, zwei Spalten
  const rest = plaetze.slice(3);
  if (rest.length) {
    y += story ? 22 : 12;
    const spalten = rest.length <= 6 ? 1 : rest.length <= 24 ? 2 : 3;   // wenige Songs: eine breite Spalte, sehr lange Alben: drei
    const spalteW = (W - 2 * P - 40 * (spalten - 1)) / spalten, proSpalte = Math.ceil(rest.length / spalten);
    // Zeilenhöhe an den freien Platz anpassen (kurze Alben wirken nicht leer, lange passen trotzdem)
    const reserve = extra.text ? (story ? 240 : 175) : 40;
    const frei = H - fussH - 40 - y - reserve;
    const zeileH = Math.max(spalten === 3 ? 22 : (story ? 46 : 34), Math.min(story ? 80 : 54, frei / proSpalte));
    // Schriftgröße so wählen, dass möglichst kein Titel gekürzt werden muss
    if (!extra.text) y += Math.max(0, (frei - proSpalte * zeileH) / 4);   // Restplatz: Liste etwas mittiger setzen
    let fs = Math.min(story ? 34 : 27, Math.round(zeileH * .55));
    const minFs = spalten === 3 ? (story ? 22 : 18) : Math.min(story ? 28 : 23, Math.max(15, Math.round(zeileH * .62)));
    const laengster = rest.reduce((a, s) => (s && s.length > a.length ? s : a), '');
    ctx.font = `500 ${fs}px ${SANS}`;
    const nrW = spalten === 3 ? 50 : 64;
    while (fs > minFs && ctx.measureText(laengster).width > spalteW - nrW) { fs--; ctx.font = `500 ${fs}px ${SANS}`; }
    rest.forEach((s, k) => {
      const sp = Math.floor(k / proSpalte), zi = k % proSpalte;
      const x = P + sp * (spalteW + 40), yy = y + zi * zeileH + zeileH * .66;
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.font = `500 ${fs}px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(String(k + 4), x + nrW - 20, yy); ctx.textAlign = 'left';
      ctx.font = `500 ${fs}px ${SANS}`;
      ctx.fillStyle = s ? '#ffffff' : 'rgba(255,255,255,.45)';
      ctx.fillText(kuerzen(s || '—', spalteW - nrW), x + nrW - 2, yy);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y + (zi + 1) * zeileH - 1.5, spalteW, 1.5);
    });
    y += proSpalte * zeileH;
  }

  // Beschreibung
  const platz = H - fussH - 60 - y;
  if (extra.text && platz > 90) {
    ctx.font = `italic 400 ${story ? 32 : 26}px ${SANS}`;
    const zh = story ? 44 : 36;
    const zeilen = umbrechen(`„${extra.text}“`, W - 2 * P - 60, Math.max(1, Math.min(story ? 4 : 3, Math.floor((platz - 50) / zh))));
    const boxH = zeilen.length * zh + 46;
    const by = y + Math.max(20, (platz - boxH) / 2);
    ctx.fillStyle = 'rgba(255,255,255,.1)'; rund(P, by, W - 2 * P, boxH, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    zeilen.forEach((z, i) => ctx.fillText(z, P + 30, by + 23 + zh * .75 + i * zh));
  }

  // Fußband
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H - fussH, W, fussH);
  ctx.fillStyle = pal.text;
  ctx.font = `600 ${story ? 36 : 30}px ${SANS}`;
  const urlW = ctx.measureText('helene-fanwelt.de').width;
  let dg = story ? 74 : 58;
  ctx.font = `400 ${dg}px ${SCRIPT}`;
  while (ctx.measureText('Danke fürs Mitmachen!').width > W - 2 * P - urlW - 40 && dg > 30) { dg -= 2; ctx.font = `400 ${dg}px ${SCRIPT}`; }
  ctx.fillText('Danke fürs Mitmachen!', P, H - fussH + (story ? 98 : 70));
  ctx.font = `400 ${story ? 24 : 19}px ${SANS}`;
  gesperrt('SCHÖN, DASS DU DABEI BIST', P, H - fussH + (story ? 150 : 112), 3);
  ctx.textAlign = 'right';
  ctx.font = `600 ${story ? 36 : 30}px ${SANS}`;
  ctx.fillText('helene-fanwelt.de', W - P, H - fussH + (story ? 98 : 70));
  ctx.textAlign = 'left';
}

document.getElementById('rk-bild-los').addEventListener('click', async () => {
  await zeichneBild();
  const name = `Meine Top ${anzahl} - ${album === ALLE ? 'Studioalben' : album}.png`.replace(/[^\p{L}\p{N} ._-]/gu, '');
  canvas.toBlob(async blob => {
    if (!blob) return;
    const datei = new File([blob], name, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
      try { await navigator.share({ files: [datei], title: `Meine Top ${anzahl}` }); return; } catch { /* abgebrochen → normal herunterladen */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
});

laden();

// Vorschau in Originalgröße ansehen (die kleine Vorschau wirkt durch das Verkleinern etwas unscharf)
canvas.addEventListener('click', () => {
  const d = document.createElement('dialog');
  d.className = 'rk-gross';
  d.innerHTML = `<button type="button" class="mg-zu" aria-label="Schließen">×</button><img alt="Dein Ranking-Bild in Originalgröße" src="${canvas.toDataURL('image/png')}">`;
  d.addEventListener('click', () => { d.close(); d.remove(); });
  document.body.append(d); d.showModal();
});
