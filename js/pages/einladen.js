// 💌 Freunde einladen – persönlicher Link, Fortschritt der Eingeladenen und die Kartenreihe „Gemeinsam WIR“.
// Ob eine Einladung zählt, entscheidet allein die Datenbank (meine_einladungen / einladung_tick).
import { supabase, initLayout, getProfile, esc, msgHtml } from '../app.js';
import { karteHtml } from '../sammelkarte.js';

const root = document.getElementById('einladen');
const { user } = await initLayout({ requireLogin: true });

await supabase.rpc('einladung_tick').then(() => {}, () => {});
const [{ data: d, error }, karten, meine] = await Promise.all([
  supabase.rpc('meine_einladungen'),
  supabase.from('sammelkarten').select('id,code,titel,untertitel,seltenheit,punkte,bild_url,bedingung,bedingung_wert,reihenfolge')
    .like('code', 'einlad%').eq('aktiv', true).order('reihenfolge').then(r => r.data || [], () => []),
  supabase.from('sammel_freischaltungen').select('karte_id').eq('user_id', user.id).then(r => new Set((r.data || []).map(x => x.karte_id)), () => new Set()),
]);

if (error || !d) {
  root.innerHTML = `<h1>Freunde einladen</h1>${msgHtml('Dein Einladungsbereich konnte nicht geladen werden – bitte versuche es gleich noch einmal.', 'info')}`;
  throw error || new Error('keine Daten');
}

const link = new URL(`login.html?einladung=${encodeURIComponent(d.code)}#registrieren`, location.href).href;
const TEXT = `Hey, ich bin in der Helene Fischer Fanwelt – einer liebevollen Fanseite mit News, Fan-Chat, Sammelalbum & mehr 💛 Komm dazu, die Anmeldung ist kostenlos: ${link}`;
const bestaetigt = Number(d.bestaetigt || 0);
const reihe = karten.filter(k => k.bedingung === 'eingeladen');
const naechste = reihe.find(k => bestaetigt < k.bedingung_wert);
const willkommen = karten.find(k => k.bedingung === 'eingeladen_worden');

const STATUS = {
  wartet:     ['⏳', 'Wird gerade aktiv', 'vt-wartet'],
  pruefung:   ['🔍', 'Wird von uns geprüft', 'ei-pruefung'],
  bestaetigt: ['✅', 'Zählt!', 'ei-ok'],
  abgelehnt:  ['✗', 'Zählt leider nicht', 'ei-nein'],
};

function checkliste(f) {
  if (!f) return '';
  const punkt = (ok, t) => `<li class="${ok ? 'ok' : ''}"><span aria-hidden="true">${ok ? '✓' : '○'}</span> ${esc(t)}</li>`;
  return `<ul class="ei-check">
    ${punkt(f.email, 'E-Mail-Adresse bestätigt')}
    ${punkt(f.tage >= 3, `Seit 3 Tagen dabei (${f.tage}/3)`)}
    ${punkt(f.besuchstage >= 3, `An 3 verschiedenen Tagen in der Fanwelt (${f.besuchstage}/3)`)}
    ${punkt(f.erledigt >= 3, `3 von 6 Aktivitäten erledigt (${f.erledigt}/3)`)}
  </ul>
  <ul class="ei-aktiv">${(f.aktivitaeten || []).map(a => `<li class="${a.ok ? 'ok' : ''}"><span aria-hidden="true">${a.ok ? '✓' : '○'}</span> ${esc(a.text)}</li>`).join('')}</ul>`;
}

