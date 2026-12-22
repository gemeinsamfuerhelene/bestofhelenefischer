// Das Heiligabend-Geschenk 🎁
// Ab der Enthüllung (24.12., 18 Uhr) bis Mitternacht erscheint auf der Startseite ein
// geschmücktes Geschenk. Ein Tipp auf die Schleife öffnet es: Darin liegen Mikes
// Weihnachtsbrief auf Fanwelt-Briefpapier und der persönliche Weihnachts-Fanpass.
// Erscheint einmal von allein; danach jederzeit über den 🎁-Knopf.
// Zum Testen (nur Admin): index.html?geschenk=vorschau
import { supabase, esc } from './app.js';
import { weihnachtspassZeichnen } from './weihnachtspass.js';

const DAUER_STD = 6;                                    // 18 Uhr bis Mitternacht
const SONG_KEY = 'fanwelt-weihnachtssong';

export async function geschenkPruefen(user, profil) {
  const vorschau = new URLSearchParams(location.search).get('geschenk') === 'vorschau' && profil?.is_admin;
  const { data: st } = await supabase.rpc('weihnachts_status', {});
  if (!st) return false;
  const versatz = new Date(st.jetzt).getTime() - Date.now(), jetzt = () => Date.now() + versatz;
  const ab = new Date(st.enthuellung).getTime(), bis = ab + DAUER_STD * 36e5;
  if (!vorschau && (jetzt() < ab || jetzt() >= bis)) return false;

  const key = `fanwelt-geschenk-${st.jahr}`;
  knopfZeigen(() => geschenkOeffnen(user, st));          // 🎁 zum erneuten Öffnen
  let gesehen = false; try { gesehen = !!localStorage.getItem(key); } catch {}
  if (gesehen && !vorschau) return false;
  if (document.querySelector('.intro')) return false;
  if (!vorschau) try { localStorage.setItem(key, '1'); sessionStorage.setItem(`weihnachts-intro-${st.jahr}-baum`, '1'); } catch {}
  await geschenkOeffnen(user, st);
  return true;
}

