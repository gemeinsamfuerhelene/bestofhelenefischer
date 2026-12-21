// 🎤 Admin-Reiter „Song Contest“ – das Regiepult
// Runden im Überblick, Stimmen je Region, geheimer Zwischenstand, Stimmzettel prüfen,
// Zeiten ändern, Runde abschließen (Qualifikanten übernehmen) und Ergebnis freigeben.
import { supabase, esc, msgHtml, deFehler } from './app.js';

const tz = { timeZone: 'Europe/Berlin' };
const kurz = d => new Date(d).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', ...tz });
const name = r => r.art === 'vorrunde' ? `Qualifikationsrunde ${r.nr}` : r.titel;
// <input type="datetime-local"> arbeitet in der Ortszeit des Geräts
const lokal = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

function status(r) {
  const j = Date.now(), s = +new Date(r.start_am), e = +new Date(r.ende_am), sh = +new Date(r.show_am || r.ende_am);
  if (r.art === 'auslosung') return j < s ? ['geplant', '🗓️ geplant'] : j < e ? ['laeuft', '🎲 Auslosungswoche'] : ['fertig', '✓ vorbei'];
  if (j < s) return ['geplant', '🗓️ geplant'];
  if (j < e) return ['laeuft', '🔴 Voting läuft'];
  if (!r.abgeschlossen) return ['offen', j < sh ? '⏳ wartet auf die Show' : '⚠️ noch abschließen'];
  if (!r.ergebnis_frei) return ['offen', '🔒 abgeschlossen, Ergebnis noch geheim'];
  return ['fertig', '✓ entschieden & veröffentlicht'];
}

export async function zeigen(body) {
  body.innerHTML = `<style>
.sca-kopf{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;margin-bottom:1rem}
.sca-kopf h2{margin:0 auto 0 0}
.sca-runden{display:grid;gap:.7rem}
.sca-runde{border:1px solid var(--border);border-radius:14px;background:var(--surface);overflow:hidden}
.sca-runde.laeuft{border-color:#f3dc8c;box-shadow:0 0 0 1px #f3dc8c inset}
.sca-runde.offen{border-color:#e2a04a}
.sca-zeile{display:grid;grid-template-columns:12px minmax(0,1fr) auto auto;gap:.8rem;align-items:center;padding:.8rem 1rem;cursor:pointer}
.sca-feder{width:10px;height:28px;border-radius:50% 50% 50% 50%/70% 70% 30% 30%}
.sca-zeile strong{display:block}.sca-zeile small{color:var(--muted)}
.sca-status{font-size:.82rem;white-space:nowrap}
.sca-zahl{font-weight:700;color:#f3dc8c;white-space:nowrap}
.sca-detail{padding:0 1rem 1rem;display:grid;gap:1rem}
.sca-box{border:1px solid var(--border);border-radius:12px;padding:.8rem 1rem;background:rgba(0,0,0,.15)}
.sca-box h3{margin:0 0 .5rem;font-size:1rem}
.sca-regionen{display:flex;flex-wrap:wrap;gap:.35rem}
.sca-regionen span{padding:.2rem .6rem;border-radius:999px;background:rgba(255,255,255,.06);font-size:.85rem}
.sca-tab{width:100%;border-collapse:collapse;font-size:.9rem}.sca-tab td,.sca-tab th{padding:.35rem .5rem;border-bottom:1px solid var(--border);text-align:left}
.sca-tab .z{text-align:right;font-variant-numeric:tabular-nums}.sca-tab tr.weiter td{color:#f3dc8c;font-weight:700}
.sca-zettel{display:grid;gap:.4rem;max-height:420px;overflow:auto}
.sca-zettel div{display:flex;gap:.6rem;align-items:center;justify-content:space-between;padding:.45rem .6rem;border-radius:8px;background:rgba(255,255,255,.04);font-size:.88rem}
.sca-zettel div.warn{background:rgba(226,160,74,.15);border:1px solid rgba(226,160,74,.5)}
.sca-zettel small{color:var(--muted)}
.sca-zeiten{display:flex;flex-wrap:wrap;gap:.6rem;align-items:end}.sca-zeiten label{display:flex;flex-direction:column;font-size:.8rem;gap:.2rem}
@media(max-width:600px){.sca-zeile{grid-template-columns:10px minmax(0,1fr) auto}.sca-zahl{display:none}}
</style>
  <div class="sca-kopf"><h2>🎤 Song Contest 2027 · Regiepult</h2>
    <a class="btn btn-ghost btn-sm" href="song-contest.html" target="_blank" rel="noopener">Seite öffnen</a>
    <a class="btn btn-ghost btn-sm" href="song-contest.html?vorschau" target="_blank" rel="noopener">👀 Als Mitglied testen</a>
    <a class="btn btn-ghost btn-sm" href="news.html?hfsc-erinnerung" target="_blank" rel="noopener">🔔 Erinnerung testen</a></div>
  <p class="meta">Tipp: Auf eine Runde tippen für Details. Der Ablauf am Showtag: Voting endet 18 Uhr → <b>Runde abschließen</b> → <b>Ergebnis freigeben</b> (gern schon vorher!) → um Punkt 20 Uhr startet die <b>Live-Show</b> bei allen gleichzeitig 🔴</p>
  <div class="sca-runden" id="sca-runden"><p class="meta">Lade …</p></div>`;
  await liste(body);
}

