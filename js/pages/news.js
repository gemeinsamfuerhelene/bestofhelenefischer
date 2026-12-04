import { supabase, initLayout, configured, esc, fmtDate, nl2p, safeUrl, newsCard, newsKnoepfe, msgHtml } from '../app.js';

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
      ${bild ? `<img class="card-img" src="${esc(bild)}" alt="" onerror="this.remove()">` : ''}
      ${nl2p(n.inhalt)}
      ${newsKnoepfe(n)}
    </article>`;
  }
} else if (configured) {
  const { data } = await supabase.from('news').select('*')
    .eq('veroeffentlicht', true).order('created_at', { ascending: false }).limit(60);
  // Die neueste News groß als Aufmacher, die übrigen im Raster darunter
  document.getElementById('liste').innerHTML = data?.length
    ? newsCard(data[0], { gross: true }) + data.slice(1).map(n => newsCard(n)).join('')
    : '<p class="meta">Noch keine News veröffentlicht.</p>';
}
