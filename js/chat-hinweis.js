/**
 * Benachrichtigungen für den Fan-Chat (nur für angemeldete Mitglieder).
 *  - Zähler „ungelesene Nachrichten“ am Menüpunkt „Fan-Chat“ auf jeder Seite
 *  - kleine Einblendung unten rechts, wenn jemand schreibt
 *  - Browser-Benachrichtigung, wenn der Tab im Hintergrund ist (falls erlaubt)
 * Gespeichert wird nur lokal im Browser (localStorage), nichts auf dem Server.
 */
import { supabase, esc } from './app.js';

const KEY_GELESEN = 'fanwelt-chat-gelesen';
const KEY_AN = 'fanwelt-chat-hinweise';
const TITEL = document.title;
let ungelesen = 0;
let ich = null;
let aufChat = false;
let meinName = null;   // für @Erwähnungen
const erwaehntMich = text => !!meinName && new RegExp('(^|[\\s(„"])@' + meinName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_])', 'iu').test(text || '');

const lies = k => { try { return localStorage.getItem(k); } catch { return null; } };
const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

export const hinweiseAn = () => lies(KEY_AN) !== 'aus';
export const browserErlaubt = () => 'Notification' in window && Notification.permission === 'granted';

/** Schaltet die Benachrichtigungen an oder aus. Gibt zurück, ob Browser-Hinweise erlaubt sind. */
export async function hinweiseSetzen(an) {
  schreib(KEY_AN, an ? 'an' : 'aus');
  if (an && 'Notification' in window && Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch {}
  }
  return browserErlaubt();
}

function zaehlerZeigen() {
  const ziele = [...document.querySelectorAll('.nav-schnell a[href="chat.html"], .menue-panel a[href="chat.html"] .menue-name')];
  const knopf = document.querySelector('.menue-knopf');   // auf dem Handy: Zahl am Menü-Knopf
  if (knopf) ziele.push(knopf);
  ziele.forEach(a => {
    let b = a.querySelector(':scope > .nav-badge.chat-zahl');
    if (!ungelesen) { b?.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'nav-badge chat-zahl' + (a === knopf ? ' menue-punkt nur-mobil' : ''); a.append(b); }
    b.textContent = ungelesen > 99 ? '99+' : ungelesen;
    b.setAttribute('aria-label', `${ungelesen} ungelesene Nachrichten im Fan-Chat`);
  });
  document.title = ungelesen ? `(${ungelesen}) ${TITEL}` : TITEL;
}

function alsGelesen() {
  ungelesen = 0;
  schreib(KEY_GELESEN, new Date().toISOString());
  zaehlerZeigen();
}

function einblenden(name, text, erwaehnt = false) {
  document.querySelector('.chat-toast')?.remove();
  const t = document.createElement('a');
  t.className = 'chat-toast' + (erwaehnt ? ' chat-toast-erwaehnt' : '');
  t.href = 'chat.html';
  t.setAttribute('role', 'status');
  t.innerHTML = `<span class="chat-toast-icon" aria-hidden="true">${erwaehnt ? '📣' : '💬'}</span>
    <span><strong>${esc(name)}</strong> ${erwaehnt ? 'hat dich im Fan-Chat erwähnt 📣' : 'hat im Fan-Chat geschrieben'}<br><span class="meta">${esc(text.length > 80 ? text.slice(0, 80) + ' …' : text)}</span></span>`;
  document.body.append(t);
  setTimeout(() => t.classList.add('weg'), erwaehnt ? 12000 : 7000);
  setTimeout(() => t.remove(), erwaehnt ? 12600 : 7600);
}

function browserHinweis(name, text, erwaehnt = false) {
  if (!browserErlaubt()) return;
  try {
    const n = new Notification(erwaehnt ? `📣 ${name} hat dich im Fan-Chat erwähnt` : `${name} im Fan-Chat`, {
      body: text.length > 120 ? text.slice(0, 120) + ' …' : text,
      tag: erwaehnt ? 'fan-chat-erwaehnt' : 'fan-chat',   // mehrere Tabs/Nachrichten → nur eine Meldung
      renotify: true,
      icon: 'img/intro-cover.webp.webp',
    });
    n.onclick = () => { window.focus(); if (!aufChat) location.href = 'chat.html'; n.close(); };
  } catch { /* z. B. Handy-Browser ohne Unterstützung – Zähler & Einblendung reichen dann */ }
}

function newsEinblenden(id, titel) {
  document.querySelector('.chat-toast')?.remove();
  const t = document.createElement('a');
  t.className = 'chat-toast chat-toast-news';
  t.href = `news.html?id=${encodeURIComponent(id)}`;
  t.setAttribute('role', 'status');
  t.innerHTML = `<span class="chat-toast-icon" aria-hidden="true">📰</span>
    <span><strong>Neue News in der Fanwelt</strong><br><span class="meta">${esc(titel.length > 80 ? titel.slice(0, 80) + ' …' : titel)}</span></span>`;
  document.body.append(t);
  setTimeout(() => t.classList.add('weg'), 9000);
  setTimeout(() => t.remove(), 9600);
}

function newsBrowserHinweis(id, titel) {
  if (!browserErlaubt()) return;
  try {
    const n = new Notification('Neue News in der Fanwelt 📰', { body: titel, tag: 'fanwelt-news', icon: 'img/intro-cover.webp.webp' });
    n.onclick = () => { window.focus(); location.href = `news.html?id=${encodeURIComponent(id)}`; n.close(); };
  } catch {}
}