async function liste(body) {
  const box = body.querySelector('#sca-runden');
  const { data: runden, error } = await supabase.from('hfsc_runden').select('*').order('nr');
  if (error) { box.innerHTML = msgHtml(deFehler(error), 'error'); return; }
  const zahlen = await Promise.all(runden.map(r => r.art === 'auslosung' ? null
    : supabase.rpc('hfsc_admin_stand', { p_runde: r.id }).then(x => x.data?.stimmzettel ?? 0)));
  box.innerHTML = runden.map((r, i) => {
    const [kl, txt] = status(r);
    return `<div class="sca-runde ${kl}" data-id="${r.id}">
      <div class="sca-zeile" role="button" tabindex="0" aria-expanded="false">
        <span class="sca-feder" style="background:${esc(r.farbe || '#f3dc8c')}"></span>
        <span><strong>${r.nr === 0 ? 'WIR (Dezember-Voting)' : esc(name(r))}${r.art === 'vorrunde' && r.nr ? ` · ${esc(r.titel)}` : ''}</strong>
          <small>${kurz(r.start_am)} – ${kurz(r.ende_am)}${r.show_am ? ` · Show ${kurz(r.show_am)}` : ''}</small></span>
        <span class="sca-zahl">${zahlen[i] === null ? '' : `🗳️ ${zahlen[i]}`}</span>
        <span class="sca-status">${txt}</span></div>
      <div class="sca-detail" hidden></div></div>`;
  }).join('');
  box.onclick = e => {
    const z = e.target.closest('.sca-zeile'); if (!z) return;
    const karte = z.parentElement, d = karte.querySelector('.sca-detail');
    const auf = d.hidden; d.hidden = !auf; z.setAttribute('aria-expanded', String(auf));
    if (auf) detail(body, runden.find(r => String(r.id) === karte.dataset.id), d);
  };
  box.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.sca-zeile')) { e.preventDefault(); e.target.click(); } };
}

