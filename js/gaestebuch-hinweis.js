/**
 * Hinweise fürs Gästebuch (nur für angemeldete Mitglieder):
 *  - Zahl neuer Einträge am Menüpunkt „Gästebuch“ (und als Punkt am Menü-Knopf auf dem Handy)
 *  - einmalige kleine Einblendung pro neuem Eintrag
 * Gespeichert wird nur lokal im Browser (localStorage), wie beim Fan-Chat.
 */
import { supabase, esc } from './app.js';
import { hinweiseAn } from './chat-hinweis.js';

const KEY_GELESEN = 'fanwelt-gb-gelesen';
const KEY_GEZEIGT = 'fanwelt-gb-hinweis-id';
const lies = k => { try { return localStorage.getItem(k); } catch { return null; } };
const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let neu = 0, ich = null, aufGb = false;

function stil() {
  if (document.getElementById('gb-hinweis-stil')) return;
  const s = document.createElement('style');
  s.id = 'gb-hinweis-stil';
  s.textContent = `.menue-knopf:has(.chat-zahl) .gb-zahl,.menue-knopf:has(.menue-punkt:not(.gb-zahl)) .gb-zahl{display:none!important}
.chat-toast-gb .chat-toast-icon{background:#b8892c}`;
  document.head.append(s);
}

function zaehlerZeigen() {
  const ziele = [...document.querySelectorAll('.menue-panel a[href="gaestebuch.html"] .menue-name')];
  const knopf = document.querySelector('.menue-knopf');
  if (knopf) ziele.push(knopf);
  ziele.forEach(a => {
    let b = a.querySelector(':scope > .gb-zahl');
    if (!neu) { b?.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'nav-badge gb-zahl' + (a === knopf ? ' menue-punkt nur-mobil' : ''); a.append(b); }
    b.textContent = neu > 99 ? '99+' : neu;
    b.setAttribute('aria-label', `${neu} neue Gästebucheinträge`);
    b.title = 'Neue Einträge im Gästebuch';
  });
}

function einblenden(id, name, text) {
  if (Number(lies(KEY_GEZEIGT) || 0) >= id) return;   // jeden Eintrag nur einmal melden
  schreib(KEY_GEZEIGT, String(id));
  if (!hinweiseAn()) return;
  document.querySelector('.chat-toast')?.remove();
  const t = document.createElement('a');
  t.className = 'chat-toast chat-toast-gb';
  t.href = 'gaestebuch.html';
  t.setAttribute('role', 'status');
  t.innerHTML = `<span class="chat-toast-icon" aria-hidden="true">📖</span>
    <span><strong>${esc(name)}</strong> hat ins Gästebuch geschrieben<br><span class="meta">${esc(text.length > 80 ? text.slice(0, 80) + ' …' : text)}</span></span>`;
  document.body.append(t);
  setTimeout(() => t.classList.add('weg'), 8000);
  setTimeout(() => t.remove(), 8600);
}

export async function starten(user, seite) {
  ich = user.id;
  aufGb = seite === 'gaestebuch.html';
  stil();
  let seit = lies(KEY_GELESEN);
  if (aufGb || !seit) {               // im Gästebuch = alles gelesen; beim allerersten Mal ab jetzt zählen
    schreib(KEY_GELESEN, new Date().toISOString());
    if (aufGb) {
      const { data } = await supabase.from('gaestebuch').select('id').order('id', { ascending: false }).limit(1);
      if (data?.[0]) schreib(KEY_GEZEIGT, String(Math.max(data[0].id, Number(lies(KEY_GEZEIGT) || 0))));
    }
  } else {
    const { data, count } = await supabase.from('gaestebuch')
      .select('id,nachricht,profiles(username)', { count: 'exact' })
      .eq('sichtbar', true).gt('created_at', seit).neq('user_id', ich)
      .order('id', { ascending: false }).limit(1);
    neu = count || 0;
    zaehlerZeigen();
    const g = data?.[0];
    if (g) setTimeout(() => { if (!document.querySelector('.chat-toast')) einblenden(g.id, g.profiles?.username || 'Ein Fan', g.nachricht || ''); }, 2500);
  }

  supabase.channel('gb-hinweis')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'gaestebuch' }, async ({ new: g }) => {
      if (!g || g.user_id === ich || g.sichtbar === false) return;
      if (aufGb) { schreib(KEY_GELESEN, new Date().toISOString()); schreib(KEY_GEZEIGT, String(g.id)); window.dispatchEvent(new Event('fanwelt:gaestebuch-neu')); return; }
      neu++;
      zaehlerZeigen();
      const { data } = await supabase.from('profiles').select('username').eq('id', g.user_id).maybeSingle();
      einblenden(g.id, data?.username || 'Ein Fan', g.nachricht || '');
    })
    .subscribe();
}
