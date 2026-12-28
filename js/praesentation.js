// ❄️ Neujahrs-Präsentation 2027: „Die Fanwelt hat sich verwandelt“
// • Wer um Mitternacht online ist, erlebt die Verwandlung live (Design wird blau, Pass schaltet sich ein).
//   Im Fan-Chat und auf der Silvesterseite erscheint statt der großen Präsentation nur ein Hinweis –
//   dort wird gerade angestoßen. 🥂
// • Alle anderen sehen sie beim ersten Besuch ab dem 1.1. (einmalig, bis 31.1.).
// • Zum Testen (Team): …?praesentation=1
import { esc } from './app.js';
import { passLaden, zahl } from './pass-daten.js';

const START = new Date('2027-01-01T00:00:00+01:00').getTime();
const ENDE = new Date('2027-02-01T00:00:00+01:00').getTime();
const KEY = 'fanwelt-praesi-2027';
const RUHIGE_SEITEN = ['chat.html', 'neujahr.html'];
const gesehen = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
const merken = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch {} };

export function starten(user, profile, seite) {
  const test = new URLSearchParams(location.search).get('praesentation') === '1' && profile?.is_admin;
  if (test) { window.__praesiAusstehend = true; return warten(() => zeigen(profile)); }
  if (gesehen() || Date.now() >= ENDE) return;
  if (Date.now() >= START) {
    if (RUHIGE_SEITEN.includes(seite)) return hinweis(profile);
    window.__praesiAusstehend = true;   // Karten-, Ticket- und Rang-Fenster warten, bis die Präsentation vorbei ist
    return warten(() => zeigen(profile));
  }
  // Noch vor Mitternacht: wer online ist, erlebt den Wechsel live (höchstens 6 Stunden im Voraus planen)
  const bis = START - Date.now();
  if (bis > 6 * 3600e3) return;
  setTimeout(() => {
    if (!RUHIGE_SEITEN.includes(seite)) window.__praesiAusstehend = true;
    // läuft gerade die Silvester-Vorschaltseite? Dann erst danach verwandeln
    warten(async () => {
      await verwandlung(true);   // Rot → Winter, live
      if (RUHIGE_SEITEN.includes(seite)) hinweis(profile, true);
      else zeigen(profile, true, false);
    }, 0);
  }, bis + 1500);   // kurz nach 0:00, damit der Server schon das neue Datum hat
}

// Design + Konto live umschalten
function verwandeln() {
  let test = null; try { test = localStorage.getItem('fanwelt-saison'); } catch {}
  if (!test) document.documentElement.dataset.saison = 'winterglanz';
  window.dispatchEvent(new Event('fanwelt:neujahr'));
}

// Warten, bis andere Vorschaltseiten (Silvester-/Neujahrs-Intro) zu sind
function warten(fn, pause = 400) {
  let n = 0;
  const frei = () => !document.querySelector('.intro, .nji, .sp-hintergrund, .rg-feier, .gs-overlay');
  // kurz abwarten, ob die Startseite noch ihre Silvester-/Neujahrs-Vorschaltseite öffnet – die kommt zuerst
  const t = setInterval(() => {
    ++n;
    if ((n >= 4 && frei()) || n > 1200) { clearInterval(t); setTimeout(fn, pause); }
  }, 500);
}

function hinweis(profile, live = false) {
  if (document.querySelector('.prs-toast')) return;
  const el = document.createElement('div');
  el.className = 'prs-toast'; el.setAttribute('role', 'status');
  el.innerHTML = `${STIL}<span>❄️ ${live ? '<b>Frohes neues Jahr!</b> Die Fanwelt hat sich gerade verwandelt …' : '<b>Neu in der Fanwelt:</b> Schau dir an, was sich verwandelt hat!'}</span>
    <button class="btn btn-small" type="button">Ansehen</button><button class="prs-x" type="button" aria-label="Später">×</button>`;
  document.body.append(el);
  el.querySelector('.btn').onclick = () => { el.remove(); zeigen(profile); };
  el.querySelector('.prs-x').onclick = () => el.remove();
}