async function detail(body, r, d) {
  d.innerHTML = '<p class="meta">Lade …</p>';
  const ende = Date.now() >= +new Date(r.ende_am);
  const [{ data: stand }] = await Promise.all([supabase.rpc('hfsc_admin_stand', { p_runde: r.id })]);
  const regionen = Object.entries(stand?.regionen || {}).sort((a, b) => b[1] - a[1]);
  d.innerHTML = `
    ${r.art !== 'auslosung' ? `<div class="sca-box"><h3>🗳️ ${stand?.stimmzettel ?? 0} Stimmzettel</h3>
      <div class="sca-regionen">${regionen.map(([k, v]) => `<span>${esc(k)}: <b>${v}</b></span>`).join('') || '<span class="meta">Noch keine Stimmen.</span>'}</div>
      <p class="meta" style="margin:.5rem 0 0">Regionen mit weniger als 5 Stimmen werden bei der Auswertung automatisch mit dem Nachbarn zusammengelegt.</p></div>

    <div class="sca-box"><h3>📊 Zwischenstand <small class="meta">(nur für dich – nicht verraten 😉)</small></h3>
      <button class="btn btn-ghost btn-sm" type="button" data-a="stand">Zwischenstand aufdecken</button><div data-o="stand"></div></div>

    <div class="sca-box"><h3>🛡️ Stimmzettel prüfen</h3>
      <p class="meta" style="margin:0 0 .5rem">Orange = Konto weniger als 48 Std. vor der Stimme angelegt oder exakt gleicher Stimmzettel wie andere. Das ist nur ein Hinweis, kein Beweis!</p>
      <button class="btn btn-ghost btn-sm" type="button" data-a="zettel">Stimmzettel anzeigen</button><div data-o="zettel"></div></div>` : ''}

    <div class="sca-box"><h3>⏰ Zeiten</h3>
      <div class="sca-zeiten">
        <label>Start<input type="datetime-local" name="start_am" value="${lokal(r.start_am)}"></label>
        <label>Voting-Ende<input type="datetime-local" name="ende_am" value="${lokal(r.ende_am)}"></label>
        <label>Show<input type="datetime-local" name="show_am" value="${r.show_am ? lokal(r.show_am) : ''}"></label>
        <button class="btn btn-sm" type="button" data-a="zeiten">Zeiten speichern</button></div></div>

    ${r.art !== 'auslosung' && r.nr > 0 ? `<div class="sca-box"><h3>🎬 Sonntag</h3>
      <div class="actions" style="flex-wrap:wrap">
        <button class="btn btn-sm" type="button" data-a="abschliessen" ${ende ? '' : 'disabled title="Erst nach dem Voting-Ende"'}>✅ ${r.abgeschlossen ? 'Neu auswerten' : 'Runde abschließen'}</button>
        <button class="btn btn-sm" type="button" data-a="frei" ${r.abgeschlossen ? '' : 'disabled title="Erst abschließen"'}>${r.ergebnis_frei ? '🔒 Ergebnis wieder verstecken' : '🔓 Ergebnis freigeben'}</button>
        <a class="btn btn-ghost btn-sm" href="song-contest-show.html?runde=${r.id}" target="_blank" rel="noopener">🎬 Ergebnis-Show ansehen</a>
        <a class="btn btn-ghost btn-sm" href="song-contest-show.html?runde=${r.id}&demo" target="_blank" rel="noopener">🧪 Show-Demo</a>
        <a class="btn btn-ghost btn-sm" href="song-contest-show.html?runde=${r.id}&demo&live=20" target="_blank" rel="noopener">🔴 Live-Probe (Start in 20 Sek.)</a></div>
      <p class="meta" style="margin:.5rem 0 0">„Abschließen“ zählt alles aus und trägt die besten ${r.qualifikanten} als Qualifikanten ein – noch unsichtbar. „Freigeben“ macht die Live-Show zur Showzeit bereit – vorher sieht niemand die Punkte, auch nicht nach der Freigabe. 15 Minuten nach Showbeginn erscheinen Ergebnis und Qualifikanten auf der Contest-Seite.</p></div>` : ''}
    <div class="msg" aria-live="polite"></div>`;
  const msg = (t, art = 'success') => { d.querySelector('.msg').innerHTML = msgHtml(t, art); };

  d.onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'stand') {
      const ziel = d.querySelector('[data-o="stand"]');
      if (ziel.innerHTML) { ziel.innerHTML = ''; b.textContent = 'Zwischenstand aufdecken'; return; }
      const { data: x, error } = await supabase.rpc('hfsc_auswertung', { p_runde: r.id });
      if (error) return msg(deFehler(error), 'error');
      b.textContent = 'Wieder zudecken';
      ziel.innerHTML = `<p class="meta">${x.stimmzettel} Stimmzettel · ${x.jurys.length} Jurys + Fan-Wertung</p>
        <div class="table-wrap"><table class="sca-tab"><thead><tr><th>#</th><th>Song</th><th class="z">Jury</th><th class="z">Fans</th><th class="z">Gesamt</th></tr></thead><tbody>
        ${x.songs.map(s => `<tr class="${s.weiter ? 'weiter' : ''}"><td>${s.platz}.</td><td>${esc(s.song)}</td><td class="z">${s.jury}</td><td class="z">${s.tele}</td><td class="z">${s.gesamt}</td></tr>`).join('')}</tbody></table></div>`;
    }
    if (a === 'zettel') {
      const ziel = d.querySelector('[data-o="zettel"]');
      const { data: z, error } = await supabase.rpc('hfsc_admin_stimmzettel', { p_runde: r.id });
      if (error) return msg(deFehler(error), 'error');
      const warn = z.filter(s => s.neues_konto || s.gleich > 0).length;
      ziel.innerHTML = `<p class="meta">${z.length} Stimmzettel · <b>${warn}</b> mit Hinweis</p><div class="sca-zettel">${z.map(s => `
        <div class="${s.neues_konto || s.gleich ? 'warn' : ''}"><span><b>${esc(s.name)}</b> · ${esc(s.region)} <small>· ${kurz(s.zeit)}</small><br>
          <small>12 P.: ${esc(s.songs[0] || '')}${s.neues_konto ? ' · ⚠️ neues Konto' : ''}${s.gleich ? ` · ⚠️ ${s.gleich}× identisch` : ''}</small></span>
          <button class="btn btn-ghost btn-sm" type="button" data-a="loeschen" data-user="${esc(s.user_id)}" data-name="${esc(s.name)}">Löschen</button></div>`).join('') || '<p class="meta">Noch keine.</p>'}</div>`;
    }
    if (a === 'loeschen') {
      if (!confirm(`Stimmzettel von „${b.dataset.name}“ wirklich löschen? Das kann nicht rückgängig gemacht werden.`)) return;
      const { error } = await supabase.rpc('hfsc_admin_stimme_loeschen', { p_runde: r.id, p_user: b.dataset.user });
      if (error) return msg(deFehler(error), 'error');
      b.closest('div').remove(); msg('Stimmzettel gelöscht.');
    }
    if (a === 'zeiten') {
      const wert = n => { const v = d.querySelector(`[name="${n}"]`).value; return v ? new Date(v).toISOString() : null; };
      const neu = { start_am: wert('start_am'), ende_am: wert('ende_am'), show_am: wert('show_am') };
      if (!neu.start_am || !neu.ende_am || neu.start_am >= neu.ende_am) return msg('Start muss vor dem Voting-Ende liegen.', 'error');
      const { error } = await supabase.from('hfsc_runden').update(neu).eq('id', r.id);
      if (error) return msg(deFehler(error), 'error');
      Object.assign(r, neu); msg('Zeiten gespeichert. ✓');
    }
    if (a === 'abschliessen') {
      if (!confirm(`${name(r)} jetzt auswerten und die besten ${r.qualifikanten} als Qualifikanten eintragen? (Noch unsichtbar für Mitglieder.)`)) return;
      const { data: n, error } = await supabase.rpc('hfsc_runde_abschliessen', { p_runde: r.id });
      if (error) return msg(deFehler(error), 'error');
      r.abgeschlossen = true; msg(`Fertig! ${n} Qualifikanten eingetragen. Nach der Show auf „Ergebnis freigeben“ tippen. 🎉`);
      detail(body, r, d).then(() => msg(`Fertig! ${n} Qualifikanten eingetragen. Nach der Show auf „Ergebnis freigeben“ tippen. 🎉`));
    }
    if (a === 'frei') {
      const an = !r.ergebnis_frei;
      if (an && !confirm('Ergebnis freigeben? Die Punkte sieht trotzdem erst ab Showbeginn jemand – dann startet die Live-Show bei allen gleichzeitig. 🔴')) return;
      const { error } = await supabase.from('hfsc_runden').update({ ergebnis_frei: an }).eq('id', r.id);
      if (error) return msg(deFehler(error), 'error');
      r.ergebnis_frei = an;
      detail(body, r, d).then(() => msg(an ? 'Freigegeben! Die Live-Show startet zur Showzeit von allein. 🔴' : 'Ergebnis wieder versteckt.'));
    }
  };
}
