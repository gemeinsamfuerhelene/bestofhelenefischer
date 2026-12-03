import { zeigeIntro } from '../intro.js';
import { supabase, initLayout, configured, esc, newsCard, trustHtml, albumButtonsHtml } from '../app.js';

zeigeIntro();
const { user, profile } = await initLayout();

// Album-Buttons (Spotify, Apple Music, Shop) für alle
document.querySelectorAll('.album-band-buttons').forEach(el => { el.innerHTML = albumButtonsHtml(); });

if (!user) {
  // Gäste sehen die Vorstellung der Fanwelt
  document.getElementById('trust').innerHTML = trustHtml();
  document.getElementById('mitglieder').remove();
  document.getElementById('gast').hidden = false;
} else {
  // Mitglieder: Begrüßung, Album, Werbung und News
  document.getElementById('gast').remove();
  document.getElementById('mitglieder').hidden = false;
  if (profile?.username) document.getElementById('begruessung').innerHTML = `Hallo <span class="glitzer">${esc(profile.username)}</span>`;

  if (configured) {
    const { data } = await supabase.from('news').select('id,titel,inhalt,bild_url,created_at')
      .eq('veroeffentlicht', true).order('created_at', { ascending: false }).limit(6);
    document.getElementById('news').innerHTML = data?.length
      ? data.map(newsCard).join('') : '<p class="meta">Noch keine News veröffentlicht.</p>';
  }
}
