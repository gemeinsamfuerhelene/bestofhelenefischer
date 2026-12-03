// Gemeinsame Funktionen für alle Seiten
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, SITE_NAME } from './config.js';

export const configured = SUPABASE_URL.startsWith('https://') && !SUPABASE_URL.includes('DEIN-PROJEKT');
export const supabase = createClient(
  configured ? SUPABASE_URL : 'https://example.supabase.co',
  configured ? SUPABASE_ANON_KEY : 'nicht-konfiguriert'
);

// ---------- kleine Helfer ----------
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function safeUrl(u) {
  if (!u) return '';
  try { const x = new URL(u, location.href); return ['http:', 'https:'].includes(x.protocol) ? x.href : ''; }
  catch { return ''; }
}
export function fmtDate(d, opts = { day: 'numeric', month: 'long', year: 'numeric' }) {
  if (!d) return '';
  return new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('de-DE', opts);
}
export const stars = n => n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '';
export function nl2p(text) {
  return esc(text).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
}
export const fanbildUrl = pfad => supabase.storage.from('fanbilder').getPublicUrl(pfad).data.publicUrl;
export const msgHtml = (text, type = 'info') => `<div class="notice ${type}">${esc(text)}</div>`;

// ---------- Anmeldung ----------
let userP, profileP;
export function getUser() {
  return userP ??= supabase.auth.getSession().then(({ data }) => data.session?.user ?? null).catch(() => null);
}
export function getProfile() {
  return profileP ??= getUser().then(async u => {
    if (!u) return null;
    const { data } = await supabase.from('profiles').select('*').eq('id', u.id).maybeSingle();
    return data;
  });
}

