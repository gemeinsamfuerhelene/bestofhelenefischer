// 🎤 Song Contest 2027: „Deine Stimme fehlt noch!“
// Solange ein Mitglied in der laufenden Runde nicht abgestimmt hat:
//  – einmal pro Besuch eine Vorseite mit Cover, Countdown und „Jetzt abstimmen“ (kleiner Link „Diesmal nicht“)
//  – auf allen Seiten ein goldener Hinweis-Balken oben
// Zum Testen als Admin: beliebige Seite mit ?hfsc-erinnerung (zeigt die nächste Runde, nichts wird gespeichert)
import { supabase, esc, safeUrl, aufBuehneWarten } from './app.js';

const AUSNAHMEN = ['song-contest.html', 'login.html', 'ticket.html', 'datenschutz.html', 'impressum.html', 'neujahr.html', 'passwort.html'];
const CACHE = 'hfsc-offen';            // sessionStorage: { t, runde } – 10 Minuten gültig, nach dem Abstimmen gelöscht

async function offeneRunde(probe) {
  if (!probe) {
    try { const c = JSON.parse(sessionStorage.getItem(CACHE) || 'null'); if (c && Date.now() - c.t < 6e5) return c.runde; } catch { /* egal */ }
  }
  const jetzt = new Date().toISOString();
  let { data } = await supabase.from('hfsc_runden').select('id,nr,art,titel,album,farbe,jahr,start_am,ende_am,show_am')
    .lte('start_am', jetzt).gt('ende_am', jetzt).neq('art', 'auslosung').order('nr').limit(1);
  let runde = data?.[0] || null;
  if (!runde && probe) {
    ({ data } = await supabase.from('hfsc_runden').select('id,nr,art,titel,album,farbe,jahr,start_am,ende_am,show_am')
      .eq('art', 'vorrunde').gt('nr', 0).eq('abgeschlossen', false).order('nr').limit(1));
    runde = data?.[0] || null;
  }
  if (runde && !probe) {
    const { data: st } = await supabase.rpc('hfsc_mein_status', { p_runde: runde.id });
    if (!st || st.admin || st.stimme) runde = null;
  }
  if (!probe) { try { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), runde })); } catch { /* egal */ } }
  return runde;
}

const rest = ende => {
  const ms = new Date(ende).getTime() - Date.now(), t = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5);
  return t >= 2 ? `noch ${t} Tage` : t === 1 ? 'noch 1 Tag' : h >= 1 ? `nur noch ${h} Std.` : 'nur noch wenige Minuten';
};

function balken(r) {
  const main = document.querySelector('main');
  if (!main || document.querySelector('.hfe-balken')) return;
  const b = document.createElement('a');
  b.className = 'hfe-balken'; b.href = 'song-contest.html#runde';
  b.innerHTML = `<style>
.hfe-balken{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:.3rem .8rem;margin:.9rem 0 1.1rem;padding:.65rem 1rem;border-radius:14px;text-decoration:none!important;
  color:#3a0409!important;background:linear-gradient(180deg,#f8e7a8,#d8a84a);box-shadow:0 6px 20px rgba(0,0,0,.35);font-size:.95rem;text-align:center;animation:hfe-glanz 3s ease-in-out infinite}
.hfe-balken b{font-weight:800}.hfe-balken span.hfe-los{padding:.25rem .8rem;border-radius:999px;background:#3a0409;color:#f8e7a8;font-weight:700;font-size:.85rem;white-space:nowrap}
@keyframes hfe-glanz{50%{box-shadow:0 6px 26px rgba(255,217,138,.55)}}
@media (prefers-reduced-motion:reduce){.hfe-balken{animation:none}}
</style><span>🎤 <b>Deine Stimme fehlt noch!</b> ${r.art === 'vorrunde' ? `Qualifikationsrunde ${r.nr}` : 'Finalwoche'} · „${esc(r.titel)}“ – ${rest(r.ende_am)}</span><span class="hfe-los">Jetzt abstimmen →</span>`;
  main.prepend(b);
}

