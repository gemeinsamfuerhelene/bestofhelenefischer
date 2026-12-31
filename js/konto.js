// 👤 Konto-Knopf oben rechts (Start · News · Fan-Chat · Konto · Menü)
// Zeigt Name, Level-Ring und Fanpunkte-Balken; klappt die Checkliste des Fanwelt-Passes auf.
import { esc, heuteISO, buehneBelegt, supabase } from './app.js';
import { stufeVon } from './fanpass-stufen.js';
import { avatarInnen, avatarAttr } from './avatar.js';
import { passLaden, saisonAktiv, fortschritt, offeneBelohnungen, zahl, tagesHtml, wochenHtml, serieHtml, doppelHtml, PASS_START } from './pass-daten.js';

export async function starten(user, profile, header) {
  const knopf = header.querySelector('.konto-knopf');
  const panel = header.querySelector('.konto-panel');
  if (!knopf || !panel) return;
  const name = profile?.username || 'Mein Konto';
  let passZeit = heuteISO() >= PASS_START || profile?.is_admin;
  let d = null, post = 0;

  const links = () => `<nav class="kp-links" aria-label="Mein Konto">
      ${passZeit ? '<a href="pass.html">❄️ Fanwelt-Pass</a>' : ''}
      <a href="postfach.html">✉️ Postfach${post ? ` <b class="kp-zahl">${post}</b>` : ''}</a>
      <a href="fanpass.html">🎫 Mein Fanpass</a>
      <a href="sammelalbum.html">✦ Sammelalbum</a>
      <a href="profil.html">⚙️ Profil & Einstellungen</a>
      <a href="#abmelden" class="kp-ab">↪ Abmelden</a></nav>`;

  function zeichnen() {
    const aktiv = saisonAktiv(d);
    const lv = d?.level, fp = d?.fanpass;
    const ring = knopf.querySelector('.konto-ring');
    const balken = knopf.querySelector('.konto-balken');
    knopf.querySelector('.konto-punkt')?.remove();
    const av = `<b${avatarAttr({ avatar_farbe: profile?.avatar_farbe, avatar_symbolfarbe: profile?.avatar_symbolfarbe })}>${avatarInnen(name, profile?.avatar_symbol)}</b>`;
    ring.innerHTML = av;
    if (aktiv && lv) {
      const p = fortschritt(lv);
      ring.style.setProperty('--p', p);
      ring.classList.add('mit-level');
      ring.innerHTML = av + `<i class="konto-lv" aria-hidden="true">${Number(lv.level)}</i>`;
      balken.hidden = false; balken.querySelector('i').style.width = p + '%';
      knopf.setAttribute('aria-label', `Mein Konto: ${name}, Fanwelt-Pass Level ${lv.level}, ${p} Prozent bis zum nächsten Level`);
      const offen = offeneBelohnungen(d).length;
      if (offen) knopf.insertAdjacentHTML('beforeend', `<span class="konto-punkt" title="${offen} Belohnung${offen === 1 ? '' : 'en'} zum Abholen">🎁</span>`);
    }
    knopf.querySelector('.konto-post')?.remove();
    if (post) knopf.insertAdjacentHTML('beforeend', `<span class="konto-post" title="${post} neue Nachricht${post === 1 ? '' : 'en'} oder Anfrage${post === 1 ? '' : 'n'} im Postfach">${post > 9 ? '9+' : post}</span>`);
    const titel = d?.auswahl?.titel ? (d.belohnungen || []).find(b => b.art === 'titel' && b.code === d.auswahl.titel)?.titel?.replace(/^Titel\s*/, '') : '';
    panel.innerHTML = `<div class="container kp-inner">
      <div class="kp-kopf">
        <span class="konto-ring gross ${aktiv && lv ? 'mit-level' : ''}" style="--p:${aktiv && lv ? fortschritt(lv) : 0}" aria-hidden="true"><b${avatarAttr({ avatar_farbe: profile?.avatar_farbe, avatar_symbolfarbe: profile?.avatar_symbolfarbe })}>${avatarInnen(name, profile?.avatar_symbol)}</b>${aktiv && lv ? `<i class="konto-lv">${Number(lv.level)}</i>` : ''}</span>
        <div><p class="kp-name">${esc(name)}</p>
          ${passZeit ? '<button class="kp-avatar" type="button">🎨 Profilbild gestalten</button>' : ''}
          <p class="kp-sub">${titel ? `<span class="kp-titel">${esc(titel)}</span> · ` : ''}${fp && passZeit ? `Fanpass-Rang <b>${esc(fp.rang)}</b> (Level ${Number(fp.level)})` : 'Mitglied der Fanwelt'}</p></div>
      </div>
      ${aktiv && lv ? `
      <div class="kp-block">
        <p class="kp-zeile"><span>❄️ Fanwelt-Pass · ${esc(d.saison.name)}${d.vorschau ? ' <small>(Admin-Vorschau)</small>' : ''}</span><b>Level ${Number(lv.level)}${lv.max ? ' · MAX' : ''}</b></p>
        <div class="pa-balken" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${fortschritt(lv)}" aria-label="Fortschritt zum nächsten Level"><i style="width:${fortschritt(lv)}%"></i></div>
        <p class="kp-klein">${lv.max ? `Alle ${Number(d.saison.level_max)} Level geschafft – Wahnsinn! 👑` : `${zahl(lv.im_level)} / ${zahl(lv.fuer_naechstes)} Fanpunkte bis Level ${Number(lv.level) + 1}`} · ${zahl(d.exp)} Fanpunkte gesamt</p>
        ${offeneBelohnungen(d).length ? `<a class="kp-geschenk" href="pass.html#belohnungen">🎁 ${offeneBelohnungen(d).length} Belohnung${offeneBelohnungen(d).length === 1 ? '' : 'en'} bereit – jetzt abholen</a>` : ''}
      </div>
      <div class="kp-raster">
        <section class="kp-block"><h3>✅ Heute</h3>${tagesHtml(d)}</section>
        <section class="kp-block"><h3>🗓️ Diese Woche</h3>${wochenHtml(d)}</section>
      </div>
      <div class="kp-block kp-fuss">${serieHtml(d)}${doppelHtml(d)}</div>
      <a class="btn btn-small kp-pass" href="pass.html">Zum Fanwelt-Pass →</a>` : ''}
      ${links()}
    </div>`;
    panel.querySelector('.kp-avatar')?.addEventListener('click', () => import('./avatar-designer.js').then(m => m.oeffnen(profile, d?.auswahl?.rahmen || null, zeichnen)));
    panel.querySelector('.kp-ab')?.addEventListener('click', e => { e.preventDefault(); header.querySelector('.menue-panel .logout')?.click(); });
  }

  const setzen = auf => {
    panel.hidden = !auf;
    knopf.setAttribute('aria-expanded', auf);
    header.classList.toggle('konto-offen', auf);
    if (auf) header.dispatchEvent(new Event('konto:auf'));
  };
  knopf.addEventListener('click', async () => {
    const auf = panel.hidden;
    setzen(auf);
    if (auf && passZeit) {   // beim Aufklappen frisch rechnen lassen
      const neu = await passLaden({ frisch: true });
      if (neu) { d = neu; zeichnen(); }
    }
  });
  header.addEventListener('menue:auf', () => setzen(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { setzen(false); knopf.focus(); } });
  document.addEventListener('click', e => { const weg = e.composedPath(); if (!panel.hidden && !weg.includes(knopf) && !weg.includes(panel)) setzen(false); });
  window.addEventListener('fanwelt:pass', async () => { d = await passLaden({ frisch: true }); zeichnen(); });
  // Punkt Mitternacht: Pass live einschalten, ohne dass jemand neu laden muss
  window.addEventListener('fanwelt:neujahr', async () => { passZeit = true; d = await passLaden({ frisch: true }); zeichnen(); });

  // ✉️ Postfach: neue Nachrichten und Freundschaftsanfragen zählen (update-159)
  const postZaehlen = async () => {
    try {
      const { data, error } = await supabase.rpc('postfach_zaehler');
      if (error || !data) return;
      const neu = Number(data.ungelesen || 0) + Number(data.anfragen || 0);
      if (neu !== post) { post = neu; zeichnen(); }
    } catch {}
  };
  window.addEventListener('fanwelt:postfach', postZaehlen);
  setInterval(() => { if (!document.hidden) postZaehlen(); }, 60000);
  postZaehlen();

  zeichnen();
  if (passZeit) { d = await passLaden(); zeichnen(); rangPruefen(d); }
}

