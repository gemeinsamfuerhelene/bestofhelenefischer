import { zeigeMitglied } from '../mitglied.js';
import { rahmenAttr, titelHtml } from '../pass-rahmen.js';
import { avatarAttr, avatarInnen } from '../avatar.js';
import { supabase, initLayout, configured, esc, msgHtml, deFehler } from '../app.js';
import { hinweiseAn, hinweiseSetzen, browserErlaubt } from '../chat-hinweis.js';

// Wann war ich zuletzt im Chat? (muss vor initLayout gelesen werden – danach steht dort „jetzt“)
let zuletztGelesen = null;
try { zuletztGelesen = localStorage.getItem('fanwelt-chat-gelesen'); } catch {}

const { user, profile } = await initLayout({ requireLogin: true });
const ICH = (profile?.username || '').trim();
const NAMEN = new Map();   // kleingeschrieben → Schreibweise; alle, die im Chat geschrieben haben oder online sind
const nameMerken = n => { const t = String(n || '').trim(); if (t.length >= 2) NAMEN.set(t.toLowerCase(), t); };

const verlauf = document.getElementById('verlauf');
const form = document.getElementById('eingabe');
const feld = document.getElementById('nachricht');
const zaehler = document.getElementById('zaehler');
const neuBtn = document.getElementById('neu');
const meldung = document.getElementById('chat-msg');
let AUSWAHL = 'id,text,created_at,user_id,news_id,geburtstag_von,termin_key,news(titel),profiles(username,is_admin,ist_autor,pass_titel,pass_rahmen,avatar_symbol,avatar_farbe,avatar_symbolfarbe)';
const AUSWAHL_ALT = 'id,text,created_at,user_id,profiles(username,is_admin)';   // falls update-21 noch fehlt
let letzterTag = '';
const gemeldet = new Set();   // eigene Meldungen – Fähnchen bleibt markiert
(() => {   // Stil für Geburtstags-Hinweise (eigener Block, damit ein alter Browser-Cache nicht stört)
  if (document.getElementById('chat-geburtstag-stil')) return;
  const st = document.createElement('style'); st.id = 'chat-geburtstag-stil';
  st.textContent = `.chat-geburtstag .chat-geb-box{display:flex;align-items:center;gap:.9rem;width:min(100%,520px);padding:.85rem 1.1rem;border-radius:14px;
background:linear-gradient(135deg,#b8892c,#e2b85a 55%,#b8892c);color:#3a0409;box-shadow:0 6px 18px rgba(0,0,0,.25)}
.chat-geburtstag .chat-news-label{color:#5c0811}
.chat-geb-knopf{flex:none;border:0;border-radius:999px;background:#8e0f1b;color:#fff;font:inherit;font-size:.8rem;font-weight:700;letter-spacing:.04em;padding:.5rem .9rem;cursor:pointer}
.chat-geb-knopf:hover{background:#a3101a}
@media (max-width:520px){.chat-geburtstag .chat-geb-box{flex-wrap:wrap}.chat-geb-knopf{margin-left:auto}}
.chat-geburtstag.vorbei .chat-geb-box{opacity:.6;padding:.5rem .9rem;filter:saturate(.6)}.chat-geburtstag.vorbei strong{font-size:.9em}
.chat-reakt{display:flex;flex-wrap:wrap;gap:.3rem;align-items:center;margin:.35rem 0 -.15rem}
.chat-blase{position:relative}
.chat-reakt:not(.hat){margin:0;height:0}
.chat-reakt:not(.hat) .chat-reakt-neu{position:absolute;bottom:0;right:-34px}
.chat-nachricht.eigen .chat-reakt:not(.hat) .chat-reakt-neu{right:auto;left:-34px}
.chat-reakt-chip{display:inline-flex;align-items:center;gap:.28rem;padding:.14rem .5rem .14rem .4rem;border-radius:999px;cursor:pointer;
  border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.22);color:inherit;font:inherit;font-size:.82rem;line-height:1.3;transition:transform .15s,background .2s,border-color .2s}
.chat-reakt-chip span{font-size:1rem;line-height:1}
.chat-reakt-chip b{font-weight:700;font-size:.75rem;opacity:.85}
.chat-reakt-chip:hover{transform:translateY(-1px);background:rgba(255,255,255,.1)}
.chat-reakt-chip.meins{border-color:rgba(243,220,140,.85);background:rgba(243,220,140,.16)}
.chat-reakt-chip.meins b{color:#f3dc8c;opacity:1}
.chat-reakt-chip.plopp{animation:reaktPlopp .35s ease}
.chat-reakt-neu{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;border:1px solid transparent;background:none;color:inherit;
  opacity:.4;cursor:pointer;transition:opacity .2s,background .2s,border-color .2s}
.chat-nachricht:hover .chat-reakt-neu,.chat-reakt-neu:focus-visible,.chat-reakt.hat .chat-reakt-neu{opacity:.85}
.chat-reakt-neu:hover{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.2)}
.chat-reakt-wahl{position:fixed;z-index:60;display:flex;gap:.15rem;padding:.35rem .45rem;border-radius:999px;
  background:#2a060c;border:1px solid rgba(243,220,140,.55);box-shadow:0 10px 30px rgba(0,0,0,.45);animation:reaktAuf .18s ease}
.chat-reakt-wahl[hidden]{display:none}
.chat-reakt-wahl button{width:38px;height:38px;border:0;border-radius:50%;background:none;font-size:1.35rem;line-height:1;cursor:pointer;transition:transform .15s,background .15s}
.chat-reakt-wahl button:hover,.chat-reakt-wahl button:focus-visible{transform:scale(1.25);background:rgba(255,255,255,.1);outline:none}
@keyframes reaktAuf{from{opacity:0;transform:translateY(6px) scale(.9)}to{opacity:1;transform:none}}
@keyframes reaktPlopp{50%{transform:scale(1.18)}}
@media (hover:none){.chat-reakt-neu{opacity:.65}}
@media (max-width:520px){.chat-reakt-wahl button{width:36px;height:36px;font-size:1.25rem}}`;
  document.head.append(st);
})();
const FAHNE = '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>';

