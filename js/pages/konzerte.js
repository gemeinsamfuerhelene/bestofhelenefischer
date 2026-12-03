import { supabase, initLayout, configured, konzertItem } from '../app.js';

await initLayout({ requireLogin: true });

if (configured) {
  const heute = new Date().toISOString().slice(0, 10);
  const [kommend, vergangen] = await Promise.all([
    supabase.from('konzerte').select('*').gte('datum', heute).order('datum'),
    supabase.from('konzerte').select('*').lt('datum', heute).order('datum', { ascending: false }).limit(100),
  ]);
  document.getElementById('kommend').innerHTML = kommend.data?.length
    ? kommend.data.map(konzertItem).join('') : '<p class="meta">Aktuell sind keine Termine eingetragen.</p>';
  document.getElementById('vergangen').innerHTML = vergangen.data?.length
    ? vergangen.data.map(konzertItem).join('') : '<p class="meta">Noch keine vergangenen Konzerte eingetragen.</p>';
}
