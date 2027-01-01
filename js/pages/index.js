import { zeigeIntro } from '../intro.js';
import { zeigeWeihnachtsIntro } from '../weihnachts-intro.js';
import { zeigeNeujahrIntro } from '../neujahr-intro.js';
import { zeigeHfscIntro } from '../hfsc-intro.js';
import { gastVorteileHtml } from '../gast-vorteile.js';
import { supabase, initLayout, configured, esc, newsCard, newsGelesenLaden, newsIstNeu, trustHtml, albumButtonsHtml } from '../app.js';

zeigeIntro();
const { user, profile } = await initLayout();

if (configured) { vorseiten(); votingBanner(); }
// 🎤 Song Contest groß oben auf der Startseite (ab 2.1.)
import('../hfsc-buehne.js').then(m => m.hfscBuehneZeigen(user)).catch(e => console.error(e));

// Gäste: was sie als Mitglied erwartet
if (!user) {
  const alt = [...document.querySelectorAll('#gast h2')].find(h => h.textContent.includes('Das erwartet dich als Mitglied'));
  if (alt) { alt.insertAdjacentHTML('beforebegin', gastVorteileHtml({ knopf: false })); alt.textContent = 'Außerdem in der Fanwelt'; }
  import('../gruendung.js').then(m => m.gruendungZeigen(document.querySelector('#gast .gv'))).catch(() => {});
}

// Vorschaltseiten: laufendes Voting zuerst, dann die Fanwelt-Weihnacht, sonst das Voting-Ergebnis
async function vorseiten() {
  // Test-Links für Admins: die gewünschte Vorseite direkt zeigen, ohne dass eine andere dazwischenkommt
  const testen = new URLSearchParams(location.search);
  if (testen.get('weihnachten') === 'vorschau') { await zeigeWeihnachtsIntro(user, { phase: testen.get('phase') }).catch(e => console.error(e)); return; }
  if (testen.has('neujahr')) { await zeigeNeujahrIntro(user).catch(e => console.error(e)); return; }
  if (testen.has('hfsc-intro')) { await zeigeHfscIntro(user).catch(e => console.error(e)); return; }
  // Heiligabend: erst das Geschenk 🎁
  try { const { geschenkPruefen } = await import('../weihnachtsgeschenk.js'); if (await geschenkPruefen(user, profile)) return; } catch (e) { console.error(e); }
  // (alte Fan-Voting-Vorseite entfernt – der Song Contest hat seine eigene Erinnerung)
  // ab dem 27.12.: Silvester statt Weihnachtsbaum
  if (await zeigeNeujahrIntro(user).catch(() => false)) return;
  // ab dem 2.1.: Song Contest – Countdown bis zum Start der ersten Runde
  if (await zeigeHfscIntro(user).catch(() => false)) return;
  await zeigeWeihnachtsIntro(user).catch(() => false);
  // Keine „Das Ergebnis ist da“-Vorseite mehr – das Ergebnis gibt's auf der Voting-Seite und in den News
}

// Album-Buttons (Spotify, Apple Music, Shop) für alle
document.querySelectorAll('.album-band-buttons').forEach(el => { el.innerHTML = albumButtonsHtml(); });