// ---------- Reaktionen (❤️ 👏 …) ----------
const REAKTIONEN = ['❤️', '👏', '😂', '😍', '🥳', '😮', '😢', '🔥'];
const reakt = new Map();      // Nachricht-ID → [{ emoji, user_id, name }]
const userNamen = new Map();  // user_id → Benutzername
let reaktAn = true;           // aus, falls update-127 noch fehlt
function reaktHtml(id) {
  const liste = reakt.get(String(id)) || [];
  const gruppen = REAKTIONEN.map(e => ({ e, wer: liste.filter(r => r.emoji === e) })).filter(g => g.wer.length);
  return gruppen.map(g => {
    const meins = g.wer.some(r => r.user_id === user.id);
    const namen = g.wer.map(r => r.user_id === user.id ? 'dir' : (r.name || 'Fan'));
    return `<button type="button" class="chat-reakt-chip${meins ? ' meins' : ''}" data-reakt-emoji="${g.e}" data-reakt-id="${id}"
      title="${g.e} von ${esc(namen.join(', '))}" aria-label="${g.e} ${g.wer.length}× – ${meins ? 'deine Reaktion entfernen' : 'auch reagieren'}" aria-pressed="${meins}">
      <span aria-hidden="true">${g.e}</span><b>${g.wer.length}</b></button>`;
  }).join('') + `<button type="button" class="chat-reakt-neu" data-reakt-neu="${id}" aria-label="Mit Emoji reagieren" title="Reagieren">
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="12" r="8"/><path d="M8 14.5c.8 1 1.8 1.5 3 1.5s2.2-.5 3-1.5"/><circle cx="8.6" cy="10" r=".6" fill="currentColor"/><circle cx="13.4" cy="10" r=".6" fill="currentColor"/><path d="M20 3v5M17.5 5.5h5"/></svg></button>`;
}
function reaktZeichnen(id) {
  const ort = verlauf.querySelector(`[data-reakt="${id}"]`);
  if (!ort) return;
  ort.innerHTML = reaktHtml(id);
  ort.classList.toggle('hat', (reakt.get(String(id)) || []).length > 0);
}
async function reaktLaden(ids) {
  if (!reaktAn || !ids.length) return;
  const { data, error } = await supabase.from('chat_reaktionen').select('nachricht_id,emoji,user_id').in('nachricht_id', ids);
  if (error) { if (/does not exist|42P01|PGRST205/i.test(`${error.message} ${error.code}`)) { reaktAn = false; verlauf.querySelectorAll('.chat-reakt').forEach(e => e.remove()); } return; }
  const fehlen = [...new Set((data || []).map(r => r.user_id).filter(id => !userNamen.has(id)))];
  if (fehlen.length) {
    const { data: pr } = await supabase.from('profiles').select('id,username').in('id', fehlen);
    (pr || []).forEach(x => userNamen.set(x.id, x.username));
  }
  ids.forEach(id => reakt.set(String(id), []));
  (data || []).forEach(r => reakt.get(String(r.nachricht_id))?.push({ emoji: r.emoji, user_id: r.user_id, name: userNamen.get(r.user_id) }));
  ids.forEach(reaktZeichnen);
}
let reaktLaeuft = false;
async function reaktUmschalten(id, emoji) {
  if (reaktLaeuft) return;
  reaktLaeuft = true;
  const liste = reakt.get(String(id)) || [];
  const meins = liste.some(r => r.user_id === user.id && r.emoji === emoji);
  reakt.set(String(id), meins ? liste.filter(r => !(r.user_id === user.id && r.emoji === emoji)) : [...liste, { emoji, user_id: user.id, name: ICH }]);
  reaktZeichnen(id);   // sofort anzeigen, dann speichern
  const { error } = meins
    ? await supabase.from('chat_reaktionen').delete().match({ nachricht_id: Number(id), user_id: user.id, emoji })
    : await supabase.from('chat_reaktionen').insert({ nachricht_id: Number(id), emoji });
  reaktLaeuft = false;
  if (error && !/duplicate|pkey/i.test(error.message || '')) { meldung.innerHTML = msgHtml(deFehler(error), 'warn'); setTimeout(() => { meldung.innerHTML = ''; }, 5000); reaktLaden([Number(id)]); }
}

