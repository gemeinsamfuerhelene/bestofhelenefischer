// „Mein Fanpass“ – persönlicher Mitgliedsausweis im „WIR“-Stil.
// Entsteht komplett im Browser: zum Ausdrucken (9 × 13 cm) und als Instagram-Story.
import { supabase, initLayout, getProfile, esc, msgHtml, sammelEreignis } from '../app.js';
import { weihnachtspassZeichnen } from '../weihnachtspass.js';
import { winterpassZeichnen } from '../winterpass.js';
import { passLaden, zahl } from '../pass-daten.js';
import { FANWELT_INSTAGRAM } from '../config.js';
import { ticketCanvas, ticketStory, bildSpeichern, ticketDateiname, ticketDatum } from '../fanticket.js';

const root = document.getElementById('fanpass');
const { user } = await initLayout({ requireLogin: true });
const profile = (await getProfile()) || {};

// Eigene Daten: Name, Beitritt, Mitgliedsnummer (update-26); sonst ohne Nummer
let pass = { username: profile.username || 'Fan', seit: profile.created_at || user.created_at, nummer: null };
const r = await supabase.rpc('mein_fanpass');
if (!r.error && r.data) pass = { ...pass, ...r.data, username: r.data.username || pass.username };

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive';
const ROT = '#a3101a';
const datum = new Date(pass.seit).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
const nr = pass.nummer ? '#' + String(pass.nummer).padStart(4, '0') : '';
const ersteStunde = pass.nummer && pass.nummer <= 100;

// ---------- Weihnachtsedition (1. Dezember bis 6. Januar) ----------
const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());   // JJJJ-MM-TT
const [hj, hm, ht] = heute.split('-').map(Number);
// Für die Fans erst ab diesem Zeitpunkt sichtbar (Admins sehen sie immer) – zum Ändern einfach Datum/Uhrzeit anpassen
const WEIHNACHTSPASS_AB = new Date('2026-12-24T18:00:00+01:00');
const weihnachtszeit = ((hm === 12 && Date.now() >= WEIHNACHTSPASS_AB) || (hm === 1 && ht <= 6)) || profile.is_admin;
const WJAHR = hm === 1 ? hj - 1 : hj;                // Edition 2026 gilt bis 6.1.2027
// ❄️ Edition „Winterzauber“ (1. Januar bis 28. Februar 2027) mit Fanpass-Rang, Titel & Rahmen (update-146)
const winterzeit = (heute >= '2027-01-01' && heute <= '2027-02-28') || profile.is_admin;
let pd = winterzeit ? await passLaden() : null;
const wunsch = new URLSearchParams(location.search).get('edition');
let edition = wunsch === 'klassisch' ? 'klassisch'
  : winterzeit && (wunsch === 'winter' || !(weihnachtszeit && wunsch === 'weihnachten') && !(weihnachtszeit && heute < '2027-01-01')) ? 'winter'
  : weihnachtszeit ? 'weihnachten' : 'klassisch';