if (!user) {
  // Gäste sehen die Vorstellung der Fanwelt
  document.getElementById('trust').innerHTML = trustHtml();
  document.getElementById('mitglieder').remove();
  document.getElementById('gast').hidden = false;
  if (configured) gastVorschau();
  if (configured) import('../partner-karte.js').then(m => m.partnerKarteZeigen(document.getElementById('partner-karte-gast'))).catch(() => {});
  if (configured) import('../weihnachtsalbum-karte.js').then(m => m.weihnachtsalbumZeigen(document.getElementById('weihnachtsalbum-gast'))).catch(() => {});
  if (configured) import('../video-kachel.js').then(m => m.videoKachelZeigen(document.getElementById('video-kachel-gast'))).catch(() => {});
} else {
  // Mitglieder: Begrüßung, Album, Werbung und News
  document.getElementById('gast').remove();
  // Begrüßungs-Knöpfe passend zur Jahreszeit
  { const tag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()), k = document.getElementById('mitglied-knoepfe');
    if (k && tag >= '2026-12-12' && tag <= '2026-12-26')
      k.innerHTML = `<a class="btn" href="weihnachten.html">🎄 ${tag >= '2026-12-24' ? 'Zum Weihnachtsbaum' : 'Meine Weihnachtskugel'}</a><a class="btn btn-ghost" href="sammelalbum.html">✦ Mein Sammelalbum</a>`;
    else if (k && tag >= '2026-12-27' && tag <= '2027-01-01')
      k.innerHTML = `<a class="btn" href="neujahr.html">🎆 ${tag >= '2027-01-01' ? 'Frohes neues Jahr!' : 'Silvester-Countdown'}</a><a class="btn btn-ghost" href="sammelalbum.html">✦ Mein Sammelalbum</a>`;
    else if (k && tag >= '2027-01-02' && tag <= '2027-03-21')   // 🎤 Song Contest bis zum Finale
      k.innerHTML = `<a class="btn" href="song-contest.html">🎤 Zum Song Contest</a><a class="btn btn-ghost" href="raetseln.html">🔤 Tageswort spielen</a>`; }
  document.getElementById('mitglieder').hidden = false;
  if (profile?.username) document.getElementById('begruessung').innerHTML = `Hallo <span class="glitzer">${esc(profile.username)}</span>`;
  if (configured) geburtstagKachel();
  if (configured) import('../partner-karte.js').then(m => m.partnerKarteZeigen(document.getElementById('partner-karte'), { admin: !!profile?.is_admin })).catch(() => {});
  if (configured) import('../weihnachtsalbum-karte.js').then(m => m.weihnachtsalbumZeigen(document.getElementById('weihnachtsalbum'), { admin: !!profile?.is_admin })).catch(() => {});
  if (configured) import('../video-kachel.js').then(m => m.videoKachelZeigen(document.getElementById('video-kachel'), { admin: !!profile?.is_admin })).catch(() => {});

  if (configured) {
    const [{ data }, gelesen] = await Promise.all([
      supabase.from('news').select('*').eq('veroeffentlicht', true).order('created_at', { ascending: false }).limit(30),
      newsGelesenLaden(),
    ]);
    const ziel = document.getElementById('news');
    if (!data?.length) ziel.innerHTML = '<p class="meta">Noch keine News veröffentlicht.</p>';
    else if (!gelesen) ziel.innerHTML = data.slice(0, 8).map(n => newsCard(n)).join('');
    else {
      // nur Ungelesenes – was schon gelesen ist, steht im Archiv auf der News-Seite
      const neu = data.filter(n => newsIstNeu(n, gelesen));
      const titel = ziel.closest('section')?.querySelector('h2');
      if (titel) titel.textContent = neu.length ? 'Neu für dich' : 'News';
      ziel.innerHTML = neu.length
        ? neu.slice(0, 10).map(n => newsCard(n, { neu: true })).join('')
        : `<div class="na-aktuell card"><p class="na-haken" aria-hidden="true">✓</p><div><strong>Du bist auf dem neuesten Stand!</strong>
            <p class="meta">Alle neuen News hast du gelesen. Ältere Beiträge findest du im <a href="news.html">News-Archiv</a>.</p></div></div>`;
      const mehr = ziel.closest('section')?.querySelector('.more');
      if (mehr) mehr.textContent = 'Alle News & Archiv →';
    }
    newsSlider(ziel);
  }
}

