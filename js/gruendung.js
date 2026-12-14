// „Noch X von 300 Gründungsplätzen frei“ – lockt Gäste mit der legendären Karte „Mit keinem Andern“
import { supabase } from './app.js';
import { karteHtml } from './sammelkarte.js';

const KARTE = { titel: 'Mit keinem Andern', untertitel: 'Gründungsmitglied – eine der ersten 300', seltenheit: 'Legendär', punkte: 100, bild_url: 'img/karten/die-ersten-300.svg' };

export async function gruendungZeigen(ziel, wo = 'beforebegin') {
  if (!ziel) return;
  const { data, error } = await supabase.rpc('gruendungsplaetze');
  if (error || !data || !(data.frei > 0)) return;           // alle Plätze vergeben → nichts zeigen
  const frei = Number(data.frei), grenze = Number(data.grenze || 300), weg = grenze - frei;
  ziel.insertAdjacentHTML(wo, `<section class="gr" aria-labelledby="gr-titel">
    <div class="gr-karte" aria-hidden="true">${karteHtml(KARTE)}</div>
    <div class="gr-text">
      <p class="gr-oben">🏅 Nur für die ersten ${grenze}</p>
      <h2 id="gr-titel">Werde Gründungsmitglied!</h2>
      <p>Die ersten ${grenze} Mitglieder bekommen die <strong>legendäre Sammelkarte „Mit keinem Andern“</strong> – für immer. Wer später kommt, kann sie nie mehr bekommen.</p>
      <div class="gr-balken" role="progressbar" aria-valuemin="0" aria-valuemax="${grenze}" aria-valuenow="${weg}" aria-label="${weg} von ${grenze} Plätzen vergeben"><span style="width:${Math.min(100, weg / grenze * 100)}%"></span></div>
      <p class="gr-zahl"><strong>Noch ${frei} von ${grenze}</strong> Gründungsplätzen frei</p>
      <a class="btn" href="login.html#registrieren">Jetzt kostenlos Platz sichern</a>
    </div>
  </section>`);
}