// ---------- Darstellung ----------
const tagVon = iso => new Date(iso).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
const uhrzeit = iso => new Date(iso).toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });
function tagesTrenner(iso) {
  const t = tagVon(iso);
  if (t === letzterTag) return '';
  letzterTag = t;
  const heute = tagVon(new Date().toISOString());
  const gestern = tagVon(new Date(Date.now() - 864e5).toISOString());
  const label = t === heute ? 'Heute' : t === gestern ? 'Gestern'
    : new Date(iso).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin', weekday: 'long', day: 'numeric', month: 'long' });
  return `<div class="chat-tag"><span>${label}</span></div>`;
}
// @Name → hübsche Markierung (längster passender Name gewinnt, damit auch Namen mit Leerzeichen klappen)
function erwaehnungen(text) {
  const roh = String(text || ''), klein = roh.toLowerCase();
  const namen = [...NAMEN.values()].sort((a, b) => b.length - a.length);
  let aus = '', i = 0, mich = false;
  while (i < roh.length) {
    const at = roh.indexOf('@', i);
    if (at < 0) { aus += esc(roh.slice(i)); break; }
    aus += esc(roh.slice(i, at));
    const treffer = (at === 0 || /[\s(,.!?:;"„]/.test(roh[at - 1])) &&
      namen.find(n => klein.startsWith(n.toLowerCase(), at + 1) && !/[\p{L}\p{N}_]/u.test(roh[at + 1 + n.length] || ''));
    if (treffer) {
      const istIch = ICH && treffer.toLowerCase() === ICH.toLowerCase();
      if (istIch) mich = true;
      aus += `<span class="chat-erwaehnung${istIch ? ' ich' : ''}">@${esc(roh.slice(at + 1, at + 1 + treffer.length))}</span>`;
      i = at + 1 + treffer.length;
    } else { aus += '@'; i = at + 1; }
  }
  return { html: aus.replace(/\n/g, '<br>'), mich };
}

function nachrichtHtml(n) {
  if (n.geburtstag_von) {   // automatische Geburtstags-Gratulation
    const name = (n.text.match(/^🎂 Heute hat (.+?) Geburtstag!/) || [])[1] || '';
    nameMerken(name);
    const ichSelbst = n.geburtstag_von === user.id;
    // Nur am Geburtstag selbst (deutsche Zeit) „Heute …“ + Gratulieren-Knopf – danach nur noch ein kleiner Rückblick
    const tag = d => new Date(d).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
    if (tag(n.created_at) !== tag(Date.now())) {
      return tagesTrenner(n.created_at) + `<article class="chat-news chat-geburtstag vorbei" data-id="${n.id}">
        <div class="chat-geb-box"><span class="chat-news-icon" aria-hidden="true">🎂</span>
          <span class="chat-news-text"><span class="chat-news-label">Geburtstag in der Fanwelt</span>
          <strong>${ichSelbst ? 'Dein Geburtstag 🥳' : `${esc(name)} hatte an diesem Tag Geburtstag 🥳`}</strong></span></div>
        ${profile?.is_admin ? `<button class="chat-aktion chat-loeschen" type="button" data-del="${n.id}" aria-label="Hinweis löschen" title="Löschen">×</button>` : ''}
      </article>`;
    }
    return tagesTrenner(n.created_at) + `<article class="chat-news chat-geburtstag" data-id="${n.id}">
      <div class="chat-geb-box">
        <span class="chat-news-icon" aria-hidden="true">🎂</span>
        <span class="chat-news-text"><span class="chat-news-label">Geburtstag in der Fanwelt · <time datetime="${n.created_at}">${uhrzeit(n.created_at)}</time></span>
          <strong>${ichSelbst ? `Alles Liebe zum Geburtstag, ${esc(name)}! Die ganze Fanwelt feiert mit dir 🥳` : `Heute hat ${esc(name)} Geburtstag! 🥳`}</strong></span>
        ${ichSelbst || !name ? '' : `<button type="button" class="chat-geb-knopf" data-gratulieren="${esc(name)}">🎉 Gratulieren</button>`}
      </div>
      ${profile?.is_admin ? `<button class="chat-aktion chat-loeschen" type="button" data-del="${n.id}" aria-label="Hinweis löschen" title="Löschen">×</button>` : ''}
    </article>`;
  }
  if (n.termin_key) {   // automatische Erinnerung: heute TV- oder Live-Termin
    const tv = n.termin_key.startsWith('tv:');
    const tag = d => new Date(d).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
    const heute = tag(n.created_at) === tag(Date.now());
    const zeile = n.text.replace(/^(📺|🎤) Heute (im TV|live): /, '');
    return tagesTrenner(n.created_at) + `<article class="chat-news chat-termin${heute ? '' : ' vorbei'}" data-id="${n.id}">
      <a href="konzerte.html">
        <span class="chat-news-icon" aria-hidden="true">${tv ? '📺' : '🎤'}</span>
        <span class="chat-news-text"><span class="chat-news-label">${heute ? (tv ? 'Heute im TV' : 'Heute live') : (tv ? 'TV-Termin' : 'Live-Termin')} · <time datetime="${n.created_at}">${uhrzeit(n.created_at)}</time></span>
          <strong>${esc(zeile)}</strong></span>
        <span class="chat-news-pfeil" aria-hidden="true">Termine →</span>
      </a>
      ${profile?.is_admin ? `<button class="chat-aktion chat-loeschen" type="button" data-del="${n.id}" aria-label="Hinweis löschen" title="Löschen">×</button>` : ''}
    </article>`;
  }
  if (n.news_id) {   // automatischer Hinweis auf eine neue News
    const titel = n.news?.titel || n.text.replace(/^📰 Neue News: /, '');
    return tagesTrenner(n.created_at) + `<article class="chat-news" data-id="${n.id}">
      <a href="news.html?id=${encodeURIComponent(n.news_id)}">
        <span class="chat-news-icon" aria-hidden="true">📰</span>
        <span class="chat-news-text"><span class="chat-news-label">Neu in den News · <time datetime="${n.created_at}">${uhrzeit(n.created_at)}</time></span>
          <strong>${esc(titel)}</strong></span>
        <span class="chat-news-pfeil" aria-hidden="true">Lesen →</span>
      </a>
      ${profile?.is_admin ? `<button class="chat-aktion chat-loeschen" type="button" data-del="${n.id}" aria-label="Hinweis löschen" title="Löschen">×</button>` : ''}
    </article>`;
  }
  const name = n.profiles?.username || 'Fan';
  nameMerken(name);
  if (n.user_id) userNamen.set(n.user_id, name);
  const eigen = n.user_id === user.id;
  const text = erwaehnungen(n.text);
  const fuerMich = text.mich && !eigen;
  const darfLoeschen = eigen || profile?.is_admin;
  const darfMelden = !eigen && !profile?.is_admin && !n.profiles?.is_admin;
  const schonGemeldet = gemeldet.has(String(n.id));
  return tagesTrenner(n.created_at) + `<article class="chat-nachricht${eigen ? ' eigen' : ''}${fuerMich ? ' erwaehnt' : ''}" data-id="${n.id}" data-zeit="${n.created_at}">
    <button class="chat-avatar" type="button" data-profil="${esc(n.user_id)}" tabindex="-1" aria-hidden="true"${avatarAttr(n.profiles)}>${avatarInnen(name, n.profiles?.avatar_symbol)}</button>
    <div class="chat-blase">
      <header><button class="chat-name" type="button" data-profil="${esc(n.user_id)}" title="Profil von ${esc(name)} ansehen"><strong>${esc(name)}</strong></button>${titelHtml(n.profiles?.pass_titel)}${n.profiles?.is_admin ? '<span class="chat-team">Team</span>' : ''}${n.profiles?.ist_autor ? '<span class="chat-team chat-autor">✒️ Autor/in</span>' : ''}
        <time datetime="${n.created_at}">${uhrzeit(n.created_at)}</time>
        ${darfMelden ? `<button class="chat-aktion chat-melden${schonGemeldet ? ' gemeldet' : ''}" type="button" data-melden="${n.id}"
          ${schonGemeldet ? 'disabled aria-label="Bereits gemeldet" title="Bereits gemeldet – danke!"' : 'aria-label="Nachricht melden" title="Melden"'}>${FAHNE}</button>` : ''}
        ${darfLoeschen ? `<button class="chat-aktion chat-loeschen" type="button" data-del="${n.id}" aria-label="Nachricht löschen" title="Löschen">
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>` : ''}
      </header>
      ${fuerMich ? '<span class="chat-erwaehnt-label">📣 Erwähnt dich</span>' : ''}
      <p>${text.html}</p>
      ${reaktAn ? `<div class="chat-reakt${(reakt.get(String(n.id)) || []).length ? ' hat' : ''}" data-reakt="${n.id}">${reaktHtml(n.id)}</div>` : ''}
    </div>
  </article>`;
}
const untenNah = () => verlauf.scrollHeight - verlauf.scrollTop - verlauf.clientHeight < 120;
const nachUnten = (sanft = false) => verlauf.scrollTo({ top: verlauf.scrollHeight, behavior: sanft ? 'smooth' : 'auto' });

function anhaengen(n) {
  if (verlauf.querySelector(`[data-id="${n.id}"]`)) return;
  const warUnten = untenNah();
  verlauf.querySelector('.chat-leer')?.remove();
  verlauf.insertAdjacentHTML('beforeend', nachrichtHtml(n));
  if (warUnten || n.user_id === user.id) nachUnten(true);
  else { neuBtn.textContent = 'Neue Nachrichten ↓'; neuBtn.hidden = false; }
}

// ---------- Laden ----------
async function laden() {
  const { data: meine } = await supabase.from('chat_meldungen').select('nachricht_id').eq('gemeldet_von', user.id);
  (meine || []).forEach(m => m.nachricht_id && gemeldet.add(String(m.nachricht_id)));
  const laden = () => supabase.from('chat_nachrichten').select(AUSWAHL).order('created_at', { ascending: false }).limit(100);
  let { data, error } = await laden();
  if (error && /avatar_symbolfarbe/i.test(error.message || '') && AUSWAHL.includes(',avatar_symbolfarbe')) { AUSWAHL = AUSWAHL.replace(',avatar_symbolfarbe', ''); ({ data, error } = await laden()); }   // update-153 fehlt noch
  if (error && /avatar_|permission denied/i.test(error.message || '') && AUSWAHL.includes(',avatar_symbol')) { AUSWAHL = AUSWAHL.replace(/,avatar_symbol,avatar_farbe(,avatar_symbolfarbe)?/, ''); ({ data, error } = await laden()); }   // update-149 fehlt noch
  if (error && /pass_titel|pass_rahmen|permission denied/i.test(error.message || '') && AUSWAHL.includes(',pass_titel')) { AUSWAHL = AUSWAHL.replace(',pass_titel,pass_rahmen', ''); ({ data, error } = await laden()); }   // update-148 fehlt noch
  if (error && /ist_autor|permission denied/i.test(error.message || '') && AUSWAHL.includes(',ist_autor')) { AUSWAHL = AUSWAHL.replace(',ist_autor', ''); ({ data, error } = await laden()); }   // update-90 fehlt noch
  if (error && /termin_key/i.test(error.message || '') && AUSWAHL.includes(',termin_key')) { AUSWAHL = AUSWAHL.replace(',termin_key', ''); ({ data, error } = await laden()); }   // update-155 fehlt noch
  if (error && /geburtstag_von/i.test(error.message || '')) { AUSWAHL = AUSWAHL.replace(',geburtstag_von', ''); ({ data, error } = await laden()); }   // update-100 fehlt noch
  if (error && /news/i.test(error.message || '')) { AUSWAHL = AUSWAHL_ALT; ({ data, error } = await laden()); }
  if (error) { verlauf.innerHTML = msgHtml(deFehler(error), 'error'); return; }
  letzterTag = '';
  const liste = (data || []).reverse();
  nameMerken(ICH);
  liste.forEach(n => nameMerken(n.profiles?.username));   // erst alle Namen kennen, dann Erwähnungen markieren
  verlauf.innerHTML = liste.length ? liste.map(nachrichtHtml).join('')
    : '<p class="chat-leer meta">Noch ist es ruhig hier – schreib die erste Nachricht! 💬</p>';
  reaktLaden(liste.filter(n => !n.news_id && !n.geburtstag_von && !n.termin_key).map(n => n.id));

  // Erste ungelesene Nachricht (von anderen) seit dem letzten Besuch markieren
  const erste = zuletztGelesen && liste.find(n => n.created_at > zuletztGelesen && n.user_id !== user.id && !n.news_id && !n.geburtstag_von && !n.termin_key);
  const el = erste && verlauf.querySelector(`[data-id="${erste.id}"]`);
  if (el) {
    const neu = liste.filter(n => n.created_at > zuletztGelesen && n.user_id !== user.id && !n.news_id && !n.geburtstag_von && !n.termin_key).length;
    el.insertAdjacentHTML('beforebegin', `<div class="chat-ungelesen" id="ungelesen"><span>${neu === 1 ? '1 neue Nachricht' : neu + ' neue Nachrichten'}</span></div>`);
  }
  const erwaehnt = zuletztGelesen ? verlauf.querySelectorAll('.chat-nachricht.erwaehnt') : [];
  const neueErwaehnungen = [...erwaehnt].filter(a => a.dataset.zeit > zuletztGelesen);
  if (neueErwaehnungen.length) {
    const ort = document.createElement('div'); ort.className = 'chat-mention-ort'; verlauf.before(ort);
    ort.innerHTML = `<button type="button" class="chat-mention-hinweis">📣 Du wurdest ${neueErwaehnungen.length === 1 ? 'erwähnt' : neueErwaehnungen.length + '× erwähnt'} – anzeigen</button>`;
    let j = 0;
    ort.querySelector('button').onclick = () => { const a = neueErwaehnungen[j++ % neueErwaehnungen.length]; a.scrollIntoView({ block: 'center', behavior: 'smooth' }); a.classList.remove('blink'); void a.offsetWidth; a.classList.add('blink'); };
  }
  zumNeuesten();
}

// Direkt zu den neuesten bzw. ersten ungelesenen Nachrichten – auch am Handy (Seite + Verlauf)
function zumNeuesten() {
  const springen = () => {
    const trenner = document.getElementById('ungelesen');
    if (trenner && trenner.offsetTop - verlauf.offsetTop < verlauf.scrollHeight - verlauf.clientHeight) verlauf.scrollTop = trenner.offsetTop - verlauf.offsetTop - 12;
    else nachUnten();
    const box = (document.querySelector('.chat-mention-ort') || verlauf).getBoundingClientRect();
    if (box.top > innerHeight * .35 || box.bottom > innerHeight + 40) {   // Chat-Fenster ins Bild holen
      const kopf = document.querySelector('.site-header')?.offsetHeight || 0;
      window.scrollTo({ top: Math.max(0, scrollY + box.top - kopf - 12) });
    }
  };
  springen();
  requestAnimationFrame(() => requestAnimationFrame(springen));
  setTimeout(springen, 450);   // nach Schriften & Bildern noch einmal
  setTimeout(() => { if (!untenNah()) neuBtn.hidden = false; }, 600);
}

// ---------- Live: neue & gelöschte Nachrichten, wer ist online ----------
// Der Kanal ist „privat“: nur angemeldete Mitglieder dürfen ihn betreten (Regel in update-10).
// Falls die Regel noch fehlt, verbindet er sich ersatzweise normal (Nachrichten bleiben trotzdem geschützt).
function liveVerbinden(privat = true) {
  const kanal = supabase.channel('fan-chat', { config: { private: privat, presence: { key: user.id } } });
  kanal
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_nachrichten' }, async ({ new: neu }) => {
      const { data } = await supabase.from('chat_nachrichten').select(AUSWAHL).eq('id', neu.id).maybeSingle();
      if (data) anhaengen(data);
    })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_nachrichten' }, ({ old }) => {
      verlauf.querySelector(`[data-id="${old.id}"]`)?.remove();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_reaktionen' }, ({ new: neu, old }) => {
      const id = neu?.nachricht_id ?? old?.nachricht_id;
      if (id && verlauf.querySelector(`[data-reakt="${id}"]`) && !reaktLaeuft) reaktLaden([id]);
    })
    .on('presence', { event: 'sync' }, () => {
      const anzahl = Object.keys(kanal.presenceState()).length;
      Object.values(kanal.presenceState()).flat().forEach(p => nameMerken(p?.name));
      document.getElementById('online').textContent = anzahl <= 1 ? 'Nur du bist gerade hier' : `${anzahl} Fans sind gerade hier`;
    })
    .subscribe(async status => {
      if (status === 'SUBSCRIBED') await kanal.track({ name: profile?.username || 'Fan' });
      if (status === 'CHANNEL_ERROR' && privat) { supabase.removeChannel(kanal); liveVerbinden(false); return; }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') document.getElementById('online').textContent = 'Live-Verbindung unterbrochen – Seite neu laden';
    });
}