const FOLIEN = (d, name) => [
  { gross: '2027', titel: 'Die Fanwelt hat sich verwandelt', text: `Frohes neues Jahr, ${esc(name)}! ✨ Zum Jahreswechsel haben wir die Fanwelt für dich neu eingerichtet – mit einem neuen Spiel, einem Belohnungspass und einem winterlichen Look. Komm, wir zeigen dir alles!`, deko: 'schnee' },
  { kacheln: 'RÄTSELN', eyebrow: 'Neu · jeden Tag', titel: 'WIR RÄTSELN', text: 'Jeden Tag ein neues Wort rund um Helene und ihre Karriere – Songs, Alben, Tourneen. Du hast <b>6 Versuche</b>. Löst du es, gibt es Sternenstaub, und auf der Tagesrangliste kannst du dich mit allen Fans messen.', link: ['raetseln.html', 'Zum Tageswort'] },
  { symbol: '❄️', eyebrow: 'Saison 1 · bis 28. Februar', titel: 'Der Fanwelt-Pass „Winterzauber“', text: 'Für alles, was du in der Fanwelt machst, bekommst du <b>Fanpunkte</b>: vorbeischauen, rätseln, chatten, abstimmen, Karten sammeln … Mit jedem der <b>30 Level</b> wartet eine Belohnung – Sternenstaub, exklusive Karten, Titel und Rahmen. Auf Level 30: die legendäre Karte und deine Saisonurkunde. <b>Komplett kostenlos.</b>' },
  { eyebrow: 'Oben rechts', titel: 'Dein Konto mit Checkliste', text: 'Neben dem Menü siehst du jetzt deinen <b>Level-Ring</b> und deinen <b>Fanpunkte-Balken</b>. Ein Klick darauf klappt deine Checkliste auf: was du heute schon geschafft hast, deine Wochenaufgaben und deine Login-Serie. Das 🎁 zeigt dir, wenn eine Belohnung auf dich wartet. Und dort gestaltest du jetzt auch dein eigenes <b>Profilbild</b> – mit Symbol und Farbe.', deko: 'konto' },
  { symbol: '🔥', eyebrow: 'Dranbleiben lohnt sich', titel: 'Serie, Aufgaben & doppelte Fanpunkte', text: 'Jeder Tag in Folge bringt extra Fanpunkte – und verpasst du mal einen Tag, rettet dich einmal pro Woche der <b>Serienjoker</b>. Schaffst du alle <b>Tagesaufgaben</b>, gibt es einen Bonus, dazu jede Woche neue <b>Wochenaufgaben</b>. Und an den <b>Song-Contest-Showtagen</b> zählt alles doppelt!' },
  { symbol: '🎫', eyebrow: 'Für immer', titel: 'Dein Fanpass-Rang', text: 'Neben der Saison hast du jetzt ein dauerhaftes <b>Fanpass-Level</b> mit 30 Rängen – von „Neuankömmling“ bis „Unendlich“. Alle starten heute gemeinsam bei Rang 1, und alle Fanpunkte aus allen Saisons zählen dafür zusammen. Dein Fanpass hat dazu eine neue Edition: <b>Winterzauber</b>.', link: ['fanpass.html', 'Zu meinem Fanpass'] },
  { bild: 'img/sternenstaub-winter.svg', eyebrow: 'Neuer Name', titel: 'Aus Punkten wird Sternenstaub', text: 'Deine Kartenpunkte heißen ab sofort <b>Sternenstaub</b> ✨ – <b>alles bleibt erhalten</b>, 1 Punkt = 1 Sternenstaub. Sternenstaub bekommst du für Sammelkarten, fürs Tageswort und als Belohnung im Pass.' },
  { karte: 'img/karten/wintereinzug-2027.svg', eyebrow: 'Unser Geschenk an dich', titel: 'Die Karte „Wintereinzug“', text: 'Zum Start ins neue Jahr liegt diese limitierte Karte schon in deinem Sammelalbum. 💙 Und alle, die sich bis zum 31. Januar neu anmelden, bekommen sie auch – erzähl es weiter!', ende: true },
];

