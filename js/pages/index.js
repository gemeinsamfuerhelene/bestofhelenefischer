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
  if (configured) gastVorschau();
} else {
  // Mitglieder: Begrüßung, Album, Werbung und News
  document.getElementById('gast').remove();
  document.getElementById('mitglieder').hidden = false;
  if (profile?.username) document.getElementById('begruessung').innerHTML = `Hallo <span class="glitzer">${esc(profile.username)}</span>`;

  if (configured) {
    const { data } = await supabase.from('news').select('*')
      .eq('veroeffentlicht', true).order('created_at', { ascending: false }).limit(6);
    document.getElementById('news').innerHTML = data?.length
      ? data.map(n => newsCard(n)).join('') : '<p class="meta">Noch keine News veröffentlicht.</p>';
  }
}

// ---------- Gäste: verschwommene News-Überschriften und nächste Termine ----------
async function gastVorschau() {
  const { data: v, error } = await supabase.rpc('gast_vorschau');
  if (error || !v) return;   // ohne update-16 bleibt einfach alles wie bisher

  // News-Überschriften verschwommen + nächste Termine
  const news = v.news || [];
  const tag = d => new Date(d).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: String(d).slice(0, 4) !== String(new Date().getFullYear()) ? 'numeric' : undefined, timeZone: 'Europe/Berlin' });
  document.getElementById('gast-news').innerHTML = news.map(n => `<li>
      <span class="meta">${tag(n.datum)}</span>
      <span class="gast-unscharf" aria-hidden="true">${esc(n.titel)}</span>
      <span class="sr-only">Überschrift nur für Mitglieder sichtbar</span>
      <span class="gast-schloss" aria-hidden="true">🔒</span></li>`).join('');
  const zeit = u => u ? ` · ${esc(u)} Uhr` : '';
  const block = (titel, eintraege, link) => `<div class="card gast-termin">
      <p class="eyebrow">${titel}</p>
      <ul class="gast-termin-liste">${eintraege.join('')}</ul>
      <a class="news-weiter" href="login.html#registrieren">${link} <span aria-hidden="true">→</span></a></div>`;
  const tv = (v.tv || []).map(t => `<li><span class="gast-termin-datum">${tag(t.datum)}${zeit(t.uhrzeit)}</span>
      <span class="gast-termin-titel">${esc(t.sendung)}</span><span class="meta">${esc(t.sender)}</span></li>`);
  const live = (v.live || []).map(k => `<li><span class="gast-termin-datum">${tag(k.datum)}${zeit(k.uhrzeit)}</span>
      <span class="gast-termin-titel">${esc(k.stadt)}</span>${k.ort ? `<span class="meta">${esc(k.ort)}</span>` : ''}</li>`);
  const termine = [];
  if (tv.length) termine.push(block('Nächste TV-Auftritte', tv, 'Alle TV-Termine als Mitglied'));
  if (live.length) termine.push(block('Nächste Konzerte', live, 'Alle Konzerte als Mitglied'));
  document.getElementById('gast-demnaechst').innerHTML = termine.join('');
  if (news.length || termine.length) {
    const t = document.getElementById('gast-teaser');
    t.hidden = false;
    t.classList.toggle('ohne-news', !news.length);
    t.classList.toggle('ohne-termine', !termine.length);
    if (!news.length) t.querySelector('.gast-verpasst').remove();
  }
}