// ---------- Schreiben (höchstens 1 Nachricht alle 15 Sekunden) ----------
const WARTEZEIT = 15;
const sendenBtn = form.querySelector('button[type=submit]');
const sendenText = sendenBtn.innerHTML;
let sperreBis = 0, sperreTimer;
function sperren(sekunden) {
  sperreBis = Date.now() + sekunden * 1000;
  clearInterval(sperreTimer);
  const tick = () => {
    const rest = Math.ceil((sperreBis - Date.now()) / 1000);
    if (rest <= 0) {
      clearInterval(sperreTimer);
      sendenBtn.disabled = false;
      sendenBtn.innerHTML = sendenText;
      sendenBtn.removeAttribute('aria-label');
      return;
    }
    sendenBtn.disabled = true;
    sendenBtn.innerHTML = `<span class="chat-warte">${rest} s</span>`;
    sendenBtn.setAttribute('aria-label', `Noch ${rest} Sekunden bis zur nächsten Nachricht`);
  };
  tick();
  sperreTimer = setInterval(tick, 250);
}
function hoeheAnpassen() {
  feld.style.height = 'auto';
  feld.style.height = Math.min(feld.scrollHeight, 160) + 'px';
  zaehler.textContent = `${feld.value.length}/500`;
}
feld.addEventListener('input', hoeheAnpassen);

