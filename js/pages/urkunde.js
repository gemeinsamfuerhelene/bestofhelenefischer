// Urkunde für die Top 3 eines Monats der Hall of Fame – zum Speichern und Ausdrucken.
// Ob es eine Urkunde gibt, entscheidet die Datenbank (meine_urkunde).
import { supabase, initLayout, esc, msgHtml } from '../app.js';

const root = document.getElementById('urkunde');
await initLayout({ requireLogin: true });

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive';
const SERIF = 'Didot, "Bodoni MT", Georgia, serif';
const ROT = '#a3101a', DUNKEL = '#3a0409';

const q = (new URLSearchParams(location.search).get('monat') || '').match(/^(\d{4})-(\d{2})$/);
const monat = q ? `${q[1]}-${q[2]}-01` : null;
if (!monat) { root.innerHTML = `<h1>Urkunde</h1>${msgHtml('Kein Monat angegeben.', 'warn')}<p><a href="hall-of-fame.html">← Zur Hall of Fame</a></p>`; throw new Error('monat'); }

const { data: u, error } = await supabase.rpc('meine_urkunde', { p_monat: monat });
// Noch nicht angekündigt: bis zum Start sieht nur das Team die Vorschau
if (!error && u && !u.vorschau) { root.innerHTML = `<p><a href="hall-of-fame.html">← Zur Hall of Fame</a></p><h1>Urkunde</h1>${msgHtml('✨ Hier entsteht gerade etwas Besonderes für die Top 3 der Hall of Fame – noch im Aufbau. Bleib gespannt!', 'info')}`; throw new Error('noch nicht aktiv'); }
if (error || !u || u.fehler) {
  root.innerHTML = `<p><a href="hall-of-fame.html">← Zur Hall of Fame</a></p><h1>Urkunde</h1>${msgHtml(u?.fehler || 'Die Urkunde konnte nicht geladen werden – bitte versuche es gleich noch einmal.', 'info')}`;
  throw error || new Error('keine Urkunde');
}

const monatText = new Date(u.monat + 'T12:00:00').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
const ausgestellt = new Date(new Date(u.monat + 'T12:00:00').getFullYear(), new Date(u.monat + 'T12:00:00').getMonth() + 1, 1)
  .toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

root.innerHTML = `
  <p class="sb-zurueck"><a href="hall-of-fame.html">← Zur Hall of Fame</a></p>
  <header class="hof-kopf"><p class="eyebrow">Hall of Fame · ${esc(monatText)}</p><h1>Deine Urkunde</h1>
    <p class="hof-lead">${u.vorschau ? 'Vorschau für das Team – so sieht die Urkunde für die Top 3 aus.' : `Herzlichen Glückwunsch zu <strong>Platz ${u.platz}</strong>, ${esc(u.username)}! 🎉 Speichere deine Urkunde oder druck sie aus.`}</p></header>
  <div class="uk-rahmen"><canvas id="uk" width="2480" height="1754" aria-label="Urkunde für ${esc(u.username)}, Platz ${u.platz}"></canvas></div>
  <div class="actions uk-knoepfe">
    <button class="btn" type="button" id="uk-bild">Als Bild speichern</button>
    <button class="btn btn-ghost" type="button" id="uk-druck">Drucken</button>
  </div>
  <img id="uk-druckbild" alt="">`;

const c = document.getElementById('uk'), x = c.getContext('2d');
try { await document.fonts.load(`80px ${SCRIPT}`); } catch { /* Ersatzschrift */ }

