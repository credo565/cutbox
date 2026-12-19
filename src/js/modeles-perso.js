// Modèles de projet personnels : l'utilisateur enregistre sa structure
// habituelle (pistes, styles de sous-titres, règles, ratio) et démarre
// chaque nouveau projet dessus.

import { projet, initSequences } from './projet.js';
import { emit } from './events.js';

const CLE = 'cutbox-modeles-perso';

function lire() {
  try { return JSON.parse(localStorage.getItem(CLE) || '[]'); } catch { return []; }
}
function ecrire(l) { localStorage.setItem(CLE, JSON.stringify(l)); }

export function getModeles() { return lire(); }

export function enregistrerModele(nom, regles = '') {
  if (!nom?.trim()) return null;
  const liste = lire();
  const m = {
    id: `mp-${Date.now().toString(36)}`,
    nom: nom.trim(),
    cree_le: new Date().toISOString(),
    ratio: projet.ratio,
    resolution: projet.resolution,
    fps: projet.fps,
    // Structure des pistes (sans les clips)
    pistes: projet.pistes.map((p) => ({
      type: p.type, nom: p.nom, verrou: p.verrou || false, muet: p.muet || false,
    })),
    // Styles de sous-titres : on prend ceux des clips texte existants s'il y en a
    styles_texte: extraireStylesTexte(),
    regles_utilisateur: regles,
  };
  liste.unshift(m);
  ecrire(liste);
  return m;
}

function extraireStylesTexte() {
  const styles = [];
  const vus = new Set();
  for (const p of projet.pistes) {
    if (p.type !== 'texte') continue;
    for (const c of p.clips) {
      if (!c.style) continue;
      const key = JSON.stringify(c.style);
      if (vus.has(key)) continue;
      vus.add(key);
      styles.push(c.style);
    }
  }
  return styles.slice(0, 5);
}

export function supprimerModele(id) {
  ecrire(lire().filter((m) => m.id !== id));
}

export function appliquerModele(id) {
  const m = lire().find((x) => x.id === id);
  if (!m) return false;
  projet.ratio = m.ratio || '9:16';
  projet.resolution = m.resolution || { l: 1080, h: 1920 };
  projet.fps = m.fps || 30;
  projet.medias = [];
  projet.marqueurs = [];
  projet.pistes = (m.pistes || []).map((p, i) => ({
    id: `${p.type[0]}${Date.now().toString(36)}${i}`,
    type: p.type,
    nom: p.nom,
    verrou: p.verrou || false,
    muet: p.muet || false,
    solo: false,
    cache: false,
    clips: [],
  }));
  projet.regles_utilisateur = m.regles_utilisateur || '';
  projet.styles_texte_perso = m.styles_texte || [];
  projet.sequences = [];
  initSequences();
  emit('projet:ouvert', projet);
  emit('medias:change', projet.medias);
  emit('timeline:change', projet.pistes);
  emit('ratio:change', { nom: projet.ratio, resolution: projet.resolution });
  return true;
}

export function ouvrirModelesModal() {
  const liste = lire();
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal modal-large">
      <h3>Mes modèles de projet</h3>
      <p class="aide">Démarre un nouveau projet sur ton rythme habituel : mêmes pistes, mêmes styles de sous-titres, mêmes règles.</p>
      <div class="hist-liste" id="mp-liste">${liste.length ? '' : '<div class="bib-etat">Aucun modèle enregistré.</div>'}</div>
      <div class="modal-boutons">
        <button class="btn btn-primary" data-ajouter>+ Enregistrer le projet actuel</button>
        <div style="flex:1"></div>
        <button class="btn" data-fermer>Fermer</button>
      </div>
    </div>
  `;
  const l = fond.querySelector('#mp-liste');
  for (const m of liste) {
    const li = document.createElement('div');
    li.className = 'hist-ligne';
    li.innerHTML = `
      <div>
        <strong>${m.nom}</strong>
        <div class="hist-meta">${m.ratio} · ${m.pistes.length} pistes · ${m.styles_texte?.length || 0} style(s) texte</div>
      </div>
      <div style="display:flex;gap:4px">
        <button class="btn btn-primary" data-app="${m.id}">Utiliser</button>
        <button class="btn btn-ghost" data-sup="${m.id}">Supprimer</button>
      </div>
    `;
    l.appendChild(li);
  }
  document.body.appendChild(fond);
  fond.querySelectorAll('[data-app]').forEach((b) => {
    b.addEventListener('click', () => {
      if (!confirm('Créer un nouveau projet avec ce modèle ? Le projet actuel sera remplacé.')) return;
      appliquerModele(b.dataset.app);
      fond.remove();
    });
  });
  fond.querySelectorAll('[data-sup]').forEach((b) => {
    b.addEventListener('click', () => {
      if (!confirm('Supprimer ce modèle ?')) return;
      supprimerModele(b.dataset.sup);
      fond.remove();
      ouvrirModelesModal();
    });
  });
  fond.querySelector('[data-ajouter]').addEventListener('click', () => {
    const nom = prompt('Nom du modèle (ex. "Pub BSCale 9:16") :');
    if (!nom) return;
    const regles = prompt('Règles utilisateur à embarquer (facultatif, saute avec Entrée) :\nRythme de montage, respirations voix off, règles de choix des plans…', '') || '';
    enregistrerModele(nom, regles);
    fond.remove();
    ouvrirModelesModal();
  });
  fond.querySelector('[data-fermer]').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
}