function knopfZeigen(oeffnen) {
  if (document.querySelector('.gs-knopf')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'gs-knopf'; b.innerHTML = '<span aria-hidden="true">🎁</span> Dein Geschenk';
  b.addEventListener('click', oeffnen);
  document.body.append(b);
}

async function geschenkOeffnen(user, st) {
  if (document.querySelector('.gs-overlay')) return;
  // alles Nötige vorab laden, damit nach dem Öffnen nichts ruckelt
  const [briefRes, passRes, kugelRes] = await Promise.all([
    supabase.rpc('weihnachtsbrief', { p_jahr: st.jahr }),
    user ? supabase.rpc('mein_fanpass') : Promise.resolve({ data: null }),
    user ? supabase.from('weihnachtskugeln').select('farbe,farbe2,muster,verzierung,kappe,aufkleber').eq('jahr', st.jahr).eq('user_id', user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const pass = passRes.data, name = pass?.username || '';
  const nr = pass?.nummer ? String(pass.nummer).padStart(4, '0') : '';
  const brief = briefRes.data || '';
  let song = ''; try { song = localStorage.getItem(SONG_KEY) || ''; } catch {}

  // Weihnachts-Fanpass vorbereiten
  let passBild = null;
  if (pass) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1560;
    weihnachtspassZeichnen(c.getContext('2d'), {
      username: name, nr: nr ? '#' + nr : '', jahr: st.jahr, song, kugel: kugelRes.data || null,
      ersteStunde: pass.nummer && pass.nummer <= 100,
      datum: new Date(pass.seit).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' }),
    });
    passBild = c;
  }

  const absaetze = (brief.trim() || 'Hier steht an Heiligabend Mikes persönlicher Weihnachtsbrief. 🎄')
    .split(/\n\s*\n/).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
  const ohneBewegung = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const el = document.createElement('div');
  el.className = 'gs-overlay';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Ein Weihnachtsgeschenk für dich');
  el.innerHTML = `
    <div class="gs-glanz" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<span style="--x:${(i * 41) % 100}%;--y:${(i * 59) % 100}%;--g:${16 + (i * 31) % 64}px;--d:${(i % 6) * .8}s"></span>`).join('')}</div>
    <canvas class="gs-funken" aria-hidden="true"></canvas>
    <button type="button" class="gs-zu" aria-label="Schließen">×</button>

    <div class="gs-buehne">
      <p class="gs-oben">Fanwelt-Weihnacht ${st.jahr}</p>
      <h1 class="gs-titel">Ein Geschenk für ${name ? esc(name) : 'dich'}</h1>
      <div class="gs-paket">
        <div class="gs-strahlen" aria-hidden="true"></div>
        <div class="gs-licht" aria-hidden="true"></div>
        <div class="gs-raus gs-raus-brief" aria-hidden="true"><span>✉</span></div>
        <div class="gs-raus gs-raus-pass" aria-hidden="true"></div>
        <div class="gs-box" aria-hidden="true"><span class="gs-band-v"></span>
          <span class="gs-anhaenger">Für ${name ? esc(name) : 'dich'} <span>🎄</span></span></div>
        <div class="gs-deckel" aria-hidden="true"><span class="gs-band-v"></span></div>
        <button type="button" class="gs-schleife" aria-label="Schleife aufziehen und Geschenk öffnen">
          <svg viewBox="0 0 220 130" aria-hidden="true">
            <defs><linearGradient id="gsGold" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f6e7bd"/><stop offset=".45" stop-color="#d4af37"/><stop offset=".7" stop-color="#b8892c"/><stop offset="1" stop-color="#f0d88f"/></linearGradient></defs>
            <g class="gs-s-l"><path d="M110 78 C 70 10, 8 18, 18 62 C 26 98, 78 92, 110 78 Z" fill="url(#gsGold)"/><path d="M110 78 C 78 40, 38 38, 36 60" fill="none" stroke="rgba(120,80,10,.35)" stroke-width="3"/></g>
            <g class="gs-s-r"><path d="M110 78 C 150 10, 212 18, 202 62 C 194 98, 142 92, 110 78 Z" fill="url(#gsGold)"/><path d="M110 78 C 142 40, 182 38, 184 60" fill="none" stroke="rgba(120,80,10,.35)" stroke-width="3"/></g>
            <g class="gs-s-enden"><path d="M100 84 L 70 128 L 86 126 L 104 90 Z" fill="url(#gsGold)"/><path d="M120 84 L 150 128 L 134 126 L 116 90 Z" fill="url(#gsGold)"/></g>
            <ellipse cx="110" cy="80" rx="17" ry="14" fill="url(#gsGold)" stroke="rgba(120,80,10,.3)" stroke-width="2"/>
          </svg>
        </button>
        <div class="gs-schatten" aria-hidden="true"></div>
      </div>
      <p class="gs-tipp">Tipp auf die Schleife <span aria-hidden="true">✨</span></p>
    </div>

    <div class="gs-inhalt${pass ? '' : ' gs-inhalt-gast'}" hidden>
      ${pass ? '' : `<article class="gs-brief gs-brief-gast" aria-label="Weihnachtsgruß der Fanwelt"><div class="gs-brief-rand">
          <header class="gs-brief-kopf"><svg class="gs-ornament" viewBox="0 0 120 40" aria-hidden="true"><path d="M60 4 l3 8 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#c9a45a"/><path d="M8 28 C 30 20, 44 34, 60 28 C 76 34, 90 20, 112 28" fill="none" stroke="#c9a45a" stroke-width="1.5"/></svg><p class="gs-brief-marke">Helene Fischer Fanwelt</p><p class="gs-brief-meta">Heiligabend ${st.jahr}</p></header>
          <p class="gs-anrede">Frohe Weihnachten!</p>
          <div class="gs-brief-text"><p>In diesem Geschenk liegt für jedes Mitglied unserer Fanwelt ein persönlicher Weihnachtsbrief von Mike – und der eigene Weihnachts-Fanpass mit Name und Mitgliedsnummer.</p>
          <p>Werde kostenlos Mitglied und sei beim nächsten Mal dabei – wir freuen uns auf dich!</p></div>
          <p class="gs-brief-fuss">✦ helene-fanwelt.de ✦</p></div></article>`}
      ${pass ? `<article class="gs-brief" aria-label="Weihnachtsbrief von Mike">
        <div class="gs-brief-rand">
          <header class="gs-brief-kopf">
            <svg class="gs-ornament" viewBox="0 0 120 40" aria-hidden="true"><path d="M60 4 l3 8 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#c9a45a"/><path d="M8 28 C 30 20, 44 34, 60 28 C 76 34, 90 20, 112 28" fill="none" stroke="#c9a45a" stroke-width="1.5"/></svg>
            <p class="gs-brief-marke">Helene Fischer Fanwelt</p>
            <p class="gs-brief-meta">Heiligabend ${st.jahr}${nr ? ` · Mitglied Nr. ${nr}` : ''}</p>
          </header>
          <p class="gs-anrede">Hallo ${esc(name)},</p>
          <div class="gs-brief-text">${absaetze}</div>
          <p class="gs-gruss">Von Herzen alles Liebe,</p>
          <p class="gs-unterschrift">Mike <span class="gs-unterschrift-zusatz">– Kogario</span></p>
          <p class="gs-brief-fuss">✦ helene-fanwelt.de ✦</p>
        </div>
      </article>` : ''}
      <aside class="gs-seite">
        ${passBild ? `<div class="gs-pass"><img alt="Dein Weihnachts-Fanpass ${st.jahr}" class="gs-pass-bild"></div>
          <p class="gs-pass-titel">Dein Weihnachts-Fanpass ${st.jahr}</p>
          <div class="gs-knoepfe">
            <button type="button" class="btn gs-pass-laden">⬇ Pass speichern</button>
            <a class="btn btn-ghost" href="fanpass.html">Mit Foto & Lieblingssong gestalten</a>
          </div>`
        : `<div class="gs-gast">
            <div class="gs-pass gs-gast-pass"><img alt="" class="gs-pass-bild"><span class="gs-schloss" aria-hidden="true">🔒</span></div>
            <p class="gs-pass-titel">Dein Weihnachts-Fanpass wartet</p>
            <ul class="gs-vorteile">
              <li>Persönlicher Weihnachtsbrief von Mike</li>
              <li>Weihnachts-Fanpass mit deinem Namen &amp; deiner Mitgliedsnummer</li>
              <li>Eigene Kugel am Fanwelt-Weihnachtsbaum</li>
            </ul>
            <div class="gs-knoepfe"><a class="btn" href="login.html#registrieren">Kostenlos Mitglied werden</a>
              <a class="btn btn-ghost" href="login.html">Schon Mitglied? Anmelden</a></div>
          </div>`}
        <div class="gs-weiter">
          <a class="btn gs-baum" href="weihnachten.html">✨ Zum Weihnachtsbaum</a>
          <button type="button" class="btn btn-ghost gs-schliessen">Weiter zur Fanwelt</button>
        </div>
      </aside>
    </div>`;
  document.body.append(el);
  document.documentElement.classList.add('intro-offen');
  if (!passBild) {                     // Gäste: ein Muster-Pass mit Schloss
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1560;
    weihnachtspassZeichnen(c.getContext('2d'), { username: 'Dein Name', nr: '#····', datum: 'Heiligabend', jahr: st.jahr, song: '', kugel: null, ersteStunde: false });
    el.querySelector('.gs-gast-pass img').src = c.toDataURL('image/jpeg', .85);
  }
  if (passBild) {
    const url = passBild.toDataURL('image/png');
    el.querySelector('.gs-pass-bild').src = url;
    el.querySelector('.gs-raus-pass').style.backgroundImage = `url(${url})`;
    el.querySelector('.gs-pass-laden').addEventListener('click', () => {
      const a = document.createElement('a'); a.href = url; a.download = `Weihnachts-Fanpass ${name}.png`; a.click();
    });
  }

  const zu = () => {
    funkenStopp = true;
    document.documentElement.classList.remove('intro-offen');
    document.removeEventListener('keydown', taste);
    el.classList.add('gs-weg'); setTimeout(() => el.remove(), 500);
  };
  const taste = e => { if (e.key === 'Escape') zu(); };
  document.addEventListener('keydown', taste);
  el.querySelector('.gs-zu').addEventListener('click', zu);
  el.querySelector('.gs-schliessen').addEventListener('click', zu);

  // ---------- Auspacken ----------
  const schleife = el.querySelector('.gs-schleife');
  let offen = false;
  const auspacken = () => {
    if (offen) return; offen = true;
    const inhalt = el.querySelector('.gs-inhalt');
    if (ohneBewegung) { el.querySelector('.gs-buehne').hidden = true; inhalt.hidden = false; inhalt.classList.add('gs-da'); return; }
    glockenspiel();
    el.classList.add('gs-s1');                                   // Schleife geht auf
    setTimeout(() => { el.classList.add('gs-s2'); funken(el, 160); }, 750);   // Deckel fliegt, Licht
    setTimeout(() => el.classList.add('gs-s3'), 1500);           // Brief und Pass steigen auf
    setTimeout(() => {
      el.classList.add('gs-s4');
      setTimeout(() => {
        el.querySelector('.gs-buehne').hidden = true; inhalt.hidden = false;
        requestAnimationFrame(() => inhalt.classList.add('gs-da'));
        funken(el, 70);
        inhalt.querySelector('.gs-anrede')?.scrollIntoView({ block: 'nearest' });
        el.querySelector('.gs-baum').focus({ preventScroll: true });
      }, 500);
    }, 3100);
  };
  schleife.addEventListener('click', auspacken);
  el.querySelector('.gs-box').addEventListener('click', auspacken);
}

// ---------- Goldene Funken ----------
let funkenStopp = false;
function funken(el, anzahl) {
  const c = el.querySelector('.gs-funken'); if (!c) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
  const box = el.querySelector('.gs-paket')?.getBoundingClientRect();
  const x0 = box ? box.left + box.width / 2 : innerWidth / 2, y0 = box ? box.top + box.height * .35 : innerHeight / 2;
  const farben = ['#f6e7bd', '#d4af37', '#ffffff', '#e2c98e', '#c8141f'];
  const t = Array.from({ length: anzahl }, () => {
    const w = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 4 + Math.random() * 9;
    return { x: x0, y: y0, vx: Math.cos(w) * v, vy: Math.sin(w) * v, r: 1.5 + Math.random() * 3.5, f: farben[Math.random() * farben.length | 0], l: 1, stern: Math.random() < .3 };
  });
  funkenStopp = false;
  const schritt = () => {
    if (funkenStopp) return;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    let lebt = false;
    for (const p of t) {
      if (p.l <= 0) continue; lebt = true;
      p.x += p.vx; p.y += p.vy; p.vy += .16; p.vx *= .985; p.l -= .011;
      ctx.globalAlpha = Math.max(0, p.l); ctx.fillStyle = p.f;
      if (p.stern) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? p.r * .5 : p.r * 2.2; ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (lebt) requestAnimationFrame(schritt); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(schritt);
}

// ---------- Ein kleines Glockenspiel beim Öffnen ----------
function glockenspiel() {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    const ton = (f, t, d = 1.4, laut = .13) => {
      const o = A.createOscillator(), g = A.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, A.currentTime + t);
      g.gain.linearRampToValueAtTime(laut, A.currentTime + t + .01);
      g.gain.exponentialRampToValueAtTime(.0001, A.currentTime + t + d);
      o.connect(g).connect(A.destination); o.start(A.currentTime + t); o.stop(A.currentTime + t + d);
      const o2 = A.createOscillator(), g2 = A.createGain();         // heller Oberton = Glöckchen
      o2.type = 'sine'; o2.frequency.value = f * 2.76;
      g2.gain.setValueAtTime(laut * .25, A.currentTime + t); g2.gain.exponentialRampToValueAtTime(.0001, A.currentTime + t + d * .5);
      o2.connect(g2).connect(A.destination); o2.start(A.currentTime + t); o2.stop(A.currentTime + t + d);
    };
    [[1318.5, 0], [1174.7, .12], [1046.5, .24], [1568, .5], [2093, .75]].forEach(([f, t]) => ton(f, t));
    setTimeout(() => A.close(), 3000);
  } catch {}
}