// ---------- Smileys ----------
const SMILEYS = [
  ['Herzen', '❤️ 🧡 💛 💚 💙 💜 🤍 🖤 💕 💖 💗 💓 💞 💘 💝 ❣️ 💌 🫶 😍 🥰 😘'],
  ['Gesichter', '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 😉 😌 😋 😜 🤪 😎 🤩 🥳 🤗 🤭 😏 😮 😲 🥹 🥺 😢 😭 😤 😱 😴 🤔 🙄 😬 😳'],
  ['Musik & Party', '🎶 🎵 🎤 🎧 🎸 🎹 🥁 💃 🕺 🎉 🎊 🥂 🍾 🎆 🎇 ✨ 🌟 ⭐ 💫 🔥 🌈 🎁 🎄 ❄️ ☃️'],
  ['Gesten', '👏 🙌 👍 👌 ✌️ 🤞 🫰 🙏 💪 👋 🤝 ✋ 👀 💯 ✅'],
  ['Natur & mehr', '🌹 🌸 🌺 🌻 🌷 💐 🦋 🌙 ☀️ 🌊 🏟️ 🎟️ 📸 💍 👑 🍀 🇩🇪 🇦🇹 🇨🇭 🇳🇱'],
];
const smileyKnopf = document.getElementById('smiley');
const smileyBox = document.getElementById('smileys');
let zuletzt = [];
try { zuletzt = JSON.parse(localStorage.getItem('chat-smileys') || '[]').slice(0, 12); } catch {}
function smileysZeigen() {
  const gruppen = (zuletzt.length ? [['Zuletzt benutzt', zuletzt.join(' ')]] : []).concat(SMILEYS);
  smileyBox.innerHTML = gruppen.map(([t, l]) => `<p class="chat-smileys-titel">${t}</p>
    <div class="chat-smileys-reihe">${l.split(' ').map(e => `<button type="button" data-smiley="${e}" aria-label="${e} einfügen">${e}</button>`).join('')}</div>`).join('');
}
function smileysAuf(auf) {
  smileyBox.hidden = !auf;
  smileyKnopf.setAttribute('aria-expanded', String(auf));
  if (auf) { smileysZeigen(); smileyBox.scrollTop = 0; if (!matchMedia('(pointer: coarse)').matches) smileyBox.querySelector('button')?.focus({ preventScroll: true }); }
}
smileyKnopf.addEventListener('click', () => smileysAuf(smileyBox.hidden));
smileyBox.addEventListener('click', e => {
  const b = e.target.closest('[data-smiley]'); if (!b) return;
  const s = b.dataset.smiley;
  if (feld.value.length + s.length > 500) return;
  const a = feld.selectionStart ?? feld.value.length, z = feld.selectionEnd ?? a;
  feld.value = feld.value.slice(0, a) + s + feld.value.slice(z);
  feld.selectionStart = feld.selectionEnd = a + s.length;
  zuletzt = [s, ...zuletzt.filter(x => x !== s)].slice(0, 12);
  try { localStorage.setItem('chat-smileys', JSON.stringify(zuletzt)); } catch {}
  hoeheAnpassen();
  if (!matchMedia('(pointer: coarse)').matches) feld.focus();   // am Handy bleibt die Tastatur zu
});
document.addEventListener('click', e => { if (!smileyBox.hidden && !e.target.closest('#smileys, #smiley')) smileysAuf(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !smileyBox.hidden) { smileysAuf(false); smileyKnopf.focus(); } });
// Stile für Erwähnungen direkt mitliefern – so passen sie immer zur Skript-Version, auch wenn der Browser noch ein altes style.css im Zwischenspeicher hat
if (!document.getElementById('chat-erwaehnung-stil')) {
  const st = document.createElement('style'); st.id = 'chat-erwaehnung-stil';
  st.textContent = `/* =========================================================
   Fan-Chat: @Erwähnungen & „Neue Nachrichten“
   ========================================================= */
.chat-erwaehnung { display: inline-block; padding: 0 .4em; border-radius: 999px; font-weight: 700; color: #f3dc8c;
  background: rgba(243,220,140,.14); border: 1px solid rgba(243,220,140,.35); line-height: 1.45; }
.chat-erwaehnung.ich { color: #3a0509; background: linear-gradient(135deg, #f6e7bd, #d4af37); border-color: transparent; box-shadow: 0 0 12px rgba(243,220,140,.35); }
.chat-nachricht.erwaehnt .chat-blase { border-color: rgba(243,220,140,.75); box-shadow: 0 0 0 1px rgba(243,220,140,.35), 0 0 24px rgba(243,220,140,.18); }
.chat-erwaehnt-label { display: inline-block; margin: .35rem 0 -.1rem; font-size: .72rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #f3dc8c; }
.chat-nachricht.blink .chat-blase { animation: chatBlink 1.6s ease 2; }
@keyframes chatBlink { 50% { box-shadow: 0 0 0 3px rgba(243,220,140,.8), 0 0 36px rgba(243,220,140,.45); } }
.chat-ungelesen { display: flex; align-items: center; gap: .8rem; margin: .4rem 0; color: #f3dc8c; font-size: .78rem; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
.chat-ungelesen::before, .chat-ungelesen::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(243,220,140,.7), transparent); }
.chat-mention-hinweis { font: inherit; font-weight: 700; cursor: pointer; padding: .6rem 1rem; border-radius: 999px; border: 1px solid rgba(243,220,140,.7);
  background: linear-gradient(135deg, rgba(243,220,140,.22), rgba(243,220,140,.06)); color: #f3dc8c; margin: .4rem 0; }
.chat-vorschlaege { position: absolute; left: 3.6rem; bottom: calc(100% + .4rem); z-index: 20; min-width: 220px; max-width: min(340px, 80vw); padding: .4rem; border-radius: 14px;
  background: #2a0409; border: 1px solid rgba(243,220,140,.45); box-shadow: 0 16px 40px rgba(0,0,0,.5); display: grid; gap: .15rem; }
.chat-vorschlaege-titel { margin: .1rem .5rem .3rem; font-size: .7rem; letter-spacing: .16em; text-transform: uppercase; opacity: .7; }
.chat-vorschlaege button { display: flex; align-items: center; gap: .6rem; width: 100%; text-align: left; font: inherit; color: inherit; background: none; border: 0; border-radius: 10px; padding: .5rem .6rem; cursor: pointer; }
.chat-vorschlaege button.aktiv, .chat-vorschlaege button:hover { background: rgba(243,220,140,.15); color: #f3dc8c; }
.chat-vs-avatar { width: 1.8rem; height: 1.8rem; border-radius: 50%; display: grid; place-items: center; background: #fff; color: #8e0f1b; font-weight: 800; font-size: .85rem; flex: none; }
.chat-toast.chat-toast-erwaehnt { border-color: rgba(243,220,140,.8); box-shadow: 0 0 0 1px rgba(243,220,140,.4), 0 18px 40px rgba(0,0,0,.45); }
@media (max-width: 600px) { .chat-vorschlaege { left: .5rem; right: .5rem; max-width: none; } }
.chat-mention-ort { display: flex; justify-content: center; padding: .6rem 1rem 0; }
.chat-mention-ort .chat-mention-hinweis { margin: 0; }
#neu.chat-neu { left: 50% !important; right: auto !important; width: max-content !important; max-width: calc(100% - 2rem); white-space: nowrap; box-shadow: 0 8px 24px rgba(0,0,0,.4); }
#neu.chat-neu { font-size: .66rem !important; letter-spacing: .1em !important; padding: .42rem .95rem !important; min-height: 0 !important; line-height: 1.3 !important; }
`;
  document.head.append(st);
}

