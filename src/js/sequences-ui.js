// Onglets de séquences au-dessus de la timeline.
// Terme choisi : "Séquence" (standard en montage vidéo, cf. Premiere/DaVinci).

import { projet, initSequences, creerSequence, activerSequence, renommerSequence, supprimerSequence } from './projet.js';
import { on } from './events.js';

export function monterOngletsSequences(container) {
  initSequences();

  function rendre() {
    container.innerHTML = '';
    for (const s of projet.sequences) {
      const o = document.createElement('div');
      o.className = 'seq-onglet' + (s.id === projet.sequence_active_id ? ' actif' : '');
      o.innerHTML = `<span class="seq-icone">◇</span><span class="seq-nom">${s.nom}</span>`;
      o.addEventListener('click', () => activerSequence(s.id));
      o.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        const nom = prompt('Renommer la séquence :', s.nom);
        if (nom?.trim()) renommerSequence(s.id, nom.trim());
      });
      // Clic droit : menu simple
      o.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (confirm(`Supprimer "${s.nom}" ?`)) supprimerSequence(s.id);
      });
      container.appendChild(o);
    }
    const plus = document.createElement('button');
    plus.className = 'seq-plus';
    plus.title = 'Nouvelle séquence';
    plus.textContent = '+';
    plus.addEventListener('click', () => creerSequence());
    container.appendChild(plus);
    // Petit séparateur avant la barre d'outils
    const sep = document.createElement('div');
    sep.className = 'seq-sep';
    container.appendChild(sep);
  }
  rendre();
  on('sequences:change', rendre);
}
