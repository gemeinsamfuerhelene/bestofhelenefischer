// ❄️ Fanpass – Edition „Winterzauber“ (3. Edition, 1.1.–28.2.2027)
// Mit dauerhaftem Fanpass-Rang, Saison-Level, gewähltem Titel und Rahmen.
import { rahmenZeichnen } from './pass-rahmen.js';
import { stufeVon } from './fanpass-stufen.js';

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

  // Stufe (alle 5 Ränge edler)
  const st = stufeVon(o.fanLevel);
  const nr = Math.ceil((o.fanLevel || 1) / 5);   // 1 … 6
  const verlauf = (x0, y0, x1, y1, farben) => { const v = ctx.createLinearGradient(x0, y0, x1, y1); farben.forEach((f, i) => v.addColorStop(i / (farben.length - 1), f)); return v; };
  // Innere Zierlinie ab Silber, Eck-Ornamente ab Gold, Steine ab Saphir
  if (nr >= 2) {
    ctx.save(); ctx.strokeStyle = verlauf(0, 0, W, H, st.ring); ctx.lineWidth = nr >= 3 ? 3 : 2; ctx.globalAlpha = .9;
    ctx.beginPath(); ctx.roundRect(40, 40, W - 80, H - 80, 40); ctx.stroke();
    if (nr >= 3) { ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(50, 50, W - 100, H - 100, 34); ctx.stroke(); }
    if (nr >= 3) for (const [x, y, rx, ry] of [[40, 40, 1, 1], [W - 40, 40, -1, 1], [40, H - 200, 1, -1], [W - 40, H - 200, -1, -1]]) {
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + rx * 10, y + ry * 90); ctx.quadraticCurveTo(x + rx * 10, y + ry * 10, x + rx * 90, y + ry * 10); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + rx * 30, y + ry * 30, 6, 0, 7); ctx.fillStyle = st.stein || st.akzent; ctx.fill();
      if (st.stein) { ctx.shadowColor = st.stein; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(x + rx * 30, y + ry * 30, 6, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
    }
    ctx.restore();
  }
  // Monogramm mit Stufen-Ring
  const cy = 620;
  if (nr >= 5) {   // Diamant & Legende: Strahlenkranz
    ctx.save(); ctx.translate(W / 2, cy);
    for (let i = 0; i < 24; i++) { ctx.rotate(Math.PI / 12); ctx.fillStyle = `rgba(255,255,255,${i % 2 ? .08 : .16})`; ctx.beginPath(); ctx.moveTo(-10, -180); ctx.lineTo(0, -260 - (i % 2) * 30); ctx.lineTo(10, -180); ctx.fill(); }
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(W / 2, cy, 150, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.save(); ctx.shadowColor = st.akzent; ctx.shadowBlur = 22;
  ctx.beginPath(); ctx.arc(W / 2, cy, 172, 0, Math.PI * 2); ctx.strokeStyle = verlauf(W / 2 - 172, cy - 172, W / 2 + 172, cy + 172, st.ring); ctx.lineWidth = 3 + nr * 1.5; ctx.stroke();
  if (nr >= 3) { ctx.shadowBlur = 0; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(W / 2, cy, 186 + nr, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
  if (st.stein && nr >= 4) for (let i = 0; i < 8; i++) {   // Steine rund um den Ring
    const a = i * Math.PI / 4 - Math.PI / 2, x = W / 2 + Math.cos(a) * 172, y = cy + Math.sin(a) * 172;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = st.stein; ctx.shadowColor = st.stein; ctx.shadowBlur = 12;
    ctx.fillRect(-7, -7, 14, 14); ctx.restore();
  }
  o.monogramm(ctx, W, cy, 146, '#1f3a72');
  // Level-Plakette am Monogramm (Farbe nach Stufe)
  if (o.fanLevel) {
    ctx.save();
    ctx.beginPath(); ctx.arc(W / 2 + 128, cy + 118, 54, 0, Math.PI * 2);
    ctx.fillStyle = verlauf(0, cy + 64, 0, cy + 172, st.plakette); ctx.shadowColor = st.akzent; ctx.shadowBlur = nr >= 3 ? 18 : 0; ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = verlauf(0, cy + 64, 0, cy + 172, st.ring); ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = st.schrift; ctx.textAlign = 'center'; ctx.font = `700 18px ${SANS}`; ctx.fillText('LEVEL', W / 2 + 128, cy + 104);
    ctx.font = `800 40px ${SANS}`; ctx.fillText(String(o.fanLevel), W / 2 + 128, cy + 146);
    ctx.restore();
  }
  if (st.krone) {   // Legende: goldene Krone auf der Level-Plakette
    const kx = W / 2 + 128, ky = cy + 74;
    ctx.save(); ctx.translate(kx, ky); ctx.scale(.8, .8); ctx.translate(-kx, -ky); ctx.fillStyle = verlauf(0, ky - 60, 0, ky + 10, ['#fffaf0', '#f3dc8c', '#a8741f']); ctx.shadowColor = '#f3dc8c'; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.moveTo(kx - 70, ky + 10); ctx.lineTo(kx - 80, ky - 40); ctx.lineTo(kx - 40, ky - 12); ctx.lineTo(kx, ky - 58); ctx.lineTo(kx + 40, ky - 12); ctx.lineTo(kx + 80, ky - 40); ctx.lineTo(kx + 70, ky + 10); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#ffffff'; for (const dx of [-80, 0, 80]) { ctx.beginPath(); ctx.arc(kx + dx, ky - (dx ? 40 : 58), 7, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // Name + Titel + Rang
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  passend(ctx, o.username, 600, 88, 44, W - 2 * P);
  ctx.fillText(o.username, W / 2, 900);
  if (o.titel) { ctx.font = `600 30px ${SANS}`; ctx.fillStyle = GOLD; gesperrt(ctx, '❄ ' + o.titel.toUpperCase() + ' ❄', W / 2, 952, 5); }
  ctx.textAlign = 'center';
  ctx.font = `400 58px ${SCRIPT}`; ctx.fillStyle = nr >= 3 ? st.akzent : EIS; ctx.fillText(o.rang || 'Neuankömmling', W / 2, o.titel ? 1028 : 990);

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
  ctx.font = `600 20px ${SANS}`; ctx.fillText(`${st.name.toUpperCase()}-STUFE · INOFFIZIELLE FANSEITE`, P, H - fh + 114);
  ctx.textAlign = 'right'; ctx.font = `400 44px ${SCRIPT}`; ctx.fillText('Gemeinsam für Helene', W - P, H - fh + 76);
  ctx.textAlign = 'left';
  ctx.restore();
  if (o.rahmen) rahmenZeichnen(ctx, o.rahmen, 0, 0, W, H, 56, 22);
}
