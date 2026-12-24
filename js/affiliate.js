// 🛒 Affiliate-Links – zentral für alle Partner (jpc für die Diskografie, Mein Schiff über AWIN für Fleetopia)
// Regeln: nur geprüfte Händler-Links, keine Pop-ups, keine Weiterleitungen, kein Tracking auf unserer Seite,
// SubIDs nur für Seitenbereiche (nie Mitgliedsdaten), Kennzeichnung „Werbung / Affiliate-Link“ direkt am Knopf.
import { esc } from './app.js';

/** Erlaubte SubIDs – nur Seitenbereiche, nie personenbezogene Daten */
export const SUBIDS = ['diskografie', 'news', 'neuerscheinungen', 'startseite'];

export const HINWEIS = 'Werbung / Affiliate-Link: Bei einem qualifizierten Einkauf über diesen Link können wir eine Provision erhalten. Die Nutzung des Links ist freiwillig.';
export const HINWEIS_BUCHUNG = 'Werbung / Affiliate-Link: Bei einer qualifizierten Buchung über diesen Link können wir eine Provision erhalten. Die Nutzung des Links ist selbstverständlich freiwillig.';
export const UNTERSTUETZUNG = '💛 Ganz offen: Wir nehmen am Partnerprogramm von jpc teil und empfehlen hier ausgewählte Ausgaben. Die Fanwelt ist ein privates Fanprojekt – mögliche Provisionen fließen vollständig zurück in die Community – in Gewinnspiele, Prämien im Sternenstaub-Shop und neue Aktionen. Für dich kostet es keinen Cent mehr, und alle Aktionen bleiben für jeden kostenlos – ganz ohne Kaufzwang.';

/** Partner-Bausteine. Neuer Partner = neuer Eintrag hier + Zeile in affiliate_partner. */
export const PARTNER = {
  jpc: {
    name: 'jpc',
    knopf: 'Bei jpc entdecken',
    // zentrale Partnerdaten (werden von den Einstellungen in der Datenbank überschrieben, falls dort gesetzt)
    standard: { partner_id: '445', wmid: 'cc', cpid: '1' },
    /** Gewöhnlichen jpc-Produktlink prüfen und vereinheitlichen – sonst null */
    pruefen(link) {
      let u;
      try { u = new URL(String(link).trim()); } catch { return null; }
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
      if (!['www.jpc.de', 'jpc.de'].includes(u.hostname.toLowerCase())) return null;   // nur jpc – andere Händler bleiben unangetastet
      // Produktseiten haben immer „/art/…/hnum/<Nummer>“
      const m = u.pathname.match(/^\/jpcng\/[a-z0-9_-]+\/detail\/-\/art\/[a-z0-9%._~-]+\/hnum\/(\d+)\/?$/i);
      if (!m) return null;
      // Abfrageparameter (z. B. fremde Tracking-Zusätze) und Anker weglassen – wie im offiziellen Beispiel
      return { url: `https://www.jpc.de${u.pathname.replace(/\/$/, '')}`, nummer: m[1] };
    },
    /** Affiliate-Link im offiziellen Format bauen */
    link(produkt, subid, cfg = {}) {
      const c = { ...this.standard, ...cfg };
      // Ziel steht wie im offiziellen Beispiel unkodiert am Ende; der geprüfte Pfad enthält nur „/ - _ a-z 0-9“
      return `https://partner.jpc.de/go.cgi?pid=${encodeURIComponent(c.partner_id)}&wmid=${encodeURIComponent(c.wmid)}&cpid=${encodeURIComponent(c.cpid)}&subid=${encodeURIComponent(subid)}&target=${produkt.url}`;
    },
    refs: () => SUBIDS,
    refName: 'SubID',
    hinweis: HINWEIS,
    herz: UNTERSTUETZUNG,
  },

  // ⚓ Mein Schiff über AWIN – laut Zusage von TUI Cruises NUR Fleetopia-Reisen
  meinschiff: {
    name: 'Mein Schiff (AWIN)',
    knopf: 'Fleetopia bei Mein Schiff entdecken',
    standard: { partner_id: '3189479', awinmid: '9127', clickrefs: ['fleetopia2027'] },
    /** Fleetopia-Zielseite bei meinschiff.com prüfen – akzeptiert auch einen fertigen AWIN-Link (dann wird das Ziel daraus gelesen) */
    pruefen(link, cfg = {}) {
      let u;
      try { u = new URL(String(link).trim()); } catch { return null; }
      if (/^(www\.)?awin1\.com$/i.test(u.hostname)) {          // fertiger AWIN-Link: Programm muss stimmen, Ziel wird geprüft
        const c = { ...this.standard, ...cfg };
        if (u.searchParams.get('awinmid') !== String(c.awinmid)) return null;
        const aff = u.searchParams.get('awinaffid');
        if (aff && aff !== String(c.partner_id)) return null;
        const ziel = u.searchParams.get('ued');
        return ziel ? this.pruefen(ziel, cfg) : null;
      }
      if (u.protocol !== 'https:') return null;
      if (!['www.meinschiff.com', 'meinschiff.com'].includes(u.hostname.toLowerCase())) return null;
      const pfad = u.pathname.replace(/\/$/, '');
      // nur die Fleetopia-Übersicht oder Reiseseiten mit „fleetopia“ im Namen
      if (!/^\/de\/fleetopia$/i.test(pfad) && !/^\/de\/trips\/[a-z0-9-]*fleetopia[a-z0-9-]*$/i.test(pfad)) return null;
      return { url: `https://www.meinschiff.com${pfad}` };
    },
    /** AWIN-Deep-Link im Format des offiziellen Link Builders */
    link(produkt, ref, cfg = {}) {
      const c = { ...this.standard, ...cfg };
      return `https://www.awin1.com/cread.php?awinmid=${encodeURIComponent(c.awinmid)}&awinaffid=${encodeURIComponent(c.partner_id)}&clickref=${encodeURIComponent(ref)}&ued=${encodeURIComponent(produkt.url)}`;
    },
    refs: (cfg = {}) => (Array.isArray(cfg.clickrefs) && cfg.clickrefs.length ? cfg.clickrefs : ['fleetopia2027']),
    refName: 'Klickreferenz',
    hinweis: HINWEIS_BUCHUNG,
    herz: '💛 Ganz offen: Wir nehmen am Partnerprogramm von Mein Schiff (über AWIN) teil – das ist keine offizielle Kooperation und keine Reise der Fanwelt. Mögliche Provisionen fließen vollständig zurück in die Community, und für Buchungen gibt es keine Sammelpunkte oder Vorteile.',
  },
};

