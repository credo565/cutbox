// Écran de personnalisation des raccourcis clavier.

import { ACTIONS } from './actions.js';
import { getComboPour, affecter, reinitialiser } from './raccourcis.js';
import { on } from './events.js';

function capturerCombo() {
  return new Promise((resolve) => {
    const h = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') { nettoyer(); resolve(''); return; }
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
      const parts = [];
      if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
      if (e.shiftKey) parts.push('Shift');
      if (e.altKey) parts.push('Alt');
      let key = e.key;
      if (e.code === 'Space' || key === ' ') key = 'Space';
      if (key === 'Backspace') key = 'Delete';
      if (key.length === 1) key = key.toUpperCase();
      parts.push(key);
      nettoyer();
      resolve(parts.join('+'));
    };
    function nettoyer() { window.removeEventListener('keydown', h, true); }
    window.addEventListener('keydown', h, true);
  });
}

function ouvrir() {
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  const modal = document.createElement('div');
  modal.className = 'modal modal-large';
  modal.innerHTML = `
    <h3>Raccourcis clavier</h3>
    <p class="aide">Clique sur un raccourci pour le modifier. Échap pour retirer.</p>
    <div class="raccourcis-liste" id="rk-liste"></div>
    <div class="modal-boutons">
      <button class="btn btn-ghost" id="rk-reset">Revenir aux réglages d’origine</button>
      <div style="flex:1"></div>
      <button class="btn btn-primary" id="rk-ok">Fermer</button>
    </div>
  `;
  fond.appendChild(modal);
  document.body.appendChild(fond);
  const liste = modal.querySelector('#rk-liste');

  function rendre() {
    liste.innerHTML = '';
    const cats = ['fichier', 'edition', 'timeline', 'lecture'];
    for (const cat of cats) {
      const titre = document.createElement('h4');
      titre.textContent = ({ fichier: 'Fichier', edition: 'Édition', timeline: 'Timeline', lecture: 'Lecture' })[cat];
      liste.appendChild(titre);
      for (const [id, a] of Object.entries(ACTIONS)) {
        if (a.categorie !== cat) continue;
        const l = document.createElement('div');
        l.className = 'rk-ligne';
        const combo = getComboPour(id);
        l.innerHTML = `
          <span class="rk-nom">${a.icone}  ${a.nom}</span>
          <button class="rk-combo" data-id="${id}">${combo || '—'}</button>
        `;
        l.querySelector('button').addEventListener('click', async (e) => {
          e.currentTarget.textContent = 'Appuie sur une touche…';
          const nouveau = await capturerCombo();
          affecter(id, nouveau);
          rendre();
        });
        liste.appendChild(l);
      }
    }
  }
  rendre();

  modal.querySelector('#rk-reset').addEventListener('click', () => { reinitialiser(); rendre(); });
  modal.querySelector('#rk-ok').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
}

export function monterEcranRaccourcis() {
  on('ecran:raccourcis', ouvrir);
}