// ---------- @Erwähnen: Vorschläge beim Tippen ----------
const vorschlag = document.createElement('div');
vorschlag.className = 'chat-vorschlaege'; vorschlag.id = 'chat-vorschlaege';
vorschlag.setAttribute('role', 'listbox'); vorschlag.setAttribute('aria-label', 'Mitglied erwähnen'); vorschlag.hidden = true;
form.style.position ||= 'relative';
form.append(vorschlag);
feld.setAttribute('aria-controls', 'chat-vorschlaege');
let treffer = [], aktiv = 0, anfang = -1;
function vorschlagZu() { vorschlag.hidden = true; treffer = []; feld.removeAttribute('aria-activedescendant'); }
function vorschlagZeigen() {
  const vor = feld.value.slice(0, feld.selectionStart);
  const m = vor.match(/(^|[\s(„"])@([^\s@]{0,30})$/u);
  if (!m) return vorschlagZu();
  const q = m[2].toLowerCase();
  anfang = vor.length - m[2].length - 1;
  const alle = [...NAMEN.values()].filter(n => n.toLowerCase() !== ICH.toLowerCase());
  treffer = [...alle.filter(n => n.toLowerCase().startsWith(q)), ...alle.filter(n => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q))].slice(0, 6);
  if (!treffer.length) return vorschlagZu();
  aktiv = Math.min(aktiv, treffer.length - 1);
  vorschlag.innerHTML = `<p class="chat-vorschlaege-titel">Erwähnen</p>` + treffer.map((n, i) =>
    `<button type="button" role="option" id="vs-${i}" class="${i === aktiv ? 'aktiv' : ''}" aria-selected="${i === aktiv}" data-name="${esc(n)}"><span class="chat-vs-avatar" aria-hidden="true">${esc(n.slice(0, 1).toUpperCase())}</span>@${esc(n)}</button>`).join('');
  vorschlag.hidden = false;
  feld.setAttribute('aria-activedescendant', 'vs-' + aktiv);
}
function vorschlagNehmen(name) {
  const ende = feld.selectionStart;
  feld.value = feld.value.slice(0, anfang) + '@' + name + ' ' + feld.value.slice(ende);
  const pos = anfang + name.length + 2;
  feld.setSelectionRange(pos, pos);
  vorschlagZu(); feld.focus(); feld.dispatchEvent(new Event('input'));
}
feld.addEventListener('input', () => { aktiv = 0; vorschlagZeigen(); });
feld.addEventListener('click', vorschlagZeigen);
feld.addEventListener('blur', () => setTimeout(vorschlagZu, 150));
vorschlag.addEventListener('mousedown', e => e.preventDefault());   // Fokus im Textfeld lassen
vorschlag.addEventListener('click', e => { const b = e.target.closest('[data-name]'); if (b) vorschlagNehmen(b.dataset.name); });
feld.addEventListener('keydown', e => {
  if (vorschlag.hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); aktiv = (aktiv + (e.key === 'ArrowDown' ? 1 : -1) + treffer.length) % treffer.length; vorschlagZeigen(); }
  else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); vorschlagNehmen(treffer[aktiv]); }
  else if (e.key === 'Escape') { e.stopImmediatePropagation(); vorschlagZu(); }
});

