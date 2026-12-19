// §16.5 — Mode relecture client.
// Exporte une version basse-def (540×960, timecode brûlé) + une page HTML
// autonome ouvrable dans n'importe quel navigateur. Le client ajoute des
// notes timées et exporte un fichier JSON à renvoyer. Au retour, les notes
// deviennent des marqueurs colorés sur la timeline.

import { invoke } from '@tauri-apps/api/core';
import { save, open } from '@tauri-apps/plugin-dialog';
import { writeTextFile, readTextFile } from '@tauri-apps/plugin-fs';
import { projet } from './projet.js';
import { emit } from './events.js';
import { pousser } from './historique.js';
import { exporterSRT } from './sous-titres.js';

const COULEURS = {
  info: '#14C38E',
  change: '#F5A524',
  question: '#38BDF8',
  bloquant: '#EF4444',
};

export async function exporterPourRelecture() {
  if (!projet.duree_ms) {
    alert('La timeline est vide.');
    return;
  }
  const piste = projet.pistes.find((p) => p.type === 'video' && p.clips.length);
  if (!piste) {
    alert('Pas de clip vidéo à exporter.');
    return;
  }

  const base = projet.nom || 'relecture';
  const cheminMp4 = await save({
    title: 'Exporter la relecture client (MP4 basse-def)',
    defaultPath: `${base}-relecture.mp4`,
    filters: [{ name: 'MP4', extensions: ['mp4'] }],
  });
  if (!cheminMp4) return;

  emit('export:lance');

  const clips = piste.clips
    .slice()
    .sort((a, b) => a.debut_ms - b.debut_ms)
    .map((c) => {
      const media = projet.medias.find((m) => m.id === c.media);
      return {
        source: media.chemin,
        debut_ms: c.debut_ms,
        offset_ms: c.offset_ms ?? 0,
        duree_ms: c.duree_ms,
        vitesse: c.vitesse ?? 1,
        sens_inverse: !!c.sens_inverse,
        fige: !!c.fige,
        filtre: c.filtre || 'aucun',
        effets: c.effets || [],
        transition_sortie: c.transition_sortie?.type || 'aucune',
        transition_duree_ms: c.transition_sortie?.duree_ms || 0,
        recadrage_x: c.recadrage?.x ?? 0,
        recadrage_y: c.recadrage?.y ?? 0,
        recadrage_l: c.recadrage?.l ?? 1,
        recadrage_h: c.recadrage?.h ?? 1,
        rotation: c.recadrage?.rotation ?? 0,
      };
    });

  const srt = exporterSRT().trim();

  // Export plein format d'abord dans un fichier temporaire
  const tempPath = cheminMp4.replace(/\.mp4$/i, '.plein.tmp.mp4');
  try {
    await invoke('exporter_simple', {
      sortie: tempPath,
      clips,
      resolution: projet.resolution,
      srt: srt || null,
    });
  } catch (e) {
    alert(`Échec de l'export plein : ${e}`);
    return;
  }

  // Puis transcodage basse-def avec timecode brûlé
  try {
    await invoke('transcoder_relecture', { entree: tempPath, sortie: cheminMp4 });
  } catch (e) {
    alert(`Échec du transcodage relecture : ${e}`);
    return;
  }

  // Page HTML de relecture à côté du MP4
  const cheminHtml = cheminMp4.replace(/\.mp4$/i, '.relecture.html');
  const nomVideo = cheminMp4.split(/[\\/]/).pop();
  try {
    await writeTextFile(cheminHtml, pageHtml(nomVideo, base));
  } catch (e) {
    alert(`Impossible d'écrire la page HTML : ${e}`);
    return;
  }

  // Dossier à envoyer au client
  alert(
    `Relecture exportée.\n\nEnvoie au client ces 2 fichiers (dans le même dossier) :\n` +
    `  • ${nomVideo}\n` +
    `  • ${cheminHtml.split(/[\\/]/).pop()}\n\n` +
    `Il ouvre le .html dans son navigateur, pose ses notes, clique "Exporter les notes" ` +
    `et te renvoie le .json. Toi, Fichier → Importer les notes client.`
  );
}

export async function importerNotesRelecture() {
  const chemin = await open({
    title: 'Importer les notes du client (JSON)',
    multiple: false,
    filters: [{ name: 'Notes relecture', extensions: ['json'] }],
  });
  if (!chemin) return;

  let notes;
  try {
    const txt = await readTextFile(chemin);
    const parsed = JSON.parse(txt);
    notes = Array.isArray(parsed) ? parsed : parsed.notes;
    if (!Array.isArray(notes)) throw new Error('Format invalide.');
  } catch (e) {
    alert(`Fichier illisible : ${e.message || e}`);
    return;
  }

  pousser('Importer notes relecture');

  const uid = () => `mk_${Math.random().toString(36).slice(2, 10)}`;
  for (const n of notes) {
    if (typeof n.ms !== 'number') continue;
    const type = ['info', 'change', 'question', 'bloquant'].includes(n.type) ? n.type : 'info';
    const marq = {
      id: uid(),
      ms: Math.max(0, Math.round(n.ms)),
      nom: (n.texte || '').slice(0, 80),
      note: n.texte || '',
      type,
      couleur: COULEURS[type],
      auteur: n.auteur || 'client',
      origine: 'relecture',
    };
    projet.marqueurs.push(marq);
  }
  projet.marqueurs.sort((a, b) => a.ms - b.ms);
  emit('marqueurs:change', projet.marqueurs);

  ouvrirPanneauNotes();
}

