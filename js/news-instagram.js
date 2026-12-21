// Bild (1080 × 1350) + Text aus einer News für den WhatsApp-Kanal – nur für Admins.
// Aufbau wie die News-Kachel: oben das News-Bild (oder die Themen-Grafik), darunter Datum,
// Überschrift und der erste Absatz, unten ein weißes Band mit helene-fanwelt.de.
import { esc, safeUrl, newsThema } from './app.js';

const W = 1080, H = 1350, P = 80, BILD_H = 608;
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive';
const ROT = '#a3101a';
const INSTA = '@helene_fischer_fanwelt';

const ersterAbsatz = t => String(t || '').split(/\n\s*\n/).map(s => s.trim()).find(Boolean) || '';

function bildLaden(src) {
  return new Promise(res => {
    if (!src) return res(null);
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => res(i); i.onerror = () => res(null);
    i.src = src;
  });
}

// Text in Zeilen umbrechen; letzte Zeile bei Bedarf mit „…“ kürzen
function zeilen(ctx, text, max, n) {
  const woerter = String(text).split(/\s+/).filter(Boolean), out = [];
  let z = '';
  for (const w of woerter) {
    const t = z ? z + ' ' + w : w;
    if (ctx.measureText(t).width <= max) { z = t; continue; }
    if (z) out.push(z);
    z = w;
    if (out.length === n) break;
  }
  if (out.length < n && z) out.push(z);
  if (out.length > n) out.length = n;
  const rest = woerter.join(' ').length > out.join(' ').length;
  if (rest && out.length) {
    let l = out[out.length - 1];
    while (l && ctx.measureText(l + ' …').width > max) l = l.replace(/\s*\S+$/, '');
    out[out.length - 1] = l + ' …';
  }
  return out;
}

function hintergrund(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3a050a'); g.addColorStop(.5, '#5e050b'); g.addColorStop(1, '#2a0508');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = ctx.createRadialGradient(W * .75, BILD_H + 200, 0, W * .75, BILD_H + 200, 700);
  r.addColorStop(0, 'rgba(216,30,40,.35)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
}

async function themenGrafik(ctx, n, th) {
  const g = ctx.createLinearGradient(0, 0, W, BILD_H);
  g.addColorStop(0, '#e3232c'); g.addColorStop(1, '#8e0b14');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, BILD_H);
  // Symbol des Themas, groß im Kreis
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${th.icon}</svg>`;
  const icon = await bildLaden('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(P + 110, BILD_H / 2, 110, 0, Math.PI * 2); ctx.stroke();
  if (icon) ctx.drawImage(icon, P + 40, BILD_H / 2 - 70, 140, 140);
  const d = new Date(n.created_at || Date.now());
  ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
  ctx.font = `200 210px ${SANS}`; ctx.fillText(d.toLocaleDateString('de-DE', { day: '2-digit' }), W - P, BILD_H / 2 + 50);
  ctx.font = `700 40px ${SANS}`; ctx.letterSpacing = '10px';
  ctx.fillText(d.toLocaleDateString('de-DE', { month: 'short' }).replace('.', '').toUpperCase(), W - P + 10, BILD_H / 2 + 120);
  ctx.letterSpacing = '0px'; ctx.textAlign = 'left';
}

export async function instagramCanvas(n) {
  try { await document.fonts.load(`60px ${SCRIPT}`); } catch {}
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const th = newsThema(n);
  hintergrund(ctx);

  // Bild oben (wie die Kachel, 16:9) – bei fremden Bildern ohne Freigabe: Themen-Grafik
  const bild = await bildLaden(safeUrl(n.bild_url));
  if (bild) {
    const s = Math.max(W / bild.naturalWidth, BILD_H / bild.naturalHeight);
    const bw = bild.naturalWidth * s, bh = bild.naturalHeight * s;
    ctx.drawImage(bild, (W - bw) / 2, (BILD_H - bh) / 2, bw, bh);
    try { ctx.getImageData(0, 0, 1, 1); } catch { await themenGrafik(ctx, n, th); }
  } else await themenGrafik(ctx, n, th);

  // Themen-Etikett unten links im Bild
  ctx.font = `700 26px ${SANS}`; ctx.letterSpacing = '5px';
  const lab = th.label.toUpperCase(), lw = ctx.measureText(lab).width + 56;
  ctx.fillStyle = 'rgba(20,4,6,.88)'; ctx.beginPath(); ctx.roundRect(P - 20, BILD_H - 86, lw, 58, 29); ctx.fill();
  ctx.fillStyle = '#ff9d96'; ctx.fillText(lab, P + 8, BILD_H - 47); ctx.letterSpacing = '0px';

  // Datum, Überschrift, erster Absatz
  let y = BILD_H + 90;
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = `600 26px ${SANS}`; ctx.letterSpacing = '6px';
  ctx.fillText(('News · ' + new Date(n.created_at || Date.now()).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })).toUpperCase(), P, y);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = '#fff'; ctx.font = `700 60px ${SANS}`;
  y += 30;
  for (const z of zeilen(ctx, n.titel, W - 2 * P, 3)) { y += 72; ctx.fillText(z, P, y); }
  const platz = H - 160 - 40 - y;                    // Raum bis zum weißen Band
  const nZ = Math.max(0, Math.min(5, Math.floor((platz - 20) / 50)));
  if (nZ) {
    y += 34;
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = `400 34px ${SANS}`;
    for (const z of zeilen(ctx, ersterAbsatz(n.inhalt), W - 2 * P, nZ)) { y += 50; ctx.fillText(z, P, y); }
  }

  // weißes Band
  ctx.fillStyle = '#fff'; ctx.fillRect(0, H - 160, W, 160);
  ctx.fillStyle = ROT; ctx.font = `400 64px ${SCRIPT}`; ctx.fillText('Mehr lesen auf', P, H - 72);
  ctx.textAlign = 'right'; ctx.font = `700 40px ${SANS}`; ctx.fillText('helene-fanwelt.de', W - P, H - 88);
  ctx.font = `500 26px ${SANS}`; ctx.fillStyle = 'rgba(163,16,26,.75)'; ctx.fillText(INSTA, W - P, H - 46);
  ctx.textAlign = 'left';
  return c;
}

export function instagramText(n) {
  // Text für den WhatsApp-Kanal: *fett* geht dort, Links sind direkt anklickbar – keine Hashtags
  const link = n.id ? `https://helene-fanwelt.de/news.html?id=${n.id}` : 'https://helene-fanwelt.de/news.html';
  return [
    `*${n.titel}*`,
    '',
    ersterAbsatz(n.inhalt),
    '',
    `👉 Weiterlesen: ${link}`,
  ].join('\n');
}

