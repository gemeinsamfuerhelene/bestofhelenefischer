import { newsGelesenLaden, newsIstNeu, newsAlsGelesen, sammelEreignis, wennGelesen, supabase, initLayout, configured, esc, fmtDate, nl2p, safeUrl, newsCard, newsKnoepfe, msgHtml, getProfile } from '../app.js';
import { youtubeIds, ytPlatzhalter, ytAktivieren } from '../youtube.js';

// Admins: Instagram-Bild zur News (Modul wird nur bei Bedarf geladen)
async function instagramFuerAdmin(n, ziel) {
  if (!n || !(await getProfile())?.is_admin) return;
  const { instagramKasten } = await import('../news-instagram.js');
  instagramKasten(n, ziel);
}

const { user } = await initLayout({ requireLogin: false });

const id = new URLSearchParams(location.search).get('id');
const inhalt = document.getElementById('inhalt');

const werbung = `<aside class="card leseprobe-werbung">
    <p class="eyebrow">Nur für Mitglieder</p>
    <h2>Lies die ganze Geschichte</h2>
    <p>Als Mitglied der Fanwelt liest du alle News komplett – dazu bekommst du deinen persönlichen Fanpass, Fan-Chat, Fan-Voting, Termine, Diskografie und vieles mehr.</p>
    <div class="actions"><a class="btn" href="login.html#registrieren">Kostenlos registrieren</a><a class="btn btn-ghost" href="login.html">Anmelden</a></div>
    <p class="meta">Kostenlos · in 1 Minute · keine Werbung · deine Daten bleiben bei uns</p>
  </aside>`;

