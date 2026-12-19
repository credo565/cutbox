// Gestion centralisée des raccourcis clavier. Les affectations par défaut
// viennent de ACTIONS ; l'utilisateur peut les redefinir via l'écran de
// personnalisation. Stockage dans localStorage.

import { ACTIONS, executer } from './actions.js';

const CLE = 'cutbox-raccourcis';

let affectations = {}; // { combo: actionId }

function chargerDefauts() {
  const d = {};
  for (const [id, a] of Object.entries(ACTIONS)) {
    if (a.raccourci) d[a.raccourci] = id;
  }
  return d;
}

function charger() {
  const brut = localStorage.getItem(CLE);
  if (!brut) return chargerDefauts();
  try {
    const perso = JSON.parse(brut);
    return { ...chargerDefauts(), ...perso };
  } catch (_) {
    return chargerDefauts();
  }
}

function sauver() {
  const defauts = chargerDefauts();
  const perso = {};
  for (const [combo, id] of Object.entries(affectations)) {
    if (defauts[combo] !== id) perso[combo] = id;
  }
  for (const combo of Object.keys(defauts)) {
    if (!(combo in affectations)) perso[combo] = null;
  }
  localStorage.setItem(CLE, JSON.stringify(perso));
}

export function initRaccourcis() {
  affectations = charger();
  window.addEventListener('keydown', onKeyDown);
}

function estEditable(el) {
  return el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.isContentEditable;
}

function evToCombo(e) {
  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.shiftKey) parts.push('Shift');
  if (e.altKey) parts.push('Alt');
  let key = e.key;
  if (e.code === 'Space') key = 'Space';
  if (key === ' ') key = 'Space';
  if (key === 'Delete') key = 'Delete';
  if (key === 'Backspace') key = 'Delete';
  if (key.length === 1) key = key.toUpperCase();
  parts.push(key);
  return parts.join('+');
}

function onKeyDown(e) {
  if (estEditable(e.target)) return;
  const combo = evToCombo(e);
  const id = affectations[combo];
  if (!id) return;
  e.preventDefault();
  executer(id);
}

export function getAffectations() { return { ...affectations }; }
export function getComboPour(actionId) {
  for (const [combo, id] of Object.entries(affectations)) if (id === actionId) return combo;
  return '';
}

export function affecter(actionId, combo) {
  // Retire tout combo pointant vers cette action
  for (const c of Object.keys(affectations)) if (affectations[c] === actionId) delete affectations[c];
  if (combo) affectations[combo] = actionId;
  sauver();
}

export function reinitialiser() {
  localStorage.removeItem(CLE);
  affectations = charger();
}
