// 🤝 Partner-Karte auf der Startseite (jpc-Partnerprogramm)
// Logo liegt bei uns (img/partner/jpc-logo.png) – kein Bild von jpc-Servern, kein Zählpixel, kein Tracking.
// Erscheint öffentlich erst, wenn jpc in der Verwaltung freigeschaltet ist; vorher nur als Admin-Vorschau.
import { supabase, esc } from './app.js';
import { affiliateLink, partnerCfg, HINWEIS } from './affiliate.js';

const LOGO = 'img/partner/jpc-logo.png';

export async function partnerKarteZeigen(ziel, { admin = false } = {}) {
  if (!ziel) return;
  try {
    const [{ data: partner }, { data: produkte }] = await Promise.all([
      supabase.from('affiliate_partner').select('*').eq('schluessel', 'jpc').maybeSingle(),
      supabase.from('affiliate_produkte').select('id,partner,release_id,titel,format,produkt_url,aktiv').eq('partner', 'jpc').eq('aktiv', true),
    ]);
    if (!partner || !produkte?.length) return;                 // nicht freigeschaltet (Mitglieder sehen dann nichts)
    const vorschau = !partner.aktiv;
    if (vorschau && !admin) return;

    // Neuestes Studioalbum mit CD-Link (derzeit WIR)
    const ids = [...new Set(produkte.map(p => p.release_id).filter(Boolean))];
    const { data: rel } = ids.length ? await supabase.from('releases').select('id,titel,typ,erscheinungsdatum').in('id', ids) : { data: [] };
    const alben = (rel || []).filter(r => r.typ === 'Standard-Album').sort((a, b) => String(b.erscheinungsdatum).localeCompare(String(a.erscheinungsdatum)));
    let album = null, produkt = null;
    for (const r of alben) {
      produkt = produkte.find(p => p.release_id === r.id && p.format === 'CD') || produkte.find(p => p.release_id === r.id);
      if (produkt) { album = r; break; }
    }
    if (!produkt) return;
    const href = affiliateLink('jpc', produkt.produkt_url, 'startseite', partnerCfg(partner));
    if (!href) return;

    stil();
    ziel.innerHTML = `<div role="region" class="pk${vorschau ? ' pk-vorschau' : ''}" aria-label="Werbung: jpc-Partnerprogramm">
      ${vorschau ? '<p class="pk-vhinweis">👀 Vorschau – nur für Admins sichtbar, noch nicht öffentlich</p>' : ''}
      <p class="pk-werbung">Werbung</p>
      <div class="pk-inhalt">
        <a class="pk-logo" href="${esc(href)}" target="_blank" rel="sponsored nofollow noopener" aria-label="jpc – ${esc(album.titel)} entdecken">
          <img src="${LOGO}" alt="jpc" width="120" height="75" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'pk-logo-text',textContent:'jpc'}))">
        </a>
        <div class="pk-text">
          <h2>Im <span>jpc</span>-Partnerprogramm</h2>
          <p>Wir freuen uns sehr, dass die Fanwelt ins Partnerprogramm von jpc aufgenommen wurde – danke an jpc für das Vertrauen! 💛 Dort findest du Helenes Alben auf CD und Vinyl.</p>
          <a class="pk-knopf" href="${esc(href)}" target="_blank" rel="sponsored nofollow noopener">„${esc(album.titel)}“ bei jpc entdecken <span aria-hidden="true">↗</span></a>
        </div>
      </div>
      <p class="pk-klein">${esc(HINWEIS)} Mögliche Provisionen fließen vollständig zurück in die Fanwelt – in Gewinnspiele, Prämien und neue Aktionen. Alle Aktionen bleiben für jeden kostenlos.</p>
    </div>`;
  } catch (e) { console.error('Partner-Karte', e); }
}

function stil() {
  if (document.getElementById('pk-stil')) return;
  const st = document.createElement('style');
  st.id = 'pk-stil';
  st.textContent = `
.pk{margin:2.2rem 0 1rem;padding:1.1rem 1.2rem 1rem;border-radius:18px;border:1px solid rgba(243,220,140,.35);
  background:linear-gradient(135deg,rgba(243,220,140,.07),rgba(0,0,0,.15));position:relative}
.pk-vorschau{border-style:dashed;border-color:rgba(243,220,140,.7)}
.pk-vhinweis{margin:0 0 .5rem;font-size:.75rem;font-weight:700;color:#f3dc8c}
.pk-werbung{margin:0 0 .2rem;text-align:right;font-size:.66rem;letter-spacing:.14em;text-transform:uppercase;opacity:.6}
.pk-inhalt{display:flex;gap:1.1rem;align-items:center}
.pk-logo{flex:0 0 auto;display:grid;place-items:center;width:132px;height:88px;border-radius:14px;background:#fff;
  box-shadow:0 0 0 2px rgba(243,220,140,.65),0 6px 18px rgba(0,0,0,.25);text-decoration:none!important}
.pk-logo img{max-width:112px;max-height:70px;width:auto;height:auto;display:block}
.pk-logo-text{font:900 2rem/1 system-ui,sans-serif;color:#222;letter-spacing:-.04em}
.pk .pk-text h2{margin:0 0 .4rem!important;font-size:1.15rem}
.pk-text h2 span{color:#f3dc8c}
.pk-text p{margin:0 0 .6rem;font-size:.9rem;line-height:1.5;opacity:.9}
.pk-knopf{display:inline-flex;gap:.4rem;align-items:center;padding:.5rem 1rem;border-radius:999px;font-weight:700;font-size:.88rem;
  color:#3a0409!important;background:linear-gradient(180deg,#f8e7a8,#d8a84a);text-decoration:none!important;transition:filter .2s,transform .15s}
.pk-knopf:hover{filter:brightness(1.06);transform:translateY(-1px)}
.pk-klein{margin:.8rem 0 0;padding-top:.6rem;border-top:1px solid rgba(243,220,140,.18);font-size:.7rem;line-height:1.45;opacity:.7}
@media(max-width:560px){.pk-inhalt{flex-direction:column;align-items:flex-start}.pk-logo{width:116px;height:76px}}`;
  document.head.append(st);
}
