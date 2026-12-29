// 🎨 Avatar-Designer (öffnet sich aus dem Konto oben rechts)
import { supabase, esc, deFehler } from './app.js';
import { SYMBOLE, FARBEN, SYMBOLFARBEN, avatarInnen, avatarAttr } from './avatar.js';
import { RAHMEN } from './pass-rahmen.js';

export function oeffnen(profile, rahmen, gespeichert) {
  if (document.querySelector('.avd')) return;
  let symbol = profile?.avatar_symbol || '', farbe = profile?.avatar_farbe || 'rot', sfarbe = profile?.avatar_symbolfarbe || '';
  const name = profile?.username || 'Fan';
  const el = document.createElement('div');
  el.className = 'avd'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'avd-titel');
  const vorschau = () => `<span class="avd-gross" ${avatarAttr({ avatar_farbe: farbe, avatar_symbolfarbe: sfarbe, pass_rahmen: rahmen })}>${avatarInnen(name, symbol)}</span>`;
  const male = () => {
    el.querySelector('.avd-vorschau').innerHTML = vorschau() + `<p class="meta">So sehen dich die anderen im Fan-Chat und in der Mitgliederliste${rahmen ? ` – mit deinem Rahmen „${esc(RAHMEN[rahmen]?.name || '')}“` : ''}.</p>`;
    el.querySelectorAll('[data-sym]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sym === symbol)));
    el.querySelectorAll('[data-farbe]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.farbe === farbe)));
    el.querySelectorAll('[data-sfarbe]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sfarbe === sfarbe)));
  };
  el.innerHTML = `<div class="avd-box">
      <button class="avd-zu" type="button" aria-label="Schließen">×</button>
      <p class="eyebrow">Dein Profilbild</p>
      <h2 id="avd-titel">Gestalte deinen Avatar</h2>
      <div class="avd-vorschau"></div>
      <h3>Buchstabe oder Symbol</h3>
      <div class="avd-raster" role="group" aria-label="Symbol">
        <button type="button" data-sym="" title="Anfangsbuchstabe"><span class="avd-mini">${esc(name.slice(0, 1).toUpperCase())}</span></button>
        ${Object.entries(SYMBOLE).map(([k, [t, svg]]) => `<button type="button" data-sym="${k}" title="${esc(t)}" aria-label="${esc(t)}"><span class="avd-mini">${svg}</span></button>`).join('')}
      </div>
      <h3>Hintergrund</h3>
      <div class="avd-farben" role="group" aria-label="Farbe">
        ${Object.entries(FARBEN).map(([k, [t, bg, fg]]) => `<button type="button" data-farbe="${k}" title="${esc(t)}" aria-label="${esc(t)}" style="background:${bg};color:${fg}">${esc(t)}</button>`).join('')}
      </div>
      <h3>Farbe von Symbol bzw. Buchstabe</h3>
      <div class="avd-farben avd-sfarben" role="group" aria-label="Farbe des Symbols">
        <button type="button" data-sfarbe="" title="Passend zum Hintergrund">Automatisch</button>
        ${Object.entries(SYMBOLFARBEN).map(([k, [t, c]]) => `<button type="button" data-sfarbe="${k}" title="${esc(t)}" aria-label="${esc(t)}"><span class="avd-punkt" style="background:${c}"></span>${esc(t)}</button>`).join('')}
      </div>
      <p class="meta">${rahmen ? 'Deinen Rahmen kannst du im Fanwelt-Pass wechseln.' : '✨ Rahmen für dein Profilbild bekommst du im Fanwelt-Pass (ab Level 5).'}</p>
      <div class="avd-knoepfe"><button class="btn" type="button" data-speichern>Speichern</button><button class="btn btn-ghost" type="button" data-abbrechen>Abbrechen</button></div>
      <p class="meta" data-msg aria-live="polite"></p>
    </div>
    <style>
.avd{position:fixed;inset:0;z-index:240;display:grid;place-items:center;padding:1rem;background:rgba(2,6,18,.75);backdrop-filter:blur(4px)}
.avd-box{position:relative;width:min(520px,100%);max-height:92vh;overflow-y:auto;padding:1.6rem 1.4rem;border-radius:22px;background:var(--bg-2,#24060a);border:1px solid rgba(255,255,255,.2);box-shadow:0 30px 70px rgba(0,0,0,.5)}
html[data-theme] .avd-box h2{margin:.2rem 0 1rem}html[data-theme] .avd-box h3{margin:1.1rem 0 .5rem;font-size:.78rem;letter-spacing:.2em;text-transform:uppercase;color:var(--muted)}
.avd-zu{position:absolute;top:.6rem;right:.8rem;background:none;border:0;color:#fff;font-size:1.6rem;cursor:pointer}
.avd-vorschau{display:grid;justify-items:center;gap:.4rem;text-align:center}
.avd-gross{display:grid;place-items:center;width:110px;height:110px;border-radius:50%;background:#fff;color:#a3101a;font:400 3rem/1 var(--font-display,Georgia,serif)}
.avd-gross .av-sym svg{width:56px;height:56px}
.avd-raster{display:grid;grid-template-columns:repeat(auto-fill,minmax(48px,1fr));gap:.45rem}
.avd-raster button,.avd-farben button{border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.06);color:#fff;border-radius:12px;cursor:pointer;font:inherit}
.avd-raster button{aspect-ratio:1;display:grid;place-items:center;padding:0}
.avd-mini{display:grid;place-items:center;font:600 1.3rem/1 var(--font-display,Georgia,serif)}.avd-mini svg{width:24px;height:24px}
.avd-farben{display:flex;flex-wrap:wrap;gap:.4rem}.avd-farben button{padding:.45rem .8rem;font-size:.82rem;font-weight:700}
.avd [aria-pressed="true"]{outline:3px solid #f3dc8c;outline-offset:2px}
.avd-sfarben button{display:inline-flex;align-items:center;gap:.4rem}.avd-punkt{width:14px;height:14px;border-radius:50%;border:1px solid rgba(255,255,255,.5)}
.avd-knoepfe{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1.1rem}
</style>`;
  document.body.append(el);
  male();
  const zu = () => el.remove();
  el.addEventListener('click', async e => {
    if (e.target === el || e.target.closest('.avd-zu, [data-abbrechen]')) return zu();
    const s = e.target.closest('[data-sym]'); if (s) { symbol = s.dataset.sym; return male(); }
    const f = e.target.closest('[data-farbe]'); if (f) { farbe = f.dataset.farbe; return male(); }
    const sfb = e.target.closest('[data-sfarbe]'); if (sfb) { sfarbe = sfb.dataset.sfarbe; return male(); }
    const sp = e.target.closest('[data-speichern]');
    if (sp) {
      sp.disabled = true;
      const { error } = await supabase.rpc('avatar_setzen', { p_symbol: symbol || null, p_farbe: farbe || null, p_symbolfarbe: sfarbe || null });
      if (error) { sp.disabled = false; el.querySelector('[data-msg]').textContent = deFehler(error); return; }
      profile.avatar_symbol = symbol || null; profile.avatar_farbe = farbe || null; profile.avatar_symbolfarbe = sfarbe || null;
      gespeichert?.(); zu();
    }
  });
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { zu(); document.removeEventListener('keydown', k); } });
  el.querySelector('[aria-pressed="true"]')?.focus();
}
