// Mode "série de pubs" : à partir d'une pub montée, générer les variantes de
// format (9:16, 1:1, 4:5, 16:9…) d'un coup. Les textes et sous-titres sont
// repositionnés automatiquement dans les zones sûres de chaque format.

import { projet } from './projet.js';
import { RATIOS } from './ratio.js';
import { emit } from './events.js';

const FORMATS_PAR_DEFAUT = [
  { id: '9:16',  nom: 'TikTok / Reels / Shorts' },
  { id: '1:1',   nom: 'Post Instagram carré' },
  { id: '4:5',   nom: 'Instagram vertical' },
  { id: '16:9',  nom: 'YouTube / web' },
  { id: '4:3',   nom: 'Classique' },
];

// Duplique la séquence active en appliquant chaque ratio demandé.
// Les clips texte sont repositionnés : on force l'alignement centre + marge
// relative pour qu'ils tombent dans la zone sûre de chaque format.
function dupliquerSequencePourRatio(seqSource, ratio) {
  const r = RATIOS[ratio];
  if (!r) return null;
  const pistes = seqSource.pistes.map((p) => ({
    id: `${p.type[0]}${Math.random().toString(36).slice(2, 8)}`,
    type: p.type,
    nom: p.nom,
    verrou: p.verrou || false,
    muet: p.muet || false,
    solo: false,
    cache: false,
    clips: p.clips.map((c) => {
      const copie = JSON.parse(JSON.stringify(c));
      if (p.type === 'texte' && copie.style) {
        // Zone sûre : marge 8 % du bord, alignement centre.
        copie.style.align = copie.style.align || 'center';
        copie.style.position = copie.style.position || 'bas';
        copie.style.marge = 8;
      }
      if (p.type === 'video') {
        // Cadrage : on remet un recadrage auto-centré correspondant au nouveau ratio.
        const srcRatio = projet.resolution.l / projet.resolution.h;
        const dstRatio = r.l / r.h;
        if (Math.abs(srcRatio - dstRatio) > 0.01) {
          // Pour un passage paysage → vertical, on prend une bande centrale.
          if (dstRatio < srcRatio) {
            const l = dstRatio / srcRatio;
            copie.recadrage = { x: (1 - l) / 2, y: 0, l, h: 1 };
          } else {
            const h = srcRatio / dstRatio;
            copie.recadrage = { x: 0, y: (1 - h) / 2, l: 1, h };
          }
        }
      }
      return copie;
    }),
  }));
  return {
    id: `seq-${ratio}-${Date.now().toString(36)}`,
    nom: `${seqSource.nom} — ${ratio}`,
    pistes,
    marqueurs: [...(seqSource.marqueurs || [])],
    duree_ms: seqSource.duree_ms || 0,
    ratio,
    resolution: { l: r.l, h: r.h },
  };
}

export function genererSerie(ratios = FORMATS_PAR_DEFAUT.map((f) => f.id)) {
  const seqActive = projet.sequences?.find((s) => s.id === projet.sequence_active_id);
  if (!seqActive) { alert('Aucune séquence active.'); return 0; }
  const nouvelles = [];
  for (const rid of ratios) {
    if (rid === seqActive.ratio) continue; // déjà existant
    const seq = dupliquerSequencePourRatio(seqActive, rid);
    if (seq) nouvelles.push(seq);
  }
  projet.sequences.push(...nouvelles);
  emit('sequences:change', projet.sequences);
  return nouvelles.length;
}

export function ouvrirSerieModal() {
  const seq = projet.sequences?.find((s) => s.id === projet.sequence_active_id);
  const ratioActuel = seq?.ratio || projet.ratio;
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal modal-large">
      <h3>Générer une série de pubs</h3>
      <p class="aide">À partir de la séquence actuelle (${ratioActuel}), Cutbox crée une séquence par format sélectionné. Les sous-titres passent en zone sûre, le recadrage est centré automatiquement.</p>
      <div class="serie-formats">
        ${FORMATS_PAR_DEFAUT.map((f) => `
          <label class="serie-format ${f.id === ratioActuel ? 'actuel' : ''}">
            <input type="checkbox" value="${f.id}" ${f.id !== ratioActuel ? 'checked' : 'disabled'}/>
            <div class="serie-vignette serie-${f.id.replace(/[:.]/g,'-')}"></div>
            <div>
              <div class="serie-nom">${f.id}</div>
              <div class="serie-sous">${f.nom}${f.id === ratioActuel ? ' (actuel)' : ''}</div>
            </div>
          </label>
        `).join('')}
      </div>
      <div class="modal-boutons">
        <button class="btn btn-primary" data-serie-go>Générer la série</button>
        <div style="flex:1"></div>
        <button class="btn" data-fermer>Fermer</button>
      </div>
    </div>
  `;
  document.body.appendChild(fond);
  fond.querySelector('[data-serie-go]').addEventListener('click', () => {
    const ratios = [...fond.querySelectorAll('input[type="checkbox"]:checked')].map((i) => i.value);
    if (!ratios.length) { alert('Sélectionne au moins un format.'); return; }
    const n = genererSerie(ratios);
    alert(`${n} séquence(s) créée(s). Bascule entre elles via les onglets au-dessus de la timeline.`);
    fond.remove();
  });
  fond.querySelector('[data-fermer]').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
}