const STIL = `<style>
.prs{position:fixed;inset:0;z-index:300;display:grid;place-items:center;padding:1rem;background:radial-gradient(120% 90% at 50% 0%,#2c4a8a 0%,#0e1c40 50%,#040917 100%);color:#fff;overflow:hidden;animation:prs-ein .6s ease}
.prs canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.prs-box{position:relative;z-index:1;width:min(640px,100%);max-height:100%;overflow-y:auto;text-align:center;padding:1rem .5rem}
.prs-folie{animation:prs-folie .55s cubic-bezier(.2,.8,.2,1)}
.prs-gross{margin:0 0 .2rem;font-weight:400;font-family:Georgia,'Times New Roman',serif;font-size:clamp(4.5rem,18vw,8rem);line-height:1;background:linear-gradient(180deg,#fff,#cfe4ff 55%,#8fb8ea);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 30px rgba(160,205,255,.5))}
.prs-symbol{font-size:clamp(3.5rem,13vw,5.5rem);line-height:1.1;filter:drop-shadow(0 0 24px rgba(160,205,255,.55))}
.prs-bild{display:block;margin:0 auto;width:120px;height:120px;filter:drop-shadow(0 0 24px rgba(160,205,255,.7))}
.prs-karte{display:block;margin:0 auto;width:min(360px,90%);border-radius:14px;box-shadow:0 0 50px rgba(160,205,255,.5);border:3px solid #cfe4ff;animation:prs-karte 1s cubic-bezier(.2,1.2,.4,1)}
.prs-eyebrow{margin:.8rem 0 0;font-size:.78rem;letter-spacing:.3em;text-transform:uppercase;font-weight:800;color:#cfe4ff}
html .prs .prs-gross,html[data-theme] .prs .prs-gross{font-size:clamp(4.5rem,18vw,8rem)!important}
html .prs h2.prs-titel,html[data-theme] .prs h2.prs-titel{margin:.5rem 0 .9rem!important;font-family:Georgia,'Times New Roman',serif!important;font-weight:400!important;text-transform:none!important;letter-spacing:.01em!important;font-size:clamp(1.7rem,5.5vw,2.6rem)!important;line-height:1.15!important;color:#fff!important}
.prs-text{margin:0 auto;max-width:34em;font-size:1.05rem;line-height:1.6;color:#e4eefc}
.prs-text b{color:#fff}.prs-gold{color:#f3dc8c!important}
.prs-kacheln{display:flex;justify-content:center;gap:6px;margin-bottom:.4rem}.prs-kacheln b{display:grid;place-items:center;width:clamp(36px,10vw,52px);height:clamp(36px,10vw,52px);border-radius:8px;font:800 clamp(1.1rem,4vw,1.6rem)/1 system-ui,sans-serif;color:#0e1c40;background:#cfe4ff;animation:prs-kachel .6s cubic-bezier(.2,1.4,.4,1) both}.prs-kacheln b:nth-child(odd){background:#f3dc8c}
@keyframes prs-kachel{from{transform:rotateX(90deg);opacity:0}}
.prs-konto{display:inline-flex;align-items:center;gap:.6rem;margin:0 0 .4rem;padding:.35rem 1rem .35rem .35rem;border:1px solid rgba(255,255,255,.4);border-radius:999px;background:rgba(255,255,255,.08)}
.prs-konto i{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:conic-gradient(#f3dc8c 62%,rgba(255,255,255,.2) 0);font-style:normal}
.prs-konto i b{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#0e1c40;color:#f3dc8c;font-weight:800}
.prs-konto span{display:grid;gap:4px;text-align:left;font-weight:600;font-size:.9rem}.prs-konto em{display:block;width:90px;height:4px;border-radius:4px;background:linear-gradient(90deg,#f3dc8c 62%,rgba(255,255,255,.2) 0)}
.prs-punkte{display:flex;justify-content:center;gap:.45rem;margin:1.6rem 0 1rem}
.prs-punkte i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.3);transition:all .3s}.prs-punkte i.an{width:24px;border-radius:8px;background:#cfe4ff}
.prs-knoepfe{display:flex;flex-wrap:wrap;justify-content:center;gap:.6rem}
.prs-weg{position:absolute;top:1rem;right:1rem;z-index:2;background:none;border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:999px;padding:.4rem .9rem;font:inherit;font-size:.8rem;cursor:pointer}
.prs-toast{position:fixed;left:50%;bottom:1rem;transform:translateX(-50%);z-index:250;display:flex;align-items:center;gap:.8rem;width:min(560px,calc(100% - 2rem));padding:.8rem 1rem;border-radius:16px;background:linear-gradient(135deg,#2c4a8a,#0e1c40);border:1px solid #cfe4ff;color:#fff;box-shadow:0 20px 50px rgba(0,0,0,.5);animation:prs-ein .5s}
.prs-toast span{flex:1;font-size:.92rem}.prs-x{background:none;border:0;color:#fff;font-size:1.4rem;cursor:pointer;padding:0 .3rem}
@keyframes prs-ein{from{opacity:0}}@keyframes prs-folie{from{opacity:0;transform:translateY(18px)}}@keyframes prs-karte{from{opacity:0;transform:rotateY(90deg) scale(.7)}}
@media (prefers-reduced-motion:reduce){.prs,.prs-folie,.prs-karte,.prs-toast{animation:none}}
</style>`;

