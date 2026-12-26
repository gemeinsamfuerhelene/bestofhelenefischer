// 🎟️ Fantickets: persönliche Eintrittskarten für Fanwelt-Events (update-133).
// Wird komplett im Browser gezeichnet – zum Ansehen, Speichern und als Instagram-Story.
import { FANWELT_INSTAGRAM } from './config.js';
import { qrZeichnen } from './qr.js';

export const pruefLink = code => 'https://helene-fanwelt.de/ticket.html?t=' + code;

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive';
const SERIF = 'Cardo, Georgia, "Times New Roman", serif';
export const TICKET_B = 1500, TICKET_H = 580;

// Farbwelten je Event
const THEMEN = {
  bordeaux: { a: '#8a1a2c', b: '#5a0c1a', c: '#2a040b', akzent: '#f3dc8c', schrift: '#ffd9e0', abriss: ['#f8e7a8', '#e2b85a', '#c4923a'], abrissText: '#3a0409' },
  nacht:    { a: '#2f2a6e', b: '#141036', c: '#06040f', akzent: '#e6e9ff', schrift: '#ffffff', abriss: ['#f4f6ff', '#c9cfe8', '#9aa3c7'], abrissText: '#141036' },
  navy:     { a: '#1f3a66', b: '#0f2142', c: '#060f22', akzent: '#f3dc8c', schrift: '#ffffff', abriss: ['#f8e7a8', '#e2b85a', '#c4923a'], abrissText: '#0f2142' },
  rose:     { a: '#b5476b', b: '#7a1f40', c: '#3a0a1c', akzent: '#ffe3ea', schrift: '#ffffff', abriss: ['#fff0f4', '#f2b8c4', '#d98aa0'], abrissText: '#3a0a1c' },
};

export const ticketDatum = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const nr4 = n => n ? '#' + String(n).padStart(4, '0') : '–';

