// Modal de recadrage façon CapCut : poignées 8 directions, grille de tiers,
// rotation, choix de ratio.

import { projet, trouverMedia } from './projet.js';
import { emit } from './events.js';
import { pousser } from './historique.js';

const RATIOS = {
  'libre':  null,
  '9:16':   9/16,
  '16:9':  16/9,
  '1:1':   1,
  '4:3':   4/3,
  '3:4':   3/4,
  '4:5':   4/5,
};

export function ouvrirRecadrer(clip, piste) {
  if (!clip) return;
  const media = trouverMedia(clip.media);
  if (!media?.src) { alert('Média introuvable.'); return; }

  const r0 = { x: 0, y: 0, l: 1, h: 1, rotation: 0, ...clip.recadrage };
  let etat = { ...r0 };
  let ratio = 'libre';

  const fond = document.createElement('div');
  fond.className = 'modal-fond rc-fond';
  fond.innerHTML = `
    <div class="rc-modal">
      <div class="rc-barre-haut">
        <span>Recadrer</span>
        <div style="flex:1"></div>
        <button class="rc-fermer" type="button" aria-label="Fermer">×</button>
      </div>
      <div class="rc-zone">
        <div class="rc-scene" id="rc-scene">
          <video class="rc-video" id="rc-video" src="${media.src}" muted playsinline></video>
          <div class="rc-selecteur" id="rc-selecteur">
            <div class="rc-grille"></div>
            ${['nw','n','ne','e','se','s','sw','w'].map((d) => `<span class="rc-poignee rc-${d}" data-dir="${d}"></span>`).join('')}
          </div>
        </div>
      </div>
      <div class="rc-barre-bas">
        <label>Rotation
          <input type="range" min="-180" max="180" step="1" value="${etat.rotation}" id="rc-rotation"/>
          <span class="mono" id="rc-rotation-aff">${etat.rotation}°</span>
        </label>
        <div style="flex:1"></div>
        <label>Recadrer
          <select id="rc-ratio">
            ${Object.keys(RATIOS).map((k) => `<option value="${k}">${k === 'libre' ? 'Gratuit' : k}</option>`).join('')}
          </select>
        </label>
        <button class="btn btn-ghost" id="rc-reset">Réinitialiser</button>
        <button class="btn btn-primary" id="rc-ok">Valider</button>
      </div>
    </div>
  `;
  document.body.appendChild(fond);

  const scene = fond.querySelector('#rc-scene');
  const selecteur = fond.querySelector('#rc-selecteur');
  const vid = fond.querySelector('#rc-video');
  const inputRot = fond.querySelector('#rc-rotation');
  const affRot = fond.querySelector('#rc-rotation-aff');
  const selRatio = fond.querySelector('#rc-ratio');

  vid.addEventListener('loadedmetadata', () => {
    // Afficher la frame courante du clip (début dans la source)
    try { vid.currentTime = (clip.offset_ms ?? 0) / 1000; } catch {}
    dessinerSelecteur();
  });
  vid.addEventListener('timeupdate', () => { if (!vid.paused) vid.pause(); });

  function dessinerSelecteur() {
    const rect = scene.getBoundingClientRect();
    const vidRect = vid.getBoundingClientRect();
    // On place le sélecteur par rapport à la vidéo affichée (object-fit:contain)
    const left = (vidRect.left - rect.left) + etat.x * vidRect.width;
    const top = (vidRect.top - rect.top) + etat.y * vidRect.height;
    const w = etat.l * vidRect.width;
    const h = etat.h * vidRect.height;
    selecteur.style.left = `${left}px`;
    selecteur.style.top = `${top}px`;
    selecteur.style.width = `${w}px`;
    selecteur.style.height = `${h}px`;
  }

  function clamperAuRatio() {
    const r = RATIOS[ratio];
    if (!r) return;
    const vidRect = vid.getBoundingClientRect();
    // On ajuste la hauteur pour matcher le ratio choisi (ratio = l/h en proportion de l'image)
    // r est largeur/hauteur de sortie souhaité. Convertir en proportions de la source.
    const srcW = vidRect.width;
    const srcH = vidRect.height;
    const hVoulue = (etat.l * srcW) / r / srcH;
    if (hVoulue <= 1 && hVoulue > 0.05) etat.h = hVoulue;
    else {
      const lVoulue = (etat.h * srcH) * r / srcW;
      etat.l = Math.max(0.05, Math.min(1, lVoulue));
    }
    etat.x = Math.max(0, Math.min(1 - etat.l, etat.x));
    etat.y = Math.max(0, Math.min(1 - etat.h, etat.y));
  }

  // Déplacement du rectangle
  selecteur.addEventListener('pointerdown', (e) => {
    if (e.target.classList.contains('rc-poignee')) { poigneeDown(e); return; }
    e.preventDefault();
    const vidRect = vid.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    const x0 = etat.x, y0 = etat.y;
    try { selecteur.setPointerCapture(e.pointerId); } catch {}
    const onMove = (ev) => {
      const dx = (ev.clientX - sx) / vidRect.width;
      const dy = (ev.clientY - sy) / vidRect.height;
      etat.x = Math.max(0, Math.min(1 - etat.l, x0 + dx));
      etat.y = Math.max(0, Math.min(1 - etat.h, y0 + dy));
      dessinerSelecteur();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  function poigneeDown(e) {
    e.preventDefault(); e.stopPropagation();
    const dir = e.target.dataset.dir;
    const vidRect = vid.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    const x0 = etat.x, y0 = etat.y, l0 = etat.l, h0 = etat.h;
    const onMove = (ev) => {
      const dx = (ev.clientX - sx) / vidRect.width;
      const dy = (ev.clientY - sy) / vidRect.height;
      let nx = x0, ny = y0, nl = l0, nh = h0;
      if (dir.includes('e')) nl = Math.max(0.05, Math.min(1 - x0, l0 + dx));
      if (dir.includes('w')) { nx = Math.max(0, Math.min(x0 + l0 - 0.05, x0 + dx)); nl = l0 + x0 - nx; }
      if (dir.includes('s')) nh = Math.max(0.05, Math.min(1 - y0, h0 + dy));
      if (dir.includes('n')) { ny = Math.max(0, Math.min(y0 + h0 - 0.05, y0 + dy)); nh = h0 + y0 - ny; }
      etat.x = nx; etat.y = ny; etat.l = nl; etat.h = nh;
      if (ratio !== 'libre') clamperAuRatio();
      dessinerSelecteur();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  inputRot.addEventListener('input', () => {
    etat.rotation = Number(inputRot.value);
    affRot.textContent = `${etat.rotation}°`;
    vid.style.transform = `rotate(${etat.rotation}deg)`;
  });
  selRatio.addEventListener('change', () => {
    ratio = selRatio.value;
    if (ratio !== 'libre') { clamperAuRatio(); dessinerSelecteur(); }
  });

  fond.querySelector('#rc-reset').addEventListener('click', () => {
    etat = { x: 0, y: 0, l: 1, h: 1, rotation: 0 };
    inputRot.value = 0; affRot.textContent = '0°';
    vid.style.transform = '';
    dessinerSelecteur();
  });

  fond.querySelector('#rc-ok').addEventListener('click', () => {
    pousser({ type: 'recadrer' });
    clip.recadrage = { ...etat };
    emit('timeline:change', projet.pistes);
    emit('clip:selection', { clip, piste });
    fond.remove();
  });

  fond.querySelector('.rc-fermer').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
  window.addEventListener('resize', dessinerSelecteur);
  setTimeout(dessinerSelecteur, 50);
}
