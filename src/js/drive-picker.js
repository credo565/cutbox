// Picker Google Drive : liste les fichiers vidéo/audio/image, télécharge
// en local (dans le cache Cutbox) et les ajoute aux Médias du projet.

import { getAccessToken, estConnecte, connecterAvecGoogle } from './compte-google.js';
import { importerDepuisChemins } from './medias.js';
import { invoke } from '@tauri-apps/api/core';
import { writeFile } from '@tauri-apps/plugin-fs';

const TYPES = [
  "video/mp4", "video/quicktime", "video/webm", "video/x-matroska",
  "audio/mpeg", "audio/mp4", "audio/wav", "audio/x-wav",
  "image/jpeg", "image/png", "image/webp",
];

async function listerFichiers({ q = '', pageToken = '' } = {}) {
  const tok = await getAccessToken();
  const filtres = TYPES.map((t) => `mimeType='${t}'`).join(' or ');
  let query = `(${filtres}) and trashed=false`;
  if (q) query += ` and name contains '${q.replace(/'/g, "\\'")}'`;
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.search = new URLSearchParams({
    q: query,
    fields: 'nextPageToken,files(id,name,mimeType,size,thumbnailLink,videoMediaMetadata,imageMediaMetadata,iconLink,modifiedTime)',
    pageSize: '30',
    orderBy: 'modifiedTime desc',
    pageToken,
  }).toString();
  const r = await fetch(url, { headers: { Authorization: `Bearer ${tok}` } });
  if (!r.ok) throw new Error(`Drive ${r.status}`);
  return r.json();
}

async function telechargerFichier(f) {
  const tok = await getAccessToken();
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  if (!r.ok) throw new Error(`Téléchargement ${r.status}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  const cacheDir = await invoke('chemin_cache');
  const chemin = `${cacheDir}/${f.id}_${f.name.replace(/[\\/:*?"<>|]/g, '_')}`;
  await writeFile(chemin, buf);
  return chemin;
}

export async function ouvrirPickerDrive() {
  if (!estConnecte()) {
    if (!confirm('Pas connecté à Google. Se connecter maintenant ?')) return;
    await connecterAvecGoogle();
    if (!estConnecte()) return;
  }

  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal" style="max-width:720px;width:92vw">
      <div class="modal-tete"><h2>📁 Google Drive</h2><button class="modal-fermer" data-fermer>×</button></div>
      <div class="modal-corps">
        <div style="display:flex;gap:8px;margin-bottom:10px">
          <input id="dp-q" placeholder="Filtrer par nom…" style="flex:1" />
          <button class="btn" id="dp-refresh">↻</button>
        </div>
        <div id="dp-liste" style="max-height:60vh;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px"></div>
      </div>
    </div>
  `;
  document.body.appendChild(fond);
  fond.querySelector('[data-fermer]').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });

  const liste = fond.querySelector('#dp-liste');
  const input = fond.querySelector('#dp-q');

  async function recharger() {
    liste.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#94a3b8;padding:20px">Chargement…</div>';
    try {
      const d = await listerFichiers({ q: input.value.trim() });
      liste.innerHTML = '';
      if (!d.files?.length) {
        liste.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#94a3b8;padding:20px">Aucun fichier.</div>';
        return;
      }
      for (const f of d.files) {
        const c = document.createElement('div');
        const kind = f.mimeType.startsWith('video') ? '🎥' : f.mimeType.startsWith('audio') ? '🎵' : '🖼';
        const taille = f.size ? `${(f.size / 1024 / 1024).toFixed(1)} Mo` : '—';
        c.style.cssText = 'background:#1a2230;border-radius:8px;padding:8px;cursor:pointer;display:flex;flex-direction:column;gap:4px;transition:background .1s';
        c.innerHTML = `
          <div style="aspect-ratio:16/9;background:#0b0f14 center/cover no-repeat url('${f.thumbnailLink || ''}');border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:32px">${f.thumbnailLink ? '' : kind}</div>
          <div style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${f.name.replace(/"/g, '&quot;')}">${kind} ${f.name}</div>
          <div style="font-size:11px;color:#94a3b8">${taille}</div>
        `;
        c.addEventListener('mouseenter', () => (c.style.background = '#243040'));
        c.addEventListener('mouseleave', () => (c.style.background = '#1a2230'));
        c.addEventListener('click', async () => {
          c.style.opacity = '0.5';
          c.querySelector('div:last-child').textContent = '⏳ Téléchargement…';
          try {
            const chemin = await telechargerFichier(f);
            // importerDepuisChemins calcule la durée, la vignette, le type, le src — tout ce qu'il faut.
            const ajoutes = await importerDepuisChemins([chemin]);
            if (!ajoutes?.length) throw new Error('Format non reconnu par Cutbox');
            c.querySelector('div:last-child').textContent = '✓ Importé';
            setTimeout(() => (c.style.opacity = '1'), 600);
          } catch (e) {
            c.querySelector('div:last-child').textContent = `❌ ${e.message || e}`;
            c.style.opacity = '1';
          }
        });
        liste.appendChild(c);
      }
    } catch (e) {
      liste.innerHTML = `<div style="grid-column:1/-1;color:#EF4444;padding:20px">Erreur : ${e.message || e}</div>`;
    }
  }

  let t;
  input.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(recharger, 400);
  });
  fond.querySelector('#dp-refresh').addEventListener('click', recharger);
  recharger();
}
