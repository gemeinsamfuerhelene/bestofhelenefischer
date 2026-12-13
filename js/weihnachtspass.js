// Der Weihnachts-Fanpass (1080 × 1560) – gemeinsam genutzt von der Fanpass-Seite und dem Heiligabend-Geschenk.
// d = { username, nr ('#0042' oder ''), datum ('12. April 2026'), ersteStunde, kugel, song, jahr, monogramm? }
import { kugelZeichnen } from './weihnachtskugel.js';

export const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive';
export function gesperrt(ctx, text, x, y, abstand, mitte = false) {
  let w = 0; for (const ch of text) w += ctx.measureText(ch).width + abstand; w -= abstand;
  let px = mitte ? x - w / 2 : x;
  for (const ch of text) { ctx.fillText(ch, px, y); px += ctx.measureText(ch).width + abstand; }
  return w;
}
export function passend(ctx, text, gewicht, start, min, maxW, familie = SANS) {
  let g = start; ctx.font = `${gewicht} ${g}px ${familie}`;
  while (ctx.measureText(text).width > maxW && g > min) { g -= 2; ctx.font = `${gewicht} ${g}px ${familie}`; }
  return g;
}
function buchstabe(ctx, W, cy, r, farbe, gewicht, name) {
  ctx.fillStyle = farbe; ctx.font = `${gewicht} 170px ${SANS}`; ctx.textAlign = 'center';
  ctx.fillText((name || '?').slice(0, 1).toUpperCase(), W / 2, cy + 60);
  ctx.textAlign = 'left';
}

