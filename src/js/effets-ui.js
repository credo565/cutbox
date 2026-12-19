// Grilles de presets Filtres / Effets / Transitions. Clique un carreau pour
// appliquer au clip sélectionné ; indicateur d'actif.

import {
  FILTRES, EFFETS, TRANSITIONS,
  appliquerFiltre, basculerEffet, appliquerTransition, cssAperçu,
} from './effets.js';
import { on } from './events.js';
import { getSelection } from './timeline.js';
import { urlPour } from './sujet-apercu.js';
import { getReglage, ouvrirReglages } from './reglages.js';
import { demarrerGlisser } from './drag.js';

function bandeauCle(_container) { /* plus besoin : les aperçus marchent sans clé */ }

function selClip() {
  const s = getSelection();
  return s?.piste.type !== 'texte' ? s?.clip : null;
}

function imgSujet(classe, styleFiltre = '') {
  return `<img class="sujet ${classe}" referrerpolicy="no-referrer" alt="" ${styleFiltre ? `style="filter:${styleFiltre}"` : ''}/>`;
}
function spinnerHtml() {
  return `<span class="preset-loader"><img src="/icones/icone-sombre.svg" alt=""/></span>`;
}
function chargerImg(el, requete) {
  if (!el || !requete) return;
  const apercu = el.closest('.preset-apercu');
  apercu?.classList.add('charge');
  el.addEventListener('load', () => apercu?.classList.remove('charge'), { once: true });
  el.addEventListener('error', () => { apercu?.classList.remove('charge'); apercu?.classList.add('sans-photo'); }, { once: true });
  urlPour(requete).then((url) => {
    if (!url) { apercu?.classList.remove('charge'); apercu?.classList.add('sans-photo'); return; }
    el.src = url;
  }).catch(() => { apercu?.classList.remove('charge'); apercu?.classList.add('sans-photo'); });
}

function carteFiltre(f, actif, surClic) {
  const c = document.createElement('button');
  c.className = 'preset-carte' + (actif ? ' actif' : '');
  c.innerHTML = `
    <div class="preset-apercu">
      ${imgSujet('', f.css)}
      ${spinnerHtml()}
    </div>
    <div class="preset-nom">${f.nom}</div>
  `;
  chargerImg(c.querySelector('img.sujet'), f.requete);
  c.addEventListener('click', surClic);
  return c;
}

function carteEffet(e, actif, surClic) {
  const c = document.createElement('button');
  c.className = 'preset-carte preset-effet effet-' + e.id + (actif ? ' actif' : '');
  c.innerHTML = `
    <div class="preset-apercu">
      ${imgSujet('sujet-effet')}
      ${spinnerHtml()}
    </div>
    <div class="preset-nom">${e.nom}</div>
  `;
  chargerImg(c.querySelector('img.sujet'), e.requete);
  // Clic = toggle sur le clip sélectionné (comportement existant).
  // Pointerdown + glisser = dépose un clip effet sur la timeline.
  c.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || e.id === 'aucun') return;
    const x0 = ev.clientX, y0 = ev.clientY;
    const onMove = (m) => {
      if (Math.hypot(m.clientX - x0, m.clientY - y0) > 4) {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        demarrerGlisser(m, { type: 'effet', effet_id: e.id }, `Effet : ${e.nom}`);
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
  c.addEventListener('click', surClic);
  return c;
}

function carteTransition(t, actif, surClic) {
  const c = document.createElement('button');
  c.className = 'preset-carte preset-transition trans-' + t.id + (actif ? ' actif' : '');
  c.innerHTML = `
    <div class="preset-apercu">
      ${imgSujet('sujet-a')}
      ${imgSujet('sujet-b')}
      ${spinnerHtml()}
    </div>
    <div class="preset-nom">${t.nom}</div>
  `;
  chargerImg(c.querySelector('img.sujet-a'), t.requeteA);
  chargerImg(c.querySelector('img.sujet-b'), t.requeteB);
  // Glisser une transition = la poser sur la jonction la plus proche entre deux clips.
  c.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || t.id === 'aucune') return;
    const x0 = ev.clientX, y0 = ev.clientY;
    const onMove = (m) => {
      if (Math.hypot(m.clientX - x0, m.clientY - y0) > 4) {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        demarrerGlisser(m, { type: 'transition', transition_id: t.id }, `Transition : ${t.nom}`);
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
  c.addEventListener('click', surClic);
  return c;
}

export function monterFiltres(container) {
  function rendre() {
    const clip = selClip();
    const actif = clip?.filtre || 'aucun';
    container.innerHTML = '';
    bandeauCle(container);
    if (!clip) { const h = document.createElement('div'); h.className = 'bib-etat'; h.textContent = 'Sélectionne un clip vidéo pour appliquer un filtre.'; container.appendChild(h); }
    const g = document.createElement('div');
    g.className = 'preset-grille';
    for (const f of FILTRES) g.appendChild(carteFiltre(f, actif === f.id, () => { if (appliquerFiltre(f.id)) rendre(); }));
    container.appendChild(g);
  }
  rendre();
  on('clip:selection', rendre);
  on('timeline:change', rendre);
}

export function monterEffets(container) {
  function rendre() {
    const clip = selClip();
    const actifs = clip?.effets || [];
    container.innerHTML = '';
    bandeauCle(container);
    if (!clip) { const h = document.createElement('div'); h.className = 'bib-etat'; h.textContent = 'Sélectionne un clip vidéo pour y poser un effet.'; container.appendChild(h); }
    const g = document.createElement('div');
    g.className = 'preset-grille';
    for (const e of EFFETS) g.appendChild(carteEffet(e, actifs.includes(e.id), () => { if (basculerEffet(e.id)) rendre(); }));
    container.appendChild(g);
  }
  rendre();
  on('clip:selection', rendre);
  on('timeline:change', rendre);
}

export function monterTransitions(container) {
  function rendre() {
    const clip = selClip();
    const actif = clip?.transition_sortie?.type || 'aucune';
    container.innerHTML = '';
    bandeauCle(container);
    if (!clip) { const h = document.createElement('div'); h.className = 'bib-etat'; h.textContent = 'Sélectionne un clip vidéo : la transition s\'applique entre ce clip et le suivant.'; container.appendChild(h); }
    const g = document.createElement('div');
    g.className = 'preset-grille';
    for (const t of TRANSITIONS) g.appendChild(carteTransition(t, actif === t.id, () => { if (appliquerTransition(t.id)) rendre(); }));
    container.appendChild(g);
  }
  rendre();
  on('clip:selection', rendre);
  on('timeline:change', rendre);
}
