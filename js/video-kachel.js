// 📺 Startseite: „Neu auf Helenes YouTube-Kanal“ (update-136)
// Einzelne offizielle Videos oder automatisch die neuesten Uploads – Player erst nach Klick.
import { supabase, esc, safeUrl } from './app.js';
import { youtubeIds, playlistId, uploadsListe, ytPlatzhalter, ytAktivieren } from './youtube.js';

export async function videoKachelZeigen(ziel, { admin = false } = {}) {
  if (!ziel) return;
  const { data: k, error } = await supabase.from('video_kachel').select('*').eq('id', 1).maybeSingle();
  if (error || !k) return;
  const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
  const sichtbar = k.aktiv && (!k.bis || k.bis >= heute);
  if (!sichtbar && !admin) return;
  const pl = playlistId(k.video_urls), ids = pl ? [] : youtubeIds(k.video_urls).slice(0, 3), liste = pl || uploadsListe(k.kanal_id);
  if (!ids.length && !liste) {
    if (admin) ziel.innerHTML = `<p class="meta vk-admin">👀 Nur für Admins: Die YouTube-Kachel erscheint, sobald unter Admin → Inhalte → YouTube-Kachel Videos oder die Kanal-ID eingetragen sind.</p>`;
    return;
  }
  const player = ids.length
    ? ids.map((id, i) => ytPlatzhalter({ id, titel: ids.length > 1 ? `Video ${i + 1}` : 'Video abspielen' })).join('')
    : ytPlatzhalter({ liste, titel: pl ? 'Playlist abspielen' : 'Neueste Videos abspielen' });
  const kanal = safeUrl(k.kanal_url);
  ziel.innerHTML = `<section class="vk" aria-label="${esc(k.titel)}">
    ${!sichtbar ? '<p class="meta vk-admin">👀 Vorschau – nur für Admins sichtbar (Kachel ist aus)</p>' : ''}
    <div class="vk-kopf"><span class="vk-icon" aria-hidden="true">📺</span><div>
      <p class="vk-ueber">Offizielle Videos</p><h2>${esc(k.titel)}</h2>
      ${k.text ? `<p class="vk-text">${esc(k.text)}</p>` : ''}</div></div>
    <div class="vk-raster vk-${ids.length > 1 ? 'mehr' : 'eins'}">${player}</div>
    ${kanal ? `<p class="vk-knopf"><a class="btn btn-ghost btn-small" href="${esc(kanal)}" target="_blank" rel="noopener">Zum offiziellen YouTube-Kanal ↗</a></p>` : ''}
  </section>`;
  ytAktivieren(ziel);
  // ganz nach oben: direkt unter die Begrüßung, noch vor „Gerade aktuell“
  const hero = ziel.parentElement?.querySelector(':scope > .hero');
  if (hero) {
    ziel.dataset.ganzOben = '1';
    hero.after(ziel);
    const leiste = document.getElementById('aktuell');
    if (leiste && leiste.parentElement === ziel.parentElement) ziel.after(leiste);
  }
}
