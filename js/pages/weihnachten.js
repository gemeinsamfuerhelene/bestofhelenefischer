import { supabase, initLayout, configured, esc, msgHtml, deFehler, fmtDate } from '../app.js';
import { kugelZeichnen, FARBEN, MUSTER, VERZIERUNGEN, KAPPEN, STANDARD, zeilen } from '../weihnachtskugel.js';
import { silhouetteHtml, silhouetteAktualisieren } from '../weihnachts-silhouette.js';

const { user, profile } = await initLayout();
const root = document.getElementById('weihnachten');
const istAdmin = !!profile?.is_admin;
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SCRIPT = '"Fanwelt Script", Sacramento, "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive';
const SERIF = '"Didot", "Bodoni MT", "Playfair Display", Georgia, serif';
const BOTSCHAFT_MAX = 200;
export const GEMEINSAME_BOTSCHAFT = ['Viele Menschen. Viele Geschichten. Eine gemeinsame Leidenschaft.',
  'Danke, dass ihr unsere Fanwelt zum Leuchten bringt.', 'Frohe Weihnachten, ihr Lieben! ❤️'];

const uhrzeit = d => new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }).format(new Date(d));

// ---------- Status vom Server (Zeitplan, Zähler) ----------
const params = new URLSearchParams(location.search);
const wunschJahr = Number(params.get('jahr')) || null;
let status = null, versatz = 0, meine = null;

async function statusLaden() {
  const { data, error } = await supabase.rpc('weihnachts_status', wunschJahr ? { p_jahr: wunschJahr } : {});
  if (error || !data) return null;
  status = data;
  versatz = new Date(data.jetzt).getTime() - Date.now();        // Uhr des Servers zählt, nicht die des Handys
  return data;
}
const jetzt = () => Date.now() + versatz;
const zeit = k => new Date(status[k]).getTime();
const phase = () => jetzt() < zeit('start') ? 'vorher' : jetzt() < zeit('einsendeschluss') ? 'gestalten'
  : jetzt() < zeit('enthuellung') ? 'warten' : jetzt() < zeit('archiv_ab') ? 'baum' : 'archiv';

// ---------- Countdown ----------
function countdownHtml(ziel, titel) {
  return `<div class="wn-countdown" data-ziel="${ziel}" role="timer" aria-live="off">
    <p class="wn-cd-titel">${titel}</p>
    <div class="wn-cd-zahlen">${['Tage', 'Std.', 'Min.', 'Sek.'].map(e => `<div><span class="wn-cd-z">–</span><small>${e}</small></div>`).join('')}</div>
  </div>`;
}
let cdTimer = null;
function countdownStarten(beiNull) {
  clearInterval(cdTimer);
  const tick = () => {
    document.querySelectorAll('.wn-countdown').forEach(el => {
      let rest = Math.max(0, Number(el.dataset.ziel) - jetzt());
      const t = Math.floor(rest / 864e5); rest -= t * 864e5;
      const h = Math.floor(rest / 36e5); rest -= h * 36e5;
      const m = Math.floor(rest / 6e4); rest -= m * 6e4;
      const s = Math.floor(rest / 1e3);
      el.querySelectorAll('.wn-cd-z').forEach((z, i) => { z.textContent = String([t, h, m, s][i]).padStart(i ? 2 : 1, '0'); });
      if (Number(el.dataset.ziel) - jetzt() <= 0 && !el.dataset.fertig) { el.dataset.fertig = '1'; beiNull?.(); }
    });
  };
  tick(); cdTimer = setInterval(tick, 1000);
}

