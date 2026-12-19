// Annuler / Rétablir : snapshot JSON du projet à chaque action.
// Simple et fiable, suffisant pour la couche 1.

import { projet } from './projet.js';
import { emit } from './events.js';

const pile = [];
const refaire = [];
const MAX = 50;

function cloner() {
  return JSON.parse(JSON.stringify(projet));
}

function restaurer(snapshot) {
  Object.assign(projet, snapshot);
  emit('timeline:change', projet.pistes);
  emit('medias:change', projet.medias);
}

export function pousser(_action) {
  pile.push(cloner());
  if (pile.length > MAX) pile.shift();
  refaire.length = 0;
}

export function annuler() {
  if (!pile.length) return;
  refaire.push(cloner());
  const snap = pile.pop();
  restaurer(snap);
  emit('undo');
}

export function retablir() {
  if (!refaire.length) return;
  pile.push(cloner());
  const snap = refaire.pop();
  restaurer(snap);
}
