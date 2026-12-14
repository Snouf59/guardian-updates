// Résultats enregistrés uniquement sur l'appareil (localStorage). Rien n'est envoyé.
const KEY = 'ssi-qsenord-v1';
const empty = () => ({ stagiaire: '', etablissement: '', resultats: [] });

export function load() {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return empty(); }
}
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* stockage plein ou désactivé */ } }
export function addResult(r) { const d = load(); d.resultats.push({ ...r, date: new Date().toISOString() }); save(d); return d; }
export function reset() { const d = load(); d.resultats = []; save(d); return d; }
