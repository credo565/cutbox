// Barre d'outils personnalisable au-dessus de la timeline. L'utilisateur
// choisit lesquels garder visibles ; le choix est stocké dans localStorage.

import { ACTIONS, executer } from './actions.js';
import { getComboPour } from './raccourcis.js';
import { options as optionsTl, zoomAvant, zoomArriere, getPxParSeconde, setPxParSeconde } from './timeline.js';
import { on } from './events.js';

const CLE = 'cutbox-barre-outils';

// Disposition calquée sur CapCut (frame par frame de la vidéo du 14 déc).
// pos "droite" : poussé à droite de la barre, après le ressort.
const GROUPES = [
  { pos: 'gauche', ids: ['nouvelle-piste-video'] },
  { pos: 'gauche', ids: ['mode-selection'] },
  { pos: 'gauche', ids: ['annuler', 'retablir'] },
  { pos: 'gauche', ids: ['diviser', 'supprimer-gauche', 'supprimer-droite'] },
  { pos: 'gauche', ids: ['supprimer', 'marqueur', 'extension-ia', 'edition-pen'] },
  { pos: 'droite', ids: ['enregistrer-voix'] },
  { pos: 'droite', ids: ['lien-audio', 'aimant', 'grouper', 'tout-diviser'] },
  { pos: 'droite', ids: ['recadrer'] },
  { pos: 'droite-zoom' }, // emplacement du slider de zoom
];
const DEFAUT = GROUPES.filter((g) => g.ids).flatMap((g) => g.ids);

function charger() {
  const brut = localStorage.getItem(CLE);
  if (!brut) return [...DEFAUT];
  try {
    const l = JSON.parse(brut);
    return Array.isArray(l) ? l : [...DEFAUT];
  } catch (_) { return [...DEFAUT]; }
}

function sauver(liste) {
  localStorage.setItem(CLE, JSON.stringify(liste));
}

let conteneur;
let visibles = charger();

export function monterBarreOutils(container) {
  conteneur = container;
  rendre();
  on('options:change', majEtats);
}

function majEtats() {
  if (!conteneur) return;
  const btAimant = conteneur.querySelector('[data-action="aimant"]');
  btAimant?.classList.toggle('actif', !!optionsTl.aimant);
  const btLien = conteneur.querySelector('[data-action="lien-audio"]');
  btLien?.classList.toggle('actif', !!optionsTl.lien_audio);
  const btSel = conteneur.querySelector('[data-action="mode-selection"]');
  const btDiv = conteneur.querySelector('[data-action="mode-division"]');
  btSel?.classList.toggle('actif', optionsTl.mode === 'selection');
  btDiv?.classList.toggle('actif', optionsTl.mode === 'division');
}

function ajouterBouton(parent, id) {
  const a = ACTIONS[id];
  if (!a) return;
  // Cas spécial : le bouton "mode-selection" devient un bouton avec dropdown ⌄
  if (id === 'mode-selection') { ajouterBoutonMode(parent); return; }
  const combo = getComboPour(id);
  const bt = document.createElement('button');
  bt.className = 'bo-bouton';
  bt.title = combo ? `${a.nom} (${combo})` : a.nom;
  bt.innerHTML = `<span class="bo-ico">${a.icone}</span>`;
  bt.dataset.action = id;
  bt.addEventListener('click', () => executer(id));
  parent.appendChild(bt);
}

function ajouterBoutonMode(parent) {
  const SOUS_MODES = [
    { id: 'mode-selection',         ico: '↖' },
    { id: 'mode-division',          ico: '|≀' },
    { id: 'mode-selection-gauche',  ico: '◁' },
    { id: 'mode-selection-droite',  ico: '▷' },
  ];
  const wrap = document.createElement('span');
  wrap.className = 'bo-mode-wrap';
  const bt = document.createElement('button');
  bt.className = 'bo-bouton bo-mode-principal';
  bt.dataset.action = 'mode-selection';
  const a = ACTIONS['mode-selection'];
  bt.title = `${a.nom} (${getComboPour('mode-selection')})`;
  bt.innerHTML = `<span class="bo-ico">${a.icone}</span>`;
  bt.addEventListener('click', () => executer('mode-selection'));
  const chev = document.createElement('button');
  chev.className = 'bo-bouton bo-mode-chevron';
  chev.title = 'Choisir un mode';
  chev.innerHTML = '<span class="bo-ico">⌄</span>';
  chev.addEventListener('click', (e) => {
    e.stopPropagation();
    const existant = document.querySelector('.bo-menu');
    if (existant) { existant.remove(); return; }
    const menu = document.createElement('div');
    menu.className = 'bo-menu';
    for (const sm of SOUS_MODES) {
      const act = ACTIONS[sm.id];
      if (!act) continue;
      const ligne = document.createElement('button');
      ligne.className = 'bo-menu-item';
      ligne.innerHTML = `<span class="bo-ico">${sm.ico}</span> <span>${act.nom}</span> <span class="bo-combo">${getComboPour(sm.id) || ''}</span>`;
      ligne.addEventListener('click', () => { executer(sm.id); menu.remove(); });
      menu.appendChild(ligne);
    }
    const rect = chev.getBoundingClientRect();
    menu.style.position = 'fixed';
    menu.style.left = `${rect.left}px`;
    menu.style.top = `${rect.bottom + 2}px`;
    document.body.appendChild(menu);
    const fermer = (ev) => { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener('pointerdown', fermer); } };
    setTimeout(() => document.addEventListener('pointerdown', fermer), 0);
  });
  wrap.appendChild(bt);
  wrap.appendChild(chev);
  parent.appendChild(wrap);
}

