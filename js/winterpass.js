// ❄️ Fanpass – Edition „Winterzauber“ (3. Edition, 1.1.–28.2.2027)
// Mit dauerhaftem Fanpass-Rang, Saison-Level, gewähltem Titel und Rahmen.
import { rahmenZeichnen } from './pass-rahmen.js';

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive';
const EIS = '#cfe4ff', GOLD = '#f3dc8c';

function gesperrt(ctx, text, x, y, abstand) {
  let w = 0; for (const ch of text) w += ctx.measureText(ch).width + abstand; w -= abstand;
  let px = x - w / 2; const a = ctx.textAlign; ctx.textAlign = 'left';
  for (const ch of text) { ctx.fillText(ch, px, y); px += ctx.measureText(ch).width + abstand; }
  ctx.textAlign = a;
}
function passend(ctx, text, gewicht, start, min, maxW, familie = SANS) {
  let g = start; ctx.font = `${gewicht} ${g}px ${familie}`;
  while (ctx.measureText(text).width > maxW && g > min) { g -= 2; ctx.font = `${gewicht} ${g}px ${familie}`; }
}
function flocke(ctx, x, y, r, a = .5) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = Math.max(1.5, r / 10); ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * .55); ctx.lineTo(r * .25, -r * .78); ctx.moveTo(0, -r * .55); ctx.lineTo(-r * .25, -r * .78); ctx.stroke();
  }
  ctx.restore();
}

