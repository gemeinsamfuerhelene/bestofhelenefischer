// 👤 Konto-Knopf oben rechts (Start · News · Fan-Chat · Konto · Menü)
// Zeigt Name, Level-Ring und Fanpunkte-Balken; klappt die Checkliste des Fanwelt-Passes auf.
import { esc, heuteISO } from './app.js';
import { passLaden, saisonAktiv, fortschritt, offeneBelohnungen, zahl, tagesHtml, wochenHtml, serieHtml, doppelHtml, PASS_START } from './pass-daten.js';

export async function starten(user, profile, header) {
  const knopf = header.querySelector('.konto-knopf');
  const panel = header.querySelector('.konto-panel');
  if (!knopf || !panel) return;
  const name = profile?.username || 'Mein Konto';
  let passZeit = heuteISO() >= PASS_START || profile?.is_admin;
  let d = null;

  const links = () => `<nav class="kp-links" aria-label="Mein Konto">
      ${passZeit ? '<a href="pass.html">❄️ Fanwelt-Pass</a>' : ''}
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
    if (aktiv && lv) {
      const p = fortschritt(lv);
      ring.style.setProperty('--p', p);
      ring.classList.add('mit-level');
      ring.innerHTML = `<b>${Number(lv.level)}</b>`;
      balken.hidden = false; balken.querySelector('i').style.width = p + '%';
      knopf.setAttribute('aria-label', `Mein Konto: ${name}, Fanwelt-Pass Level ${lv.level}, ${p} Prozent bis zum nächsten Level`);
      const offen = offeneBelohnungen(d).length;
      if (offen) knopf.insertAdjacentHTML('beforeend', `<span class="konto-punkt" title="${offen} Belohnung${offen === 1 ? '' : 'en'} zum Abholen">🎁</span>`);
    }
    const titel = d?.auswahl?.titel ? (d.belohnungen || []).find(b => b.art === 'titel' && b.code === d.auswahl.titel)?.titel?.replace(/^Titel\s*/, '') : '';
    panel.innerHTML = `<div class="container kp-inner">
      <div class="kp-kopf">
        <span class="konto-ring gross ${aktiv && lv ? 'mit-level' : ''}" style="--p:${aktiv && lv ? fortschritt(lv) : 0}" aria-hidden="true"><b>${aktiv && lv ? Number(lv.level) : esc(name.slice(0, 1).toUpperCase())}</b></span>
        <div><p class="kp-name">${esc(name)}</p>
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

  zeichnen();
  if (passZeit) { d = await passLaden(); zeichnen(); }
}