// ---------- Live-Zähler ----------
function zaehlerHtml() {
  const n = Number(status.anzahl || 0);
  return `<p class="wn-zaehler" aria-live="polite"><span class="wn-zaehler-z">${n.toLocaleString('de-DE')}</span>
    ${n === 1 ? 'Kugel hängt' : 'Kugeln hängen'} schon für unseren Baum bereit</p>`;
}
setInterval(async () => {
  if (document.hidden || !status) return;
  const alt = status.anzahl;
  if (await statusLaden() && status.anzahl !== alt) {
    const z = document.querySelector('.wn-zaehler-z');
    if (z) { z.textContent = Number(status.anzahl).toLocaleString('de-DE'); z.classList.remove('wn-hupf'); void z.offsetWidth; z.classList.add('wn-hupf'); }
    silhouetteAktualisieren(document.querySelector('.ws-baum'), Number(status.anzahl));
    const lp = document.querySelector('.wn-lp-z'); if (lp) lp.textContent = Number(status.anzahl).toLocaleString('de-DE');
  }
}, 20000);

// ---------- Kopfbereich ----------
function kopfHtml(untertitel) {
  return `<header class="wn-kopf">
    <div class="wn-schnee" aria-hidden="true"></div>
    <p class="wn-eyebrow">✦ Fanwelt-Weihnacht ${status.jahr} ✦</p>
    <h1>Unser Weihnachtsbaum</h1>
    <p class="wn-lead">${untertitel}</p>
  </header>`;
}
function schneeStreuen() {
  const s = document.querySelector('.wn-schnee');
  if (!s || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  s.innerHTML = Array.from({ length: 36 }, (_, i) =>
    `<i style="left:${(i * 37) % 100}%;animation-delay:${-(i * 1.7) % 12}s;animation-duration:${9 + (i % 5) * 2}s;--g:${2 + (i % 3)}px"></i>`).join('');
}

// ---------- Kugel-Designer ----------
let design = { ...STANDARD }, nameText = '', nameZeigen = false, botschaft = '';

function auswahl(name, liste, wert, art) {
  return `<div class="wn-optionen" role="radiogroup" aria-label="${name}">${liste.map(([w, l]) => `
    <button type="button" role="radio" class="wn-opt${art ? ' wn-opt-' + art : ''}" data-feld="${name}" data-wert="${w}" aria-checked="${w === wert}"
      ${art === 'farbe' ? `style="--c:${w}" title="${l}" aria-label="${l}"` : ''}>${art === 'farbe' ? '' : esc(l)}</button>`).join('')}</div>`;
}

function designerHtml() {
  const neu = !meine;
  return `<section class="wn-designer card" aria-labelledby="wn-d-titel">
    <h2 id="wn-d-titel">${neu ? 'Gestalte deine Weihnachtskugel' : 'Deine Weihnachtskugel'}</h2>
    <p class="meta">${neu ? 'Jedes Mitglied gestaltet eine Kugel. Du kannst sie bis zum 23. Dezember noch ändern.' : `Sie hängt bereit für unseren Baum! Ändern kannst du sie noch bis zum 23. Dezember.`}</p>
    <div class="wn-d-raster">
      <div class="wn-vorschau">
        <canvas id="wn-canvas" width="720" height="820" aria-label="Live-Vorschau deiner Weihnachtskugel" role="img"></canvas>
      </div>
      <form id="wn-form" class="wn-steuer" novalidate>
        <fieldset><legend>Farbe der Kugel</legend>${auswahl('farbe', FARBEN, design.farbe, 'farbe')}
          <label class="wn-eigene">Eigene Farbe <input type="color" data-feld="farbe" value="${design.farbe}"></label></fieldset>
        <fieldset><legend>Farbe für Muster & Details</legend>${auswahl('farbe2', FARBEN, design.farbe2, 'farbe')}
          <label class="wn-eigene">Eigene Farbe <input type="color" data-feld="farbe2" value="${design.farbe2}"></label></fieldset>
        <fieldset><legend>Muster</legend>${auswahl('muster', MUSTER, design.muster)}</fieldset>
        <fieldset><legend>Verzierung</legend>${auswahl('verzierung', VERZIERUNGEN, design.verzierung)}</fieldset>
        <fieldset><legend>Aufhänger</legend>${auswahl('kappe', KAPPEN, design.kappe)}</fieldset>
        <fieldset><legend>Deine Weihnachtsbotschaft</legend>
          <textarea id="wn-botschaft" maxlength="${BOTSCHAFT_MAX}" rows="3" required placeholder="Was wünschst du der Fanwelt zu Weihnachten?">${esc(botschaft)}</textarea>
          <p class="meta wn-zeichen"><span id="wn-rest">${BOTSCHAFT_MAX - botschaft.length}</span> Zeichen übrig</p>
        </fieldset>
        <fieldset><legend>Dein Name</legend>
          <input id="wn-name" maxlength="30" value="${esc(nameText)}" placeholder="${esc(profile?.username || 'Dein Name')}">
          <label class="wn-check"><input type="checkbox" id="wn-name-zeigen" ${nameZeigen ? 'checked' : ''}>
            <span>Meinen Namen an der Kugel am Baum zeigen</span></label>
          <p class="meta">Ohne Häkchen hängt deine Kugel anonym am Baum – nur du findest sie wieder.</p>
        </fieldset>
        <p class="meta">Bitte nur freundliche Botschaften – das Team schaut sich alle Kugeln vor der Enthüllung an.</p>
        <div id="wn-msg"></div>
        <div class="wn-knoepfe">
          <button class="btn" type="submit">${neu ? '🎄 Kugel an den Baum hängen' : 'Änderungen speichern'}</button>
        </div>
      </form>
    </div>
    <div class="wn-teilen" ${neu ? 'hidden' : ''}>
      <p><strong>Zeig deine Kugel!</strong> Speichere sie als Bild oder teile sie direkt in deiner Instagram-Story.</p>
      <div class="wn-knoepfe">
        <button type="button" class="btn btn-ghost" data-bild="beitrag">⬇ Als Bild speichern</button>
        <button type="button" class="btn btn-ghost" data-bild="story">📲 Für Instagram teilen</button>
      </div>
    </div>
  </section>`;
}

function vorschauZeichnen() {
  const c = document.getElementById('wn-canvas');
  if (!c) return;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  // Zweig, an dem die Kugel hängt
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(360, 0); ctx.lineTo(360, 105); ctx.stroke();
  kugelZeichnen(ctx, 360, 330, 200, design);
  // Botschaft darunter
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  const text = (document.getElementById('wn-botschaft')?.value ?? botschaft).trim();
  ctx.font = `italic 30px ${SERIF}`;
  const z = text ? zeilen(ctx, `„${text}“`, 620).slice(0, 4) : ['Deine Weihnachtsbotschaft erscheint hier …'];
  ctx.globalAlpha = text ? 1 : .5;
  z.forEach((l, i) => ctx.fillText(l, 360, 625 + i * 40));
  ctx.globalAlpha = 1;
  const nzEl = document.getElementById('wn-name-zeigen'), nEl = document.getElementById('wn-name');
  const nz = nzEl ? nzEl.checked : nameZeigen, n = (nEl ? nEl.value : nameText).trim() || profile?.username;
  ctx.font = `400 24px ${SANS}`; ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.fillText(nz && n ? `– ${n}` : '– anonym am Baum', 360, 625 + z.length * 40 + 18);
}

function designerVerbinden() {
  const form = document.getElementById('wn-form');
  const setzen = (feld, wert) => {
    design[feld] = wert;
    form.querySelectorAll(`[role=radio][data-feld="${feld}"]`).forEach(b => b.setAttribute('aria-checked', String(b.dataset.wert === wert)));
    const farbeIn = form.querySelector(`input[type=color][data-feld="${feld}"]`);
    if (farbeIn && /^#[0-9a-f]{6}$/i.test(wert)) farbeIn.value = wert;
    vorschauZeichnen();
  };
  form.addEventListener('click', e => { const b = e.target.closest('[role=radio]'); if (b) setzen(b.dataset.feld, b.dataset.wert); });
  form.addEventListener('keydown', e => {          // Pfeiltasten in den Auswahlgruppen
    const b = e.target.closest('[role=radio]'); if (!b || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const alle = [...b.parentElement.children], i = alle.indexOf(b) + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1);
    const n = alle[(i + alle.length) % alle.length]; n.focus(); setzen(n.dataset.feld, n.dataset.wert);
  });
  form.querySelectorAll('input[type=color]').forEach(i => i.addEventListener('input', () => setzen(i.dataset.feld, i.value)));
  const bot = document.getElementById('wn-botschaft');
  bot.addEventListener('input', () => { document.getElementById('wn-rest').textContent = BOTSCHAFT_MAX - bot.value.length; vorschauZeichnen(); });
  ['wn-name', 'wn-name-zeigen'].forEach(id => document.getElementById(id).addEventListener('input', vorschauZeichnen));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = document.getElementById('wn-msg'), knopf = form.querySelector('[type=submit]');
    const text = bot.value.trim();
    if (text.length < 3) { msg.innerHTML = msgHtml('Bitte schreib eine kurze Weihnachtsbotschaft (mindestens 3 Zeichen).', 'error'); bot.focus(); return; }
    knopf.disabled = true; msg.innerHTML = '';
    const daten = { ...design, jahr: status.jahr, botschaft: text,
      name: document.getElementById('wn-name').value.trim() || null, name_zeigen: document.getElementById('wn-name-zeigen').checked };
    const { data, error } = meine
      ? await supabase.from('weihnachtskugeln').update(daten).eq('id', meine.id).select().single()
      : await supabase.from('weihnachtskugeln').insert(daten).select().single();
    knopf.disabled = false;
    if (error) {
      msg.innerHTML = msgHtml(/duplicate/i.test(error.message) ? 'Du hast schon eine Kugel gestaltet – lade die Seite neu, um sie zu ändern.'
        : /row-level|policy/i.test(error.message) ? 'Kugeln können nur zwischen dem 15. und 23. Dezember gestaltet werden.' : deFehler(error), 'error');
      return;
    }
    const warNeu = !meine;
    meine = data; botschaft = data.botschaft;
    if (warNeu) {
      await statusLaden();
      window.dispatchEvent(new Event('fanwelt:aktion'));   // Sammelkarte „Ein Licht am Baum“ aufdecken
      seiteBauen();
      document.querySelector('.wn-designer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      document.getElementById('wn-msg').innerHTML = msgHtml('🎄 Wunderschön! Deine Kugel hängt bereit – am 24. Dezember siehst du sie an unserem Baum.', 'success');
    } else {
      msg.innerHTML = msgHtml('Gespeichert ✓', 'success');
    }
  });

  document.querySelector('.wn-teilen')?.addEventListener('click', e => { const b = e.target.closest('[data-bild]'); if (b) bildTeilen(b.dataset.bild); });
  vorschauZeichnen();
  if (document.fonts?.load) document.fonts.load(`40px ${SCRIPT}`).then(vorschauZeichnen, () => {});
}

// ---------- Bild zum Speichern / Teilen ----------
function bildMalen(art) {
  const W = 1080, H = art === 'story' ? 1920 : 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(W / 2, H * .4, 50, W / 2, H * .45, H * .8);
  g.addColorStop(0, '#8e0f1b'); g.addColorStop(.5, '#5c0811'); g.addColorStop(1, '#22030a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // feiner Rahmen + Sternenstaub
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.strokeRect(36, 36, W - 72, H - 72);
  let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${.15 + r() * .55})`; ctx.beginPath(); ctx.arc(r() * W, r() * H, 1 + r() * 2, 0, 7); ctx.fill(); }

  const story = art === 'story';
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = `500 26px ${SANS}`; ctx.globalAlpha = .85;
  ctx.fillText('✦  F A N W E L T - W E I H N A C H T   ' + status.jahr + '  ✦', W / 2, story ? 230 : 140);
  ctx.globalAlpha = 1;
  ctx.font = `400 ${story ? 96 : 84}px ${SCRIPT}`;
  ctx.fillText('Meine Weihnachtskugel', W / 2, story ? 350 : 245);
  const ky = story ? 820 : 600, kr = story ? 300 : 230;
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W / 2, story ? 420 : 300); ctx.lineTo(W / 2, ky - kr - kr * .3); ctx.stroke();
  kugelZeichnen(ctx, W / 2, ky, kr, design);
  ctx.font = `italic ${story ? 44 : 38}px ${SERIF}`; ctx.fillStyle = '#fff';
  const z = zeilen(ctx, `„${meine?.botschaft || botschaft}“`, W - 220).slice(0, 5);
  const ty = ky + kr + (story ? 150 : 110);
  z.forEach((l, i) => ctx.fillText(l, W / 2, ty + i * (story ? 60 : 52)));
  if (meine?.name_zeigen) { ctx.font = `400 30px ${SANS}`; ctx.globalAlpha = .75; ctx.fillText(`– ${meine.name || profile?.username || ''}`, W / 2, ty + z.length * (story ? 60 : 52) + 20); ctx.globalAlpha = 1; }
  ctx.font = `500 28px ${SANS}`; ctx.globalAlpha = .8;
  ctx.fillText(`Am 24. Dezember erstrahlt unser gemeinsamer Baum 🎄`, W / 2, H - (story ? 230 : 150));
  ctx.font = `500 24px ${SANS}`; ctx.globalAlpha = .6;
  ctx.fillText('helene-fanwelt.de', W / 2, H - (story ? 170 : 100));
  ctx.globalAlpha = 1;
  return c;
}
async function bildTeilen(art) {
  if (document.fonts?.load) await document.fonts.load(`40px ${SCRIPT}`).catch(() => {});
  const c = bildMalen(art);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const datei = new File([blob], `Meine Weihnachtskugel ${art === 'story' ? 'Story' : ''}.png`.replace(' .', '.'), { type: 'image/png' });
  if (art === 'story' && navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei], title: 'Meine Weihnachtskugel', text: 'Meine Kugel für den Fanwelt-Weihnachtsbaum 🎄 helene-fanwelt.de' }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = datei.name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  if (art === 'story') document.getElementById('wn-msg').innerHTML = msgHtml('Das Bild ist gespeichert – öffne Instagram und wähle es für deine Story aus. 📲', 'info');
}

// ---------- Einführung: kurz erklärt, was man hier machen kann ----------
const EINFUEHRUNG_KUGEL = [
  ['🎄', 'Willkommen zur Fanwelt-Weihnacht!', 'Dieses Jahr schmücken wir gemeinsam einen Weihnachtsbaum – und jede Kugel daran gestaltet ein Fan der Fanwelt.'],
  ['🎨', 'Gestalte deine eigene Kugel', 'Wähle Farben, Muster und Verzierungen und schreib deine persönliche Weihnachtsbotschaft. Jedes Mitglied gestaltet eine Kugel – ändern kannst du sie bis zum 23. Dezember.'],
  ['🔒', 'Der Baum bleibt ein Geheimnis', 'Bis Heiligabend sieht niemand den Baum. Der Countdown zählt runter, der Zähler zeigt, wie viele Kugeln schon bereithängen.'],
  ['✨', 'Am 24. Dezember gehen die Lichter an', 'Dann erstrahlt unser Baum mit allen Kugeln in einem gemütlichen Weihnachtszimmer. Du kannst jede Botschaft lesen, deine Kugel suchen und das Zimmer entdecken.'],
  ['🎁', 'Ein kleines Dankeschön', 'Für deine Kugel bekommst du die limitierte Sammelkarte „Ein Licht am Baum“. Und jetzt: viel Freude beim Gestalten!'],
];
const EINFUEHRUNG_BAUM = [
  ['🎄', 'Willkommen im Weihnachtszimmer!', 'Hier hängen alle Kugeln der Fanwelt an unserem gemeinsamen Baum. Schau dich in Ruhe um!'],
  ['👆', 'Umschauen', 'Ziehen oder wischen zum Drehen, mit dem Mausrad oder zwei Fingern näher heranzoomen.'],
  ['🔴', 'Kugeln antippen', 'Jede Kugel trägt eine Weihnachtsbotschaft. Tipp sie an – mit ‹ › blätterst du durch alle Kugeln. „Meine Kugel finden“ bringt dich direkt zu deiner.'],
  ['✦', 'Das Zimmer entdecken', 'Überall funkeln kleine Sternchen – an Sammelalbum, Fanpass, Pokal, Schallplatten und mehr. Tipp sie an, dann gibt es eine kleine Überraschung.'],
  ['⬇', 'Eine Erinnerung für immer', 'Mit „Unser Baum als Bild“ speicherst du den ganzen Baum im Kaminzimmer als schönes Erinnerungsbild. Frohe Weihnachten! ❤️'],
];
function einfuehrung(schritte, schluessel, { immer = false } = {}) {
  try { if (!immer && localStorage.getItem(schluessel) === '1') return; localStorage.setItem(schluessel, '1'); } catch {}
  let i = 0;
  const vorher = document.activeElement;
  const el = document.createElement('div');
  el.className = 'sp-hintergrund wn-intro';
  const malen = () => {
    const [icon, titel, text] = schritte[i], letzte = i === schritte.length - 1;
    el.innerHTML = `<div class="sp-fenster" role="dialog" aria-modal="true" aria-labelledby="wn-intro-titel">
      <button class="sp-zu" type="button" aria-label="Schließen">×</button>
      <div class="sp-inhalt">
        <p class="sp-eyebrow">✦ So funktioniert's · ${i + 1} von ${schritte.length} ✦</p>
        <p class="wn-intro-icon" aria-hidden="true">${icon}</p>
        <h2 id="wn-intro-titel">${titel}</h2>
        <p class="sp-text">${text}</p>
        <div class="wn-intro-punkte" aria-hidden="true">${schritte.map((_, j) => `<span${j === i ? ' class="an"' : ''}></span>`).join('')}</div>
        <div class="sp-knoepfe">
          ${i > 0 ? '<button class="btn btn-ghost" type="button" data-intro="zurueck">Zurück</button>' : '<button class="btn btn-ghost" type="button" data-intro="zu">Überspringen</button>'}
          <button class="btn" type="button" data-intro="${letzte ? 'zu' : 'weiter'}">${letzte ? 'Los geht\'s ✨' : 'Weiter'}</button>
        </div>
      </div></div>`;
    el.querySelector('[data-intro=weiter],[data-intro=zu]:last-child')?.focus();
  };
  const zu = () => { document.removeEventListener('keydown', taste); el.classList.remove('sp-sichtbar'); setTimeout(() => { el.remove(); document.body.classList.remove('sp-offen'); vorher?.focus?.(); }, 250); };
  const taste = e => { if (e.key === 'Escape') zu(); if (e.key === 'ArrowRight' && i < schritte.length - 1) { i++; malen(); } if (e.key === 'ArrowLeft' && i > 0) { i--; malen(); } };
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-intro]')?.dataset.intro;
    if (e.target === el || e.target.closest('.sp-zu') || a === 'zu') zu();
    else if (a === 'weiter') { i++; malen(); } else if (a === 'zurueck') { i--; malen(); }
  });
  document.addEventListener('keydown', taste);
  malen(); document.body.append(el); document.body.classList.add('sp-offen');
  requestAnimationFrame(() => el.classList.add('sp-sichtbar'));
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-einfuehrung]'); if (!b) return;
  einfuehrung(b.dataset.einfuehrung === 'baum' ? EINFUEHRUNG_BAUM : EINFUEHRUNG_KUGEL, '', { immer: true });
});
window.addEventListener('fanwelt:baum-bereit', () => setTimeout(() => einfuehrung(EINFUEHRUNG_BAUM, 'fanwelt-weihnacht-baum-intro-' + status.jahr), 600));

// ---------- Der geheime Baum (vor der Enthüllung) ----------
function geheimHtml() {
  return `<section class="wn-geheim" aria-label="Der Weihnachtsbaum ist noch geheim">
    ${silhouetteHtml(Number(status.anzahl || 0), { klasse: 'wn-silhouette' })}
    <p class="wn-lichtpunkte">Jeder Lichtpunkt ist eine Kugel – <strong class="wn-lp-z">${Number(status.anzahl || 0).toLocaleString('de-DE')}</strong> leuchten schon.</p>
    <div class="wn-schloss">
      <p class="wn-schloss-icon" aria-hidden="true">🔒</p>
      <p><strong>Pssst – noch ist unser Baum ein Geheimnis.</strong><br>Am 24. Dezember um ${uhrzeit(status.enthuellung)} Uhr gehen die Lichter an – mit allen Kugeln der Fanwelt.</p>
    </div>
  </section>`;
}

// ---------- 3D-Baum (ab der Enthüllung) ----------
async function baumZeigen(ziel, { vorschau = false } = {}) {
  ziel.innerHTML = `<div class="wn-baum-laden"><p class="meta">Der Baum wird geschmückt … 🎄</p></div>`;
  const { data, error } = await supabase.rpc('weihnachtsbaum', { p_jahr: status.jahr });
  if (error) { ziel.innerHTML = msgHtml(error.message.includes('geheim') ? error.message : deFehler(error), 'info'); return; }
  try {
    const m = await import('../weihnachtsbaum3d.js');
    await m.baumStarten(ziel, data || [], { jahr: status.jahr, botschaft: GEMEINSAME_BOTSCHAFT, enthuellung: !vorschau && phase() === 'baum', vorschau });
  } catch (e) {
    console.error(e);
    ziel.innerHTML = msgHtml('Der 3D-Baum konnte auf diesem Gerät nicht geladen werden. Bitte versuche es in einem aktuellen Browser.', 'error');
  }
}

// ---------- Seite je nach Phase ----------
async function seiteBauen() {
  const p = phase();
  let html = '';
  if (p === 'vorher') {
    html = kopfHtml(`Ab dem ${fmtDate(status.start, { day: 'numeric', month: 'long' })} gestalten alle Mitglieder ihre eigene Weihnachtskugel – am Heiligabend erstrahlt unser gemeinsamer Baum.`)
      + countdownHtml(zeit('start'), 'Es geht los in');
  } else if (p === 'gestalten' || p === 'warten') {
    html = kopfHtml(p === 'gestalten'
      ? 'Gestalte deine eigene Weihnachtskugel – am Heiligabend schmücken alle Kugeln der Fanwelt gemeinsam unseren Baum.'
      : 'Alle Kugeln hängen bereit. Heute Abend gehen die Lichter an!')
      + countdownHtml(zeit('enthuellung'), 'Enthüllung des Weihnachtsbaums in') + zaehlerHtml();
  } else {
    html = kopfHtml(p === 'baum' ? 'Viele Menschen. Viele Geschichten. Eine gemeinsame Leidenschaft.'
      : `Unser Weihnachtsbaum ${status.jahr} – eine Erinnerung für immer.`);
  }

  if (!user) {
    html += `<section class="card wn-gast"><h2>Nur für Mitglieder</h2>
      <p>Gestalte deine eigene Weihnachtskugel und entdecke am 24. Dezember die Weihnachtsbotschaften aller Fans. Die Mitgliedschaft ist kostenlos.</p>
      <p class="wn-knoepfe"><a class="btn" href="login.html?next=weihnachten.html">Anmelden oder Mitglied werden</a></p></section>`;
    if (p !== 'vorher') html += geheimHtml();
    root.innerHTML = html; schneeStreuen(); countdownStarten(() => location.reload()); return;
  }

  const testmodus = istAdmin && p === 'vorher';
  if (testmodus) html += `<p class="wn-testmodus">🔧 <strong>Testmodus – nur für dich sichtbar.</strong> Die Fans können ab dem ${fmtDate(status.start, { day: 'numeric', month: 'long' })} Kugeln gestalten. Deine Testkugel kannst du später unter Admin → Weihnachtskugeln wieder löschen.</p>`;
  if (p === 'gestalten' || testmodus) html += `<p class="wn-hilfe"><button type="button" class="wn-hilfe-knopf" data-einfuehrung="kugel">ℹ️ So funktioniert's</button></p>` + designerHtml() + geheimHtml();
  else if (p === 'warten') html += (meine ? `<section class="card wn-meine"><h2>Deine Kugel ist dabei 🎄</h2><canvas id="wn-canvas" width="720" height="820"></canvas></section>` : '') + geheimHtml();
  else if (p === 'vorher' && !testmodus) html += `<section class="card"><p>Bald kannst du hier deine Weihnachtskugel gestalten: Farbe, Muster, Verzierungen und deine persönliche Weihnachtsbotschaft. ✨</p></section>`;
  if (p === 'baum' || p === 'archiv') {
    html += `<p class="wn-hilfe"><button type="button" class="wn-hilfe-knopf" data-einfuehrung="baum">ℹ️ So funktioniert's</button></p><section class="wn-baum" id="wn-baum"></section>`;
    if (status.jahre?.length > 1) html += `<nav class="wn-archiv" aria-label="Weihnachtsarchiv"><span class="meta">Weihnachtsarchiv:</span>
      ${status.jahre.map(j => `<a href="weihnachten.html?jahr=${j}" ${j === status.jahr ? 'aria-current="page"' : ''}>${j}</a>`).join('')}</nav>`;
  }
  if (istAdmin && (p === 'vorher' || p === 'gestalten' || p === 'warten')) {
    html += `<section class="card wn-team"><h2>Nur fürs Team</h2>
      <p class="meta">Vorschau des Baums mit allen bisherigen Kugeln – Mitglieder sehen ihn erst ab der Enthüllung.</p>
      <button type="button" class="btn btn-ghost" id="wn-vorschau-los">🎄 Baum-Vorschau öffnen</button>
      <div id="wn-baum-vorschau" class="wn-baum"></div></section>`;
  }
  root.innerHTML = html;
  schneeStreuen();
  countdownStarten(async () => { await statusLaden(); seiteBauen(); });
  if (p === 'gestalten' || testmodus) { designerVerbinden(); einfuehrung(EINFUEHRUNG_KUGEL, 'fanwelt-weihnacht-intro-' + status.jahr); }
  if (p === 'warten' && meine) vorschauZeichnen();
  if (p === 'baum' || p === 'archiv') baumZeigen(document.getElementById('wn-baum'));
  document.getElementById('wn-vorschau-los')?.addEventListener('click', e => { e.target.remove(); baumZeigen(document.getElementById('wn-baum-vorschau'), { vorschau: true }); });
}

// ---------- Start ----------
if (!configured || !(await statusLaden())) {
  root.innerHTML = msgHtml('Die Weihnachtsseite ist gerade nicht erreichbar. Bitte versuche es später noch einmal.', 'error');
} else {
  if (user) {
    const { data } = await supabase.from('weihnachtskugeln').select('*').eq('jahr', status.jahr).maybeSingle();
    if (data) {
      meine = data;
      design = { farbe: data.farbe, farbe2: data.farbe2, muster: data.muster, verzierung: data.verzierung, kappe: data.kappe };
      botschaft = data.botschaft; nameText = data.name || ''; nameZeigen = data.name_zeigen;
    } else nameText = profile?.username || '';
  }
  await seiteBauen();
}
