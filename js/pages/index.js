import { zeigeIntro } from '../intro.js';
import { supabase, initLayout, configured, esc, fmtDate, stars, newsCard, konzertItem, trustHtml, albumButtonsHtml, heuteISO } from '../app.js';

zeigeIntro();
const { user, profile } = await initLayout();
document.querySelectorAll('.album-band-buttons').forEach(el => { el.innerHTML = albumButtonsHtml(); });
const leer = text => `<p class="meta">${text}</p>`;

if (!user) {
  // Gäste sehen nur die Vorstellung der Fanwelt
  document.getElementById('trust').innerHTML = trustHtml();
  document.getElementById('mitglieder').remove();
  document.getElementById('gast').hidden = false;
} else {
  document.getElementById('gast').remove();
  document.getElementById('mitglieder').hidden = false;
  if (profile?.username) {
    document.getElementById('begruessung').innerHTML = `Hallo <span class="glitzer">${esc(profile.username)}</span>`;
  }

  if (configured) {
    const heute = heuteISO();
    const [news, konzerte, berichte, tv] = await Promise.all([
      supabase.from('news').select('id,titel,inhalt,bild_url,created_at').eq('veroeffentlicht', true)
        .order('created_at', { ascending: false }).limit(3),
      supabase.from('konzerte').select('*').gte('datum', heute).order('datum').limit(5),
      supabase.from('konzert_berichte').select('id,titel,text,bewertung,created_at,konzert_stadt,konzert_datum,profiles(username),konzerte(stadt,datum)')
        .eq('freigegeben', true).order('created_at', { ascending: false }).limit(3),
      supabase.from('tv_termine').select('*').gte('datum', heute).order('datum').order('uhrzeit').limit(3),
    ]);
    document.getElementById('tv').innerHTML = tv.data?.length
      ? tv.data.map(t => `<div class="tv-kurz"><span class="art-badge tv">TV</span>
          <div><strong>${esc(t.sendung)}</strong><br><span class="meta">${fmtDate(t.datum, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}${t.uhrzeit ? ', ' + esc(t.uhrzeit) + ' Uhr' : ''} · ${esc(t.sender)}</span></div></div>`).join('')
      : leer('Aktuell sind keine TV-Termine eingetragen.');

    document.getElementById('news').innerHTML = news.data?.length
      ? news.data.map(newsCard).join('') : leer('Noch keine News.');
    document.getElementById('konzerte').innerHTML = konzerte.data?.length
      ? konzerte.data.map(konzertItem).join('') : leer('Aktuell sind keine Termine eingetragen.');
    document.getElementById('berichte').innerHTML = berichte.data?.length
      ? berichte.data.map(b => `<article class="card bericht">
          <header><h3><a href="erlebnisse.html">${esc(b.titel)}</a></h3><span class="stars">${stars(b.bewertung)}</span></header>
          <p class="meta">von ${esc(b.profiles?.username || 'Fan')}${(b.konzert_stadt || b.konzerte) ? ` · ${esc(b.konzert_stadt || b.konzerte.stadt)}, ${fmtDate(b.konzert_datum || b.konzerte?.datum)}` : ''}</p>
          <p>${esc(b.text.length > 160 ? b.text.slice(0, 160) + '…' : b.text)}</p>
        </article>`).join('')
      : leer('Noch keine Erlebnisse – teile als Erste/r deins!');
  }
}
