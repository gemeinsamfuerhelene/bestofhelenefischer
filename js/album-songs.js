// Songs der Studioalben aus den Titellisten der Diskografie (gleiche Regeln wie bei den Top-Listen).
import { supabase } from './app.js';

const KOPFZEILE = /^(cd|disc|disk|dvd|blu-?ray|bonus|bonustitel|bonustracks?|seite\s*[ab12])\s*[0-9]*\s*:?$/i;

export function songsAus(trackliste) {
  const gesehen = new Set(), raus = [];
  for (let z of String(trackliste || '').split('\n')) {
    z = z.trim();
    if (!z || KOPFZEILE.test(z)) continue;
    const song = z.replace(/^\s*\d{1,3}\s*[.):\-–]?\s*/, '').replace(/\s*[([]?\d{1,2}:\d{2}[)\]]?\s*$/, '').trim();
    if (song && !gesehen.has(song.toLowerCase())) { gesehen.add(song.toLowerCase()); raus.push(song); }
  }
  return raus;
}

// Alle Studioalben mit Titelliste, älteste zuerst: [{ titel, jahr, songs }]
export async function studioalben() {
  const { data } = await supabase.from('releases').select('titel,typ,erscheinungsdatum,trackliste')
    .eq('typ', 'Standard-Album').not('trackliste', 'is', null).order('erscheinungsdatum', { ascending: true });
  return (data || []).map(r => ({ titel: r.titel, jahr: (r.erscheinungsdatum || '').slice(0, 4), songs: songsAus(r.trackliste) }))
    .filter(a => a.songs.length);
}
