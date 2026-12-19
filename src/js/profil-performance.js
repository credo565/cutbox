// §15.2 — Profil de performance appliqué automatiquement sur toute l'appli.
// Trois niveaux : leger / standard / confort.
// Chaque module (proxys, filmstrip, waveform, effets, Whisper) lit le profil
// courant pour adapter sa consommation de ressources.

import { getReglage, setReglage } from './reglages.js';
import { emit, on } from './events.js';

const CLE = 'cutbox-profil-actif';

// Réglages dérivés du profil. Peuvent être surchargés individuellement.
const PRESETS = {
  leger: {
    nom: 'Léger',
    description: 'PC modeste (< 6 Go RAM ou HDD ou Core i3). Aperçu basse qualité, rien de lourd en arrière-plan.',
    proxy: {
      actif: true, hauteur: 360, fps: 20, debit: '500k',
      seuil_hauteur: 720,          // au-delà de 720p → proxy
      seuil_duree_ms: 30 * 1000,   // ou si > 30 s
    },
    filmstrip: { nbFrames: 6 },
    formeOnde: { picsParMedia: 1500 },
    whisper: { modele: 'tiny' },
    paralleles: 1,
    effetsAvance: false,
    aiderDecodagePdt: false,
  },
  standard: {
    nom: 'Standard',
    description: 'PC correct (~ 4-8 cœurs, 8-12 Go RAM). Aperçu 540p, filmstrip complet.',
    proxy: {
      actif: true, hauteur: 540, fps: 24, debit: '800k',
      seuil_hauteur: 1080,         // au-delà de 1080p → proxy
      seuil_duree_ms: 60 * 1000,   // ou si > 1 min
    },
    filmstrip: { nbFrames: 12 },
    formeOnde: { picsParMedia: 3000 },
    whisper: { modele: 'base' },
    paralleles: 2,
    effetsAvance: true,
    aiderDecodagePdt: true,
  },
  confort: {
    nom: 'Confort',
    description: 'Bonne machine (>= 12 Go RAM ou GPU). Aperçu HD, tout activé.',
    proxy: {
      actif: false, hauteur: 0, fps: 0, debit: '',
      seuil_hauteur: 999999,
      seuil_duree_ms: 999999999,   // désactivé
    },
    filmstrip: { nbFrames: 20 },
    formeOnde: { picsParMedia: 5000 },
    whisper: { modele: 'small' },
    paralleles: 4,
    effetsAvance: true,
    aiderDecodagePdt: true,
  },
};

let mesureMachine = null;
let profilActif = null;

export async function mesurerEtAppliquer() {
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    mesureMachine = await invoke('mesurer_machine');
  } catch {
    mesureMachine = { profil: 'standard', cpus: 4, memoire_go: 8 };
  }
  // Priorité : choix manuel > profil mesuré
  const manuel = getReglage('profil_manuel', '');
  const choisi = manuel && PRESETS[manuel] ? manuel : (PRESETS[mesureMachine.profil] ? mesureMachine.profil : 'standard');
  activerProfil(choisi, { silencieux: true });
  return { mesure: mesureMachine, profilActif: choisi };
}

export function activerProfil(id, { silencieux = false } = {}) {
  if (!PRESETS[id]) return;
  profilActif = id;
  localStorage.setItem(CLE, id);
  emit('profil:change', { id, reglages: PRESETS[id] });
  if (!silencieux) {
    // Petit toast d'info
    toast(`Profil de performance : ${PRESETS[id].nom}`);
  }
}

export function getProfilActif() { return profilActif || getReglage('profil_manuel', '') || 'standard'; }
export function getReglagesProfil() { return PRESETS[getProfilActif()] || PRESETS.standard; }
export function getMesureMachine() { return mesureMachine; }
export function getPresets() { return { ...PRESETS }; }

function toast(txt) {
  const t = document.createElement('div');
  t.className = 'cb-toast';
  t.textContent = txt;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('entre'), 10);
  setTimeout(() => { t.classList.remove('entre'); setTimeout(() => t.remove(), 300); }, 2600);
}

export function surChangement(cb) { on('profil:change', cb); }

// Petit modal de configuration manuelle.
export function ouvrirModalProfil() {
  const m = mesureMachine || { profil: 'standard', cpus: '?', memoire_go: '?' };
  const actuel = getProfilActif();
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal modal-large">
      <h3>Profil de performance</h3>
      <p class="aide">Cutbox mesure ta machine au démarrage et choisit un profil. Tu peux forcer un autre profil si besoin.</p>
      <div class="insp-bloc">
        <h4>Machine détectée</h4>
        <div class="insp-ligne"><span>Processeur</span><strong>${m.cpus} cœur(s)</strong></div>
        <div class="insp-ligne"><span>Mémoire</span><strong>${m.memoire_go} Go</strong></div>
        <div class="insp-ligne"><span>Profil recommandé</span><strong>${PRESETS[m.profil]?.nom || m.profil}</strong></div>
      </div>
      <div class="profils-grille">
        ${Object.entries(PRESETS).map(([id, p]) => `
          <label class="profil-carte ${actuel === id ? 'actif' : ''}">
            <input type="radio" name="profil" value="${id}" ${actuel === id ? 'checked' : ''}/>
            <div><div class="profil-nom">${p.nom}</div><div class="profil-sous">${p.description}</div>
              <ul class="profil-detail">
                <li>${p.proxy.actif ? `Aperçu ${p.proxy.hauteur}p (si >${p.proxy.seuil_hauteur}p ou >${Math.round(p.proxy.seuil_duree_ms/1000)}s)` : 'Pas de proxy, aperçu source'}</li>
                <li>Modèle Whisper : ${p.whisper.modele}</li>
                <li>${p.paralleles} tâche(s) parallèle(s)</li>
                <li>${p.effetsAvance ? 'Effets avancés activés' : 'Effets avancés simplifiés'}</li>
              </ul>
            </div>
          </label>
        `).join('')}
      </div>
      <div class="modal-boutons">
        <button class="btn btn-ghost" data-pr-auto>Revenir à l'automatique</button>
        <div style="flex:1"></div>
        <button class="btn btn-primary" data-pr-ok>Appliquer</button>
      </div>
    </div>
  `;
  document.body.appendChild(fond);
  fond.querySelector('[data-pr-ok]').addEventListener('click', () => {
    const choisi = fond.querySelector('input[name="profil"]:checked')?.value;
    if (choisi) {
      setReglage('profil_manuel', choisi);
      activerProfil(choisi);
    }
    fond.remove();
  });
  fond.querySelector('[data-pr-auto]').addEventListener('click', () => {
    setReglage('profil_manuel', '');
    if (mesureMachine?.profil) activerProfil(mesureMachine.profil);
    fond.remove();
  });
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
}