function rendre() {
  conteneur.innerHTML = '';
  conteneur.classList.add('bo-conteneur');
  // Groupes à gauche
  for (const g of GROUPES.filter((x) => x.pos === 'gauche')) {
    const bloc = document.createElement('div');
    bloc.className = 'bo-groupe';
    let nb = 0;
    for (const id of g.ids) if (visibles.includes(id)) { ajouterBouton(bloc, id); nb++; }
    if (nb) conteneur.appendChild(bloc);
  }
  // Outils visibles mais non catalogués
  const vus = new Set(GROUPES.flatMap((g) => g.ids));
  const autres = visibles.filter((id) => !vus.has(id));
  if (autres.length) {
    const bloc = document.createElement('div');
    bloc.className = 'bo-groupe';
    for (const id of autres) ajouterBouton(bloc, id);
    conteneur.appendChild(bloc);
  }
  // Espace flex pour pousser le groupe droite
  const sep = document.createElement('div');
  sep.className = 'bo-ressort';
  conteneur.appendChild(sep);
  // Groupes à droite
  for (const g of GROUPES.filter((x) => x.pos === 'droite')) {
    const bloc = document.createElement('div');
    bloc.className = 'bo-groupe';
    let nb = 0;
    for (const id of g.ids) if (visibles.includes(id)) { ajouterBouton(bloc, id); nb++; }
    if (nb) conteneur.appendChild(bloc);
  }
  // Groupe zoom : bouton -, slider, bouton +
  if (GROUPES.some((g) => g.pos === 'droite-zoom')) {
    const zoomBloc = document.createElement('div');
    zoomBloc.className = 'bo-groupe bo-zoom';
    const btM = document.createElement('button');
    btM.className = 'bo-bouton';
    btM.title = 'Zoom arrière (1)';
    btM.innerHTML = '<span class="bo-ico">⊖</span>';
    btM.addEventListener('click', () => { zoomArriere(); majSlider(); });
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'bo-zoom-slider';
    slider.min = '10'; slider.max = '300'; slider.step = '1';
    slider.value = String(getPxParSeconde ? getPxParSeconde() : 50);
    slider.title = 'Zoom timeline';
    slider.addEventListener('input', () => { setPxParSeconde(Number(slider.value)); });
    const btP = document.createElement('button');
    btP.className = 'bo-bouton';
    btP.title = 'Zoom avant (2)';
    btP.innerHTML = '<span class="bo-ico">⊕</span>';
    btP.addEventListener('click', () => { zoomAvant(); majSlider(); });
    function majSlider() { slider.value = String(getPxParSeconde()); }
    on('timeline:change', majSlider);
    zoomBloc.appendChild(btM);
    zoomBloc.appendChild(slider);
    zoomBloc.appendChild(btP);
    conteneur.appendChild(zoomBloc);
  }
  // Bouton ⚙ pour personnaliser, tout à droite
  const plus = document.createElement('button');
  plus.className = 'bo-bouton bo-plus';
  plus.title = 'Personnaliser la barre d’outils';
  plus.textContent = '⚙';
  plus.addEventListener('click', ouvrirPersonnalisation);
  conteneur.appendChild(plus);
  majEtats();
}

function ouvrirPersonnalisation() {
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <h3>Personnaliser la barre d’outils</h3>
    <p class="aide">Coche les outils que tu veux garder visibles au-dessus de la timeline.</p>
    <div class="bo-liste" id="bo-liste"></div>
    <div class="modal-boutons">
      <button class="btn btn-ghost" id="bo-reset">Réinitialiser</button>
      <div style="flex:1"></div>
      <button class="btn btn-primary" id="bo-ok">Valider</button>
    </div>
  `;
  fond.appendChild(modal);
  document.body.appendChild(fond);
  const liste = modal.querySelector('#bo-liste');
  for (const [id, a] of Object.entries(ACTIONS)) {
    if (a.categorie === 'fichier' || a.categorie === 'lecture' || id === 'personnaliser-raccourcis') continue;
    const ligne = document.createElement('label');
    ligne.className = 'bo-choix';
    const coche = document.createElement('input');
    coche.type = 'checkbox';
    coche.checked = visibles.includes(id);
    coche.addEventListener('change', () => {
      if (coche.checked && !visibles.includes(id)) visibles.push(id);
      else if (!coche.checked) visibles = visibles.filter((x) => x !== id);
    });
    ligne.appendChild(coche);
    const span = document.createElement('span');
    span.textContent = `${a.icone}  ${a.nom}`;
    ligne.appendChild(span);
    liste.appendChild(ligne);
  }
  modal.querySelector('#bo-reset').addEventListener('click', () => { visibles = [...DEFAUT]; fond.remove(); sauver(visibles); rendre(); });
  modal.querySelector('#bo-ok').addEventListener('click', () => { sauver(visibles); rendre(); fond.remove(); });
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
}
