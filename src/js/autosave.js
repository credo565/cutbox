// Sauvegarde automatique du projet. Toutes les 30 secondes, on écrit l'état
// sérialisé dans localStorage (jusqu'à 10 versions). Au démarrage, on propose
// de restaurer la dernière si elle est plus récente que ce qui est à l'écran.

import { projet } from './projet.js';
import { emit, on } from './events.js';

const CLE = 'cutbox-autosave';
const INTERVALLE = 30 * 1000; // 30s
const MAX_VERSIONS = 10;

let timer = null;
let dernierHash = '';

function lireHistorique() {
  try { return JSON.parse(localStorage.getItem(CLE) || '[]'); } catch { return []; }
}
function ecrire(h) {
  localStorage.setItem(CLE, JSON.stringify(h.slice(0, MAX_VERSIONS)));
}

function snapshot() {
  return JSON.stringify({
    nom: projet.nom,
    ratio: projet.ratio,
    resolution: projet.resolution,
    fps: projet.fps,
    medias: projet.medias.map((m) => ({ id: m.id, chemin: m.chemin, type: m.type, nom: m.nom, duree_ms: m.duree_ms })),
    pistes: projet.pistes,
    marqueurs: projet.marqueurs,
    sequences: projet.sequences,
    duree_ms: projet.duree_ms,
  });
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return String(h);
}

function sauver() {
  const data = snapshot();
  const h = hash(data);
  if (h === dernierHash) return; // rien changé
  dernierHash = h;
  const historique = lireHistorique();
  historique.unshift({
    date: new Date().toISOString(),
    nom: projet.nom || 'Sans titre',
    taille: data.length,
    data,
  });
  ecrire(historique);
  emit('autosave:done', { date: new Date() });
}

export function demarrerAutosave() {
  if (timer) return;
  timer = setInterval(sauver, INTERVALLE);
  // Sauvegarde aussi avant fermeture
  window.addEventListener('beforeunload', sauver);
  on('projet:ouvert', () => { dernierHash = ''; });
}

export function arreterAutosave() {
  if (timer) clearInterval(timer);
  timer = null;
}

export function sauverMaintenant() { sauver(); }

export function getHistorique() { return lireHistorique(); }

export function restaurer(index) {
  const h = lireHistorique();
  const v = h[index];
  if (!v) return false;
  try {
    const d = JSON.parse(v.data);
    projet.nom = d.nom || 'Restauré';
    projet.ratio = d.ratio;
    projet.resolution = d.resolution;
    projet.fps = d.fps || 30;
    projet.medias = d.medias || [];
    projet.pistes = d.pistes || [];
    projet.marqueurs = d.marqueurs || [];
    projet.sequences = d.sequences || [];
    projet.duree_ms = d.duree_ms || 0;
    emit('medias:change', projet.medias);
    emit('timeline:change', projet.pistes);
    emit('marqueurs:change', projet.marqueurs);
    emit('duree:change', projet.duree_ms);
    emit('sequences:change', projet.sequences);
    return true;
  } catch (e) {
    console.warn('[autosave] restaurer', e);
    return false;
  }
}

export function supprimerHistorique() {
  localStorage.removeItem(CLE);
}

// Propose de restaurer la dernière version SEULEMENT si elle contient du travail
// (au moins un clip ou un média). Sinon, pas la peine d'embêter l'utilisateur.
export function proposerRestauration() {
  const h = lireHistorique();
  if (!h.length) return;
  const v = h[0];
  const age = Date.now() - new Date(v.date).getTime();
  if (age > 7 * 24 * 3600 * 1000) return; // > 7 jours : ignore
  // Vérifie que la sauvegarde a du contenu
  const p = v.projet || {};
  const nbClips = (p.pistes || []).reduce((n, pi) => n + (pi.clips?.length || 0), 0);
  const nbMedias = (p.medias || []).length;
  if (nbClips === 0 && nbMedias === 0) return; // projet vide : inutile de proposer
  if (confirm(`Cutbox a trouvé une sauvegarde automatique de ${new Date(v.date).toLocaleString()} ("${v.nom}") avec ${nbMedias} média(s) et ${nbClips} clip(s). La restaurer ?`)) {
    restaurer(0);
  }
}

export function ouvrirHistoriqueModal() {
  const h = lireHistorique();
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal modal-large">
      <h3>Historique des sauvegardes</h3>
      <p class="aide">Cutbox garde les ${MAX_VERSIONS} dernières sauvegardes automatiques. Clique pour restaurer.</p>
      <div class="hist-liste">${h.length ? '' : '<div class="bib-etat">Aucune sauvegarde.</div>'}</div>
      <div class="modal-boutons">
        <button class="btn btn-ghost" data-hist-vider>Vider l'historique</button>
        <div style="flex:1"></div>
        <button class="btn" data-fermer>Fermer</button>
      </div>
    </div>
  `;
  const liste = fond.querySelector('.hist-liste');
  h.forEach((v, i) => {
    const l = document.createElement('div');
    l.className = 'hist-ligne';
    l.innerHTML = `
      <div>
        <strong>${v.nom}</strong>
        <div class="hist-meta">${new Date(v.date).toLocaleString()} · ${(v.taille/1024).toFixed(1)} Ko</div>
      </div>
      <button class="btn btn-primary" data-restaurer="${i}">Restaurer</button>
    `;
    liste.appendChild(l);
  });
  document.body.appendChild(fond);
  fond.querySelectorAll('[data-restaurer]').forEach((b) => {
    b.addEventListener('click', () => {
      if (!confirm('Restaurer cette version ? L\'état actuel sera remplacé.')) return;
      restaurer(Number(b.dataset.restaurer));
      fond.remove();
    });
  });
  fond.querySelector('[data-hist-vider]').addEventListener('click', () => {
    if (confirm('Vider tout l\'historique ?')) { supprimerHistorique(); fond.remove(); }
  });
  fond.querySelector('[data-fermer]').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
}