const ich = d.ich;
root.innerHTML = `
  <section class="ei-kopf">
    <p class="eyebrow">💌 Gemeinsam WIR</p>
    <h1>Freunde einladen</h1>
    <p class="ei-lead">Du kennst jemanden, der Helene genauso liebt wie du? Hol deine Freunde in die Fanwelt – für jeden Fan, der wirklich dabei ist, bekommst du Karten aus der neuen Reihe <strong>„Gemeinsam WIR“</strong> mit richtig vielen Punkten.</p>
  </section>

  ${ich && ich.status === 'wartet' ? `<section class="card ei-ich">
    <h2>💛 Du wurdest von ${esc(ich.von || 'einem Fan')} eingeladen!</h2>
    <p>Sobald du richtig angekommen bist, zählt die Einladung – und ihr bekommt <strong>beide</strong> eine Sammelkarte. Das fehlt noch:</p>
    ${checkliste(ich.fortschritt)}
  </section>` : ''}

  <section class="card ei-link">
    <h2>Dein persönlicher Einladungslink</h2>
    <div class="ei-feld"><input type="text" readonly value="${esc(link)}" aria-label="Dein Einladungslink" id="ei-link"><button type="button" class="btn" id="ei-kopieren">Link kopieren</button></div>
    <div class="actions">
      ${navigator.share ? '<button type="button" class="btn btn-ghost" id="ei-teilen">📤 Teilen</button>' : ''}
      <a class="btn btn-ghost" href="https://wa.me/?text=${encodeURIComponent(TEXT)}" target="_blank" rel="noopener">💬 Per WhatsApp</a>
      <button type="button" class="btn btn-ghost" id="ei-text">✉️ Text mit Link kopieren</button>
    </div>
    <div class="ei-story">
      <canvas id="ei-bild" width="1080" height="1920" aria-label="Vorschau deines Einladungsbildes"></canvas>
      <div>
        <h3>📲 Für deinen WhatsApp-Status oder die Instagram-Story</h3>
        <p>Dein persönliches Einladungsbild mit deinem Namen und Code. Am Handy öffnet „Bild teilen“ direkt WhatsApp oder Instagram – am PC wird das Bild gespeichert.</p>
        <div class="actions"><button type="button" class="btn" id="ei-bild-teilen">📲 Bild teilen</button><button type="button" class="btn btn-ghost" id="ei-bild-laden">⬇️ Bild speichern</button></div>
        <p class="meta">Tipp: Im WhatsApp-Status kannst du deinen Link zusätzlich als Text darunter schreiben – in der Instagram-Story als Link-Sticker. Den Link haben wir beim Teilen schon für dich kopiert.</p>
      </div>
    </div>
    <p class="meta">Dein Code: <strong>${esc(d.code)}</strong> – den können Freunde auch bei der Registrierung eintragen.</p>
  </section>

  <section class="ei-stand">
    <div class="ei-zahl"><strong>${bestaetigt}</strong><span>${bestaetigt === 1 ? 'Fan' : 'Fans'} in die Fanwelt geholt</span></div>
    ${naechste ? `<div class="ei-ziel"><p>Nächste Karte: <strong>„${esc(naechste.titel)}“</strong> bei ${naechste.bedingung_wert} ${naechste.bedingung_wert === 1 ? 'Fan' : 'Fans'} · <strong>${naechste.punkte} Punkte</strong></p>
      <div class="gr-balken" role="progressbar" aria-valuemin="0" aria-valuemax="${naechste.bedingung_wert}" aria-valuenow="${bestaetigt}"><span style="width:${Math.min(100, bestaetigt / naechste.bedingung_wert * 100)}%"></span></div></div>`
      : '<div class="ei-ziel"><p>👑 Du hast die komplette Reihe – du bist das Herz der Fanwelt!</p></div>'}
  </section>

  <section>
    <h2>Die Kartenreihe „Gemeinsam WIR“</h2>
    <div class="ei-karten">${[...reihe, ...(willkommen ? [willkommen] : [])].map(k => `<figure class="ei-karte">
      ${karteHtml({ ...k, farbe: '#b5652a' }, { gesperrt: !meine.has(k.id) })}
      <figcaption>${k.bedingung === 'eingeladen_worden' ? 'Für deine Freunde' : `${k.bedingung_wert} ${k.bedingung_wert === 1 ? 'Fan' : 'Fans'}`} · ${k.punkte} Punkte</figcaption></figure>`).join('')}</div>
  </section>

  <section class="card ei-regeln">
    <h2>So funktioniert's</h2>
    <ol>
      <li><strong>Link teilen:</strong> Schick deinen Link an Freunde, Familie oder Fans, die du kennst.</li>
      <li><strong>Registrieren:</strong> Deine Freunde melden sich über den Link an (oder tragen deinen Code ein).</li>
      <li><strong>Ankommen:</strong> Die Einladung zählt, sobald die neue Person wirklich dabei ist: E-Mail bestätigt, seit 3 Tagen Mitglied, an 3 verschiedenen Tagen da und 3 von 6 Aktivitäten erledigt (Fanpass, Top-Liste, 3 News lesen, 3 Chat-Nachrichten, Profil ausfüllen, Lieblingssongs wählen).</li>
      <li><strong>Karten sammeln:</strong> Du bekommst die Karten der Reihe – und dein Freund die Karte „Willkommen im WIR“.</li>
    </ol>
    <p class="ei-fair">🤝 <strong>Fair Play:</strong> Mehrere Konten für sich selbst anzulegen ist nicht erlaubt. Einladungen von derselben Internetverbindung schauen wir uns deshalb vorher an – wohnt ihr zusammen, ist das natürlich kein Problem, dann geben wir sie frei. Dabei speichern wir keine IP-Adressen, nur einen verschlüsselten Fingerabdruck, der nach 90 Tagen gelöscht wird.</p>
  </section>

  <section>
    <h2>Deine Eingeladenen</h2>
    ${(d.liste || []).length ? `<ul class="ei-liste">${d.liste.map(e => {
      const [icon, text, kl] = STATUS[e.status] || STATUS.wartet;
      const f = e.fortschritt;
      const fehlt = e.status === 'wartet' && f ? [
        !f.email && 'E-Mail bestätigen', f.tage < 3 && `${3 - f.tage} ${3 - f.tage === 1 ? 'Tag' : 'Tage'} warten`,
        f.besuchstage < 3 && `noch ${3 - f.besuchstage}× vorbeischauen`, f.erledigt < 3 && `noch ${3 - f.erledigt} ${3 - f.erledigt === 1 ? 'Aktivität' : 'Aktivitäten'}`,
      ].filter(Boolean) : [];
      return `<li><span class="ei-name">${esc(e.name)}${e.nummer ? ` <span class="meta">#${String(e.nummer).padStart(4, '0')}</span>` : ''}</span>
        <span class="ei-status ${kl}">${icon} ${text}</span>
        ${fehlt.length ? `<span class="meta ei-fehlt">Fehlt noch: ${esc(fehlt.join(' · '))}</span>` : ''}</li>`;
    }).join('')}</ul>` : '<p class="meta">Noch niemand – teile deinen Link und hol den ersten Fan ins WIR! 💛</p>'}
  </section>`;

const kopieren = async (txt, knopf, fertig) => {
  const alt = knopf.textContent;
  try { await navigator.clipboard.writeText(txt); knopf.textContent = fertig; }
  catch { document.getElementById('ei-link').select(); knopf.textContent = 'Bitte mit Strg+C kopieren'; }
  setTimeout(() => { knopf.textContent = alt; }, 2500);
};
document.getElementById('ei-kopieren').addEventListener('click', e => kopieren(link, e.currentTarget, '✓ Kopiert!'));
document.getElementById('ei-text').addEventListener('click', e => kopieren(TEXT, e.currentTarget, '✓ Text kopiert!'));
document.getElementById('ei-teilen')?.addEventListener('click', () => navigator.share({ title: 'Helene Fischer Fanwelt', text: TEXT }).catch(() => {}));
document.getElementById('ei-link').addEventListener('focus', e => e.target.select());

// ---------- Einladungsbild (1080×1920) für WhatsApp-Status & Instagram-Story ----------
const profil = (await getProfile()) || {};
const NAME = (profil.username || 'Ein Fan').slice(0, 30);
const SERIF = 'Cardo, Georgia, "Times New Roman", serif', SANS = 'Inter, system-ui, "Segoe UI", Arial, sans-serif';
const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", "Brush Script MT", cursive';
const bildLaden = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

async function bildZeichnen() {
  const c = document.getElementById('ei-bild'), x = c.getContext('2d'), W = 1080, H = 1920;
  try { await document.fonts?.load(`90px ${SCRIPT}`); await document.fonts?.ready; } catch {}
  const g = x.createRadialGradient(W / 2, H * .4, 50, W / 2, H * .45, H * .75);
  g.addColorStop(0, '#9c1a22'); g.addColorStop(.5, '#5c0811'); g.addColorStop(1, '#1e0205');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Rahmen
  x.strokeStyle = 'rgba(243,220,140,.75)'; x.lineWidth = 3; x.beginPath(); x.roundRect(48, 48, W - 96, H - 96, 34); x.stroke();
  x.strokeStyle = 'rgba(243,220,140,.3)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(66, 66, W - 132, H - 132, 26); x.stroke();
  // Sterne
  let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,255,255,${.25 + r() * .6})`; x.beginPath(); x.arc(80 + r() * (W - 160), 80 + r() * (H - 160), .8 + r() * 2.2, 0, 7); x.fill(); }
  const mitte = (t, y, font, farbe = '#fff', ls = 0) => { x.font = font; x.fillStyle = farbe; x.textAlign = 'center'; if ('letterSpacing' in x) x.letterSpacing = ls + 'px'; x.fillText(t, W / 2, y); if ('letterSpacing' in x) x.letterSpacing = '0px'; };
  const passend = (t, max, groesse, fam) => { let g = groesse; do { x.font = `${g}px ${fam}`; g -= 4; } while (x.measureText(t).width > max && g > 30); return g + 4; };
  mitte('💌  PERSÖNLICHE EINLADUNG', 230, `700 34px ${SANS}`, '#f3dc8c', 8);
  mitte(NAME, 380, `${passend(NAME, 880, 130, SCRIPT)}px ${SCRIPT}`, '#fff');
  mitte('lädt dich ein in die', 470, `400 44px ${SANS}`, 'rgba(255,255,255,.9)');
  mitte('Helene Fischer', 590, `400 96px ${SERIF}`, '#fff');
  mitte('FANWELT', 690, `700 64px ${SANS}`, '#f3dc8c', 22);
  // Karte „Willkommen im WIR“
  const k = await bildLaden('img/karten/einladung-angenommen.svg');
  const kx = 250, ky = 780, kw = 580, kh = 348;
  x.save(); x.translate(W / 2, ky + kh / 2); x.rotate(-.04);
  x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 50; x.shadowOffsetY = 20;
  x.fillStyle = '#f3dc8c'; x.beginPath(); x.roundRect(-kw / 2 - 14, -kh / 2 - 14, kw + 28, kh + 28, 26); x.fill();
  x.shadowColor = 'transparent';
  if (k) { x.beginPath(); x.roundRect(-kw / 2, -kh / 2, kw, kh, 16); x.clip(); x.drawImage(k, -kw / 2, -kh / 2, kw, kh); }
  x.restore();
  mitte('Komm in unser WIR! ♥', 1280, `400 62px ${SERIF}`, '#fff');
  x.font = `400 38px ${SANS}`; x.fillStyle = 'rgba(255,255,255,.88)'; x.textAlign = 'center';
  ['News, Fan-Chat, Votings, Sammelalbum & mehr –', 'eine liebevolle Fanseite von Fans für Fans.'].forEach((z, i) => x.fillText(z, W / 2, 1360 + i * 54));
  // Code-Kasten
  x.fillStyle = 'rgba(0,0,0,.28)'; x.strokeStyle = 'rgba(243,220,140,.8)'; x.lineWidth = 3;
  x.beginPath(); x.roundRect(170, 1490, W - 340, 200, 30); x.fill(); x.stroke();
  mitte('DEIN EINLADUNGSCODE', 1556, `700 30px ${SANS}`, '#f3dc8c', 7);
  mitte(d.code, 1650, `700 88px ${SANS}`, '#fff', 10);
  mitte('helene-fanwelt.de  ·  kostenlos registrieren', 1770, `400 34px ${SANS}`, 'rgba(255,255,255,.8)', 1);
  return c;
}
const bildFertig = bildZeichnen();
const alsDatei = async () => { const c = await bildFertig; const b = await new Promise(ok => c.toBlob(ok, 'image/png')); return new File([b], `Fanwelt-Einladung-${d.code}.png`, { type: 'image/png' }); };
const speichern = async () => { const f = await alsDatei(); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
document.getElementById('ei-bild-laden').addEventListener('click', speichern);
document.getElementById('ei-bild-teilen').addEventListener('click', async e => {
  const knopf = e.currentTarget;
  try { navigator.clipboard?.writeText(link).catch(() => {}); } catch {}
  const f = await alsDatei();
  if (navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f], text: TEXT }); return; } catch (err) { if (err?.name === 'AbortError') return; }
  }
  await speichern();
  knopf.textContent = '✓ Gespeichert – Link ist kopiert';
  setTimeout(() => { knopf.textContent = '📲 Bild teilen'; }, 3000);
});
