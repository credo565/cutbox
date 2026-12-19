// Onglet Texte : grille de modèles prêts à l'emploi.
// Clic ou glisser sur la timeline crée un clip texte avec le style du modèle.

import { MODELES_TEXTE, CATEGORIES_MODELES, trouverModele } from './textes-modeles.js';
import { ajouterTexteIci } from './sous-titres.js';
import { getTeteMs } from './timeline.js';
import { demarrerGlisser } from './drag.js';
import { projet, ajouterClip, STYLE_TEXTE_DEFAUT } from './projet.js';
import { emit } from './events.js';

function pisteTexte() {
  let p = projet.pistes.find((x) => x.type === 'texte');
  if (!p) {
    p = { id: 't1', type: 'texte', nom: 'Sous-titres', verrou: false, muet: false, cache: false, clips: [] };
    projet.pistes.push(p);
  }
  return p;
}

function posePresetAuPlayhead(m) {
  const piste = pisteTexte();
  const clip = ajouterClip(piste.id, {
    debut_ms: Math.max(0, getTeteMs()),
    duree_ms: 2500,
    texte: m.texte,
    style: { ...STYLE_TEXTE_DEFAUT, ...m.style },
  });
  emit('clip:selection', { clip, piste });
}

function carteModele(m) {
  const c = document.createElement('button');
  c.className = 'preset-carte preset-texte';
  const s = m.style;
  const bg = s.fond || 'rgba(0,0,0,0)';
  const align = s.align === 'left' ? 'flex-start' : s.align === 'right' ? 'flex-end' : 'center';
  const pos = s.position === 'haut' ? 'flex-start' : s.position === 'centre' ? 'center' : 'flex-end';
  c.innerHTML = `
    <div class="preset-apercu txt-apercu">
      <div class="txt-scene" style="justify-content:${pos};align-items:${align}">
        <span class="txt-echantillon" style="
          font-family:${s.police};
          font-weight:${s.gras ? '700' : '400'};
          font-style:${s.italique ? 'italic' : 'normal'};
          color:${s.couleur};
          background:${bg};
          padding:${bg === 'rgba(0,0,0,0)' ? '0' : '2px 6px'};
          text-align:${s.align};
          font-size: ${Math.max(10, Math.min(18, s.taille / 6))}px;
          line-height:1.1;
          white-space:pre-wrap;
        ">${m.texte.replace(/</g,'&lt;')}</span>
      </div>
    </div>
    <div class="preset-nom">${m.nom}</div>
  `;
  c.addEventListener('click', () => posePresetAuPlayhead(m));
  // Glisser : charge { type:'texte', modele_id }
  c.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const x0 = ev.clientX, y0 = ev.clientY;
    const onMove = (p) => {
      if (Math.hypot(p.clientX - x0, p.clientY - y0) > 4) {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        demarrerGlisser(p, { type: 'texte', modele_id: m.id }, m.nom);
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
  return c;
}

export function monterTextes(container) {
  container.innerHTML = '';
  const barre = document.createElement('div');
  barre.className = 'bib-etat';
  barre.textContent = 'Clique ou glisse un modèle sur la timeline pour l\'ajouter.';
  container.appendChild(barre);
  for (const cat of CATEGORIES_MODELES) {
    const titre = document.createElement('div');
    titre.className = 'txt-section-titre';
    titre.textContent = cat;
    container.appendChild(titre);
    const g = document.createElement('div');
    g.className = 'preset-grille';
    for (const m of MODELES_TEXTE.filter((x) => x.categorie === cat)) g.appendChild(carteModele(m));
    container.appendChild(g);
  }
}

// Dépose d'un modèle texte depuis la bibliothèque sur la timeline.
export function poserModeleSurTimeline(modele_id, debut_ms) {
  const m = trouverModele(modele_id);
  if (!m) return null;
  const piste = pisteTexte();
  const clip = ajouterClip(piste.id, {
    debut_ms: Math.max(0, Math.round(debut_ms)),
    duree_ms: 2500,
    texte: m.texte,
    style: { ...STYLE_TEXTE_DEFAUT, ...m.style },
  });
  emit('clip:selection', { clip, piste });
  return clip;
}