async function neueNachricht(neu) {
  if (!neu) return;
  if (neu.news_id) {               // News-Hinweis: für alle, auch im Chat selbst
    const titel = (neu.text || '').replace(/^📰 Neue News: /, '');
    if (aufChat && !document.hidden) return;
    ungelesen++;
    zaehlerZeigen();
    if (!hinweiseAn()) return;
    if (document.hidden) newsBrowserHinweis(neu.news_id, titel);
    else newsEinblenden(neu.news_id, titel);
    return;
  }
  if (neu.termin_key) {             // 📺/🎤 Termin-Erinnerung: für alle
    if (aufChat && !document.hidden) return;
    ungelesen++;
    zaehlerZeigen();
    if (!hinweiseAn()) return;
    const tv = String(neu.termin_key).startsWith('tv:');
    const zeile = String(neu.text || '').replace(/^(📺|🎤) Heute (im TV|live): /, '');
    const kopf = tv ? '📺 Heute im TV' : '🎤 Heute live';
    if (document.hidden) {
      if (browserErlaubt()) try {
        const b = new Notification(kopf, { body: zeile, tag: 'fanwelt-termin-' + neu.termin_key, icon: 'img/intro-cover.webp.webp' });
        b.onclick = () => { window.focus(); location.href = 'konzerte.html'; b.close(); };
      } catch {}
    } else {
      document.querySelector('.chat-toast')?.remove();
      const t = document.createElement('a');
      t.className = 'chat-toast chat-toast-news';
      t.href = 'konzerte.html';
      t.setAttribute('role', 'status');
      t.innerHTML = `<span class="chat-toast-icon" aria-hidden="true">${tv ? '📺' : '🎤'}</span>
        <span><strong>${kopf.slice(2).trim()}</strong><br><span class="meta">${esc(zeile.length > 90 ? zeile.slice(0, 90) + ' …' : zeile)}</span></span>`;
      document.body.append(t);
      setTimeout(() => t.classList.add('weg'), 10000);
      setTimeout(() => t.remove(), 10600);
    }
    return;
  }
  if (neu.geburtstag_von) {         // 🎂 Geburtstags-Gratulation: für alle
    if (aufChat && !document.hidden) return;
    ungelesen++;
    zaehlerZeigen();
    if (!hinweiseAn()) return;
    const name = (String(neu.text || '').match(/^🎂 Heute hat (.+?) Geburtstag!/) || [])[1] || 'Jemand';
    const fuerMich = neu.geburtstag_von === ich;
    if (document.hidden) {
      if (browserErlaubt()) try {
        const b = new Notification(fuerMich ? '🎂 Alles Liebe zum Geburtstag!' : `🎂 ${name} hat heute Geburtstag!`, { body: fuerMich ? 'Die ganze Fanwelt feiert mit dir 🥳' : 'Gratuliere im Fan-Chat 🥳', tag: 'fanwelt-geburtstag', icon: 'img/intro-cover.webp.webp' });
        b.onclick = () => { window.focus(); location.href = 'chat.html'; b.close(); };
      } catch {}
    } else {
      document.querySelector('.chat-toast')?.remove();
      const t = document.createElement('a');
      t.className = 'chat-toast chat-toast-news';
      t.href = 'chat.html';
      t.setAttribute('role', 'status');
      t.innerHTML = `<span class="chat-toast-icon" aria-hidden="true">🎂</span>
        <span><strong>${fuerMich ? 'Alles Liebe zum Geburtstag!' : esc(name) + ' hat heute Geburtstag!'}</strong><br><span class="meta">${fuerMich ? 'Die ganze Fanwelt feiert mit dir 🥳' : 'Gratuliere im Fan-Chat 🥳'}</span></span>`;
      document.body.append(t);
      setTimeout(() => t.classList.add('weg'), 10000);
      setTimeout(() => t.remove(), 10600);
    }
    return;
  }
  if (neu.user_id === ich) return;
  if (aufChat && !document.hidden) { alsGelesen(); return; }
  ungelesen++;
  zaehlerZeigen();
  if (!hinweiseAn()) return;
  const { data } = await supabase.from('profiles').select('username').eq('id', neu.user_id).maybeSingle();
  const name = data?.username || 'Ein Fan';
  const mich = erwaehntMich(neu.text);
  if (document.hidden) browserHinweis(name, neu.text || '', mich);
  else if (!aufChat) einblenden(name, neu.text || '', mich);
}

export async function starten(user, seite) {
  ich = user.id;
  aufChat = seite === 'chat.html';
  supabase.from('profiles').select('username').eq('id', ich).maybeSingle().then(({ data }) => { meinName = data?.username || null; }, () => {});

  // Beim allerersten Mal: ab jetzt zählen (keine alte Flut)
  let seit = lies(KEY_GELESEN);
  if (!seit) { seit = new Date().toISOString(); schreib(KEY_GELESEN, seit); }

  if (aufChat) {
    alsGelesen();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) alsGelesen(); });
  } else {
    const { count } = await supabase.from('chat_nachrichten')
      .select('id', { count: 'exact', head: true })
      .gt('created_at', seit).neq('user_id', ich);
    ungelesen = count || 0;
    zaehlerZeigen();
  }

  supabase.channel('chat-hinweis')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_nachrichten' }, ({ new: neu }) => neueNachricht(neu))
    .subscribe();
}