/**
 * Affiliate-Link erzeugen. Gibt null zurück, wenn Partner, Link oder SubID nicht passen.
 * @param {string} partner  z. B. 'jpc'
 * @param {string} link     gewöhnlicher Produktlink
 * @param {string} subid    einer aus SUBIDS
 * @param {object} [cfg]    Einstellungen aus affiliate_partner (partner_id + einstellungen)
 */
export function affiliateLink(partner, link, subid, cfg) {
  const p = PARTNER[partner];
  if (!p || !p.refs(cfg || {}).includes(subid)) return null;
  const produkt = p.pruefen(link, cfg || {});
  if (!produkt) return null;
  return p.link(produkt, subid, cfg);
}

/** Einstellungen eines Partners aus der Datenbank-Zeile zusammenfassen */
export const partnerCfg = row => row ? { partner_id: row.partner_id, ...(row.einstellungen || {}) } : {};

/**
 * Knöpfe für eine Liste von Produkten (zurückhaltend, Bordeaux-Weiß-Gold), inkl. Pflichthinweis.
 * vorschau = Admin sieht die Knöpfe, obwohl sie noch nicht öffentlich sind.
 */
export function knoepfeHtml(produkte, partnerZeilen, subid, { vorschau = false } = {}) {
  const partnerDa = new Set();
  const teile = produkte.map(pr => {
    const zeile = partnerZeilen.find(z => z.schluessel === pr.partner);
    const href = affiliateLink(pr.partner, pr.produkt_url, subid, partnerCfg(zeile));
    if (!href) return '';
    partnerDa.add(pr.partner);
    const text = zeile?.knopf_text || PARTNER[pr.partner]?.knopf || 'Entdecken';
    return `<a class="aff-knopf" href="${esc(href)}" target="_blank" rel="sponsored nofollow noopener">
      <span>${esc(text)}</span>${pr.format ? `<small>${esc(pr.format)}</small>` : ''}<span class="aff-pfeil" aria-hidden="true">↗</span></a>`;
  }).filter(Boolean);
  if (!teile.length) return '';
  return `<div class="aff-box${vorschau ? ' aff-vorschau' : ''}">
    ${vorschau ? '<p class="aff-vorschau-hinweis">👀 Vorschau – nur für Admins sichtbar, noch nicht öffentlich</p>' : ''}
    <div class="aff-knoepfe">${teile.join('')}</div>
    ${[...partnerDa].map(k => `<p class="aff-hinweis">${esc(PARTNER[k]?.hinweis || HINWEIS)}</p>
    <p class="aff-herz">${esc(PARTNER[k]?.herz || UNTERSTUETZUNG)}</p>`).join('')}
  </div>`;
}

/** Gemeinsames Aussehen – einmal pro Seite einhängen */
export function affiliateStil() {
  if (document.getElementById('aff-stil')) return;
  const st = document.createElement('style');
  st.id = 'aff-stil';
  st.textContent = `
.aff-box{margin-top:.9rem;padding:.75rem .85rem;border-radius:14px;border:1px solid rgba(243,220,140,.35);background:rgba(0,0,0,.18)}
.aff-knoepfe{display:flex;flex-wrap:wrap;gap:.45rem}
.aff-knopf{display:inline-flex;align-items:center;gap:.45rem;padding:.5rem .9rem;border-radius:999px;text-decoration:none!important;font-size:.88rem;font-weight:700;
  color:#3a0409!important;background:linear-gradient(180deg,#f8e7a8,#d8a84a);border:1px solid rgba(255,255,255,.35);transition:filter .2s,transform .15s}
.aff-knopf:hover{filter:brightness(1.06);transform:translateY(-1px)}
.aff-knopf small{font-weight:600;font-size:.75rem;padding:.05rem .45rem;border-radius:999px;background:rgba(58,4,9,.12)}
.aff-pfeil{font-size:.8rem;opacity:.7}
.aff-hinweis{margin:.55rem 0 0;font-size:.72rem;line-height:1.4;opacity:.75}
.aff-herz{margin:.45rem 0 0;padding-top:.45rem;border-top:1px solid rgba(243,220,140,.18);font-size:.72rem;line-height:1.45;color:#f3dc8c;opacity:.9}
.aff-vorschau{border-style:dashed;border-color:rgba(243,220,140,.7)}
.aff-vorschau-hinweis{margin:0 0 .45rem;font-size:.75rem;font-weight:700;color:#f3dc8c}`;
  document.head.append(st);
}