// 🎉 Neuer Fanpass-Rang? Einmal feiern (merkt sich den zuletzt gefeierten Rang im Browser)
function rangPruefen(d) {
  const lv = Number(d?.fanpass?.level || 0);
  if (!lv || !saisonAktiv(d) || d.vorschau) return;
  const KEY = 'fanwelt-rang-gesehen';
  let alt = 0; try { alt = Number(localStorage.getItem(KEY) || 0); } catch {}
  try { localStorage.setItem(KEY, String(Math.max(lv, alt))); } catch {}
  if (!alt || lv <= alt) return;
  const zeigen = () => {
    if (document.querySelector('.rg-feier')) return;
    if (buehneBelegt(true)) return setTimeout(zeigen, 2000);
    const st = stufeVon(lv), neueStufe = stufeVon(alt).name !== st.name;
    const el = document.createElement('div');
    el.className = 'rg-feier'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Neuer Fanpass-Rang');
    el.innerHTML = `<style>
.rg-feier{position:fixed;inset:0;z-index:260;display:grid;place-items:center;padding:1rem;background:rgba(2,6,18,.78);backdrop-filter:blur(4px);animation:rg-ein .3s}
.rg-box{width:min(420px,100%);padding:2rem 1.5rem;border-radius:24px;text-align:center;color:#fff;background:radial-gradient(120% 100% at 50% 0%,#2c4a8a,#0b1530);border:2px solid ${st.akzent};box-shadow:0 0 70px ${st.akzent}66;animation:rg-pop .6s cubic-bezier(.2,1.4,.4,1)}
.rg-plakette{display:grid;place-items:center;width:96px;height:96px;margin:0 auto .8rem;border-radius:50%;background:linear-gradient(180deg,${st.plakette[0]},${st.plakette[1]});color:${st.schrift};border:4px solid ${st.ring[1]};box-shadow:0 0 30px ${st.akzent};font:800 2.4rem/1 system-ui,sans-serif}
.rg-eyebrow{margin:0;font-size:.75rem;letter-spacing:.3em;font-weight:800;text-transform:uppercase;color:${st.akzent}}
html .rg-feier .rg-rang{margin:.3rem 0 .4rem!important;font-family:var(--font-script,cursive);font-size:2.6rem!important;line-height:1.15;color:${st.akzent}}
.rg-box p{margin:.4rem 0}.rg-knoepfe{display:flex;flex-wrap:wrap;justify-content:center;gap:.5rem;margin-top:1.2rem}
@keyframes rg-ein{from{opacity:0}}@keyframes rg-pop{from{transform:scale(.6);opacity:0}}
@media (prefers-reduced-motion:reduce){.rg-feier,.rg-box{animation:none}}</style>
      <div class="rg-box"><div class="rg-plakette" aria-hidden="true">${lv}</div>
        <p class="rg-eyebrow">Neuer Fanpass-Rang</p>
        <p class="rg-rang">${esc(d.fanpass.rang)}</p>
        <p>Glückwunsch – du bist jetzt <b>Level ${lv}</b> von 30! 🎉</p>
        ${neueStufe ? `<p>✨ Dein Fanpass ist aufgestiegen in die <b>${esc(st.name)}-Stufe</b> – mit neuem Look!</p>` : '<p>Dein Fanpass zeigt ab sofort deinen neuen Rang.</p>'}
        <div class="rg-knoepfe"><a class="btn" href="fanpass.html?edition=winter">Neuen Fanpass ansehen</a><button class="btn btn-ghost" type="button">Später</button></div></div>`;
    document.body.append(el);
    const zu = () => el.remove();
    el.querySelector('button').onclick = zu;
    el.addEventListener('click', e => { if (e.target === el) zu(); });
    el.querySelector('.btn').focus();
  };
  setTimeout(zeigen, 1200);
}