const passTitel = () => { const c = pd?.auswahl?.titel; return c ? ((pd.belohnungen || []).find(b => b.art === 'titel' && b.code === c)?.titel || '').replace(/^Titel\s*/, '').replace(/[„“"]/g, '') : ''; };
const SONG_KEY = 'fanwelt-weihnachtssong';
let wSong = (() => { try { return localStorage.getItem(SONG_KEY) || ''; } catch { return ''; } })();
let wSongs = [], wKugel = null;
if (weihnachtszeit) {
  const KOPF = /^(cd|disc|disk|dvd|blu-?ray|bonus|bonustitel|bonustracks?|seite\s*[ab12])\s*[0-9]*\s*:?$/i;
  const [{ data: rel }, { data: kugel }] = await Promise.all([
    supabase.from('releases').select('titel,trackliste').ilike('titel', '%weihnacht%').not('trackliste', 'is', null),
    supabase.from('weihnachtskugeln').select('farbe,farbe2,muster,verzierung,kappe,aufkleber').eq('jahr', WJAHR).eq('user_id', user.id).maybeSingle(),   // nur die eigene (Admins dürfen alle lesen!)
  ]);
  // Wie bei den Top-Listen: das Album „Weihnachten“ (42 Titel). Gibt es mehrere, nehmen wir die längste Trackliste.
  const zeilenAnzahl = r => String(r.trackliste || '').split('\n').filter(x => x.trim()).length;
  const genau = (rel || []).filter(r => r.titel.trim().toLowerCase() === 'weihnachten').sort((a, b) => zeilenAnzahl(b) - zeilenAnzahl(a));
  const quelle = genau.length ? [genau[0]] : (rel || []);
  const gesehen = new Set();
  for (const r of quelle) for (let z of String(r.trackliste).split('\n')) {
    z = z.trim(); if (!z || KOPF.test(z)) continue;
    const song = z.replace(/^\s*\d{1,3}\s*[.):\-–]?\s*/, '').replace(/\s*[([]?\d{1,2}:\d{2}[)\]]?\s*$/, '').trim();
    if (song && !gesehen.has(song.toLowerCase())) { gesehen.add(song.toLowerCase()); wSongs.push(song); }
  }
  wKugel = kugel || null;
}

root.innerHTML = `
  <header class="fp-kopf">
    <p class="eyebrow">Exklusiv für Mitglieder</p>
    <h1>Mein Fanpass</h1>
    <p class="meta">Dein persönlicher Ausweis der Helene Fischer Fanwelt – zum Ausdrucken und Umhängen oder zum Teilen auf Instagram.
      Wir freuen uns riesig, wenn du ihn postest und uns markierst: <strong>${esc(FANWELT_INSTAGRAM)}</strong> – die schönsten Bilder teilen wir in unserer Story! ❤️</p>
  </header>
  <div class="fp-raster">
    <div class="fp-vorschau"><canvas id="fp-canvas" width="1080" height="1560" aria-label="Dein Fanpass"></canvas></div>
    <div class="fp-aktionen">
      ${pd?.fanpass ? `<section class="card pad fp-rang">
        <h2>🎫 Mein Fanpass-Level</h2>
        <p class="fp-rang-zeile"><span class="fp-rang-name">${esc(pd.fanpass.rang)}</span><span>Level <b>${Number(pd.fanpass.level)}</b> von 30</span></p>
        ${pd.fanpass.naechste_schwelle ? `<div class="pa-balken"><i style="width:${Math.round(100 * (pd.fanpass.exp - pd.fanpass.schwelle) / Math.max(1, pd.fanpass.naechste_schwelle - pd.fanpass.schwelle))}%"></i></div>
        <p class="meta">${zahl(pd.fanpass.exp)} Fanpunkte insgesamt · noch ${zahl(pd.fanpass.naechste_schwelle - pd.fanpass.exp)} bis „${esc(pd.fanpass.naechster_rang)}“</p>` : '<p>Höchster Rang erreicht! 💫</p>'}
        <p class="meta">Fanpunkte sammelst du mit allem, was du in der Fanwelt machst – Details im <a href="pass.html">Fanwelt-Pass</a>.</p>
      </section>` : ''}
      ${weihnachtszeit || winterzeit ? `<section class="card pad fp-edition">
        <h2>Welche Edition?</h2>
        <div class="fp-editionen" role="radiogroup" aria-label="Edition des Fanpasses">
          ${winterzeit ? `<button type="button" role="radio" data-edition="winter" aria-checked="${edition === 'winter'}">❄️ Winterzauber</button>` : ''}
          ${weihnachtszeit ? `<button type="button" role="radio" data-edition="weihnachten" aria-checked="${edition === 'weihnachten'}">🎄 Weihnachtsedition ${WJAHR}</button>` : ''}
          <button type="button" role="radio" data-edition="klassisch" aria-checked="${edition === 'klassisch'}">Klassisch</button>
        </div>
        ${winterzeit ? `<p class="meta fp-winter-hinweis" ${edition === 'winter' ? '' : 'hidden'}>❄️ Mit deinem Fanpass-Rang, deinem Pass-Level${pd?.auswahl?.titel || pd?.auswahl?.rahmen ? ', deinem Titel und Rahmen' : ''} – Titel & Rahmen wählst du im <a href="pass.html">Fanwelt-Pass</a>.</p>` : ''}
        ${weihnachtszeit ? '' : '<div class="fp-w-felder" hidden></div>'}
        ${weihnachtszeit ? `<div class="fp-w-felder" ${edition === 'weihnachten' ? '' : 'hidden'}>
          <label for="fp-song"><strong>Mein Lieblings-Weihnachtssong</strong></label>
          ${wSongs.length ? `<select id="fp-song"><option value="">– bitte auswählen –</option>${wSongs.map(t => `<option ${t === wSong ? 'selected' : ''}>${esc(t)}</option>`).join('')}
            <option value="__eigen" ${wSong && !wSongs.includes(wSong) ? 'selected' : ''}>Ein anderer Song …</option></select>` : ''}
          <input id="fp-song-eigen" maxlength="60" placeholder="Songtitel eingeben" value="${esc(wSong && !wSongs.includes(wSong) ? wSong : '')}" ${wSongs.length && !(wSong && !wSongs.includes(wSong)) ? 'hidden' : ''}>
          <p class="meta">${wKugel ? '✨ Deine Weihnachtskugel vom Fanwelt-Baum hängt mit auf deinem Pass!'
            : '💡 Tipp: Wenn du <a href="weihnachten.html">deine Weihnachtskugel gestaltest</a>, hängt sie danach auch auf deinem Pass.'}</p>
          <p class="meta">Die Weihnachtsedition gibt es nur bis zum 6. Januar.</p>
        </div>` : ''}
      </section>` : ''}
      <section class="card pad">
        <h2>Buchstabe oder Foto?</h2>
        <p>In der Mitte steht dein Anfangsbuchstabe. Wenn du magst, kannst du stattdessen ein eigenes Foto einsetzen.</p>
        <div class="actions">
          <label class="btn btn-ghost fp-datei">Foto auswählen<input type="file" id="fp-foto" accept="image/jpeg,image/png,image/webp,image/heic"></label>
          <button class="btn btn-ghost" type="button" id="fp-buchstabe" hidden>Wieder Buchstabe verwenden</button>
        </div>
        <div class="fp-zoom" id="fp-zoom" hidden>
          <label>Größe <input type="range" id="fp-zoomwert" min="1" max="3" step="0.01" value="1"></label>
          <p class="meta">Tipp: Zieh das Foto in der Vorschau mit Maus oder Finger an die richtige Stelle.</p>
        </div>
        <p class="meta fp-hinweis" id="fp-foto-hinweis" aria-live="polite"></p>
        <details class="fp-tipps"><summary>Tipps für ein schönes Foto</summary>
          <ul>
            <li><strong>Quadratisch</strong> ist ideal – das Foto wird rund zugeschnitten.</li>
            <li>Mindestens <strong>600 × 600 Pixel</strong>, damit es auch gedruckt scharf ist. Fotos vom Handy passen fast immer.</li>
            <li>Gesicht <strong>mittig</strong>, mit etwas Platz rundherum – Schultern dürfen mit drauf.</li>
            <li><strong>Hell und ruhig:</strong> Tageslicht von vorne, schlichter Hintergrund.</li>
            <li>Format: JPG, PNG oder WebP.</li>
          </ul>
          <p class="meta">Dein Foto bleibt <strong>nur auf deinem Gerät</strong> – es wird nicht hochgeladen und nicht gespeichert. Beim nächsten Besuch einfach erneut auswählen.</p>
        </details>
      </section>
      <section class="card pad">
        <h2>Zum Ausdrucken</h2>
        <p>Größe <strong>9 × 13 cm</strong> – passt in jede Ausweishülle fürs Schlüsselband.</p>
        <div class="actions"><button class="btn" type="button" id="fp-druck">Jetzt drucken</button>
          <button class="btn btn-ghost" type="button" id="fp-png">Als Bild speichern</button></div>
        <p class="meta">Tipp: Auf Fotopapier oder dickem Papier drucken, an der Linie ausschneiden, oben lochen – fertig für Konzert, Fan-Treffen oder die Pinnwand.</p>
      </section>
      <section class="card pad">
        <h2>Für Instagram</h2>
        <p>Als Story im Hochformat, mit Platz für deine Markierung.</p>
        <div class="actions"><button class="btn" type="button" id="fp-story">Story-Bild herunterladen</button></div>
        <p class="meta">Markiere uns mit <strong>${esc(FANWELT_INSTAGRAM)}</strong> und <strong>#Fanwelt</strong>, damit wir dich finden.</p>
      </section>
      ${pass.nummer ? '' : msgHtml('Deine Mitgliedsnummer wird gerade eingerichtet – der Fanpass funktioniert trotzdem schon.', 'info')}
    </div>
  </div>
  <section class="card pad fp-tickets" id="tickets" hidden>
    <h2>🎟️ Meine Tickets</h2>
    <p class="meta">Für jedes Fanwelt-Event, bei dem du dabei warst, bekommst du eine persönliche Eintrittskarte – deine kleine Sammlung an Erinnerungen.</p>
    <div class="ft-liste" id="ft-liste"></div>
  </section>`;

// Eigenes Foto (bleibt nur im Browser)
const foto = { bild: null, zoom: 1, x: 0, y: 0 };

// ---------- Zeichenhilfen ----------
function gesperrt(ctx, text, x, y, abstand, mitte = false) {
  let w = 0; for (const ch of text) w += ctx.measureText(ch).width + abstand; w -= abstand;
  let px = mitte ? x - w / 2 : x;
  for (const ch of text) { ctx.fillText(ch, px, y); px += ctx.measureText(ch).width + abstand; }
  return w;
}
function passend(ctx, text, gewicht, start, min, maxW, familie = SANS) {
  let g = start; ctx.font = `${gewicht} ${g}px ${familie}`;
  while (ctx.measureText(text).width > maxW && g > min) { g -= 2; ctx.font = `${gewicht} ${g}px ${familie}`; }
  return g;
}

// Foto oder Anfangsbuchstabe im runden Feld
function monogramm(ctx, W, cy, r, farbe, gewicht = 300) {
  if (foto.bild) {
    const b = foto.bild, iw = b.width, ih = b.height;
    const basis = Math.max(2 * r / iw, 2 * r / ih) * foto.zoom;
    const w = iw * basis, h = ih * basis;
    const maxX = Math.max(0, (w - 2 * r) / 2), maxY = Math.max(0, (h - 2 * r) / 2);
    foto.x = Math.max(-maxX, Math.min(maxX, foto.x)); foto.y = Math.max(-maxY, Math.min(maxY, foto.y));
    ctx.save(); ctx.beginPath(); ctx.arc(W / 2, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(b, W / 2 - w / 2 + foto.x, cy - h / 2 + foto.y, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = farbe; ctx.font = `${gewicht} 170px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText((pass.username || '?').slice(0, 1).toUpperCase(), W / 2, cy + 60);
    ctx.textAlign = 'left';
  }
}

function zeichneWeihnachtspass(ctx) {
  weihnachtspassZeichnen(ctx, { username: pass.username, nr, datum, ersteStunde, kugel: wKugel, song: wSong, jahr: WJAHR, monogramm: (c, W, cy, r, f, g) => monogramm(c, W, cy, r, f, g) });
}

// Der Pass selbst – gezeichnet auf 1080 × 1560 (entspricht 9 × 13 cm bei 300 dpi)
function zeichnePass(ctx) {
  if (edition === 'weihnachten') { ctx.clearRect(0, 0, 1080, 1560); return zeichneWeihnachtspass(ctx); }
  if (edition === 'winter') return winterpassZeichnen(ctx, { username: pass.username, nr, datum, ersteStunde,
    rang: pd?.fanpass?.rang, fanLevel: pd?.fanpass?.level, saisonLevel: pd?.saison && !pd.vorschau ? pd.level?.level : (pd?.vorschau ? pd.level?.level : null),
    titel: passTitel(), rahmen: pd?.auswahl?.rahmen || null, monogramm: (c, W, cy, r, f, g) => monogramm(c, W, cy, r, f, g) });
  const W = 1080, H = 1560, P = 90;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 56); ctx.clip();
  const g = ctx.createRadialGradient(W * .78, H * .12, 0, W * .78, H * .12, H * .9);
  g.addColorStop(0, '#e3232c'); g.addColorStop(.5, '#b5121b'); g.addColorStop(1, '#5e050b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // feine Kreise als Hintergrund-Muster
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 2;
  for (let r = 160; r < 1400; r += 70) { ctx.beginPath(); ctx.arc(W + 60, -80, r, 0, Math.PI * 2); ctx.stroke(); }

  // Loch fürs Schlüsselband
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.roundRect(W / 2 - 110, 52, 220, 40, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.stroke();

  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'alphabetic';
  ctx.font = `400 26px ${SANS}`;
  gesperrt(ctx, 'HELENE FISCHER FANWELT', W / 2, 168, 10, true);
  ctx.fillRect(P, 196, W - 2 * P, 1.5);

  ctx.font = `300 132px ${SANS}`;
  gesperrt(ctx, 'FANPASS', W / 2, 340, 22, true);
  ctx.font = `400 62px ${SCRIPT}`;
  ctx.textAlign = 'center'; ctx.fillText('stolzes Mitglied der Fanwelt', W / 2, 420); ctx.textAlign = 'left';

  // Monogramm
  const cy = 640;
  ctx.beginPath(); ctx.arc(W / 2, cy, 150, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.arc(W / 2, cy, 172, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3; ctx.stroke();
  monogramm(ctx, W, cy, 146, ROT);

  // Name
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 24px ${SANS}`; gesperrt(ctx, 'NAME', W / 2, 900, 8, true);
  passend(ctx, pass.username, 600, 92, 44, W - 2 * P);
  ctx.textAlign = 'center'; ctx.fillText(pass.username, W / 2, 990); ctx.textAlign = 'left';

  // Felder
  const fy = 1090;
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.roundRect(P, fy, W - 2 * P, 170, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(W / 2, fy + 30, 1.5, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 22px ${SANS}`;
  gesperrt(ctx, 'MITGLIED SEIT', P + (W / 2 - P) / 2, fy + 62, 6, true);
  gesperrt(ctx, nr ? 'MITGLIEDS-NR.' : 'FANWELT', W / 2 + (W / 2 - P) / 2, fy + 62, 6, true);
  ctx.textAlign = 'center';
  passend(ctx, datum, 500, 42, 28, W / 2 - P - 40);
  ctx.fillText(datum, P + (W / 2 - P) / 2, fy + 125);
  ctx.font = `500 ${nr ? 54 : 42}px ${SANS}`;
  ctx.fillText(nr || 'Mitglied', W / 2 + (W / 2 - P) / 2, fy + 128);
  ctx.textAlign = 'left';

  if (ersteStunde) {
    ctx.font = `600 22px ${SANS}`;
    const t = '★  MITGLIED DER ERSTEN STUNDE  ★';
    let w = 0; for (const ch of t) w += ctx.measureText(ch).width + 4;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2 - 26, 1288, w + 52, 50, 25); ctx.fill();
    ctx.fillStyle = ROT; gesperrt(ctx, t, W / 2, 1321, 4, true);
  }

  // Fußband
  const fh = 160;
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-20, H - fh - 18); ctx.bezierCurveTo(260, H - fh + 4, 520, H - fh - 40, 760, H - fh - 22); ctx.bezierCurveTo(900, H - fh - 10, 1000, H - fh, 1100, H - fh - 40); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H - fh, W, fh);
  ctx.fillStyle = ROT;
  ctx.font = `600 40px ${SANS}`; ctx.fillText('helene-fanwelt.de', P, H - fh + 74);
  ctx.font = `400 22px ${SANS}`; gesperrt(ctx, 'INOFFIZIELLE FANSEITE', P, H - fh + 116, 4);
  ctx.textAlign = 'right'; ctx.font = `500 30px ${SANS}`; ctx.fillText(FANWELT_INSTAGRAM, W - P, H - fh + 74);
  ctx.font = `400 50px ${SCRIPT}`; ctx.fillText('Gemeinsam für Helene', W - P, H - fh + 126); ctx.textAlign = 'left';
  ctx.restore();
}

const canvas = document.getElementById('fp-canvas');
async function vorschau() {
  try { await document.fonts.load(`60px ${SCRIPT}`); } catch {}
  zeichnePass(canvas.getContext('2d'));
}
await vorschau();

// ---------- Story 1080 × 1920 ----------
function storyCanvas() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 1920);
  if (edition === 'winter') { g.addColorStop(0, '#0b1530'); g.addColorStop(.5, '#1f3a72'); g.addColorStop(1, '#050a1c'); }
  else { g.addColorStop(0, '#2a0508'); g.addColorStop(.5, '#5e050b'); g.addColorStop(1, '#1a0204'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = `400 96px ${SCRIPT}`; ctx.fillText(edition === 'weihnachten' ? 'Mein Weihnachts-Fanpass' : edition === 'winter' ? 'Mein Winter-Fanpass' : 'Mein Fanpass', 540, 210);
  ctx.font = `400 26px ${SANS}`; gesperrt(ctx, 'HELENE FISCHER FANWELT', 540, 270, 9, true);
  ctx.save();
  ctx.translate(540, 1020); ctx.rotate(-0.035); ctx.scale(.74, .74); ctx.translate(-540, -780);
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 30;
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.roundRect(0, 0, 1080, 1560, 56); ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;   // sonst erscheinen Leuchteffekte des Passes versetzt doppelt
  zeichnePass(ctx);
  ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = `500 36px ${SANS}`; ctx.fillText('Hol dir deinen auf helene-fanwelt.de', 540, 1745);
  ctx.font = `600 40px ${SANS}`; ctx.fillText(FANWELT_INSTAGRAM, 540, 1810);
  return c;
}

// ---------- Herunterladen, Teilen, Drucken ----------
const dateiname = art => `Fanpass ${edition === 'weihnachten' ? 'Weihnachten ' : edition === 'winter' ? 'Winterzauber ' : ''}${pass.username}${art ? ' ' + art : ''}.png`.replace(/[^\p{L}\p{N} ._-]/gu, '');
function speichern(c, name, teilen) {
  sammelEreignis('fanpass', 'gespeichert');   // Sammelalbum
  c.toBlob(async blob => {
    if (!blob) return;
    const datei = new File([blob], name, { type: 'image/png' });
    if (teilen && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
      try { await navigator.share({ files: [datei], title: 'Mein Fanpass' }); return; } catch { /* normal speichern */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}
document.getElementById('fp-png').addEventListener('click', () => speichern(canvas, dateiname(''), false));
document.getElementById('fp-story').addEventListener('click', () => speichern(storyCanvas(), dateiname('Story'), true));

document.getElementById('fp-druck').addEventListener('click', () => {
  const bild = canvas.toDataURL('image/png');
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.append(f);
  const d = f.contentDocument;
  d.open();
  d.write(`<!doctype html><html><head><title>Fanpass</title><style>
    @page { size: A4 portrait; margin: 15mm; }
    body { margin: 0; font-family: system-ui, sans-serif; }
    .pass { width: 90mm; height: 130mm; display: block; outline: .2mm dashed #999; outline-offset: 2mm; }
    p { font-size: 9pt; color: #666; margin-top: 6mm; }
  </style></head><body><img class="pass" src="${bild}" alt="Fanpass"><p>An der gestrichelten Linie ausschneiden · 9 × 13 cm · helene-fanwelt.de</p></body></html>`);
  d.close();
  f.contentWindow.onafterprint = () => setTimeout(() => f.remove(), 500);
  d.querySelector('img').onload = () => { f.contentWindow.focus(); f.contentWindow.print(); };
});

// ---------- Edition und Lieblingssong ----------
document.querySelector('.fp-edition')?.addEventListener('click', e => {
  const b = e.target.closest('[data-edition]'); if (!b) return;
  edition = b.dataset.edition;
  document.querySelectorAll('[data-edition]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
  const wf = document.querySelector('.fp-w-felder'); if (wf) wf.hidden = edition !== 'weihnachten';
  const wh = document.querySelector('.fp-winter-hinweis'); if (wh) wh.hidden = edition !== 'winter';
  zeichnePass(canvas.getContext('2d'));
});
const songSetzen = t => { wSong = t.trim().slice(0, 60); try { localStorage.setItem(SONG_KEY, wSong); } catch {} zeichnePass(canvas.getContext('2d')); };
const songWahl = document.getElementById('fp-song'), songEigen = document.getElementById('fp-song-eigen');
songWahl?.addEventListener('change', () => {
  const eigen = songWahl.value === '__eigen';
  songEigen.hidden = !eigen;
  if (eigen) { songEigen.focus(); songSetzen(songEigen.value); } else songSetzen(songWahl.value);
});
songEigen?.addEventListener('input', () => songSetzen(songEigen.value));

// ---------- Eigenes Foto ----------
const fotoInput = document.getElementById('fp-foto');
const hinweis = document.getElementById('fp-foto-hinweis');
const zoomBox = document.getElementById('fp-zoom');
const zoomWert = document.getElementById('fp-zoomwert');
const zurueck = document.getElementById('fp-buchstabe');

fotoInput.addEventListener('change', async () => {
  const datei = fotoInput.files?.[0];
  if (!datei) return;
  if (datei.size > 25 * 1024 * 1024) { hinweis.textContent = 'Das Foto ist sehr groß (über 25 MB). Bitte wähle ein kleineres.'; return; }
  try {
    const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
    Object.assign(foto, { bild, zoom: 1, x: 0, y: 0 });
    zoomWert.value = 1;
    zoomBox.hidden = false; zurueck.hidden = false; canvas.style.touchAction = 'none'; canvas.style.cursor = 'grab';
    const kurz = Math.min(bild.width, bild.height);
    hinweis.textContent = kurz < 400
      ? `Hinweis: Dein Foto ist recht klein (${bild.width} × ${bild.height} Pixel) und könnte gedruckt unscharf wirken. Ideal sind mindestens 600 × 600.`
      : 'Foto eingesetzt ✓ – mit dem Regler kannst du es vergrößern und in der Vorschau verschieben.';
    zeichnePass(canvas.getContext('2d'));
  } catch {
    hinweis.textContent = 'Dieses Foto konnte nicht geöffnet werden. Bitte versuch es mit einem JPG oder PNG.';
  }
  fotoInput.value = '';
});
zoomWert.addEventListener('input', () => { foto.zoom = Number(zoomWert.value); zeichnePass(canvas.getContext('2d')); });
zurueck.addEventListener('click', () => {
  Object.assign(foto, { bild: null, zoom: 1, x: 0, y: 0 });
  zoomBox.hidden = true; zurueck.hidden = true; hinweis.textContent = ''; canvas.style.touchAction = ''; canvas.style.cursor = '';
  zeichnePass(canvas.getContext('2d'));
});

// Foto in der Vorschau verschieben
let zug = null;
canvas.addEventListener('pointerdown', e => {
  if (!foto.bild) return;
  zug = { x: e.clientX, y: e.clientY, fx: foto.x, fy: foto.y, f: 1080 / canvas.getBoundingClientRect().width };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (!zug) return;
  foto.x = zug.fx + (e.clientX - zug.x) * zug.f;
  foto.y = zug.fy + (e.clientY - zug.y) * zug.f;
  zeichnePass(canvas.getContext('2d'));
});
const loslassen = () => { zug = null; };
canvas.addEventListener('pointerup', loslassen);
canvas.addEventListener('pointercancel', loslassen);

// ---------- 🎟️ Meine Tickets (update-133) ----------
(async () => {
  const { data, error } = await supabase.rpc('meine_tickets');
  if (error || !Array.isArray(data) || !data.length) return;   // ohne Tickets bleibt der Bereich unsichtbar
  const box = document.getElementById('tickets'), liste = document.getElementById('ft-liste');
  liste.innerHTML = data.map((t, i) => `<article class="ft-eintrag">
      <img src="${ticketCanvas(t).toDataURL('image/png')}" alt="Fanticket ${esc(t.titel)}, Reihe ${Number(t.reihe)}, Platz ${Number(t.platz)}" loading="lazy">
      <p class="meta"><strong>${esc(t.titel)}</strong> · ${esc(ticketDatum(t.datum))} · Reihe ${Number(t.reihe)}, Platz ${Number(t.platz)}</p>
      <div class="actions"><button class="btn btn-small" type="button" data-story="${i}">Story-Bild teilen</button>
        <button class="btn btn-ghost btn-small" type="button" data-png="${i}">Ticket speichern</button></div>
    </article>`).join('');
  box.hidden = false;
  liste.addEventListener('click', e => {
    const s = e.target.closest('[data-story]'), p = e.target.closest('[data-png]');
    if (s) bildSpeichern(ticketStory(data[s.dataset.story]), ticketDateiname(data[s.dataset.story], 'Story'), true);
    if (p) bildSpeichern(ticketCanvas(data[p.dataset.png]), ticketDateiname(data[p.dataset.png]), false);
  });
  if (location.hash === '#tickets') box.scrollIntoView({ behavior: 'smooth', block: 'start' });
})();
