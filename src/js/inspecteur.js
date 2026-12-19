// Panneau de réglages du clip sélectionné. Affichage simple pour la couche 1.

import { on, emit } from './events.js';
import { projet, trouverMedia, ajouterImageCle, supprimerImagesCles } from './projet.js';
import { pousser } from './historique.js';

let zone;

function fmtMs(ms) {
  if (!isFinite(ms)) return '—';
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  const c = Math.floor((ms % 1000) / 10);
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

export function monterInspecteur(container) {
  zone = container;
  afficherVide();
  on('clip:selection', (sel) => {
    if (!sel?.clip) afficherVide();
    else afficherClip(sel.clip, sel.piste);
  });
  on('timeline:change', () => {
    const sel = trouverSelectionActive();
    if (sel) afficherClip(sel.clip, sel.piste);
  });
  on('transition:selection', (sel) => {
    afficherTransition(sel.clip, sel.piste);
  });
}

async function afficherTransition(clip, piste) {
  if (!zone || !clip.transition_sortie) return;
  zone.dataset.clipId = '';
  const t = clip.transition_sortie;
  zone.innerHTML = `
    <div class="insp-bloc">
      <h4>Transition</h4>
      <div class="insp-ligne"><span>Type</span><strong>${t.type}</strong></div>
      <label class="insp-champ">
        <span>Durée</span>
        <input type="range" min="100" max="3000" step="50" value="${t.duree_ms}" data-tr-duree />
        <strong class="mono" data-affiche-duree>${(t.duree_ms/1000).toFixed(2)}s</strong>
      </label>
      <div class="insp-boutons">
        <button class="btn btn-ghost" data-tr-act="tout">Appliquer à tout</button>
        <button class="btn btn-ghost" data-tr-act="supprimer">Supprimer</button>
      </div>
    </div>
  `;
  const slider = zone.querySelector('[data-tr-duree]');
  const aff = zone.querySelector('[data-affiche-duree]');
  const { regleDureeTransition, appliquerTransitionATout } = await import('./effets.js');
  slider.addEventListener('input', () => {
    aff.textContent = `${(Number(slider.value)/1000).toFixed(2)}s`;
    regleDureeTransition(clip, Number(slider.value));
  });
  zone.querySelector('[data-tr-act="tout"]').addEventListener('click', () => {
    appliquerTransitionATout(t.type);
    alert(`Transition "${t.type}" appliquée à toutes les jonctions de la piste vidéo.`);
  });
  zone.querySelector('[data-tr-act="supprimer"]').addEventListener('click', () => {
    clip.transition_sortie = null;
    emit('timeline:change', projet.pistes);
    afficherVide();
  });
}

function trouverSelectionActive() {
  // L'inspecteur garde l'id du clip courant dans un data-attr sur la zone.
  const id = zone?.dataset?.clipId;
  if (!id) return null;
  for (const p of projet.pistes) {
    const c = p.clips.find((c) => c.id === id);
    if (c) return { clip: c, piste: p };
  }
  return null;
}

function afficherVide() {
  if (!zone) return;
  zone.dataset.clipId = '';
  zone.innerHTML = `<div class="vide">Sélectionne un clip pour voir ses réglages.</div>`;
}

function afficherClip(clip, piste) {
  if (!zone) return;
  zone.dataset.clipId = clip.id;
  if (piste.type === 'texte') { afficherTexte(clip, piste); return; }
  if (piste.type === 'video') { afficherVideo(clip, piste); return; }
  const media = trouverMedia(clip.media);
  const fin = clip.debut_ms + clip.duree_ms;
  zone.innerHTML = `
    <div class="insp-bloc">
      <h4>Média</h4>
      <div class="insp-ligne"><span>Nom</span><strong>${media?.nom ?? '(inconnu)'}</strong></div>
      <div class="insp-ligne"><span>Piste</span><strong>${piste.nom}</strong></div>
    </div>
    <div class="insp-bloc">
      <h4>Position</h4>
      <div class="insp-ligne"><span>Début</span><strong class="mono">${fmtMs(clip.debut_ms)}</strong></div>
      <div class="insp-ligne"><span>Fin</span><strong class="mono">${fmtMs(fin)}</strong></div>
      <div class="insp-ligne"><span>Durée</span><strong class="mono">${fmtMs(clip.duree_ms)}</strong></div>
    </div>
    <div class="insp-bloc">
      <h4>Lecture</h4>
      <label class="insp-champ">
        <span>Volume</span>
        <input type="range" min="0" max="2" step="0.01" value="${clip.volume ?? 1}" data-prop="volume" />
        <strong class="mono" data-affiche="volume">${(clip.volume ?? 1).toFixed(2)}</strong>
      </label>
      <label class="insp-champ">
        <span>Vitesse</span>
        <input type="range" min="0.25" max="4" step="0.05" value="${clip.vitesse ?? 1}" data-prop="vitesse" />
        <strong class="mono" data-affiche="vitesse">${(clip.vitesse ?? 1).toFixed(2)}×</strong>
      </label>
      <label class="insp-case">
        <input type="checkbox" data-bool="sens_inverse" ${clip.sens_inverse ? 'checked' : ''} />
        <span>Sens inverse</span>
      </label>
      <label class="insp-case">
        <input type="checkbox" data-bool="fige" ${clip.fige ? 'checked' : ''} />
        <span>Image figée (tient une seule frame)</span>
      </label>
    </div>
    <div class="insp-bloc">
      <h4>Images clés</h4>
      <div class="insp-ligne"><span>Volume</span><strong class="mono">${clip.images_cles?.filter((k) => k.prop === 'volume').length ?? 0}</strong></div>
      <div class="insp-boutons">
        <button class="btn btn-ghost" data-ic="ajouter-volume">Poser à la tête (K)</button>
        <button class="btn btn-ghost" data-ic="effacer-volume">Effacer</button>
      </div>
    </div>
    ${piste.type === 'video' ? `
    <div class="insp-bloc">
      <h4>Recadrage</h4>
      <div class="insp-boutons">
        <button class="btn btn-ghost" data-ic="ouvrir-recadrer">▭ Ouvrir l'éditeur (R)</button>
        <button class="btn btn-ghost" data-ic="suivi-visage">🎯 Suivi auto ${clip.cles_recadrage?.length ? '(actif)' : '(9:16)'}</button>
        ${clip.cles_recadrage?.length ? `<button class="btn btn-ghost" data-ic="suivi-effacer">Effacer suivi</button>` : ''}
      </div>
    </div>
    <div class="insp-bloc">
      <h4>Silences voix off</h4>
      <div class="insp-boutons">
        <button class="btn btn-ghost" data-ic="couper-silences">✂ Couper les silences…</button>
      </div>
    </div>
    <div class="insp-bloc">
      <h4>Sous-titres</h4>
      <div class="insp-boutons">
        <button class="btn btn-ghost" data-ic="transcrire">🎙 Transcrire ce clip</button>
      </div>
    </div>` : ''}
  `;
  branchements(clip, piste);
}

function afficherVideo(clip, piste) {
  const media = trouverMedia(clip.media);
  const fin = clip.debut_ms + clip.duree_ms;
  clip.transform = clip.transform || { x: 0, y: 0, echelle: 1, rotation: 0, lien_dim: true };
  clip.chromakey = clip.chromakey || { actif: false, couleur: '#00ff00', tolerance: 0.3 };
  clip.masque = clip.masque || { forme: 'aucun', douceur: 0 };
  clip.ajustement = clip.ajustement || { luminosite: 0, contraste: 0, saturation: 0, temperature: 0, teinte: 0 };
  clip.son = clip.son || { fondu_in_ms: 0, fondu_out_ms: 0, normaliser: false };
  const t = clip.transform;
  const ongletActif = zone.dataset.ongletVideo || 'video';
  const sousOnglet = zone.dataset.sousOngletVideo || 'basique';
  zone.innerHTML = `
    <nav class="insp-onglets" role="tablist">
      <button class="insp-onglet ${ongletActif==='video'?'actif':''}" data-ov="video">Vidéo</button>
      <button class="insp-onglet ${ongletActif==='son'?'actif':''}" data-ov="son">Son</button>
      <button class="insp-onglet ${ongletActif==='vitesse'?'actif':''}" data-ov="vitesse">Vitesse</button>
      <button class="insp-onglet ${ongletActif==='anim'?'actif':''}" data-ov="anim">Animation</button>
      <button class="insp-onglet ${ongletActif==='ajust'?'actif':''}" data-ov="ajust">Ajustement</button>
    </nav>
    ${ongletActif === 'video' ? `
    <nav class="insp-sous-onglets">
      <button class="insp-s-onglet ${sousOnglet==='basique'?'actif':''}" data-sov="basique">Basique</button>
      <button class="insp-s-onglet ${sousOnglet==='chroma'?'actif':''}" data-sov="chroma">Supprimer l'arrière-plan</button>
      <button class="insp-s-onglet ${sousOnglet==='masque'?'actif':''}" data-sov="masque">Masque</button>
    </nav>` : ''}
    <div class="insp-vue" data-ov-vue="video" ${ongletActif!=='video'?'hidden':''}>
      <div class="insp-bloc" ${sousOnglet!=='basique'?'hidden':''}><h4>Média</h4>
        <div class="insp-ligne"><span>Nom</span><strong>${media?.nom ?? '(inconnu)'}</strong></div>
        <div class="insp-ligne"><span>Piste</span><strong>${piste.nom}</strong></div>
        <div class="insp-ligne"><span>Durée</span><strong class="mono">${fmtMs(clip.duree_ms)}</strong></div>
      </div>
      <div class="insp-bloc" ${sousOnglet!=='basique'?'hidden':''}>
        <h4 class="h4-reset">Transformer <button class="h4-icon" data-tr-reset title="Réinitialiser">↶</button></h4>
        <div class="tr-ligne">
          <span>Échelle</span>
          <input type="range" min="10" max="400" step="1" value="${Math.round((t.echelle||1)*100)}" data-tr="echelle" />
          <input type="number" min="10" max="400" step="1" value="${Math.round((t.echelle||1)*100)}" data-tr-num="echelle" class="tr-spin"/>
          <span class="tr-unit">%</span>
          <button class="h4-icon" data-tr-kf="echelle" title="Image clé">◇</button>
        </div>
        <label class="insp-case toggle">
          <input type="checkbox" data-tr-bool="lien_dim" ${t.lien_dim!==false?'checked':''} />
          <span>Redimensionnement uniforme</span>
        </label>
        <div class="tr-ligne">
          <span>Position</span>
          <label class="tr-xy">X <input type="number" step="1" value="${t.x||0}" data-tr-num="x" class="tr-spin"/></label>
          <label class="tr-xy">Y <input type="number" step="1" value="${t.y||0}" data-tr-num="y" class="tr-spin"/></label>
          <button class="h4-icon" data-tr-kf="position" title="Image clé">◇</button>
        </div>
        <div class="tr-ligne">
          <span>Pivoter</span>
          <input type="number" step="0.5" value="${(t.rotation||0).toFixed(2)}" data-tr-num="rotation" class="tr-spin tr-spin-large"/>
          <span class="tr-unit">°</span>
          <button class="h4-icon" data-tr-kf="rotation" title="Image clé">◇</button>
        </div>
        <div class="insp-align">
          <button data-align="gauche" title="Aligner à gauche">⬅</button>
          <button data-align="h-centre" title="Centrer horizontalement">↔</button>
          <button data-align="droite" title="Aligner à droite">➡</button>
          <button data-align="haut" title="Aligner en haut">⬆</button>
          <button data-align="v-centre" title="Centrer verticalement">↕</button>
          <button data-align="bas" title="Aligner en bas">⬇</button>
        </div>
      </div>
      <div class="insp-bloc" ${sousOnglet!=='basique'?'hidden':''}><h4>Recadrage</h4>
        <div class="insp-boutons">
          <button class="btn btn-ghost" data-ic="ouvrir-recadrer">▭ Ouvrir l'éditeur (R)</button>
          <button class="btn btn-ghost" data-ic="suivi-visage">🎯 Suivi auto ${clip.cles_recadrage?.length ? '(actif)' : '(9:16)'}</button>
          ${clip.cles_recadrage?.length ? `<button class="btn btn-ghost" data-ic="suivi-effacer">Effacer suivi</button>` : ''}
        </div>
      </div>
      <div class="insp-bloc" ${sousOnglet!=='basique'?'hidden':''}><h4>Sous-titres</h4>
        <div class="insp-boutons">
          <button class="btn btn-ghost" data-ic="transcrire">🎙 Transcrire ce clip</button>
        </div>
      </div>
      <div class="insp-bloc" ${sousOnglet!=='chroma'?'hidden':''}><h4>Clé chroma</h4>
        <label class="insp-case"><input type="checkbox" data-ck="actif" ${clip.chromakey.actif?'checked':''}/><span>Supprimer une couleur de l'arrière-plan</span></label>
        <label class="insp-champ"><span>Couleur</span>
          <input type="color" data-ck="couleur" value="${clip.chromakey.couleur}" />
          <span></span>
        </label>
        <label class="insp-champ"><span>Tolérance</span>
          <input type="range" min="0" max="1" step="0.01" value="${clip.chromakey.tolerance}" data-ck="tolerance" />
          <strong class="mono" data-affiche-ck>${clip.chromakey.tolerance.toFixed(2)}</strong>
        </label>
        <p class="aide">Astuce : utilise un fond uni vert ou bleu, puis clique une zone du fond pour prendre sa couleur.</p>
      </div>
      <div class="insp-bloc" ${sousOnglet!=='masque'?'hidden':''}><h4>Masque</h4>
        <div class="masque-presets">
          ${['aucun','cercle','rectangle','étoile','cœur','bande-h','bande-v'].map((f)=>`
            <button class="masque-preset ${clip.masque.forme===f?'actif':''}" data-mq="${f}">${f}</button>
          `).join('')}
        </div>
        <label class="insp-champ"><span>Douceur</span>
          <input type="range" min="0" max="50" step="1" value="${clip.masque.douceur}" data-mq-prop="douceur" />
          <strong class="mono" data-affiche-mq>${clip.masque.douceur}px</strong>
        </label>
      </div>
    </div>
    <div class="insp-vue" data-ov-vue="son" ${ongletActif!=='son'?'hidden':''}>
      <div class="insp-bloc"><h4>Basique</h4>
        <label class="insp-champ"><span>Volume</span>
          <input type="range" min="0" max="2" step="0.01" value="${clip.volume??1}" data-prop="volume" />
          <strong class="mono" data-affiche="volume">${(clip.volume??1).toFixed(2)}</strong>
        </label>
        <label class="insp-champ"><span>Fondu ouverture</span>
          <input type="range" min="0" max="3000" step="50" value="${clip.son.fondu_in_ms}" data-son="fondu_in_ms" />
          <strong class="mono" data-affiche-son="fondu_in_ms">${(clip.son.fondu_in_ms/1000).toFixed(2)}s</strong>
        </label>
        <label class="insp-champ"><span>Fondu fermeture</span>
          <input type="range" min="0" max="3000" step="50" value="${clip.son.fondu_out_ms}" data-son="fondu_out_ms" />
          <strong class="mono" data-affiche-son="fondu_out_ms">${(clip.son.fondu_out_ms/1000).toFixed(2)}s</strong>
        </label>
        <label class="insp-case"><input type="checkbox" data-son-bool="normaliser" ${clip.son.normaliser?'checked':''}/><span>Normaliser le niveau sonore</span></label>
        <div class="insp-boutons">
          <button class="btn btn-ghost" data-ic="ajouter-volume">Image clé volume (K)</button>
          <button class="btn btn-ghost" data-ic="effacer-volume">Effacer</button>
        </div>
        <div class="insp-ligne"><span>Images clés volume</span><strong class="mono">${clip.images_cles?.filter((k)=>k.prop==='volume').length??0}</strong></div>
      </div>
    </div>
    <div class="insp-vue" data-ov-vue="vitesse" ${ongletActif!=='vitesse'?'hidden':''}>
      <div class="insp-bloc"><h4>Vitesse</h4>
        <label class="insp-champ"><span>Vitesse</span>
          <input type="range" min="0.25" max="4" step="0.05" value="${clip.vitesse??1}" data-prop="vitesse" />
          <strong class="mono" data-affiche="vitesse">${(clip.vitesse??1).toFixed(2)}×</strong>
        </label>
        <label class="insp-case"><input type="checkbox" data-bool="sens_inverse" ${clip.sens_inverse?'checked':''} /><span>Sens inverse</span></label>
        <label class="insp-case"><input type="checkbox" data-bool="fige" ${clip.fige?'checked':''} /><span>Image figée</span></label>
      </div>
    </div>
    <div class="insp-vue" data-ov-vue="anim" ${ongletActif!=='anim'?'hidden':''}>
      <div class="insp-bloc"><h4>Animation</h4>
        <p class="aide">Pose des images clés (K) pendant la lecture pour animer volume, échelle et position.</p>
        <div class="insp-ligne"><span>Images clés</span><strong class="mono">${clip.images_cles?.length??0}</strong></div>
      </div>
    </div>
    <div class="insp-vue" data-ov-vue="ajust" ${ongletActif!=='ajust'?'hidden':''}>
      <div class="insp-bloc"><h4>Ajustement colorimétrique</h4>
        ${[
          ['luminosite', 'Luminosité', -1, 1, 0.01],
          ['contraste', 'Contraste', -1, 1, 0.01],
          ['saturation', 'Saturation', -1, 1, 0.01],
          ['temperature', 'Température', -1, 1, 0.01],
          ['teinte', 'Teinte', -1, 1, 0.01],
        ].map(([k, n, mn, mx, s]) => `
          <label class="insp-champ"><span>${n}</span>
            <input type="range" min="${mn}" max="${mx}" step="${s}" value="${clip.ajustement[k]||0}" data-aj="${k}" />
            <strong class="mono" data-affiche-aj="${k}">${(clip.ajustement[k]||0).toFixed(2)}</strong>
          </label>
        `).join('')}
        <div class="insp-boutons">
          <button class="btn btn-ghost" data-aj-act="reset">Réinitialiser</button>
        </div>
      </div>
    </div>
  `;
  // Navigation onglets et sous-onglets
  zone.querySelectorAll('[data-ov]').forEach((bt) => {
    bt.addEventListener('click', () => {
      zone.dataset.ongletVideo = bt.dataset.ov;
      afficherVideo(clip, piste);
    });
  });
  zone.querySelectorAll('[data-sov]').forEach((bt) => {
    bt.addEventListener('click', () => {
      zone.dataset.sousOngletVideo = bt.dataset.sov;
      afficherVideo(clip, piste);
    });
  });
  // Chromakey
  zone.querySelectorAll('[data-ck]').forEach((el) => {
    el.addEventListener('input', () => {
      const k = el.dataset.ck;
      clip.chromakey[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
      const aff = zone.querySelector('[data-affiche-ck]');
      if (aff && k === 'tolerance') aff.textContent = clip.chromakey.tolerance.toFixed(2);
      emit('clip:selection', { clip, piste });
    });
  });
  // Masque
  zone.querySelectorAll('[data-mq]').forEach((bt) => {
    bt.addEventListener('click', () => {
      clip.masque.forme = bt.dataset.mq;
      afficherVideo(clip, piste);
      emit('clip:selection', { clip, piste });
    });
  });
  zone.querySelectorAll('[data-mq-prop]').forEach((el) => {
    el.addEventListener('input', () => {
      clip.masque[el.dataset.mqProp] = Number(el.value);
      zone.querySelector('[data-affiche-mq]').textContent = `${el.value}px`;
      emit('clip:selection', { clip, piste });
    });
  });
  // Son
  zone.querySelectorAll('[data-son]').forEach((el) => {
    el.addEventListener('input', () => {
      clip.son[el.dataset.son] = Number(el.value);
      const aff = zone.querySelector(`[data-affiche-son="${el.dataset.son}"]`);
      if (aff) aff.textContent = `${(Number(el.value)/1000).toFixed(2)}s`;
    });
  });
  zone.querySelectorAll('[data-son-bool]').forEach((el) => {
    el.addEventListener('change', () => { clip.son[el.dataset.sonBool] = el.checked; });
  });
  // Ajustement
  zone.querySelectorAll('[data-aj]').forEach((el) => {
    el.addEventListener('input', () => {
      clip.ajustement[el.dataset.aj] = Number(el.value);
      zone.querySelector(`[data-affiche-aj="${el.dataset.aj}"]`).textContent = Number(el.value).toFixed(2);
      emit('clip:selection', { clip, piste });
    });
  });
  zone.querySelector('[data-aj-act="reset"]')?.addEventListener('click', () => {
    clip.ajustement = { luminosite: 0, contraste: 0, saturation: 0, temperature: 0, teinte: 0 };
    afficherVideo(clip, piste);
    emit('clip:selection', { clip, piste });
  });
  // Transform numériques (sliders)
  zone.querySelectorAll('input[data-tr]').forEach((input) => {
    input.addEventListener('input', () => {
      pousser({ type: 'transform' });
      const k = input.dataset.tr;
      let v = Number(input.value);
      if (k === 'echelle') v = v / 100;
      clip.transform[k] = v;
      // Synchronise le spinner numérique
      const spin = zone.querySelector(`[data-tr-num="${k}"]`);
      if (spin) spin.value = k === 'echelle' ? Math.round(v * 100) : v;
      emit('clip:selection', { clip, piste });
    });
  });
  // Transform numériques (spinners)
  zone.querySelectorAll('input[data-tr-num]').forEach((input) => {
    input.addEventListener('input', () => {
      pousser({ type: 'transform' });
      const k = input.dataset.trNum;
      let v = Number(input.value);
      if (k === 'echelle') v = v / 100;
      clip.transform[k] = v;
      const slider = zone.querySelector(`[data-tr="${k}"]`);
      if (slider) slider.value = k === 'echelle' ? Math.round(v * 100) : v;
      emit('clip:selection', { clip, piste });
    });
  });
  // Bouton reset global Transformer
  zone.querySelector('[data-tr-reset]')?.addEventListener('click', () => {
    pousser({ type: 'transform-reset' });
    clip.transform = { x: 0, y: 0, echelle: 1, rotation: 0, lien_dim: true };
    afficherVideo(clip, piste);
    emit('clip:selection', { clip, piste });
  });
  // Diamants image clé — pour l'instant, posent une image clé générique sur la propriété
  zone.querySelectorAll('[data-tr-kf]').forEach((bt) => {
    bt.addEventListener('click', async () => {
      const prop = bt.dataset.trKf;
      const { getTeteMs } = await import('./timeline.js');
      const tMs = Math.max(0, getTeteMs() - clip.debut_ms);
      if (tMs < 0 || tMs > clip.duree_ms) return;
      const { ajouterImageCle: addKf } = await import('./projet.js');
      const valeur = prop === 'position' ? { x: clip.transform.x, y: clip.transform.y } : clip.transform[prop];
      addKf(clip.id, prop, tMs, valeur);
      bt.classList.add('actif');
    });
  });
  zone.querySelectorAll('input[data-tr-bool]').forEach((input) => {
    input.addEventListener('change', () => { clip.transform[input.dataset.trBool] = input.checked; });
  });
  // Alignements : snap position via transform
  zone.querySelectorAll('[data-align]').forEach((bt) => {
    bt.addEventListener('click', () => {
      pousser({ type: 'align' });
      const a = bt.dataset.align;
      const r = projet.resolution || { l: 1080, h: 1920 };
      if (a === 'gauche') clip.transform.x = -r.l / 2;
      else if (a === 'h-centre') clip.transform.x = 0;
      else if (a === 'droite') clip.transform.x = r.l / 2;
      else if (a === 'haut') clip.transform.y = -r.h / 2;
      else if (a === 'v-centre') clip.transform.y = 0;
      else if (a === 'bas') clip.transform.y = r.h / 2;
      emit('clip:selection', { clip, piste });
      afficherVideo(clip, piste);
    });
  });
  branchements(clip, piste);
}

async function remplirPolices(selectEl) {
  const { getListePolices, labelPolice, chargerPolice } = await import('./google-fonts.js');
  const polices = getListePolices();
  selectEl.innerHTML = '';
  for (const p of polices) {
    const opt = document.createElement('option');
    opt.value = p;
    opt.textContent = labelPolice(p);
    opt.style.fontFamily = p;
    selectEl.appendChild(opt);
  }
  selectEl.addEventListener('change', () => chargerPolice(labelPolice(selectEl.value)));
}

function afficherTexte(clip, piste) {
  const fin = clip.debut_ms + clip.duree_ms;
  const s = clip.style || {};
  zone.innerHTML = `
    <div class="insp-bloc">
      <h4>Texte</h4>
      <textarea class="insp-textarea" data-txt="texte" rows="3">${(clip.texte ?? '').replace(/</g, '&lt;')}</textarea>
    </div>
    <div class="insp-bloc">
      <h4>Position</h4>
      <div class="insp-ligne"><span>Début</span><strong class="mono">${fmtMs(clip.debut_ms)}</strong></div>
      <div class="insp-ligne"><span>Fin</span><strong class="mono">${fmtMs(fin)}</strong></div>
      <div class="insp-ligne"><span>Durée</span><strong class="mono">${fmtMs(clip.duree_ms)}</strong></div>
    </div>
    <div class="insp-bloc">
      <h4>Style</h4>
      <label class="insp-champ"><span>Taille</span>
        <input type="range" min="12" max="140" step="1" value="${s.taille ?? 48}" data-style="taille" />
        <strong class="mono" data-affiche-style="taille">${s.taille ?? 48}</strong>
      </label>
      <label class="insp-champ"><span>Couleur</span>
        <input type="color" value="${s.couleur || '#FFFFFF'}" data-style="couleur" />
      </label>
      <label class="insp-champ"><span>Police</span>
        <select data-style="police" id="insp-police"></select>
        <span></span>
      </label>
      <label class="insp-champ"><span>Alignement</span>
        <select data-style="align">
          <option value="left" ${s.align==='left'?'selected':''}>Gauche</option>
          <option value="center" ${s.align!=='left'&&s.align!=='right'?'selected':''}>Centre</option>
          <option value="right" ${s.align==='right'?'selected':''}>Droite</option>
        </select>
      </label>
      <label class="insp-champ"><span>Position</span>
        <select data-style="position">
          <option value="haut" ${s.position==='haut'?'selected':''}>Haut</option>
          <option value="centre" ${s.position==='centre'?'selected':''}>Centre</option>
          <option value="bas" ${!s.position||s.position==='bas'?'selected':''}>Bas</option>
        </select>
      </label>
      <label class="insp-case"><input type="checkbox" data-style-bool="gras" ${s.gras?'checked':''}/><span>Gras</span></label>
      <label class="insp-case"><input type="checkbox" data-style-bool="italique" ${s.italique?'checked':''}/><span>Italique</span></label>
    </div>
  `;
  zone.querySelector('textarea[data-txt="texte"]').addEventListener('input', (e) => {
    pousser({ type: 'texte' });
    clip.texte = e.target.value;
    emit('timeline:change', projet.pistes);
  });
  const selPolice = zone.querySelector('#insp-police');
  if (selPolice) remplirPolices(selPolice).then(() => { selPolice.value = clip.style?.police || 'Inter, system-ui, sans-serif'; });
  zone.querySelectorAll('[data-style]').forEach((input) => {
    input.addEventListener('input', () => {
      pousser({ type: 'texte-style' });
      const k = input.dataset.style;
      const v = input.type === 'range' ? Number(input.value) : input.value;
      clip.style[k] = v;
      const aff = zone.querySelector(`[data-affiche-style="${k}"]`);
      if (aff) aff.textContent = v;
      emit('timeline:change', projet.pistes);
    });
  });
  zone.querySelectorAll('[data-style-bool]').forEach((input) => {
    input.addEventListener('change', () => {
      pousser({ type: 'texte-style' });
      clip.style[input.dataset.styleBool] = input.checked;
      emit('timeline:change', projet.pistes);
    });
  });
}

function branchements(clip, piste) {
  zone.querySelectorAll('input[data-rc-prop]').forEach((input) => {
    input.addEventListener('input', () => {
      pousser({ type: 'recadrage' });
      clip.recadrage = clip.recadrage || { x: 0, y: 0, l: 1, h: 1 };
      clip.recadrage[input.dataset.rcProp] = Number(input.value);
      const aff = zone.querySelector(`[data-affiche-rc="${input.dataset.rcProp}"]`);
      if (aff) aff.textContent = `${(Number(input.value) * 100).toFixed(0)}%`;
      emit('clip:selection', { clip, piste });
    });
  });
  zone.querySelectorAll('button[data-rc]').forEach((bt) => {
    bt.addEventListener('click', () => {
      pousser({ type: 'recadrage-preset' });
      const presets = {
        'full': { x: 0, y: 0, l: 1, h: 1 },
        '9-16': { x: 0.25, y: 0, l: 0.5, h: 1 },
        '1-1':  { x: 0.1, y: 0.2, l: 0.8, h: 0.5 },
        '4-5':  { x: 0.15, y: 0.1, l: 0.7, h: 0.7 },
      };
      clip.recadrage = { ...presets[bt.dataset.rc] };
      afficherClip(clip, piste);
      emit('clip:selection', { clip, piste });
    });
  });
  zone.querySelectorAll('input[data-bool]').forEach((input) => {
    input.addEventListener('change', () => {
      pousser({ type: `clip:${input.dataset.bool}` });
      clip[input.dataset.bool] = input.checked;
      emit('timeline:change', projet.pistes);
      emit('clip:selection', { clip, piste });
    });
  });
  zone.querySelectorAll('button[data-ic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.ic;
      if (act === 'ajouter-volume') {
        import('./timeline.js').then((m) => {
          const t = m.getTeteMs() - clip.debut_ms;
          if (t < 0 || t > clip.duree_ms) return;
          ajouterImageCle(clip.id, 'volume', t, clip.volume ?? 1);
          afficherClip(clip, piste);
        });
      } else if (act === 'effacer-volume') {
        supprimerImagesCles(clip.id, 'volume');
        afficherClip(clip, piste);
      } else if (act === 'ouvrir-recadrer') {
        import('./recadrer.js').then((m) => m.ouvrirRecadrer(clip, piste));
      } else if (act === 'suivi-visage') {
        const btnSv = btn;
        import('./suivi-visage.js').then(async (m) => {
          try {
            btnSv.disabled = true; btnSv.textContent = '⏳ Analyse… 0%';
            const r = await m.suivreVisage(clip, piste, {
              onProgres: (p) => { btnSv.textContent = `⏳ Analyse… ${Math.round(p * 100)}%`; },
            });
            btnSv.textContent = r.visage_trouve
              ? `✓ Suivi (${r.nb_detectes}/${r.nb_cles} vus)`
              : `✓ Cadré au centre (aucun visage détecté)`;
            setTimeout(() => afficherClip(clip, piste), 1600);
          } catch (e) {
            btnSv.disabled = false;
            btnSv.textContent = '🎯 Suivi auto (9:16)';
            alert(`Échec du suivi : ${e.message || e}\n\nCette fonction télécharge un petit modèle (~6 Mo) au premier usage. Vérifie la connexion.`);
          }
        });
      } else if (act === 'suivi-effacer') {
        import('./suivi-visage.js').then((m) => { m.effacerSuivi(clip); afficherClip(clip, piste); });
      } else if (act === 'couper-silences') {
        import('./silences.js').then((m) => m.ouvrirModaleSilences(clip, piste));
      } else if (act === 'transcrire') {
        import('./transcrire.js').then(async (m) => {
          try {
            btn.disabled = true; btn.textContent = '⏳ Transcription…';
            const { source, n } = await m.transcrireSelection(clip);
            btn.textContent = `✓ ${n} via ${source}`;
            setTimeout(() => afficherClip(clip, piste), 1500);
          } catch (e) {
            btn.disabled = false;
            btn.textContent = '🎙 Transcrire ce clip';
            if (String(e).includes('Aucun moteur')) alert(m.instructionsWhisperLocal());
            else alert(`Échec : ${e.message || e}`);
          }
        });
      }
    });
  });
  zone.querySelectorAll('input[data-prop]').forEach((input) => {
    const prop = input.dataset.prop;
    let aPousse = false;
    input.addEventListener('input', () => {
      if (!aPousse) { pousser({ type: `clip:${prop}` }); aPousse = true; }
      const v = Number(input.value);
      clip[prop] = v;
      const aff = zone.querySelector(`[data-affiche="${prop}"]`);
      if (aff) aff.textContent = prop === 'vitesse' ? `${v.toFixed(2)}×` : v.toFixed(2);
    });
    input.addEventListener('change', () => { aPousse = false; emit('timeline:change', projet.pistes); });
  });
}