export function ouvrirPanneauNotes() {
  document.getElementById('panneau-notes-client')?.remove();
  const notes = (projet.marqueurs ?? []).filter((m) => m.origine === 'relecture');
  if (!notes.length) {
    alert('Aucune note client sur la timeline. Fichier → Importer les notes client (JSON).');
    return;
  }
  const fmt = (ms) => {
    const t = Math.floor(ms / 1000);
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  };
  const p = document.createElement('aside');
  p.id = 'panneau-notes-client';
  p.style.cssText = 'position:fixed;top:60px;right:16px;width:320px;max-height:70vh;overflow-y:auto;background:#11161d;border:1px solid #1f2937;border-radius:10px;padding:12px;z-index:9999;box-shadow:0 10px 40px rgba(0,0,0,.6);color:#e6edf3;font:14px system-ui,sans-serif';
  p.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <strong>Notes client (${notes.length})</strong>
      <button id="pnc-close" style="background:transparent;border:0;color:#94a3b8;cursor:pointer;font-size:18px">✕</button>
    </div>
    <div id="pnc-liste"></div>
  `;
  document.body.appendChild(p);
  const liste = p.querySelector('#pnc-liste');
  for (const n of notes) {
    const d = document.createElement('div');
    d.style.cssText = `background:#1a2230;border-left:4px solid ${n.couleur || '#14C38E'};padding:8px 10px;border-radius:6px;margin-bottom:8px`;
    d.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#94a3b8;margin-bottom:4px">
        <span style="cursor:pointer;color:${n.couleur || '#14C38E'};font-weight:600" data-ms="${n.ms}">▶ ${fmt(n.ms)} · ${n.type || 'info'}</span>
        <button data-fait="${n.id}" style="background:transparent;border:0;color:#14C38E;cursor:pointer;font-size:12px">✓ Fait</button>
      </div>
      <div style="font-size:13px;white-space:pre-wrap">${(n.note || n.nom || '').replace(/</g,'&lt;')}</div>
    `;
    liste.appendChild(d);
  }
  p.addEventListener('click', async (e) => {
    if (e.target.id === 'pnc-close') { p.remove(); return; }
    const jump = e.target.closest('[data-ms]');
    if (jump) {
      const ms = Number(jump.dataset.ms);
      const t = await import('./timeline.js');
      t.setTeteMs?.(ms);
      return;
    }
    const fait = e.target.closest('[data-fait]');
    if (fait) {
      const id = fait.dataset.fait;
      pousser('Note client traitée');
      projet.marqueurs = projet.marqueurs.filter((m) => m.id !== id);
      emit('marqueurs:change', projet.marqueurs);
      fait.closest('div[style*="border-left"]').style.opacity = '0.3';
      fait.remove();
    }
  });
}

function pageHtml(nomVideo, titre) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Relecture — ${esc(titre)}</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #0b0f14; color: #e6edf3; font: 15px/1.5 system-ui, -apple-system, Segoe UI, sans-serif; display: grid; grid-template-columns: 1fr 380px; min-height: 100vh; }
  main { display: flex; flex-direction: column; align-items: center; padding: 20px; gap: 12px; }
  video { max-width: 100%; max-height: 80vh; border-radius: 10px; background: #000; box-shadow: 0 10px 40px rgba(0,0,0,.6); }
  .barre { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  button { border: 0; padding: 10px 14px; border-radius: 8px; cursor: pointer; font-weight: 600; color: #fff; font-size: 14px; }
  .b-info { background: #14C38E; } .b-change { background: #F5A524; }
  .b-question { background: #38BDF8; color: #0b0f14; } .b-bloquant { background: #EF4444; }
  aside { background: #11161d; border-left: 1px solid #1f2937; padding: 16px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; max-height: 100vh; position: sticky; top: 0; }
  h1 { font-size: 16px; margin: 0 0 4px; }
  .aide { font-size: 12px; color: #94a3b8; margin: 0 0 8px; }
  .note { background: #1a2230; border-left: 4px solid #14C38E; padding: 8px 10px; border-radius: 6px; display: flex; flex-direction: column; gap: 4px; }
  .note.change { border-color: #F5A524; } .note.question { border-color: #38BDF8; } .note.bloquant { border-color: #EF4444; }
  .note-tete { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #94a3b8; }
  .note-tete button { background: transparent; color: #94a3b8; padding: 2px 6px; font-size: 12px; }
  .note-tete .tc { color: #14C38E; font-family: ui-monospace, monospace; cursor: pointer; font-weight: 600; }
  .note textarea { width: 100%; background: #0b0f14; color: #e6edf3; border: 1px solid #1f2937; border-radius: 4px; padding: 6px; font: inherit; resize: vertical; min-height: 44px; box-sizing: border-box; }
  .pied { position: sticky; bottom: 0; background: #11161d; padding-top: 8px; display: flex; gap: 8px; }
  .pied button { flex: 1; background: #14C38E; }
  .pied .export-json { background: #0ea5e9; }
  .vide { color: #64748b; text-align: center; padding: 20px; font-style: italic; }
</style>
</head>
<body>
<main>
  <video id="v" controls src="${esc(nomVideo)}"></video>
  <div class="barre">
    <button class="b-info" data-type="info">+ Note (info)</button>
    <button class="b-change" data-type="change">+ Changement à faire</button>
    <button class="b-question" data-type="question">+ Question</button>
    <button class="b-bloquant" data-type="bloquant">+ Bloquant</button>
  </div>
  <div style="color:#64748b;font-size:13px">Astuce : touche <b>N</b> pour ajouter une note à l'instant courant.</div>
</main>
<aside>
  <h1>Notes — ${esc(titre)}</h1>
  <p class="aide">Chaque note est attachée à un instant de la vidéo. Clique sur l'horodatage pour y revenir. Quand c'est fini, clique "Exporter les notes" et renvoie le .json au monteur.</p>
  <div id="liste"></div>
  <div class="pied">
    <button class="export-json" id="btn-export">💾 Exporter les notes (JSON)</button>
  </div>
</aside>
<script>
  const v = document.getElementById('v');
  const liste = document.getElementById('liste');
  const CLE = 'cutbox-relecture:${esc(titre)}';
  let notes = [];
  try { notes = JSON.parse(localStorage.getItem(CLE) || '[]'); } catch {}

  const fmt = (ms) => {
    const t = Math.floor(ms / 1000);
    const h = String(Math.floor(t / 3600)).padStart(2, '0');
    const m = String(Math.floor(t / 60) % 60).padStart(2, '0');
    const s = String(t % 60).padStart(2, '0');
    const c = String(Math.floor((ms % 1000) / 10)).padStart(2, '0');
    return \`\${h}:\${m}:\${s}.\${c}\`;
  };

  const sauver = () => { localStorage.setItem(CLE, JSON.stringify(notes)); };
  const uid = () => 'n_' + Math.random().toString(36).slice(2, 10);

  function rendre() {
    notes.sort((a, b) => a.ms - b.ms);
    liste.innerHTML = notes.length ? '' : '<div class="vide">Aucune note. Lance la vidéo et clique un des boutons pour ajouter.</div>';
    for (const n of notes) {
      const d = document.createElement('div');
      d.className = 'note ' + n.type;
      d.innerHTML = \`
        <div class="note-tete">
          <span class="tc" data-ms="\${n.ms}">\${fmt(n.ms)} · \${n.type}</span>
          <button data-del="\${n.id}">✕</button>
        </div>
        <textarea data-id="\${n.id}" placeholder="Décris ce qui doit changer…">\${n.texte.replace(/</g,'&lt;')}</textarea>
      \`;
      liste.appendChild(d);
    }
  }

  liste.addEventListener('click', (e) => {
    const tc = e.target.closest('.tc');
    if (tc) { v.currentTime = Number(tc.dataset.ms) / 1000; v.play().catch(()=>{}); return; }
    const del = e.target.closest('[data-del]');
    if (del) { notes = notes.filter((n) => n.id !== del.dataset.del); sauver(); rendre(); }
  });
  liste.addEventListener('input', (e) => {
    const ta = e.target.closest('textarea[data-id]');
    if (!ta) return;
    const n = notes.find((x) => x.id === ta.dataset.id);
    if (n) { n.texte = ta.value; sauver(); }
  });

  document.querySelectorAll('.barre button').forEach((b) => {
    b.addEventListener('click', () => ajouter(b.dataset.type));
  });

  function ajouter(type) {
    const ms = Math.round((v.currentTime || 0) * 1000);
    notes.push({ id: uid(), ms, type, texte: '', auteur: 'client' });
    sauver(); rendre();
    setTimeout(() => {
      const ta = liste.querySelector('textarea[data-id="' + notes[notes.length-1].id + '"]');
      ta?.focus();
    }, 20);
  }

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); ajouter('change'); }
    if (e.key === ' ') { e.preventDefault(); v.paused ? v.play() : v.pause(); }
  });

  document.getElementById('btn-export').addEventListener('click', () => {
    const payload = { projet: ${JSON.stringify(titre)}, exporte_le: new Date().toISOString(), notes };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = ${JSON.stringify(titre)} + '-notes.json';
    a.click();
  });

  rendre();
</script>
</body>
</html>`;
}
