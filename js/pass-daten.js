// ❄️ Fanwelt-Pass – gemeinsame Daten & Bausteine (Konto-Knopf, Pass-Seite, Fanpass, Präsentation)
// Alle Zahlen rechnet der Server (update-146: mein_pass). Hier wird nur angezeigt.
import { supabase, esc, heuteISO } from './app.js';

export const PASS_START = '2027-01-01';
const CACHE = 'fanwelt-pass-cache';

/** Pass-Daten laden (kurz zwischengespeichert, damit nicht jede Seite neu rechnet) */
export async function passLaden({ frisch = false } = {}) {
  if (!frisch) {
    try {
      const c = JSON.parse(sessionStorage.getItem(CACHE) || 'null');
      if (c && Date.now() - c.t < 90_000 && c.tag === heuteISO()) return c.d;
    } catch {}
  }
  const { data, error } = await supabase.rpc('mein_pass');
  if (error || !data) return null;
  try { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), tag: heuteISO(), d: data })); } catch {}
  return data;
}
export function passCacheLeeren() { try { sessionStorage.removeItem(CACHE); } catch {} }
// Nach einer Aktion (Karte, Chat, Tageswort …) beim nächsten Mal frisch rechnen
window.addEventListener('fanwelt:aktion', passCacheLeeren);

export const zahl = n => Number(n || 0).toLocaleString('de-DE');
export const fortschritt = lv => lv?.max ? 100 : Math.round(100 * (lv?.im_level || 0) / Math.max(1, lv?.fuer_naechstes || 1));
export const offeneBelohnungen = d => (d?.belohnungen || []).filter(b => b.erreicht && !b.abgeholt);
export const tagKurz = iso => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });

/** Läuft eine Saison (oder Admin-Vorschau)? */
export const saisonAktiv = d => !!d?.saison && (!d.vorschau || d.admin);

/** Tagesaufgaben als Checkliste */
export function tagesHtml(d) {
  const a = d?.heute?.aufgaben || [];
  if (!a.length) return '';
  const alle = a.every(x => x.erledigt || x.entfaellt);
  return `<ul class="pa-liste">${a.map(x => `<li class="${x.erledigt ? 'ok' : ''}${x.entfaellt ? ' frei' : ''}">
      <span class="pa-haken" aria-hidden="true">${x.erledigt ? '✓' : x.entfaellt ? '–' : ''}</span>
      <span class="pa-txt">${esc(x.symbol || '')} ${esc(x.titel)}${x.entfaellt ? ' <small>(heute kein Rätsel)</small>' : ''}</span>
      <span class="sr-only">${x.erledigt ? 'erledigt' : 'offen'}</span></li>`).join('')}</ul>
    <p class="pa-bonus ${alle ? 'ok' : ''}">${alle ? `🎉 Alles geschafft – <b>+${Number(d.heute.bonus)} Fanpunkte</b> Tagesbonus!` : `Alle geschafft? <b>+${Number(d.heute.bonus)} Fanpunkte</b> Tagesbonus`}</p>`;
}

/** Wochenaufgaben mit Fortschritt */
export function wochenHtml(d) {
  const a = d?.woche?.aufgaben || [];
  if (!a.length) return '';
  return `<ul class="pa-liste pa-woche">${a.map(x => `<li class="${x.erledigt ? 'ok' : ''}">
      <span class="pa-haken" aria-hidden="true">${x.erledigt ? '✓' : ''}</span>
      <span class="pa-txt">${esc(x.symbol || '')} ${esc(x.titel)}
        <span class="pa-mini" aria-hidden="true"><i style="width:${Math.round(100 * Number(x.stand) / Math.max(1, Number(x.ziel)))}%"></i></span></span>
      <span class="pa-wert">${Number(x.stand)}/${Number(x.ziel)} · <b>+${Number(x.exp)}</b></span></li>`).join('')}</ul>`;
}

/** Login-Serie + Joker in einer Zeile */
export function serieHtml(d) {
  const s = d?.serie || {};
  const n = Number(s.aktuell || 0);
  return `<span class="pa-serie">🔥 <b>${n}</b> ${n === 1 ? 'Tag' : 'Tage'} in Folge</span>
    <span class="pa-joker" title="Der Serienjoker rettet deine Serie, wenn du einmal pro Woche einen Tag verpasst.">${Number(s.joker_frei) > 0 ? '🛟 Joker bereit' : '🛟 Joker diese Woche verbraucht'}</span>`;
}

export function doppelHtml(d) {
  if (d?.heute?.doppel) return `<p class="pa-doppel jetzt">✨ <b>Heute doppelte Fanpunkte!</b> Song-Contest-Showtag – alles zählt zweimal.</p>`;
  if (d?.naechster_doppel) return `<p class="pa-doppel">✨ Nächster Tag mit doppelten Fanpunkten: <b>${esc(tagKurz(d.naechster_doppel))}</b></p>`;
  return '';
}
