import { supabase, initLayout, configured, esc, fmtDate, nl2p, safeUrl, newsCard, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

const id = new URLSearchParams(location.search).get('id');
const inhalt = document.getElementById('inhalt');

if (configured && id) {
  const { data: n } = await supabase.from('news').select('*').eq('id', id).maybeSingle();
  if (!n) {
    inhalt.innerHTML = msgHtml('Diese News wurde nicht gefunden.', 'warn') + '<a href="news.html">← Alle News</a>';
  } else {
    document.title = `${n.titel} · Helene Fischer Fanwelt`;
    const bild = safeUrl(n.bild_url);
    inhalt.innerHTML = `<article class="article">
      <a href="news.html">← Alle News</a>
      <p class="meta" style="margin-top:1rem">${fmtDate(n.created_at)}</p>
      <h1>${esc(n.titel)}</h1>
      ${bild ? `<img class="card-img" src="${esc(bild)}" alt="">` : ''}
      ${nl2p(n.inhalt)}
    </article>`;
  }
} else if (configured) {
  const { data } = await supabase.from('news').select('id,titel,inhalt,bild_url,created_at')
    .eq('veroeffentlicht', true).order('created_at', { ascending: false }).limit(60);
  document.getElementById('liste').innerHTML = data?.length
    ? data.map(newsCard).join('') : '<p class="meta">Noch keine News veröffentlicht.</p>';
}