// Enter schickt NICHT ab (nur neue Zeile) – abgeschickt wird bewusst mit dem Knopf „Absenden“
form.addEventListener('submit', async e => {
  e.preventDefault();
  smileysAuf(false);
  const text = feld.value.trim();
  if (!text || Date.now() < sperreBis) return;
  sendenBtn.disabled = true;
  meldung.innerHTML = '';
  const { data, error } = await supabase.from('chat_nachrichten').insert({ text }).select(AUSWAHL).single();
  sendenBtn.disabled = false;
  if (error) {
    const rest = String(error.message || '').match(/warte noch (\d+) Sekunden/i);
    if (rest) sperren(+rest[1]);
    meldung.innerHTML = msgHtml(deFehler(error), 'warn');
    return;
  }
  sperren(WARTEZEIT);
  feld.value = '';
  hoeheAnpassen();
  if (data) anhaengen(data);
  feld.focus();
  window.dispatchEvent(new Event('fanwelt:aktion'));   // Sammelalbum: neue Karte?
});

// ---------- Reagieren ----------
const reaktWahl = document.createElement('div');
reaktWahl.className = 'chat-reakt-wahl'; reaktWahl.hidden = true; reaktWahl.setAttribute('role', 'menu');
reaktWahl.innerHTML = REAKTIONEN.map(e => `<button type="button" role="menuitem" data-wahl="${e}" aria-label="Mit ${e} reagieren">${e}</button>`).join('');
document.body.append(reaktWahl);
let wahlFuer = null;
function wahlZu() { reaktWahl.hidden = true; wahlFuer = null; }
verlauf.addEventListener('click', e => {
  const chip = e.target.closest('[data-reakt-emoji]');
  if (chip) { reaktUmschalten(chip.dataset.reaktId, chip.dataset.reaktEmoji); return; }
  const neu = e.target.closest('[data-reakt-neu]');
  if (!neu) return;
  if (wahlFuer === neu.dataset.reaktNeu && !reaktWahl.hidden) { wahlZu(); return; }
  wahlFuer = neu.dataset.reaktNeu;
  reaktWahl.hidden = false;
  const r = neu.getBoundingClientRect(), w = reaktWahl.offsetWidth, h = reaktWahl.offsetHeight;
  const links = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
  const oben = r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8;
  reaktWahl.style.left = links + 'px'; reaktWahl.style.top = oben + 'px';
  reaktWahl.querySelector('button').focus({ preventScroll: true });
});
reaktWahl.addEventListener('click', e => {
  const b = e.target.closest('[data-wahl]');
  if (!b || !wahlFuer) return;
  const liste = reakt.get(String(wahlFuer)) || [];
  if (!liste.some(r => r.user_id === user.id && r.emoji === b.dataset.wahl)) reaktUmschalten(wahlFuer, b.dataset.wahl);
  wahlZu();
});
document.addEventListener('click', e => { if (!reaktWahl.hidden && !e.target.closest('.chat-reakt-wahl, [data-reakt-neu]')) wahlZu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !reaktWahl.hidden) wahlZu(); });
verlauf.addEventListener('scroll', () => { if (!reaktWahl.hidden) wahlZu(); }, { passive: true });
window.addEventListener('scroll', () => { if (!reaktWahl.hidden) wahlZu(); }, { passive: true });