// ---------- Bilder ----------
export async function uploadImage(bucket, file, ordner) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error(`"${file.name}": Nur JPG, PNG oder WebP erlaubt.`);
  if (file.size > 5 * 1024 * 1024) throw new Error(`"${file.name}" ist größer als 5 MB.`);
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const pfad = `${ordner}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(pfad, file, { contentType: file.type });
  if (error) throw error;
  return pfad;
}
export async function deleteBerichtBilder(berichtId) {
  const { data } = await supabase.from('berichte_bilder').select('pfad').eq('bericht_id', berichtId);
  if (data?.length) await supabase.storage.from('fanbilder').remove(data.map(b => b.pfad));
}

// ---------- wiederverwendbare Bausteine ----------
export function newsCard(n) {
  const kurz = n.inhalt.length > 220 ? n.inhalt.slice(0, 220) + '…' : n.inhalt;
  const bild = safeUrl(n.bild_url);
  return `<article class="card news">
    ${bild ? `<img class="card-img" src="${esc(bild)}" alt="" loading="lazy">` : ''}
    <div class="card-body">
      <p class="meta">${fmtDate(n.created_at)}</p>
      <h3><a href="news.html?id=${n.id}">${esc(n.titel)}</a></h3>
      <p>${esc(kurz)}</p>
    </div></article>`;
}

export function konzertItem(k) {
  const d = new Date(k.datum + 'T12:00:00');
  const ticket = safeUrl(k.ticket_url);
  const vergangen = k.datum < new Date().toISOString().slice(0, 10);
  return `<article class="konzert">
    <div class="datum-badge">
      <span class="tag">${d.toLocaleDateString('de-DE', { day: '2-digit' })}</span>
      <span class="monat">${d.toLocaleDateString('de-DE', { month: 'short' })}</span>
      <span class="jahr">${d.getFullYear()}</span>
    </div>
    <div class="konzert-info">
      <h3>${esc(k.stadt)}${k.location ? ` · ${esc(k.location)}` : ''}</h3>
      <p class="meta">${[k.tour, k.land, k.uhrzeit && k.uhrzeit + ' Uhr'].filter(Boolean).map(esc).join(' · ')}</p>
      ${k.hinweis ? `<p>${esc(k.hinweis)}</p>` : ''}
    </div>
    <div class="konzert-actions">
      ${ticket && !vergangen ? `<a class="btn btn-small" href="${esc(ticket)}" target="_blank" rel="noopener">Tickets</a>` : ''}
      <a class="btn btn-small btn-ghost" href="erlebnisse.html?konzert=${k.id}">Fan-Erlebnisse</a>
    </div></article>`;
}

// ---------- Werbung ----------
export async function renderAds() {
  const slots = [...document.querySelectorAll('[data-ad-slot]')];
  if (!slots.length || !configured) return;
  const { data } = await supabase.from('werbung').select('id,titel,bild_url,ziel_url,platz').eq('aktiv', true);
  if (!data?.length) return;
  for (const slot of slots) {
    const pool = data.filter(a => a.platz === slot.dataset.adSlot);
    if (!pool.length) continue;
    const ad = pool[Math.floor(Math.random() * pool.length)];
    const href = safeUrl(ad.ziel_url), bild = safeUrl(ad.bild_url);
    if (!href) continue;
    slot.innerHTML = `<a class="ad" href="${esc(href)}" target="_blank" rel="sponsored noopener">
      <span class="ad-label">Anzeige</span>
      ${bild ? `<img src="${esc(bild)}" alt="${esc(ad.titel)}" loading="lazy">` : `<span class="ad-text">${esc(ad.titel)}</span>`}
    </a>`;
    slot.querySelector('a').addEventListener('click', () => { supabase.rpc('werbung_klick', { ad_id: ad.id }); });
  }
}

// ---------- Kopf- und Fußbereich ----------
const NAV = [
  ['index.html', 'Start'], ['news.html', 'News'], ['konzerte.html', 'Konzerte'],
  ['erlebnisse.html', 'Fan-Erlebnisse'], ['charts.html', 'Charts'],
  ['diskografie.html', 'Diskografie'], ['auszeichnungen.html', 'Gold & Platin'],
  ['gaestebuch.html', 'Gästebuch'],
];

export async function initLayout() {
  const page = location.pathname.split('/').pop() || 'index.html';
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="container header-inner">
      <a class="logo" href="index.html"><span class="logo-mark">✦</span>${esc(SITE_NAME)}</a>
      <button class="nav-toggle" aria-label="Menü öffnen" aria-expanded="false">☰</button>
      <nav class="main-nav">
        ${NAV.map(([h, l]) => `<a href="${h}"${h === page ? ' aria-current="page"' : ''}>${l}</a>`).join('')}
        <span class="nav-auth"></span>
      </nav>
    </div>`;
  document.body.prepend(header);
  const toggle = header.querySelector('.nav-toggle');
  toggle.onclick = () => toggle.setAttribute('aria-expanded', header.classList.toggle('open'));

  if (!configured) {
    const b = document.createElement('div');
    b.className = 'container';
    b.innerHTML = msgHtml('Supabase ist noch nicht verbunden: Trage Project URL und anon key in js/config.js ein (siehe README).', 'warn');
    header.after(b);
  }

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `<div class="container">
    <p><strong>Inoffizielle Fanseite.</strong> Diese Seite wird von Fans betrieben und steht in keiner Verbindung zu Helene Fischer, ihrem Management oder ihrer Plattenfirma.</p>
    <p><a href="impressum.html">Impressum</a> · <a href="datenschutz.html">Datenschutz</a></p>
  </div>`;
  document.body.append(footer);

  const auth = header.querySelector('.nav-auth');
  const [user, profile] = await Promise.all([getUser(), getProfile()]);
  if (user) {
    auth.innerHTML = `${profile?.is_admin ? '<a href="admin.html">Admin</a>' : ''}
      <a href="profil.html">${esc(profile?.username || 'Mein Profil')}</a>
      <a href="#" class="logout">Abmelden</a>`;
    auth.querySelector('.logout').onclick = async e => {
      e.preventDefault();
      await supabase.auth.signOut();
      location.href = 'index.html';
    };
  } else {
    auth.innerHTML = `<a class="btn btn-small" href="login.html">Anmelden</a>`;
  }
  renderAds();
}
