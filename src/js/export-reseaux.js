// Export direct vers les réseaux sociaux : on exporte la vidéo avec le préréglage
// adapté (9:16 pour TikTok/Reels/Shorts, 16:9 pour YouTube), puis on ouvre
// la page de dépôt du réseau dans une webview intégrée. L'utilisateur glisse
// le fichier dans le site, connecté à son compte comme sur un navigateur normal.

import { projet } from './projet.js';

const PRESETS = {
  tiktok: {
    nom: 'TikTok',
    ratio: '9:16',
    resolution: { l: 1080, h: 1920 },
    upload: 'https://www.tiktok.com/upload',
    conseils: 'Ratio 9:16, durée 15 s à 3 min, ne pas dépasser 287 Mo',
  },
  reels: {
    nom: 'Instagram Reels',
    ratio: '9:16',
    resolution: { l: 1080, h: 1920 },
    upload: 'https://www.instagram.com/',
    conseils: 'Ratio 9:16, durée 15 à 90 s, pas plus de 4 Go. Clique "Create" dans la fenêtre.',
  },
  shorts: {
    nom: 'YouTube Shorts',
    ratio: '9:16',
    resolution: { l: 1080, h: 1920 },
    upload: 'https://studio.youtube.com/channel/UC/videos/upload',
    conseils: 'Ratio 9:16, durée max 60 s, doit contenir #Shorts dans le titre',
  },
  youtube: {
    nom: 'YouTube (long)',
    ratio: '16:9',
    resolution: { l: 1920, h: 1080 },
    upload: 'https://studio.youtube.com/channel/UC/videos/upload',
    conseils: 'Ratio 16:9 recommandé',
  },
  insta_post: {
    nom: 'Instagram Post',
    ratio: '1:1',
    resolution: { l: 1080, h: 1080 },
    upload: 'https://www.instagram.com/',
    conseils: 'Ratio 1:1, durée max 60 s',
  },
  insta_portrait: {
    nom: 'Instagram Portrait',
    ratio: '4:5',
    resolution: { l: 1080, h: 1350 },
    upload: 'https://www.instagram.com/',
    conseils: 'Ratio 4:5',
  },
};

async function ouvrirSite(url, titre) {
  try {
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
    new WebviewWindow(`up-${Date.now()}`, { url, title: titre, width: 1200, height: 800 });
  } catch {
    window.open(url, '_blank');
  }
}

export async function exporterPour(presetId) {
  const p = PRESETS[presetId];
  if (!p) return;
  // Change le ratio du projet si besoin
  if (projet.ratio !== p.ratio) {
    if (!confirm(`Le préréglage ${p.nom} utilise ${p.ratio}. Changer le ratio du projet avant l'export ?`)) return;
    projet.ratio = p.ratio;
    projet.resolution = p.resolution;
  }
  const { exporter } = await import('./export.js');
  await exporter();
  // Après l'export, propose d'ouvrir le site d'upload
  if (confirm(`Export terminé.\n\n${p.conseils}\n\nOuvrir ${p.nom} pour téléverser ?`)) {
    ouvrirSite(p.upload, p.nom);
  }
}

export function ouvrirReseauxModal() {
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal modal-large">
      <h3>Export direct réseaux sociaux</h3>
      <p class="aide">Cutbox exporte avec le ratio adapté puis t'emmène sur la page de dépôt. Ton compte est déjà connecté dans Mes services.</p>
      <div class="reseaux-grille">
        ${Object.entries(PRESETS).map(([id, p]) => `
          <button class="reseau-carte" data-r="${id}">
            <div class="reseau-ratio reseau-${p.ratio.replace(':','-')}"></div>
            <div><div class="reseau-nom">${p.nom}</div><div class="reseau-sous">${p.ratio}</div></div>
          </button>
        `).join('')}
      </div>
      <div class="modal-boutons">
        <div style="flex:1"></div>
        <button class="btn" data-fermer>Fermer</button>
      </div>
    </div>
  `;
  document.body.appendChild(fond);
  fond.querySelectorAll('[data-r]').forEach((b) => {
    b.addEventListener('click', async () => {
      fond.remove();
      await exporterPour(b.dataset.r);
    });
  });
  fond.querySelector('[data-fermer]').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
}
