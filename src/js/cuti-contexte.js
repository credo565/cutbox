// Contexte à donner à Cuti : résumé court et actionnable du projet.
// Ne jamais envoyer les médias eux-mêmes (trop gros, pas utile). Juste la
// structure : pistes, clips, timings, sous-titres, marqueurs, médias
// disponibles avec leur description (si Groq Vision l'a déjà faite).

import { projet } from './projet.js';

function fmtMs(ms) {
  if (!isFinite(ms)) return '—';
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function resumerProjet() {
  const seqActive = projet.sequences?.find((s) => s.id === projet.sequence_active_id);
  const nomSeq = seqActive?.nom || '(séquence par défaut)';
  const lignes = [];
  lignes.push(`Projet "${projet.nom || 'Sans titre'}" — ratio ${projet.ratio}, ${projet.resolution?.l}×${projet.resolution?.h}, ${projet.fps || 30} fps, durée ${fmtMs(projet.duree_ms)}`);
  lignes.push(`Séquence active : ${nomSeq}${projet.sequences?.length > 1 ? ` (${projet.sequences.length} séquences au total)` : ''}`);
  lignes.push('');

  // Médias
  lignes.push(`=== Médias disponibles (${projet.medias.length}) ===`);
  for (const m of projet.medias.slice(0, 40)) {
    const bout = m.type === 'video' ? '🎬' : m.type === 'audio' ? '🎵' : '🖼';
    const desc = m.description ? ` — ${m.description}` : '';
    lignes.push(`${bout} id=${m.id} "${m.nom}" (${fmtMs(m.duree_ms)})${desc}`);
  }
  if (projet.medias.length > 40) lignes.push(`… et ${projet.medias.length - 40} autres`);
  lignes.push('');

  // Pistes
  lignes.push(`=== Pistes (${projet.pistes.length}) ===`);
  for (const p of projet.pistes) {
    const flags = [];
    if (p.verrou) flags.push('verrouillée');
    if (p.muet) flags.push('muet');
    if (p.solo) flags.push('solo');
    if (p.cache) flags.push('cachée');
    lignes.push(`• ${p.type} — "${p.nom}" (id=${p.id})${flags.length ? ` [${flags.join(', ')}]` : ''} — ${p.clips.length} clip(s)`);
    for (const c of p.clips.slice(0, 20)) {
      const base = `  [${fmtMs(c.debut_ms)}→${fmtMs(c.debut_ms + c.duree_ms)}] id=${c.id}`;
      let det = '';
      if (p.type === 'video') {
        const m = projet.medias.find((x) => x.id === c.media);
        det = ` média="${m?.nom || '?'}"`;
        if (c.vitesse && c.vitesse !== 1) det += ` vitesse=${c.vitesse.toFixed(2)}×`;
        if (c.sens_inverse) det += ' inverse';
        if (c.filtre && c.filtre !== 'aucun') det += ` filtre=${c.filtre}`;
        if (c.effets?.length) det += ` effets=[${c.effets.join(',')}]`;
        if (c.transition_sortie?.type && c.transition_sortie.type !== 'aucune') det += ` transition_sortie=${c.transition_sortie.type}`;
      } else if (p.type === 'texte') {
        det = ` texte="${(c.texte || '').slice(0, 40).replace(/\n/g, ' ↵ ')}"`;
      } else if (p.type === 'audio') {
        const m = projet.medias.find((x) => x.id === c.media);
        det = ` média="${m?.nom || '?'}" volume=${(c.volume ?? 1).toFixed(2)}`;
      } else if (p.type === 'effet') {
        det = ` effet=${c.effet_id}`;
      }
      lignes.push(base + det);
    }
    if (p.clips.length > 20) lignes.push(`  … et ${p.clips.length - 20} autres clips`);
  }
  lignes.push('');

  // Marqueurs
  if (projet.marqueurs?.length) {
    lignes.push(`=== Marqueurs (${projet.marqueurs.length}) ===`);
    for (const mk of projet.marqueurs.slice(0, 20)) {
      lignes.push(`🚩 ${fmtMs(mk.ms)} ${mk.nom ? `"${mk.nom}"` : ''}`);
    }
    lignes.push('');
  }

  // Règles utilisateur (si définies via modèle de projet)
  if (projet.regles_utilisateur) {
    lignes.push('=== Règles de l\'utilisateur ===');
    lignes.push(projet.regles_utilisateur);
    lignes.push('');
  }

  return lignes.join('\n');
}