// ---------- Weihnachtsedition: Champagner-Gold, Lichterglanz, Weiß und ein roter Akzent ----------
const GOLD = '#a8823a', GOLD_HELL = '#d9bd7c', BORDEAUX = '#7a0b17', WROT = '#c8141f';
function goldVerlauf(ctx, x0, x1) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, '#9c7631'); g.addColorStop(.45, '#c9a45a'); g.addColorStop(.55, '#e2c98e'); g.addColorStop(1, '#9c7631');
  return g;
}
export function weihnachtspassZeichnen(ctx, d) {
  const W = 1080, H = 1560, P = 90;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(0, 0, W, H, 56); ctx.clip();
  // Champagner-Hintergrund mit hellem Lichtschein
  const g = ctx.createRadialGradient(W * .5, H * .36, 40, W * .5, H * .4, H * .85);
  g.addColorStop(0, '#fbf6ec'); g.addColorStop(.45, '#eadcc0'); g.addColorStop(.8, '#cfb68a'); g.addColorStop(1, '#a98a57');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Lichterglanz (Bokeh) und funkelnde Sterne – immer gleich verteilt
  let s = 2026; const z = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    const x = z() * W, y = z() * H * .95, r = 14 + z() * 60, a = .08 + z() * .22;
    const b = ctx.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, `rgba(255,255,255,${a})`); b.addColorStop(.7, `rgba(255,255,255,${a * .6})`); b.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 70; i++) {
    const x = z() * W, y = z() * H * .92, r = 1.5 + z() * 3.5;
    ctx.fillStyle = `rgba(255,255,255,${.5 + z() * .5})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  const funkeln = (x, y, r, a = .95) => {
    ctx.save(); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = r * .8;
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4, rr = i % 2 ? r * .16 : r; ctx.lineTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr); }
    ctx.fill(); ctx.restore();
  };
  [[120, 250, 34], [970, 300, 26], [150, 780, 22], [940, 1010, 30], [880, 640, 16], [200, 1180, 18], [560, 470, 14]].forEach(([x, y, r]) => funkeln(x, y, r));

  // feiner Goldrahmen
  ctx.strokeStyle = 'rgba(168,130,58,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(30, 30, W - 60, H - 60, 38); ctx.stroke();

  // Loch fürs Schlüsselband
  ctx.fillStyle = 'rgba(122,11,23,.12)'; ctx.beginPath(); ctx.roundRect(W / 2 - 110, 52, 220, 40, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(168,130,58,.8)'; ctx.lineWidth = 2; ctx.stroke();

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = GOLD; ctx.font = `500 26px ${SANS}`;
  gesperrt(ctx, 'HELENE FISCHER FANWELT', W / 2, 168, 10, true);
  ctx.fillStyle = goldVerlauf(ctx, P, W - P); ctx.fillRect(P, 196, W - 2 * P, 2);

  ctx.fillStyle = goldVerlauf(ctx, 200, 880); ctx.font = `300 132px ${SANS}`;
  gesperrt(ctx, 'FANPASS', W / 2, 340, 22, true);
  ctx.fillStyle = WROT; ctx.font = `400 92px ${SCRIPT}`; ctx.textAlign = 'center';
  ctx.save(); ctx.translate(W / 2, 438); ctx.rotate(-.04); ctx.fillText('Weihnachtsedition', 0, 0); ctx.restore();
  ctx.textAlign = 'left';

  // Monogramm im weißen Kreis mit Goldring
  const cy = 680;
  ctx.save(); ctx.shadowColor = 'rgba(120,85,30,.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
  ctx.beginPath(); ctx.arc(W / 2, cy, 150, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(W / 2, cy, 168, 0, Math.PI * 2); ctx.strokeStyle = goldVerlauf(ctx, W / 2 - 170, W / 2 + 170); ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, cy, 180, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(168,130,58,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  (d.monogramm || buchstabe)(ctx, W, cy, 146, BORDEAUX, 200, d.username);

  // eigene Weihnachtskugel vom Fanwelt-Baum (falls gestaltet)
  if (d.kugel) {
    const kx = W - 200, ky = 640, kr = 76;
    ctx.strokeStyle = 'rgba(168,130,58,.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(kx, 478); ctx.lineTo(kx, ky - kr - 30); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(kx, 478, 5, 0, 7); ctx.fill();
    kugelZeichnen(ctx, kx, ky, kr, d.kugel);
    ctx.fillStyle = GOLD; ctx.font = `600 17px ${SANS}`;
    gesperrt(ctx, 'MEINE KUGEL', kx, ky + kr + 44, 4, true);
    ctx.font = `500 17px ${SANS}`; gesperrt(ctx, 'AM FANWELT-BAUM', kx, ky + kr + 70, 3, true);
  }

  if (d.ersteStunde) {
    ctx.font = `600 19px ${SANS}`;
    const t = '★  MITGLIED DER ERSTEN STUNDE  ★';
    let w = 0; for (const ch of t) w += ctx.measureText(ch).width + 3;
    ctx.fillStyle = BORDEAUX; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2 - 22, cy + 150, w + 44, 44, 22); ctx.fill();
    ctx.fillStyle = '#f3dfae'; gesperrt(ctx, t, W / 2, cy + 179, 3, true);
  }

  // Name
  ctx.fillStyle = GOLD; ctx.font = `600 24px ${SANS}`; gesperrt(ctx, 'NAME', W / 2, 935, 8, true);
  ctx.fillStyle = BORDEAUX; passend(ctx, d.username, 600, 88, 44, W - 2 * P);
  ctx.textAlign = 'center'; ctx.fillText(d.username, W / 2, 1018); ctx.textAlign = 'left';

  // Felder: Mitglied seit | Nummer
  const fy = 1070, fh = 150;
  ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.beginPath(); ctx.roundRect(P, fy, W - 2 * P, fh, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(168,130,58,.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(168,130,58,.55)'; ctx.fillRect(W / 2, fy + 28, 1.5, fh - 56);
  ctx.fillStyle = GOLD; ctx.font = `600 21px ${SANS}`;
  gesperrt(ctx, 'MITGLIED SEIT', P + (W / 2 - P) / 2, fy + 56, 6, true);
  gesperrt(ctx, d.nr ? 'MITGLIEDS-NR.' : 'FANWELT', W / 2 + (W / 2 - P) / 2, fy + 56, 6, true);
  ctx.fillStyle = BORDEAUX; ctx.textAlign = 'center';
  passend(ctx, d.datum, 500, 40, 26, W / 2 - P - 40);
  ctx.fillText(d.datum, P + (W / 2 - P) / 2, fy + 112);
  ctx.font = `500 ${d.nr ? 52 : 40}px ${SANS}`;
  ctx.fillText(d.nr || 'Mitglied', W / 2 + (W / 2 - P) / 2, fy + 116);

  // Lieblings-Weihnachtssong
  ctx.textAlign = 'left';
  if (d.song) {
    ctx.fillStyle = GOLD; ctx.font = `600 21px ${SANS}`;
    gesperrt(ctx, '♪  MEIN LIEBLINGS-WEIHNACHTSSONG  ♪', W / 2, 1278, 6, true);
    const song = `„${d.song}“`;
    ctx.fillStyle = WROT;
    passend(ctx, song, 'italic 500', 54, 30, W - 2 * P, '"Didot", "Bodoni MT", "Playfair Display", Georgia, serif');
    ctx.textAlign = 'center'; ctx.fillText(song, W / 2, 1345); ctx.textAlign = 'left';
  } else {
    // noch kein Lieblingssong gewählt: ein Weihnachtsgruß statt leerer Anführungszeichen
    ctx.fillStyle = GOLD; ctx.font = `600 21px ${SANS}`;
    gesperrt(ctx, `✦  FANWELT-WEIHNACHT ${d.jahr}  ✦`, W / 2, 1278, 6, true);
    ctx.fillStyle = WROT; ctx.font = `italic 500 46px "Didot", "Bodoni MT", "Playfair Display", Georgia, serif`;
    ctx.textAlign = 'center'; ctx.fillText('Schön, dass du ein Teil unseres WIR bist', W / 2, 1340); ctx.textAlign = 'left';
  }

  // Fußband: weiß mit rotem Schwung
  const fb = 150;
  ctx.strokeStyle = WROT; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-20, H - fb - 14); ctx.bezierCurveTo(260, H - fb + 6, 520, H - fb - 36, 760, H - fb - 20); ctx.bezierCurveTo(900, H - fb - 10, 1000, H - fb, 1100, H - fb - 36); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H - fb, W, fb);
  ctx.fillStyle = BORDEAUX; ctx.font = `600 38px ${SANS}`; ctx.fillText('helene-fanwelt.de', P, H - fb + 68);
  ctx.fillStyle = GOLD; ctx.font = `500 21px ${SANS}`; gesperrt(ctx, 'INOFFIZIELLE FANSEITE', P, H - fb + 108, 4);
  ctx.font = `600 38px ${SANS}`; const urlBreite = ctx.measureText('helene-fanwelt.de').width;
  ctx.textAlign = 'right'; ctx.fillStyle = WROT;
  passend(ctx, `Frohe Weihnachten ${d.jahr}`, 400, 60, 30, W - 2 * P - urlBreite - 40, SCRIPT);
  ctx.fillText(`Frohe Weihnachten ${d.jahr}`, W - P, H - fb + 92); ctx.textAlign = 'left';
  ctx.restore();
}