/** o = { username, nr, datum, ersteStunde, rang, fanLevel, saisonLevel, saisonName, titel, rahmen, monogramm(ctx, W, cy, r, farbe, gewicht) } */
export function winterpassZeichnen(ctx, o) {
  const W = 1080, H = 1560, P = 90;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 56); ctx.clip();
  const g = ctx.createRadialGradient(W * .7, H * .1, 0, W * .7, H * .1, H * .95);
  g.addColorStop(0, '#4f7fc4'); g.addColorStop(.45, '#1f3a72'); g.addColorStop(1, '#070f26');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Schnee + Flocken
  let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 140; i++) { ctx.fillStyle = `rgba(255,255,255,${.2 + rnd() * .6})`; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, .8 + rnd() * 2.6, 0, 7); ctx.fill(); }
  flocke(ctx, 150, 300, 46, .35); flocke(ctx, 940, 470, 60, .3); flocke(ctx, 120, 930, 34, .25); flocke(ctx, 960, 1060, 40, .25);

  // Loch fürs Schlüsselband
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.roundRect(W / 2 - 110, 52, 220, 40, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.stroke();

  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.font = `400 26px ${SANS}`; gesperrt(ctx, 'HELENE FISCHER FANWELT', W / 2, 168, 10);
  ctx.fillStyle = 'rgba(207,228,255,.7)'; ctx.fillRect(P, 196, W - 2 * P, 1.5);
  ctx.fillStyle = '#ffffff'; ctx.font = `300 120px ${SANS}`; gesperrt(ctx, 'FANPASS', W / 2, 330, 20);
  ctx.font = `400 64px ${SCRIPT}`; ctx.textAlign = 'center'; ctx.fillStyle = EIS;
  ctx.shadowColor = 'rgba(160,205,255,.8)'; ctx.shadowBlur = 18; ctx.fillText('Winterzauber', W / 2, 410); ctx.shadowBlur = 0;

  // Monogramm mit eisigem Ring
  const cy = 620;
  ctx.beginPath(); ctx.arc(W / 2, cy, 150, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.arc(W / 2, cy, 172, 0, Math.PI * 2); ctx.strokeStyle = EIS; ctx.lineWidth = 4; ctx.shadowColor = EIS; ctx.shadowBlur = 20; ctx.stroke(); ctx.shadowBlur = 0;
  o.monogramm(ctx, W, cy, 146, '#1f3a72');
  // Level-Plakette am Monogramm
  if (o.fanLevel) {
    ctx.beginPath(); ctx.arc(W / 2 + 128, cy + 118, 54, 0, Math.PI * 2);
    const gg = ctx.createLinearGradient(0, cy + 64, 0, cy + 172); gg.addColorStop(0, '#fff3c4'); gg.addColorStop(1, '#c99a3c');
    ctx.fillStyle = gg; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#2a1a00'; ctx.textAlign = 'center'; ctx.font = `700 18px ${SANS}`; ctx.fillText('LEVEL', W / 2 + 128, cy + 104);
    ctx.font = `800 40px ${SANS}`; ctx.fillText(String(o.fanLevel), W / 2 + 128, cy + 146);
  }

  // Name + Titel + Rang
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  passend(ctx, o.username, 600, 88, 44, W - 2 * P);
  ctx.fillText(o.username, W / 2, 900);
  if (o.titel) { ctx.font = `600 30px ${SANS}`; ctx.fillStyle = GOLD; gesperrt(ctx, '❄ ' + o.titel.toUpperCase() + ' ❄', W / 2, 952, 5); }
  ctx.textAlign = 'center';
  ctx.font = `400 58px ${SCRIPT}`; ctx.fillStyle = EIS; ctx.fillText(o.rang || 'Neuankömmling', W / 2, o.titel ? 1028 : 990);

  // Felder: Mitglied seit · Nr. · Saison-Level
  const fy = 1080, fw = W - 2 * P;
  ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.roundRect(P, fy, fw, 170, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(207,228,255,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  const spalten = [['MITGLIED SEIT', o.datum], [o.nr ? 'MITGLIEDS-NR.' : 'FANWELT', o.nr || 'Mitglied'], ['PASS-LEVEL', o.saisonLevel != null ? String(o.saisonLevel) : '–']];
  spalten.forEach(([k, v], i) => {
    const mx = P + fw * (i + .5) / 3;
    if (i) { ctx.fillStyle = 'rgba(207,228,255,.4)'; ctx.fillRect(P + fw * i / 3, fy + 30, 1.5, 110); }
    ctx.fillStyle = EIS; ctx.font = `600 20px ${SANS}`; gesperrt(ctx, k, mx, fy + 62, 5);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    passend(ctx, v, 500, i === 0 ? 34 : 50, 24, fw / 3 - 30); ctx.fillText(v, mx, fy + 128);
  });
  if (o.ersteStunde) {
    ctx.font = `600 22px ${SANS}`;
    const t = '★  MITGLIED DER ERSTEN STUNDE  ★';
    let w = 0; for (const ch of t) w += ctx.measureText(ch).width + 4;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2 - 26, 1276, w + 52, 50, 25); ctx.fill();
    ctx.fillStyle = '#1f3a72'; gesperrt(ctx, t, W / 2, 1309, 4);
  }

  // Fußband
  const fh = 160;
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-20, H - fh - 18); ctx.bezierCurveTo(260, H - fh + 4, 520, H - fh - 40, 760, H - fh - 22); ctx.bezierCurveTo(900, H - fh - 10, 1000, H - fh, 1100, H - fh - 40); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H - fh, W, fh);
  ctx.fillStyle = '#1f3a72'; ctx.textAlign = 'left';
  ctx.font = `600 40px ${SANS}`; ctx.fillText('helene-fanwelt.de', P, H - fh + 74);
  ctx.font = `400 22px ${SANS}`; ctx.fillText('INOFFIZIELLE FANSEITE · SAISON 1', P, H - fh + 116);
  ctx.textAlign = 'right'; ctx.font = `400 50px ${SCRIPT}`; ctx.fillText('Gemeinsam für Helene', W - P, H - fh + 100);
  ctx.textAlign = 'left';
  ctx.restore();
  if (o.rahmen) rahmenZeichnen(ctx, o.rahmen, 0, 0, W, H, 56, 22);
}