// ---------- Löschen & Springen ----------
// 🎉 Gratulieren: Glückwunsch mit @Name vorbereiten
verlauf.addEventListener('click', e => {
  const name = e.target.closest('[data-gratulieren]')?.dataset.gratulieren;
  if (!name) return;
  feld.value = `@${name} Alles Liebe zum Geburtstag! 🎂🥳 ` + feld.value.replace(/^@\S.*?Geburtstag! 🎂🥳 /, '');
  feld.dispatchEvent(new Event('input', { bubbles: true }));
  feld.focus();
  feld.setSelectionRange(feld.value.length, feld.value.length);
});
verlauf.addEventListener('click', async e => {
  const id = e.target.closest('[data-del]')?.dataset.del;
  if (!id || !confirm('Diese Nachricht löschen?')) return;
  const { error } = await supabase.from('chat_nachrichten').delete().eq('id', id);
  if (error) meldung.innerHTML = msgHtml(deFehler(error), 'error');
  else verlauf.querySelector(`[data-id="${id}"]`)?.remove();
});
// ---------- Melden ----------
const dlg = document.getElementById('melden-dialog');
const dlgForm = dlg.querySelector('form');
const dlgMsg = dlg.querySelector('.msg');
let meldeId = null;
verlauf.addEventListener('click', e => {
  const b = e.target.closest('[data-melden]');
  if (!b || b.disabled) return;
  meldeId = b.dataset.melden;
  const art = b.closest('.chat-nachricht');
  dlg.querySelector('.melden-zitat').innerHTML = `<strong>${esc(art.querySelector('header strong').textContent)}:</strong> ${art.querySelector('p').innerHTML}`;
  dlgForm.reset();
  dlgMsg.innerHTML = '';
  dlg.showModal();
});
dlg.querySelector('[data-schliessen]').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
dlgForm.addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(dlgForm);
  const btn = dlgForm.querySelector('button[type=submit]');
  btn.disabled = true;
  const { error } = await supabase.from('chat_meldungen').insert({
    nachricht_id: Number(meldeId), grund: fd.get('grund'), anmerkung: (fd.get('anmerkung') || '').trim() || null,
  });
  btn.disabled = false;
  if (error && !/chat_meldung_einmal/.test(error.message || '')) { dlgMsg.innerHTML = msgHtml(deFehler(error), 'warn'); return; }
  gemeldet.add(meldeId);
  const knopf = verlauf.querySelector(`[data-melden="${meldeId}"]`);
  if (knopf) { knopf.classList.add('gemeldet'); knopf.disabled = true; knopf.title = 'Bereits gemeldet – danke!'; knopf.setAttribute('aria-label', 'Bereits gemeldet'); }
  dlg.close();
  meldung.innerHTML = msgHtml('Danke für deine Meldung! Das Team schaut sich die Nachricht so schnell wie möglich an.', 'success');
  setTimeout(() => { meldung.innerHTML = ''; }, 6000);
});

verlauf.addEventListener('scroll', () => { neuBtn.hidden = untenNah(); if (untenNah()) neuBtn.textContent = '↓ Zu den neuesten Nachrichten'; });
neuBtn.addEventListener('click', () => { nachUnten(true); neuBtn.hidden = true; });

// ---------- Benachrichtigungen an/aus ----------
const glocke = document.getElementById('glocke');
function glockeZeigen() {
  const an = hinweiseAn();
  glocke.setAttribute('aria-pressed', an);
  glocke.querySelector('span').textContent = an ? 'Benachrichtigungen an' : 'Benachrichtigungen aus';
  const blockiert = an && 'Notification' in window && Notification.permission === 'denied';
  document.getElementById('glocke-info').textContent = blockiert
    ? 'Dein Browser blockiert Meldungen dieser Seite. Hinweise im Menü bekommst du trotzdem.' : '';
}
glocke.addEventListener('click', async () => {
  await hinweiseSetzen(!hinweiseAn());
  glockeZeigen();
});
glockeZeigen();

if (configured) { await laden(); liveVerbinden(); }

// Klick auf Name oder Bildchen → Profil des Mitglieds
document.addEventListener('click', e => {
  const k = e.target.closest('[data-profil]');
  if (k) zeigeMitglied(k.dataset.profil);
});