/** Admin-Kasten unter einer News: Vorschau, Bild herunterladen/teilen, Text für den WhatsApp-Kanal kopieren */
export async function instagramKasten(n, ziel) {
  ziel.insertAdjacentHTML('beforeend', `
    <section class="card ig-kasten">
      <p class="eyebrow">Nur für dich als Admin</p>
      <h2>💬 Für den WhatsApp-Kanal</h2>
      <p class="meta">Bild und Text in den Kanal posten – beim Bild bitte das KI-Label setzen.</p>
      <div class="ig-inhalt">
        <img class="ig-vorschau" alt="Vorschau des Bildes für WhatsApp">
        <div class="ig-aktionen">
          <button class="btn" type="button" data-ig="bild">Bild herunterladen</button>
          <button class="btn btn-ghost" type="button" data-ig="text">Text kopieren</button>
          <button class="btn btn-ghost" type="button" data-ig="teilen" hidden>📲 Direkt teilen</button>
          <textarea class="ig-text" rows="8" readonly>${esc(instagramText(n))}</textarea>
        </div>
      </div>
    </section>`);
  const kasten = ziel.lastElementChild;
  const c = await instagramCanvas(n);
  kasten.querySelector('.ig-vorschau').src = c.toDataURL('image/jpeg', .9);
  const dateiname = 'Fanwelt News ' + String(n.titel).replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) + '.jpg';
  const blob = () => new Promise(r => c.toBlob(r, 'image/jpeg', .93));
  kasten.querySelector('[data-ig="bild"]').addEventListener('click', async () => {
    const b = await blob();
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = dateiname;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  kasten.querySelector('[data-ig="text"]').addEventListener('click', async e => {
    const k = e.currentTarget, t = instagramText(n);
    try { await navigator.clipboard.writeText(t); k.textContent = 'Kopiert ✓'; }
    catch { kasten.querySelector('.ig-text').select(); k.textContent = 'Text markiert – Strg + C'; }
    setTimeout(() => { k.textContent = 'Text kopieren'; }, 2500);
  });
  // Am Handy: Bild + Text direkt an WhatsApp übergeben
  const teilen = kasten.querySelector('[data-ig="teilen"]');
  try {
    const probe = new File([new Blob(['x'], { type: 'image/jpeg' })], 'x.jpg', { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [probe] })) teilen.hidden = false;
  } catch { /* kein Teilen möglich */ }
  teilen.addEventListener('click', async () => {
    try {
      const datei = new File([await blob()], dateiname, { type: 'image/jpeg' });
      await navigator.share({ files: [datei], text: instagramText(n) });
    } catch { /* abgebrochen */ }
  });
}
