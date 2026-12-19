// Gestion des ratios et résolutions de sortie.

import { projet } from './projet.js';
import { emit } from './events.js';

export const RATIOS = {
  'originale': { l: 0, h: 0, etiquette: 'Originale' },  // suit le média
  'personnalise': { l: 0, h: 0, etiquette: 'Personnalisé…' },
  '16:9':  { l: 1920, h: 1080, etiquette: '16:9 · paysage' },
  '4:3':   { l: 1440, h: 1080, etiquette: '4:3 · classique' },
  '2.35:1':{ l: 2540, h: 1080, etiquette: '2.35:1 · cinéma' },
  '2:1':   { l: 2160, h: 1080, etiquette: '2:1 · univisium' },
  '1.85:1':{ l: 2000, h: 1080, etiquette: '1.85:1 · cinéma' },
  '9:16':  { l: 1080, h: 1920, etiquette: '9:16 · vertical' },
  '3:4':   { l: 1080, h: 1440, etiquette: '3:4 · portrait' },
  '4:5':   { l: 1080, h: 1350, etiquette: '4:5 · Instagram' },
  '5.8"':  { l: 1125, h: 2436, etiquette: '5,8 pouces · iPhone' },
  '1:1':   { l: 1080, h: 1080, etiquette: '1:1 · carré' },
};

export function appliquerRatio(nom) {
  const r = RATIOS[nom];
  if (!r) return;
  if (nom === 'originale') {
    // Trouver le premier média vidéo et prendre ses dimensions
    const m = projet.medias.find((x) => x.type === 'video' && x.largeur && x.hauteur);
    if (m) {
      projet.ratio = 'originale';
      projet.resolution = { l: m.largeur, h: m.hauteur };
      emit('ratio:change', { nom, resolution: projet.resolution });
    } else {
      alert('Importe d\'abord un média pour utiliser le ratio Originale.');
    }
    return;
  }
  if (nom === 'personnalise') {
    const txt = prompt('Résolution personnalisée (largeur×hauteur, ex. 1080x1920) :', `${projet.resolution.l}x${projet.resolution.h}`);
    if (!txt) return;
    const m = txt.match(/^(\d+)\s*[x×]\s*(\d+)$/i);
    if (!m) { alert('Format attendu : largeur x hauteur'); return; }
    projet.ratio = 'personnalise';
    projet.resolution = { l: Number(m[1]), h: Number(m[2]) };
    emit('ratio:change', { nom, resolution: projet.resolution });
    return;
  }
  projet.ratio = nom;
  projet.resolution = { l: r.l, h: r.h };
  emit('ratio:change', { nom, resolution: projet.resolution });
}

export function monterSelecteurRatio(container) {
  const select = document.createElement('select');
  select.className = 'ratio-select';
  select.title = 'Format d\'image';
  for (const [nom, r] of Object.entries(RATIOS)) {
    const opt = document.createElement('option');
    opt.value = nom;
    opt.textContent = r.etiquette;
    if (nom === projet.ratio) opt.selected = true;
    select.appendChild(opt);
  }
  select.addEventListener('change', () => appliquerRatio(select.value));
  container.appendChild(select);
}