if (configured && !user) {
  // Gäste: nur Leseproben (Überschrift + Anfang des ersten Absatzes)
  const { data, error } = await supabase.rpc('gast_leseproben', id ? { p_id: Number(id) } : {});
  const liste = error ? [] : (data || []);
  if (id) {
    const n = liste[0];
    inhalt.innerHTML = !n
      ? msgHtml('Diese News gibt es nur für Mitglieder oder sie wurde nicht gefunden.', 'warn') + werbung
      : `<article class="article">
          <a href="news.html">← Alle News</a>
          <p class="meta" style="margin-top:1rem">${fmtDate(n.created_at)}</p>
          <h1>${esc(n.titel)}</h1>
          ${safeUrl(n.bild_url) ? `<img class="card-img" src="${esc(safeUrl(n.bild_url))}" alt="" onerror="this.remove()">` : ''}
          <p class="news-leseprobe gross">${esc(n.auszug)}</p>
        </article>${werbung}`;
    if (n) document.title = `${n.titel} · Helene Fischer Fanwelt`;
  } else {
    document.getElementById('liste').innerHTML = liste.length
      ? newsCard(liste[0], { gross: true, gast: true }) + liste.slice(1).map(n => newsCard(n, { gast: true })).join('')
      : '<p class="meta">Noch keine News veröffentlicht.</p>';
    document.getElementById('liste').insertAdjacentHTML('afterend', werbung);
  }
} else if (configured && id) {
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
      ${safeUrl(n.video_url)
        ? `<video class="card-img news-video" src="${esc(safeUrl(n.video_url))}" ${bild ? `poster="${esc(bild)}"` : ''} controls playsinline preload="metadata"
            onloadedmetadata="if(this.videoWidth&&this.videoHeight){this.style.aspectRatio=this.videoWidth+'/'+this.videoHeight;if(this.videoHeight>this.videoWidth){this.classList.add('news-video-hoch');this.removeAttribute('poster')}}"></video>`
        : bild ? `<img class="card-img" src="${esc(bild)}" alt="" onerror="this.remove()">` : ''}
      ${n.bild_quelle ? `<p class="news-quelle">${esc(n.bild_quelle)}</p>` : ''}
      ${nl2p(n.inhalt)}
      ${youtubeIds(n.youtube_urls).length ? `<div class="news-videos">${youtubeIds(n.youtube_urls).slice(0, 6).map((v, i, a) => ytPlatzhalter({ id: v, titel: a.length > 1 ? `Video ${i + 1} abspielen` : 'Video abspielen' })).join('')}</div>` : ''}
      ${newsKnoepfe(n)}
    </article>`;
    ytAktivieren(inhalt);
    instagramFuerAdmin(n, inhalt);
    newsAlsGelesen([n.id]).catch(() => {});      // „Neu für dich“ → Archiv
    wennGelesen(inhalt.querySelector('.article > :last-child'), () => sammelEreignis('news', n.id));   // Sammelalbum: News gelesen
  }
} else if (configured) {
  const [{ data }, gelesen] = await Promise.all([
    supabase.from('news').select('*').eq('veroeffentlicht', true).order('created_at', { ascending: false }).limit(300),
    newsGelesenLaden(),
  ]);
  const liste = document.getElementById('liste');
  if (!data?.length) liste.innerHTML = '<p class="meta">Noch keine News veröffentlicht.</p>';
  else if (!gelesen) {
    // ohne „gelesen“-Speicher (SQL noch nicht ausgeführt): wie bisher
    liste.innerHTML = newsCard(data[0], { gross: true }) + data.slice(1, 60).map(n => newsCard(n)).join('');
  } else {
    newsUebersicht(liste, data, gelesen);
  }
  if (data?.length) {
    const box = document.createElement('div'); box.className = 'ig-liste';
    document.getElementById('liste').before(box);
    instagramFuerAdmin(data[0], box);
  }
}

// ---------- Neu für dich + Archiv ----------
function newsUebersicht(liste, alle, gelesen) {
  const neu = alle.filter(n => newsIstNeu(n, gelesen));
  const archiv = alle.filter(n => !neu.includes(n));
  const monat = d => new Date(d).toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
  const gruppen = new Map();
  for (const n of archiv) { const m = monat(n.created_at); if (!gruppen.has(m)) gruppen.set(m, []); gruppen.get(m).push(n); }
  const kurzDatum = d => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Berlin' });

  liste.classList.remove('cards');
  liste.innerHTML = `
    <section class="na-neu" aria-labelledby="na-neu-titel">
      <div class="na-kopf"><h2 id="na-neu-titel">Neu für dich ${neu.length ? `<span class="na-zahl">${neu.length}</span>` : ''}</h2>
        ${neu.length > 1 ? '<button type="button" class="btn btn-small btn-ghost" id="na-alle">✓ Alle als gelesen markieren</button>' : ''}</div>
      ${neu.length
        ? `<div class="cards news-liste">${newsCard(neu[0], { gross: true, neu: true })}${neu.slice(1).map(n => newsCard(n, { neu: true })).join('')}</div>`
        : `<div class="na-aktuell card"><p class="na-haken" aria-hidden="true">✓</p><div><strong>Du bist auf dem neuesten Stand!</strong>
            <p class="meta">Alle neuen News hast du gelesen. Ältere Beiträge findest du jederzeit im Archiv.</p></div></div>`}
    </section>
    ${archiv.length ? `<section class="na-archiv" aria-labelledby="na-archiv-titel">
      <div class="na-kopf"><h2 id="na-archiv-titel">Archiv</h2><p class="meta">${archiv.length} ${archiv.length === 1 ? 'Beitrag' : 'Beiträge'}</p></div>
      ${[...gruppen].map(([m, ns], i) => `<details class="na-monat" ${i === 0 ? 'open' : ''}>
        <summary><span>${esc(m)}</span><span class="meta">${ns.length} ${ns.length === 1 ? 'News' : 'News'}</span></summary>
        <ul class="na-liste">${ns.map(n => {
          const bild = safeUrl(n.bild_url), gl = gelesen.has(Number(n.id));
          return `<li><a href="news.html?id=${n.id}" class="na-eintrag${gl ? ' na-gelesen' : ''}">
            <span class="na-bild">${bild ? `<img src="${esc(bild)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>
            <span class="na-datum">${kurzDatum(n.created_at)}</span>
            <span class="na-titel">${esc(n.titel)}</span>
            <span class="na-status" ${gl ? 'title="Gelesen"' : 'title="Noch nicht gelesen"'}>${gl ? '✓' : '•'}</span></a></li>`;
        }).join('')}</ul></details>`).join('')}
    </section>` : ''}`;
  liste.querySelector('#na-alle')?.addEventListener('click', async e => {
    e.target.disabled = true;
    await newsAlsGelesen(neu.map(n => n.id));
    neu.forEach(n => gelesen.add(Number(n.id)));
    newsUebersicht(liste, alle, gelesen);
  });
}