// ---------- Gäste: verschwommene News-Überschriften und nächste Termine ----------
async function gastVorschau() {
  const { data: v, error } = await supabase.rpc('gast_vorschau');
  if (error || !v) return;   // ohne update-16 bleibt einfach alles wie bisher

  // News-Überschriften verschwommen + nächste Termine
  const news = v.news || [];
  const tag = d => new Date(d).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: String(d).slice(0, 4) !== String(new Date().getFullYear()) ? 'numeric' : undefined, timeZone: 'Europe/Berlin' });
  // Leseproben (update-23): Überschrift + Anfang des Textes; ohne update-23 wie bisher verschwommen
  const { data: proben } = await supabase.rpc('gast_leseproben');
  document.getElementById('gast-news').innerHTML = Array.isArray(proben) && proben.length
    ? proben.slice(0, 3).map((n, i) => `<li class="gast-probe">
        <span class="meta">${tag(n.created_at)}</span>
        <span><a class="gast-leseprobe-titel" href="news.html?id=${n.id}">${esc(n.titel)}</a>
        ${i === 0 ? `<span class="news-leseprobe">${esc(n.auszug)}</span>` : ''}</span>
        <span class="gast-schloss" aria-hidden="true">🔒</span></li>`).join('')
    : news.map(n => `<li>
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

// ---------- Fan-Voting: Hinweis-Band auf der Startseite (für alle) ----------
const ERGEBNIS_BAND_BIS = new Date('2026-12-19T00:00:00+01:00').getTime();
async function votingBanner() {
  const { data } = await supabase.from('votings').select('*');
  if (!data?.length) return;
  const jetzt = Date.now(), tag = 864e5;
  const t = v => [new Date(v.start_am).getTime(), new Date(v.ende_am).getTime()];
  const v = data.find(x => t(x)[0] <= jetzt && jetzt < t(x)[1])
    || data.filter(x => t(x)[0] > jetzt && t(x)[0] - jetzt < 14 * tag).sort((a, b) => t(a)[0] - t(b)[0])[0]
    || data.filter(x => t(x)[1] <= jetzt && jetzt - t(x)[1] < 7 * tag).sort((a, b) => t(b)[1] - t(a)[1])[0];
  if (!v) return;
  // Ergebnis ist überall gepostet → ab dem 19.12. kein Ergebnis-Band mehr, damit die ZDF-Show direkt unter der Begrüßung steht
  if (v.ergebnis_frei && jetzt >= ERGEBNIS_BAND_BIS && jetzt >= t(v)[1]) return;
  const [s, e] = t(v);
  const rest = ms => { const d = Math.floor(ms / tag), h = Math.floor(ms % tag / 36e5);
    return d >= 1 ? `noch ${d} ${d === 1 ? 'Tag' : 'Tage'}` : h >= 1 ? `noch ${h} ${h === 1 ? 'Stunde' : 'Stunden'}` : 'nur noch kurz'; };
  const datum = ms => new Date(ms).toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'Europe/Berlin' });
  const [eyebrow, zeile, knopf] = jetzt < s
    ? ['Fan-Voting · Demnächst', `Startet am ${datum(s)} – wähle deine Top 3!`, 'Mehr erfahren']
    : jetzt < e
      ? ['Fan-Voting läuft', `Wähle deine Top 3 – ${rest(e - jetzt)}!`, user ? 'Jetzt abstimmen' : 'Zum Voting']
      : v.ergebnis_frei ? ['Fan-Voting · Ergebnis', 'Die Top 20 der Fans steht fest!', 'Ergebnis ansehen']
        : ['Fan-Voting · Beendet', 'Die Stimmen sind ausgezählt – das Ergebnis verkünden wir ganz bald! 🥁', 'Mehr erfahren'];
  const a = document.createElement('a');
  a.className = 'vt-banner';
  a.href = 'voting.html';
  a.innerHTML = `<span class="vt-banner-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg></span>
    <span class="vt-banner-text"><span class="eyebrow">${esc(eyebrow)}</span><strong>${esc(v.titel)}</strong><span>${esc(zeile)}</span></span>
    <span class="btn btn-small vt-banner-knopf">${esc(knopf)}</span>`;
  const ziel = document.querySelector('#mitglieder:not([hidden]) .hero, #gast:not([hidden]) .hero, .hero');
  (ziel || document.querySelector('main')).insertAdjacentElement(ziel ? 'afterend' : 'afterbegin', a);
}

// ---------- 🎂 Geburtstage: kleine Kachel im Begrüßungsbereich ----------
async function geburtstagKachel() {
  const [heute, mein] = await Promise.all([
    supabase.rpc('geburtstage_heute').then(r => r.data || [], () => []),
    supabase.rpc('mein_geburtstag').then(r => r.data || null, () => null),
  ]);
  const ichFeiere = !!mein?.heute;
  const andere = (Array.isArray(heute) ? heute : []).filter(g => g.id !== user.id).map(g => esc(g.username));
  if (!ichFeiere && !andere.length) return;
  const liste = andere.length <= 1 ? andere.join('') : andere.slice(0, -1).join(', ') + ' und ' + andere.at(-1);
  if (!document.getElementById('geb-stil')) {
    const st = document.createElement('style'); st.id = 'geb-stil';
    st.textContent = `.geb-kachel{display:flex;align-items:center;gap:1rem;margin:1.6rem auto 0;max-width:640px;padding:1rem 1.2rem;border-radius:18px;text-align:left;
background:linear-gradient(135deg,#b8892c,#e9c46a 50%,#b8892c);color:#3a0409;box-shadow:0 10px 28px rgba(0,0,0,.3)}
.geb-kachel .geb-icon{font-size:2.4rem;line-height:1}
.geb-kachel strong{display:block;font-family:Cardo,Georgia,serif;font-size:1.35rem;font-weight:400;line-height:1.25;color:#5c0811}
.geb-kachel p{margin:.2rem 0 0;font-size:.95rem;color:#3a0409}
.geb-kachel .btn{flex:none;background:#8e0f1b;color:#fff;border-color:#8e0f1b}
@media (max-width:560px){.geb-kachel{flex-wrap:wrap}.geb-kachel .btn{width:100%;text-align:center}}`;
    document.head.append(st);
  }
  const div = document.createElement('div');
  div.className = 'geb-kachel';
  div.setAttribute('role', 'status');
  div.innerHTML = ichFeiere
    ? `<span class="geb-icon" aria-hidden="true">🎂</span><div><strong>Alles Liebe zum Geburtstag, ${esc(profile?.username || '')}!</strong>
        <p>Die ganze Fanwelt feiert heute mit dir 🥳${andere.length ? ` – und mit ${liste}!` : ''}</p></div>
        <a class="btn" href="chat.html">💬 Zum Fan-Chat</a>`
    : `<span class="geb-icon" aria-hidden="true">🎂</span><div><strong>Heute hat ${liste} Geburtstag!</strong>
        <p>Gratuliere im Fan-Chat und mach den Tag noch schöner 🥳</p></div>
        <a class="btn" href="chat.html">🎉 Gratulieren</a>`;
  document.querySelector('#mitglieder > .hero')?.append(div);
}

// ---------- News auf der Startseite: kompakt zum Durchwischen ----------
function newsSlider(ziel) {
  const karten = [...ziel.children].filter(k => !k.classList.contains('na-aktuell'));
  if (karten.length < 2) return;
  ziel.classList.add('news-slider');
  const kopf = ziel.closest('section')?.querySelector('h2');
  if (!kopf || kopf.parentElement.classList.contains('ns-kopf')) return;
  const box = document.createElement('div'); box.className = 'ns-kopf';
  kopf.before(box); box.append(kopf);
  box.insertAdjacentHTML('beforeend', `<span class="ns-zahl meta">${karten.length} Beiträge</span><div class="ak-nav ns-nav">
    <button type="button" data-ns="-1" aria-label="Vorherige News">‹</button><button type="button" data-ns="1" aria-label="Nächste News">›</button></div>`);
  const schritt = () => (karten[0].getBoundingClientRect().width + parseFloat(getComputedStyle(ziel).columnGap || 0));
  const knoepfe = () => {
    box.querySelector('[data-ns="-1"]').disabled = ziel.scrollLeft < 8;
    box.querySelector('[data-ns="1"]').disabled = ziel.scrollLeft + ziel.clientWidth >= ziel.scrollWidth - 8;
  };
  box.addEventListener('click', e => { const b = e.target.closest('[data-ns]'); if (b) ziel.scrollBy({ left: Number(b.dataset.ns) * schritt(), behavior: 'smooth' }); });
  ziel.addEventListener('scroll', knoepfe, { passive: true });
  addEventListener('resize', knoepfe); knoepfe();
}