function passend(text, font, max, start, min = 60) {
  let g = start; x.font = font.replace('{g}', g);
  while (x.measureText(text).width > max && g > min) { g -= 4; x.font = font.replace('{g}', g); }
}
function stern(cx, cy, r, farbe = ROT) {
  x.fillStyle = farbe; x.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * .28 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath(); x.fill();
}
function zeichnen() {
  const W = c.width, H = c.height;
  x.fillStyle = '#fffaf8'; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(W / 2, H * .42, 0, W / 2, H * .42, W * .6);
  g.addColorStop(0, 'rgba(200,20,31,.06)'); g.addColorStop(1, 'rgba(200,20,31,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Rahmen
  x.strokeStyle = ROT; x.lineWidth = 18; x.strokeRect(70, 70, W - 140, H - 140);
  x.lineWidth = 3; x.strokeRect(112, 112, W - 224, H - 224);
  [[112, 112], [W - 112, 112], [112, H - 112], [W - 112, H - 112]].forEach(([a, b]) => { x.fillStyle = '#fffaf8'; x.fillRect(a - 34, b - 34, 68, 68); stern(a, b, 30); });
  // Geschwungene Linie wie im Fanwelt-Logo
  x.strokeStyle = 'rgba(163,16,26,.10)'; x.lineWidth = 4; x.beginPath();
  x.moveTo(112, H * .62); x.bezierCurveTo(W * .3, H * .5, W * .55, H * .75, W - 112, H * .55); x.stroke();

  x.textAlign = 'center'; x.fillStyle = ROT;
  x.font = `600 40px ${SANS}`; x.letterSpacing = '14px'; x.fillText('✦  HELENE FISCHER FANWELT  ✦', W / 2 + 7, 255); x.letterSpacing = '0px';
  x.font = `400 250px ${SCRIPT}`; x.fillText('Urkunde', W / 2, 520);
  x.fillStyle = DUNKEL; x.font = `600 46px ${SANS}`; x.letterSpacing = '12px';
  x.fillText(`HALL OF FAME · ${monatText.toUpperCase()}`, W / 2 + 6, 625); x.letterSpacing = '0px';
  x.fillStyle = '#6b5a5c'; x.font = `300 46px ${SANS}`; x.fillText('verliehen an', W / 2, 745);
  x.fillStyle = ROT; passend(u.username, `400 {g}px ${SCRIPT}`, W * .62, 210); x.fillText(u.username, W / 2, 935);
  x.strokeStyle = ROT; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 520, 975); x.lineTo(W / 2 + 520, 975); x.stroke();
  x.fillStyle = DUNKEL; x.font = `600 38px ${SANS}`; x.letterSpacing = '8px'; x.fillText(`FANPASS ${u.nummer ? '#' + String(u.nummer).padStart(4, '0') : ''}`, W / 2 + 4, 1040); x.letterSpacing = '0px';
  x.font = `300 50px ${SANS}`;
  x.fillText(`für Platz ${u.platz} der Monatsrangliste im ${monatText}`, W / 2, 1150);
  x.fillText(`mit ${Number(u.punkte).toLocaleString('de-DE')} Punkten und ${u.karten} ${u.karten === 1 ? 'Sammelkarte' : 'Sammelkarten'}.`, W / 2, 1222);
  // Medaille
  const mx = W / 2, my = 1350;
  x.fillStyle = ROT; x.beginPath(); x.moveTo(mx - 70, my + 40); x.lineTo(mx - 110, my + 190); x.lineTo(mx - 60, my + 160); x.lineTo(mx - 30, my + 210); x.lineTo(mx - 10, my + 60); x.fill();
  x.beginPath(); x.moveTo(mx + 70, my + 40); x.lineTo(mx + 110, my + 190); x.lineTo(mx + 60, my + 160); x.lineTo(mx + 30, my + 210); x.lineTo(mx + 10, my + 60); x.fill();
  x.beginPath(); x.arc(mx, my, 118, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#fffaf8'; x.lineWidth = 5; x.beginPath(); x.arc(mx, my, 96, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#fffaf8'; x.font = `200 104px ${SANS}`; x.fillText(String(u.platz), mx, my + 58);
  x.font = `700 22px ${SANS}`; x.letterSpacing = '6px'; x.fillText('PLATZ', mx + 3, my - 40); x.letterSpacing = '0px';
  // Unterschrift & Datum
  x.fillStyle = ROT; x.font = `400 92px ${SCRIPT}`; x.fillText('Das Fanwelt-Team', 640, 1480);
  x.strokeStyle = DUNKEL; x.lineWidth = 2; x.beginPath(); x.moveTo(380, 1510); x.lineTo(900, 1510); x.stroke();
  x.fillStyle = '#6b5a5c'; x.font = `400 32px ${SANS}`; x.fillText('Helene Fischer Fanwelt', 640, 1560);
  x.fillStyle = DUNKEL; x.font = `400 50px ${SERIF}`; x.fillText(ausgestellt, W - 640, 1480);
  x.beginPath(); x.moveTo(W - 900, 1510); x.lineTo(W - 380, 1510); x.stroke();
  x.fillStyle = '#6b5a5c'; x.font = `400 32px ${SANS}`; x.fillText('Ausgestellt am', W - 640, 1560);
  x.font = `400 26px ${SANS}`; x.fillText('helene-fanwelt.de · Inoffizielle Fanseite', W / 2, H - 132);
  if (u.vorschau) {
    x.save(); x.translate(W / 2, H / 2); x.rotate(-.35); x.fillStyle = 'rgba(163,16,26,.08)'; x.font = `800 300px ${SANS}`; x.fillText('VORSCHAU', 0, 100); x.restore();
  }
}
zeichnen();

const dateiname = `Urkunde Hall of Fame ${monatText} ${u.username}.png`.replace(/[^\p{L}\p{N} ._-]/gu, '');
document.getElementById('uk-bild').addEventListener('click', () => c.toBlob(async blob => {
  const datei = new File([blob], dateiname, { type: 'image/png' });
  if (navigator.canShare?.({ files: [datei] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [datei], title: 'Meine Urkunde' }); return; } catch { /* abgebrochen */ }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = dateiname; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}, 'image/png'));
document.getElementById('uk-druck').addEventListener('click', () => {
  document.getElementById('uk-druckbild').src = c.toDataURL('image/png');
  setTimeout(() => window.print(), 100);
});
