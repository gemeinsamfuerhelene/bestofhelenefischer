// 🎄 „Weihnachten mit Helene“ – dezente Karte mit dem offiziellen Spotify- bzw. Apple-Music-Player
// Der Player lädt erst nach einem Klick (vorher keine Daten an Spotify/Apple). Kein Autoplay.
// Sichtbar bis 26.12. vormittags, danach verschwindet die Karte von selbst.
import { supabase, esc } from './app.js';

const BIS = new Date('2026-12-26T10:00:00+01:00');   // vorzeitig beendet (Mike, 26.12.)

function playerUrl(link) {
  const u = String(link || '');
  let m = u.match(/^https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?album\/([A-Za-z0-9]+)/);
  if (m) return { url: `https://open.spotify.com/embed/album/${m[1]}?theme=0`, dienst: 'Spotify', hoehe: 352 };
  m = u.match(/^https:\/\/music\.apple\.com\/([a-z]{2})\/album\/([^?#]+)/i);
  if (m) return { url: `https://embed.music.apple.com/${m[1]}/album/${m[2]}`, dienst: 'Apple Music', hoehe: 450 };
  return null;
}

export async function weihnachtsalbumZeigen(ziel, { kompakt = false, admin = false } = {}) {
  if (!ziel) return;
  const vorschau = admin && new URLSearchParams(location.search).has('weihnachtsalbum');
  if (Date.now() >= BIS.getTime() && !vorschau) return;
  try {
    const { data } = await supabase.from('releases').select('titel,spotify_url,stream_url').ilike('titel', 'Weihnachten').limit(5);
    const r = (data || []).find(x => playerUrl(x.spotify_url) || playerUrl(x.stream_url));
    const player = [playerUrl(r?.spotify_url), playerUrl(r?.stream_url)].filter(Boolean);
    if (!player.length) {
      if (admin) ziel.innerHTML = `<p class="meta" style="margin:1rem 0;padding:.7rem 1rem;border:1px dashed rgba(243,220,140,.6);border-radius:12px">👀 Nur für Admins: Die Weihnachtsalbum-Karte erscheint, sobald beim Album „Weihnachten“ in der Diskografie ein Spotify- oder Apple-Music-Link eingetragen ist.</p>`;
      return;
    }
    stil();
    ziel.innerHTML = `<section class="hwa${kompakt ? ' hwa-kompakt' : ''}" aria-label="Weihnachten mit Helene">
      <div class="hwa-schnee" aria-hidden="true"></div>
      <div class="hwa-kopf">
        <span class="hwa-icon" aria-hidden="true">🎄</span>
        <div>
          <p class="hwa-ueber">Musik zum Fest</p>
          <h2>Weihnachten mit Helene</h2>
          <p class="hwa-text">Lehn dich zurück und hör Helenes Album „Weihnachten“ – aufgenommen mit dem Royal Philharmonic Orchestra in den Abbey Road Studios. ✨</p>
        </div>
      </div>
      <div class="hwa-platz">
        <div class="hwa-knoepfe">${player.map(p => `<button class="hwa-knopf" type="button" data-hwa-player="${esc(p.url)}" data-hoehe="${p.hoehe}" data-dienst="${esc(p.dienst)}">▶ Album anhören · ${esc(p.dienst)}</button>`).join('')}</div>
        <p class="hwa-klein">Erst mit dem Klick wird der offizielle Player von ${player.map(p => esc(p.dienst)).join(' bzw. ')} geladen – dabei werden Daten an den Anbieter übertragen (<a href="datenschutz.html">Datenschutz</a>). Ohne Abo hörst du je nach Anbieter Ausschnitte.</p>
      </div>
    </section>`;
    ziel.querySelector('.hwa-platz').addEventListener('click', e => {
      const b = e.target.closest('[data-hwa-player]'); if (!b) return;
      const f = document.createElement('iframe');
      f.src = b.dataset.hwaPlayer; f.height = b.dataset.hoehe; f.loading = 'lazy'; f.title = `Helene Fischer – Weihnachten (${b.dataset.dienst})`;
      f.allow = 'autoplay *; encrypted-media *; clipboard-write; fullscreen; picture-in-picture';
      f.setAttribute('sandbox', 'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation allow-popups-to-escape-sandbox');
      e.currentTarget.replaceChildren(f);
    });
  } catch (e) { console.error('Weihnachtsalbum', e); }
}

function stil() {
  if (document.getElementById('hwa-stil')) return;
  const st = document.createElement('style'); st.id = 'hwa-stil';
  st.textContent = `
.hwa{position:relative;overflow:hidden;margin:1.6rem 0 2rem;padding:1.3rem 1.4rem 1.2rem;border-radius:20px;
  border:1px solid rgba(243,220,140,.45);background:radial-gradient(ellipse 90% 120% at 0% 0%,rgba(122,20,36,.9),rgba(40,4,10,.92) 70%);
  box-shadow:0 10px 30px rgba(0,0,0,.25)}
.hwa-schnee{position:absolute;inset:0;pointer-events:none;opacity:.55;background-image:
  radial-gradient(2px 2px at 8% 20%,#fff,transparent),radial-gradient(1.5px 1.5px at 22% 70%,#ffe7a8,transparent),
  radial-gradient(2px 2px at 48% 15%,#fff,transparent),radial-gradient(1.5px 1.5px at 66% 60%,#fff,transparent),
  radial-gradient(2.5px 2.5px at 84% 25%,#ffe7a8,transparent),radial-gradient(1.5px 1.5px at 93% 78%,#fff,transparent);
  animation:hwaSchnee 14s linear infinite}
@keyframes hwaSchnee{from{background-position:0 -40px}to{background-position:0 160px}}
.hwa-kopf{position:relative;display:flex;gap:1rem;align-items:flex-start}
.hwa-icon{flex:none;display:grid;place-items:center;width:56px;height:56px;border-radius:16px;font-size:1.9rem;
  background:rgba(243,220,140,.14);border:1px solid rgba(243,220,140,.5)}
.hwa-ueber{margin:0;font-size:.7rem;letter-spacing:.18em;text-transform:uppercase;color:#f3dc8c;font-weight:700}
.hwa .hwa-kopf h2{margin:.15rem 0 .35rem!important;font-size:1.3rem}
.hwa-text{margin:0;font-size:.92rem;line-height:1.5;opacity:.92}
.hwa-platz{position:relative;margin-top:1rem}
.hwa-platz iframe{display:block;width:100%;border:0;border-radius:14px;background:#000}
.hwa-knoepfe{display:flex;flex-wrap:wrap;gap:.5rem}
.hwa-knopf{display:inline-flex;align-items:center;gap:.4rem;padding:.6rem 1.15rem;border:0;border-radius:999px;cursor:pointer;
  font:inherit;font-weight:700;font-size:.9rem;color:#3a0409;background:linear-gradient(180deg,#f8e7a8,#d8a84a);transition:filter .2s,transform .15s}
.hwa-knopf:hover{filter:brightness(1.06);transform:translateY(-1px)}
.hwa-knopf+.hwa-knopf{background:none;color:#f3dc8c;border:1px solid rgba(243,220,140,.6)}
.hwa-klein{margin:.6rem 0 0;font-size:.72rem;line-height:1.45;opacity:.7}
.hwa-klein a{color:inherit}
.hwa-kompakt{margin:0 0 1.2rem}
@media(max-width:560px){.hwa{padding:1.1rem 1rem 1rem}.hwa-icon{width:46px;height:46px;font-size:1.5rem}.hwa-knopf{width:100%;justify-content:center}}
@media (prefers-reduced-motion:reduce){.hwa-schnee{animation:none}}`;
  document.head.append(st);
}