async function vorseite(r, probe) {
  if (document.querySelector('.intro')) return;               // eine andere Vorseite (Geschenk, Silvester …) hat Vorrang
  const key = `hfsc-vorseite-${r.id}`;
  try { if (!probe && sessionStorage.getItem(key)) return; } catch { /* egal */ }
  let cover = null;
  if (r.album) {
    const { data } = await supabase.from('releases').select('titel,typ,label,cover_url').ilike('titel', r.album);
    const l = (data || []).filter(x => safeUrl(x.cover_url) && String(x.titel).trim().toLowerCase() === r.album.trim().toLowerCase());
    const c = l.find(x => x.typ === 'Studioalbum') || l[0];
    if (c) cover = { url: safeUrl(c.cover_url), label: c.label };
  }
  await aufBuehneWarten(false, 300);   // Neujahrs-Präsentation & Co. zuerst
  if (document.querySelector('.intro, .prs, .prs-wandel')) return;
  const farbe = esc(r.farbe || '#f3dc8c');
  const el = document.createElement('div');
  el.className = 'intro hfe';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Song Contest 2027 – deine Stimme fehlt noch');
  el.innerHTML = `<style>
.hfe{--fa:${farbe};text-align:center;background:radial-gradient(90% 70% at 50% 100%,color-mix(in srgb,var(--fa) 35%,transparent),transparent 65%),radial-gradient(ellipse 120% 80% at 50% 0%,#3a0812 0%,#16020a 55%,#070105 100%)!important}
.hfe::after{display:none}
.hfe-inner{position:relative;z-index:1;max-width:640px;width:100%;display:flex;flex-direction:column;align-items:center}
.hfe-licht{position:absolute;top:-10%;width:40%;height:120%;pointer-events:none;opacity:.45;background:linear-gradient(180deg,rgba(255,236,190,.35),transparent 75%);clip-path:polygon(46% 0,54% 0,100% 100%,0 100%);filter:blur(6px);transform-origin:50% 0;animation:hfe-schwenk 9s ease-in-out infinite alternate}
.hfe-licht.l{left:0;--w:14deg}.hfe-licht.r{right:0;--w:-14deg;animation-delay:-4.5s}
@keyframes hfe-schwenk{from{transform:rotate(var(--w))}to{transform:rotate(calc(var(--w)*-1))}}
.hfe-oben{margin:0;font-size:.8rem;letter-spacing:.3em;font-weight:800;color:#f3dc8c}
.hfe-logo{width:min(230px,52vw);height:auto;margin:.5rem 0 .2rem;filter:drop-shadow(0 0 24px rgba(255,217,138,.35))}
html .hfe h1.hfe-titel,html[data-theme] .hfe h1.hfe-titel{margin:.2rem 0 .8rem!important;font-family:Cardo,Georgia,serif!important;font-weight:400!important;text-transform:none!important;letter-spacing:.01em!important;
  font-size:clamp(2.2rem,8vw,3.8rem)!important;line-height:1.05!important;color:#fff!important}
.hfe-titel span{background:linear-gradient(180deg,#fffaf0,#fbe9b8 45%,#e2b85a);-webkit-background-clip:text;background-clip:text;color:transparent}
.hfe-karte{display:flex;align-items:center;gap:1rem;padding:.8rem 1.1rem .8rem .8rem;border-radius:18px;background:rgba(0,0,0,.35);border:1px solid rgba(243,220,140,.35);text-align:left}
.hfe-karte figure{margin:0;flex:none;width:clamp(84px,22vw,120px)}
.hfe-karte img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;display:block;box-shadow:0 10px 28px rgba(0,0,0,.5),0 0 30px color-mix(in srgb,var(--fa) 45%,transparent)}
.hfe-karte figcaption{font-size:.6rem;opacity:.6;margin-top:.3rem;text-align:center}
.hfe-feder{flex:none;width:18px;height:52px;border-radius:50% 50% 50% 50%/70% 70% 30% 30%;background:var(--fa);box-shadow:0 0 24px var(--fa);margin:0 .6rem}
.hfe-woche{margin:0;font-size:.75rem;letter-spacing:.18em;font-weight:700;color:#f3dc8c;text-transform:uppercase}
html .hfe p.hfe-album{margin:.15rem 0!important;font-family:Cardo,Georgia,serif!important;font-size:clamp(1.4rem,5vw,1.9rem)!important;line-height:1.1!important;color:#fff!important}
.hfe-rest{margin:0;font-size:.9rem;opacity:.85}
.hfe-cd-text{margin:1.2rem 0 .5rem;font-size:.75rem;letter-spacing:.25em;font-weight:700;color:#f3dc8c;text-transform:uppercase}
.hfe-cd{display:flex;gap:.5rem;justify-content:center}
.hfe-cd div{min-width:clamp(3.6rem,15vw,4.6rem);padding:.55rem .3rem;border-radius:14px;border:1px solid rgba(243,220,140,.45);background:rgba(20,2,8,.55)}
.hfe-cd b{display:block;font-family:Cardo,Georgia,serif;font-weight:400;font-size:clamp(1.6rem,6vw,2.2rem);line-height:1;color:#fff;font-variant-numeric:tabular-nums}
.hfe-cd small{display:block;margin-top:.25rem;font-size:.62rem;letter-spacing:.12em;opacity:.75;text-transform:uppercase}
.hfe-text{margin:1.1rem auto 0;max-width:30em;color:#f6dede;line-height:1.5}
.hfe-los{margin-top:1.4rem;font-size:1.1rem!important;padding:.9rem 1.8rem!important;animation:hfe-puls 1.8s ease-in-out infinite}
@keyframes hfe-puls{0%,100%{box-shadow:0 0 0 0 rgba(255,217,138,.55)}50%{box-shadow:0 0 0 12px rgba(255,217,138,0)}}
.hfe-spaeter{margin-top:1.1rem;background:none;border:0;color:rgba(255,255,255,.55);font:inherit;font-size:.82rem;text-decoration:underline;cursor:pointer;padding:.4rem}
.hfe-spaeter:hover{color:#fff}
@media (max-width:480px){html .hfe p.hfe-woche{letter-spacing:.04em!important;font-size:.64rem!important}.hfe-oben{letter-spacing:.18em;font-size:.7rem}}
@media (prefers-reduced-motion:reduce){.hfe-licht,.hfe-los{animation:none}}
</style>
  <span class="hfe-licht l" aria-hidden="true"></span><span class="hfe-licht r" aria-hidden="true"></span>
  <div class="hfe-inner">
    <p class="hfe-oben">HELENE FISCHER SONG CONTEST 2027</p>
    <img class="hfe-logo" src="img/hfsc-herz.svg" alt="" width="620" height="540">
    <h1 class="hfe-titel">Deine Stimme <span>fehlt noch!</span></h1>
    <div class="hfe-karte">
      ${cover ? `<figure><img src="${esc(cover.url)}" alt="Albumcover „${esc(r.album)}“"><figcaption>Cover: © ${esc(cover.label || 'jeweiliger Rechteinhaber')}</figcaption></figure>` : '<span class="hfe-feder" aria-hidden="true"></span>'}
      <div><p class="hfe-woche">${r.art === 'vorrunde' ? `Qualifikationsrunde ${r.nr}` : 'Finalwoche'}</p><p class="hfe-album">${esc(r.titel)}</p><p class="hfe-rest">${r.jahr ? `Album aus dem Jahr ${r.jahr} · ` : ''}Show am ${new Date(r.show_am || r.ende_am).toLocaleDateString('de-DE', { weekday: 'long', timeZone: 'Europe/Berlin' })} um 20 Uhr</p></div>
    </div>
    <p class="hfe-cd-text">Abstimmen nur noch</p>
    <div class="hfe-cd" role="timer">${['Tage', 'Std.', 'Min.', 'Sek.'].map(t => `<div><b>–</b><small>${t}</small></div>`).join('')}</div>
    <p class="hfe-text">Vergib deine 12, 10, 8 … Punkte und hilf deinem Lieblingssong in die nächste Runde. Dauert nur eine Minute! 🎤</p>
    <a class="btn hfe-los" href="song-contest.html#runde">Jetzt abstimmen ✨</a>
    <button class="hfe-spaeter" type="button">Diesmal nicht</button>
  </div>`;
  document.body.prepend(el);
  document.documentElement.classList.add('intro-offen');
  const merken = () => { try { if (!probe) sessionStorage.setItem(key, '1'); } catch { /* egal */ } };
  const zahlen = el.querySelectorAll('.hfe-cd b'), ende = new Date(r.ende_am).getTime();
  const tick = () => { let ms = Math.max(0, ende - Date.now()); [864e5, 36e5, 6e4, 1e3].forEach((e, i) => { const v = Math.floor(ms / e); ms -= v * e; zahlen[i].textContent = i ? String(v).padStart(2, '0') : v; }); };
  tick(); const uhr = setInterval(tick, 1000);
  const schliessen = () => { merken(); clearInterval(uhr); document.removeEventListener('keydown', taste); document.documentElement.classList.remove('intro-offen'); el.classList.add('weg'); setTimeout(() => el.remove(), 500); };
  const taste = e => { if (e.key === 'Escape') schliessen(); };
  el.querySelector('.hfe-los').addEventListener('click', merken);
  el.querySelector('.hfe-spaeter').addEventListener('click', schliessen);
  document.addEventListener('keydown', taste);
  el.querySelector('.hfe-los').focus({ preventScroll: true });
}

export async function contestErinnerung(user, profile) {
  if (!user) return;
  const seite = location.pathname.split('/').pop() || 'index.html';
  if (AUSNAHMEN.includes(seite)) return;
  const probe = new URLSearchParams(location.search).has('hfsc-erinnerung') && !!profile?.is_admin;
  if (profile?.is_admin && !probe) return;                    // Admins stimmen nicht mit ab
  const r = await offeneRunde(probe);
  if (!r) return;
  balken(r);
  // kurz warten, damit Vorseiten der Startseite (Geschenk, Silvester) zuerst dran sind
  setTimeout(() => vorseite(r, probe).catch(() => {}), 1200);
}