// ❄️ Die Verwandlung: Der rote Vorhang friert von der Mitte aus zu Winterblau (ca. 3,5 Sekunden, Klick = überspringen)
function verwandlung(live = false) {
  return new Promise(fertig => {
    if (document.querySelector('.prs-wandel')) return fertig();
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (ruhig) {   // „Weniger Bewegung“ eingestellt: ruhige Variante – der rote Vorhang blendet nur sanft aus
      const v = document.createElement('div');
      v.className = 'prs-wandel'; v.setAttribute('aria-hidden', 'true');
      v.style.cssText = 'position:fixed;inset:0;z-index:310;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#c8141f,#5e050b 50%,#1a0407);transition:opacity 1.4s ease;font-family:var(--font-script,cursive);font-size:clamp(2rem,7vw,3.6rem);color:#fff';
      v.textContent = '❄ Die Fanwelt verwandelt sich …';
      document.body.append(v);
      if (live) verwandeln();
      setTimeout(() => { v.style.opacity = '0'; }, 1300);
      setTimeout(() => { v.remove(); fertig(); }, 2800);
      return;
    }
    const el = document.createElement('div');
    el.className = 'prs-wandel'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<style>
.prs-wandel{position:fixed;inset:0;z-index:310;cursor:pointer}
.prs-wandel canvas{position:absolute;inset:0;width:100%;height:100%}
html .prs-wandel p{position:absolute;left:0;right:0;top:50%;margin:0!important;transform:translateY(-50%);text-align:center;font-family:var(--font-script,cursive);font-size:clamp(2.2rem,8vw,4.2rem)!important;max-width:none!important;color:#fff;text-shadow:0 0 30px rgba(255,255,255,.5);transition:opacity .6s,transform .6s;pointer-events:none}
</style><canvas></canvas><p>Die Fanwelt verwandelt sich …</p>`;
    document.body.append(el);
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), txt = el.querySelector('p');
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
    const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2 + 40 * dpr;
    let umgeschaltet = false, ende = false, raf = 0;
    const t0 = performance.now();
    const kristalle = Array.from({ length: 70 }, (_, i) => ({ a: i / 70 * Math.PI * 2 + Math.random() * .05, l: .6 + Math.random() * .9, w: Math.random() * 6 }));
    const funken = Array.from({ length: 120 }, () => ({ a: Math.random() * 7, v: .4 + Math.random(), r: .6 + Math.random() * 2.2, d: Math.random() }));
    const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    const flocke = (x, y, r, rot, a) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, r / 9); ctx.lineCap = 'round';
      ctx.shadowColor = '#cfe4ff'; ctx.shadowBlur = 20 * dpr;
      for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r); ctx.moveTo(0, -r * .55); ctx.lineTo(r * .25, -r * .78); ctx.moveTo(0, -r * .55); ctx.lineTo(-r * .25, -r * .78); ctx.stroke(); }
      ctx.restore();
    };
    const schluss = () => { if (ende) return; ende = true; cancelAnimationFrame(raf); if (live && !umgeschaltet) verwandeln(); el.remove(); fertig(); };
    el.addEventListener('click', schluss);
    const bild = now => {
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      // 1) roter Vorhang (die „alte“ Fanwelt)
      const g = ctx.createRadialGradient(cx, cy * .6, 0, cx, cy, R);
      g.addColorStop(0, '#c8141f'); g.addColorStop(.45, '#5e050b'); g.addColorStop(1, '#1a0407');
      ctx.globalAlpha = t > 3.0 ? Math.max(0, 1 - (t - 3.0) / .5) : 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // 2) Frost frisst sich von der Mitte nach außen
      const q = ease(Math.min(1, Math.max(0, (t - 1.0) / 1.9)));
      const r = q * R;
      if (q > 0) {
        if (live && !umgeschaltet && q > .05) { verwandeln(); umgeschaltet = true; }
        ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1;
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) { const a = i / 140 * Math.PI * 2; const zack = 1 + .05 * Math.sin(a * 23 + t * 4) + .03 * Math.sin(a * 57); const x = cx + Math.cos(a) * r * zack, y = cy + Math.sin(a) * r * zack; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.closePath(); ctx.fill(); ctx.restore();
        // Eiskristalle am Rand
        ctx.save(); ctx.globalAlpha = Math.min(1, (1 - q) * 3) * (t > 3 ? 0 : 1); ctx.strokeStyle = '#e8f3ff'; ctx.lineWidth = 1.6 * dpr; ctx.shadowColor = '#cfe4ff'; ctx.shadowBlur = 14 * dpr;
        for (const k of kristalle) {
          const x = cx + Math.cos(k.a) * r, y = cy + Math.sin(k.a) * r, l = k.l * 34 * dpr;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(k.a) * l, y + Math.sin(k.a) * l);
          ctx.moveTo(x + Math.cos(k.a) * l * .5, y + Math.sin(k.a) * l * .5); ctx.lineTo(x + Math.cos(k.a + .6) * l * .9, y + Math.sin(k.a + .6) * l * .9);
          ctx.moveTo(x + Math.cos(k.a) * l * .5, y + Math.sin(k.a) * l * .5); ctx.lineTo(x + Math.cos(k.a - .6) * l * .9, y + Math.sin(k.a - .6) * l * .9);
          ctx.stroke();
        }
        ctx.restore();
      }
      // 3) Funkelnder Schnee, der aus der Mitte stiebt
      ctx.save();
      for (const f of funken) {
        const p = Math.max(0, (t - 1.0 - f.d * .6) / 2.2); if (p <= 0 || p >= 1) continue;
        const d = p * R * f.v; ctx.globalAlpha = Math.sin(Math.PI * p); ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx + Math.cos(f.a) * d, cy + Math.sin(f.a) * d, f.r * dpr, 0, 7); ctx.fill();
      }
      ctx.restore();
      // 4) große Schneeflocke in der Mitte: erscheint, dreht sich, zerstiebt
      const fa = t < .3 ? t / .3 : t < 1.1 ? 1 : Math.max(0, 1 - (t - 1.1) / .5);
      if (fa > 0) flocke(cx, cy - (txt ? 0 : 0), (60 + 40 * Math.min(1, t / 1.1) + (t > 1.1 ? (t - 1.1) * 400 : 0)) * dpr, t * .8, fa);
      txt.style.opacity = t < .2 ? 0 : t < 1.0 ? 1 : Math.max(0, 1 - (t - 1.0) / .4);
      txt.style.transform = "translateY(calc(-50% + 130px))";
      if (t >= 3.5) return schluss();
      raf = requestAnimationFrame(bild);
    };
    raf = requestAnimationFrame(bild);
  });
}

async function zeigen(profile, live = false, mitVerwandlung = true) {
  if (document.querySelector('.prs')) return;
  if (mitVerwandlung) await verwandlung(false);
  document.querySelector('.prs-toast')?.remove();
  merken();
  const d = await passLaden({ frisch: live }).catch(() => null);
  const name = profile?.username || 'Fan';
  const folien = FOLIEN(d, name);
  const el = document.createElement('div');
  el.className = 'prs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Neu in der Fanwelt 2027');
  el.innerHTML = `${STIL}<canvas aria-hidden="true"></canvas><button class="prs-weg" type="button">Überspringen</button><div class="prs-box" aria-live="polite"></div>`;
  document.body.append(el);
  const vorher = document.body.style.overflow; document.body.style.overflow = 'hidden';
  const box = el.querySelector('.prs-box');
  let i = 0;
  const zu = () => { el.remove(); document.body.style.overflow = vorher; cancelAnimationFrame(raf); window.__praesiAusstehend = false; };
  const male = () => {
    const f = folien[i];
    box.innerHTML = `<div class="prs-folie">
      ${f.gross ? `<div class="prs-gross">${f.gross}</div>` : ''}
      ${f.kacheln ? `<div class="prs-kacheln" aria-hidden="true">${[...f.kacheln].map((c, k) => `<b style="animation-delay:${k * .08}s">${c}</b>`).join('')}</div>` : ''}
      ${f.symbol ? `<div class="prs-symbol" aria-hidden="true">${f.symbol}</div>` : ''}
      ${f.bild ? `<img class="prs-bild" src="${f.bild}" alt="">` : ''}
      ${f.karte ? `<img class="prs-karte" src="${f.karte}" alt="Sammelkarte Wintereinzug">` : ''}
      ${f.deko === 'konto' ? `<div class="prs-konto" aria-hidden="true"><i><b>${d?.level ? Number(d.level.level) : 1}</b></i><span>${esc(name)}<em></em></span></div>` : ''}
      ${f.eyebrow ? `<p class="prs-eyebrow">${f.eyebrow}</p>` : ''}
      <h2 class="prs-titel">${f.titel}</h2>
      <p class="prs-text">${f.text}</p>
      <div class="prs-punkte" aria-hidden="true">${folien.map((_, k) => `<i class="${k === i ? 'an' : ''}"></i>`).join('')}</div>
      <div class="prs-knoepfe">
        ${i > 0 ? '<button class="btn btn-ghost" type="button" data-p="zurueck">Zurück</button>' : ''}
        ${f.link ? `<a class="btn btn-ghost" href="${f.link[0]}">${f.link[1]}</a>` : ''}
        ${f.ende ? '<a class="btn btn-ghost" href="pass.html">Zum Fanwelt-Pass</a><button class="btn" type="button" data-p="fertig">Los geht\'s! ✨</button>'
                 : `<button class="btn" type="button" data-p="weiter">${i === 0 ? 'Zeig mir alles' : 'Weiter'}</button>`}
      </div></div>`;
    box.querySelector('[data-p="weiter"], [data-p="fertig"]')?.focus();
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-p]');
    if (e.target.closest('.prs-weg') || b?.dataset.p === 'fertig') return zu();
    if (!b) return;
    i = Math.max(0, Math.min(folien.length - 1, i + (b.dataset.p === 'zurueck' ? -1 : 1)));
    male();
  });
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') zu();
    if (e.key === 'ArrowRight' && i < folien.length - 1) { i++; male(); }
    if (e.key === 'ArrowLeft' && i > 0) { i--; male(); }
  });
  male();

  // leiser Schneefall
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0; const fl = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: .6 + Math.random() * 2.2, v: .2 + Math.random() * .6, w: Math.random() * 6 }));
  const groesse = () => { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; };
  groesse(); addEventListener('resize', groesse);
  const tick = t => {
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const f of fl) {
      if (!ruhig) { f.y += f.v / 600; if (f.y > 1.02) f.y = -.02; }
      ctx.globalAlpha = .35 + f.r / 5; ctx.fillStyle = '#fff'; ctx.beginPath();
      ctx.arc((f.x + Math.sin(t / 2400 + f.w) * .01) * cv.width, f.y * cv.height, f.r * devicePixelRatio, 0, 7); ctx.fill();
    }
    if (!ruhig) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