function gesperrt(ctx, text, x, y, abstand) {
  for (const z of text) { ctx.fillText(z, x, y); x += ctx.measureText(z).width + abstand; }
  return x;
}
function passend(ctx, text, gewicht, start, min, maxW, familie) {
  let g = start;
  do { ctx.font = `${gewicht} ${g}px ${familie}`; } while (ctx.measureText(text).width > maxW && --g > min);
}
// kleiner Zufall, der für jedes Ticket gleich bleibt
function zufall(seed) { let s = 0; for (const z of String(seed)) s = (s * 31 + z.charCodeAt(0)) % 2147483647; s = s || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// Zeichnet das Ticket bei (0,0) in TICKET_B × TICKET_H
export function ticketZeichnen(ctx, t) {
  const th = THEMEN[t.farbe] || THEMEN.bordeaux, R = zufall(t.ticket_nr);
  const W = TICKET_B, H = TICKET_H, S = 1130, r = 30;   // S = Abrisskante
  ctx.save();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  // Umriss mit Kerben an der Abrisskante
  const form = () => {
    ctx.beginPath();
    ctx.moveTo(r, 0); ctx.lineTo(S - 30, 0); ctx.arc(S, 0, 30, Math.PI, 0, true); ctx.lineTo(W - r, 0); ctx.arcTo(W, 0, W, r, r);
    ctx.lineTo(W, H - r); ctx.arcTo(W, H, W - r, H, r); ctx.lineTo(S + 30, H); ctx.arc(S, H, 30, 0, Math.PI, true);
    ctx.lineTo(r, H); ctx.arcTo(0, H, 0, H - r, r); ctx.lineTo(0, r); ctx.arcTo(0, 0, r, 0, r); ctx.closePath();
  };
  form(); ctx.clip();
  // Hauptteil
  const g = ctx.createRadialGradient(170, 0, 0, 170, 0, 1300);
  g.addColorStop(0, th.a); g.addColorStop(.45, th.b); g.addColorStop(1, th.c);
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, H);
  // Funkeln + Konfetti
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const x = R() * S, y = R() * H, rr = R() ** 3 * 3 + .6, gl = ctx.createRadialGradient(x, y, 0, x, y, rr * 5);
    gl.addColorStop(0, 'rgba(255,225,160,.5)'); gl.addColorStop(1, 'rgba(255,225,160,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, rr * 5, 0, 7); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 40; i++) {
    ctx.save(); ctx.translate(650 + R() * 470, R() * 210); ctx.rotate(R() * 7);
    ctx.fillStyle = ['#f3c85a', '#ffd9e0', '#fff3d0'][i % 3]; ctx.globalAlpha = .35 + R() * .4;
    ctx.fillRect(-6, -2, 10 + R() * 10, 4); ctx.restore();
  }
  // Abriss
  const ga = ctx.createLinearGradient(S, 0, W, H);
  ga.addColorStop(0, th.abriss[0]); ga.addColorStop(.55, th.abriss[1]); ga.addColorStop(1, th.abriss[2]);
  ctx.fillStyle = ga; ctx.fillRect(S, 0, W - S, H);
  // Perforation
  ctx.strokeStyle = 'rgba(255,240,200,.75)'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(S, 34); ctx.lineTo(S, H - 34); ctx.stroke(); ctx.setLineDash([]);
  // Rahmenlinien
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(243,220,140,.55)'; ctx.beginPath(); ctx.roundRect(16, 16, S - 48, H - 32, 18); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.roundRect(S + 32, 16, W - S - 48, H - 32, 18); ctx.stroke();

  // ---- Text Hauptteil ----
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = th.akzent; ctx.font = `700 17px ${SANS}`;
  const xe = gesperrt(ctx, 'HELENE FISCHER FANWELT', 58, 76, 6);
  if (t.untertitel) {
    ctx.font = `800 13px ${SANS}`;
    const txt = t.untertitel.toUpperCase(), w = [...txt].reduce((a, z) => a + ctx.measureText(z).width + 3.5, 0) + 24;
    ctx.fillStyle = 'rgba(243,220,140,.18)'; ctx.beginPath(); ctx.roundRect(xe + 16, 54, w, 30, 15); ctx.fill();
    ctx.fillStyle = th.akzent; gesperrt(ctx, txt, xe + 28, 74, 3.5);
  }
  // Titel: Schreibschrift, Jahreszahl gesondert in Serif
  const jahr = (t.titel.match(/\b(19|20)\d{2}\s*$/) || [''])[0].trim();
  const titel = jahr ? t.titel.slice(0, t.titel.lastIndexOf(jahr)).trim() : t.titel;
  ctx.fillStyle = th.schrift; ctx.shadowColor = 'rgba(255,150,170,.45)'; ctx.shadowBlur = 24;
  passend(ctx, titel, 400, 96, 50, 1020, SCRIPT); ctx.fillText(titel, 52, 190);
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  if (jahr) {
    const gj = ctx.createLinearGradient(0, 205, 0, 250); gj.addColorStop(0, '#fffaf0'); gj.addColorStop(1, '#e2b85a');
    ctx.fillStyle = gj; ctx.font = `400 44px ${SERIF}`; gesperrt(ctx, jahr, 58, 248, 9);
  }
  // Felder
  const feld = (label, wert, x, y, maxW) => {
    ctx.fillStyle = th.akzent; ctx.font = `700 12px ${SANS}`; gesperrt(ctx, label, x, y, 3);
    ctx.fillStyle = '#fbf3e4'; passend(ctx, wert, 700, 25, 14, maxW, SANS); ctx.fillText(wert, x, y + 32);
  };
  feld('DATUM', ticketDatum(t.datum), 58, 310, 270);
  feld('EINLASS', t.einlass || '–', 360, 310, 150);
  feld('ORT', t.ort || 'helene-fanwelt.de', 560, 310, 500);
  feld('GAST', t.name || 'Fan', 58, 386, 270);
  feld('FANPASS', nr4(t.fanpass_nr), 360, 386, 150);
  if (t.nachrichten) feld('NACHRICHTEN', `${t.nachrichten} 💬`, 560, 386, 300);
  // Deko-Strichcode + Ticketnummer
  ctx.fillStyle = 'rgba(248,231,168,.85)';
  let bx = 58; for (let i = 0; i < 46; i++) { const w = R() < .3 ? 5 : 2; ctx.fillRect(bx, 470, w, 56); bx += w + 3; }
  ctx.fillStyle = 'rgba(251,243,228,.75)'; ctx.font = `500 14px ${SANS}`; gesperrt(ctx, 'TICKET-NR. ' + t.ticket_nr, bx + 22, 524, 3);
  // Spruch
  ctx.save(); ctx.translate(1060, 505); ctx.rotate(-0.1); ctx.textAlign = 'right';
  ctx.fillStyle = '#f8e7a8'; ctx.shadowColor = 'rgba(243,200,90,.4)'; ctx.shadowBlur = 18;
  passend(ctx, t.spruch || 'Ich war dabei!', 400, 60, 30, 380, SCRIPT); ctx.fillText(t.spruch || 'Ich war dabei!', 0, 0);
  ctx.restore(); ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;

  // ---- Abriss ----
  const mx = S + (W - S) / 2; ctx.textAlign = 'center'; ctx.fillStyle = th.abrissText;
  ctx.font = `400 30px ${SANS}`; ctx.fillText('✦', mx, 82);
  ctx.font = `800 15px ${SANS}`; ctx.fillText('E I N T R I T T   F Ü R', mx, 122);
  // Name in Schreibschrift – so groß wie möglich, lange Namen auf zwei Zeilen
  const name = (t.name || 'Fan').trim(), maxW = W - S - 90;
  passend(ctx, name, 400, 76, 40, maxW, SCRIPT);
  let zeilen = [name];
  if (ctx.measureText(name).width > maxW && name.includes(' ')) {
    const w = name.split(' '), m = Math.ceil(w.length / 2);
    zeilen = [w.slice(0, m).join(' '), w.slice(m).join(' ')];
    const laengste = zeilen.reduce((a, b) => b.length > a.length ? b : a);
    passend(ctx, laengste, 400, 60, 30, maxW, SCRIPT);
  } else if (ctx.measureText(name).width > maxW) passend(ctx, name, 400, 40, 22, maxW, SCRIPT);
  if (zeilen.length === 1) ctx.fillText(name, mx, 222);
  else { ctx.fillText(zeilen[0], mx, 196); ctx.fillText(zeilen[1], mx, 250); }
  ctx.globalAlpha = .35; ctx.fillRect(mx - 120, 280, 240, 2); ctx.globalAlpha = 1;
  if (t.pruef_code) {
    // Reihe + Platz nebeneinander, darunter der QR-Code zur Echtheitsprüfung
    const zwei = (label, wert, x) => { ctx.globalAlpha = .75; ctx.font = `800 12px ${SANS}`; ctx.fillText(label, x, 312); ctx.globalAlpha = 1; ctx.font = `700 34px ${SANS}`; ctx.fillText(String(wert), x, 350); };
    zwei('R E I H E', t.reihe, mx - 62); zwei('P L A T Z', t.platz, mx + 62);
    try { qrZeichnen(ctx, pruefLink(t.pruef_code), mx - 62, 378, 124, th.abrissText, 'rgba(255,250,240,.92)'); } catch {}
    ctx.globalAlpha = .8; ctx.font = `800 11px ${SANS}`; ctx.fillText('E C H T H E I T   P R Ü F E N', mx, 526);
    ctx.font = `700 12px ${SANS}`; ctx.fillText(`${t.ticket_nr}`, mx, 546); ctx.globalAlpha = 1;
  } else {
    const klein = (label, wert, y) => { ctx.globalAlpha = .75; ctx.font = `800 12px ${SANS}`; ctx.fillText(label, mx, y); ctx.globalAlpha = 1; ctx.font = `700 32px ${SANS}`; ctx.fillText(String(wert), mx, y + 38); };
    klein('R E I H E', t.reihe, 325); klein('P L A T Z', t.platz, 410);
    ctx.globalAlpha = .8; ctx.font = `800 13px ${SANS}`; ctx.fillText(`${t.code} · ${nr4(t.fanpass_nr)}`, mx, 530); ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// Ticket als eigenes Bild (mit etwas Rand und Schatten)
export function ticketCanvas(t) {
  const c = document.createElement('canvas'); c.width = TICKET_B + 80; c.height = TICKET_H + 80;
  const ctx = c.getContext('2d');
  ctx.save(); ctx.translate(40, 40);
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
  ctx.fillStyle = (THEMEN[t.farbe] || THEMEN.bordeaux).c; ctx.beginPath(); ctx.roundRect(40, 6, 1000, TICKET_H - 12, 28); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(40, 40); ticketZeichnen(ctx, t); ctx.restore();
  return c;
}

// Instagram-Story 1080 × 1920: Ticket hochkant gedreht
export function ticketStory(t) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const ctx = c.getContext('2d'), th = THEMEN[t.farbe] || THEMEN.bordeaux;
  const g = ctx.createRadialGradient(540, 700, 0, 540, 700, 1300);
  g.addColorStop(0, th.a); g.addColorStop(.5, th.b); g.addColorStop(1, th.c);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
  ctx.textAlign = 'center'; ctx.fillStyle = th.akzent; ctx.font = `700 26px ${SANS}`;
  const kopf = 'HELENE FISCHER FANWELT', bk = [...kopf].reduce((a, z) => a + ctx.measureText(z).width + 9, -9);
  ctx.textAlign = 'left'; gesperrt(ctx, kopf, 540 - bk / 2, 150, 9); ctx.textAlign = 'center';
  ctx.fillStyle = th.schrift; ctx.shadowColor = 'rgba(255,150,170,.45)'; ctx.shadowBlur = 30;
  ctx.font = `400 110px ${SCRIPT}`; ctx.fillText(t.spruch || 'Ich war dabei!', 540, 290); ctx.shadowBlur = 0;
  // Ticket gedreht
  const sk = 1180 / TICKET_B;
  ctx.save(); ctx.translate(540, 1000); ctx.rotate(-Math.PI / 2 + 0.04); ctx.scale(sk, sk); ctx.translate(-TICKET_B / 2, -TICKET_H / 2);
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
  ctx.fillStyle = th.c; ctx.beginPath(); ctx.roundRect(40, 6, 1000, TICKET_H - 12, 28); ctx.fill(); ctx.shadowColor = 'transparent';
  ticketZeichnen(ctx, t); ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.font = `500 34px ${SANS}`; ctx.fillText('Mein Fanticket der Helene Fischer Fanwelt', 540, 1760);
  ctx.font = `600 40px ${SANS}`; ctx.fillText(FANWELT_INSTAGRAM, 540, 1825);
  return c;
}

export function bildSpeichern(c, name, teilen) {
  c.toBlob(async blob => {
    if (!blob) return;
    const datei = new File([blob], name, { type: 'image/png' });
    if (teilen && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
      try { await navigator.share({ files: [datei], title: 'Mein Fanticket' }); return; } catch { /* normal speichern */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}
export const ticketDateiname = (t, art = '') => `Fanticket ${t.code} ${t.name || ''}${art ? ' ' + art : ''}.png`.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ');

export async function schriftLaden() { try { await document.fonts.load(`60px ${SCRIPT}`); } catch {} }
