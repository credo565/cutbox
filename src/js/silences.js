// §16.3 — Détection et coupe des silences (respirations de voix off).
// Décode l'audio du média, calcule des RMS sur fenêtres courtes, repère les
// plages sous un seuil pendant plus d'une durée minimale. L'utilisateur voit
// le total à couper AVANT d'appliquer : rien ne change sans son OK.

import { projet, trouverMedia, ajouterClip, supprimerClip } from './projet.js';
import { emit } from './events.js';
import { pousser } from './historique.js';

let ctxAudio;
function audioCtx() {
  if (ctxAudio) return ctxAudio;
  ctxAudio = new (window.AudioContext || window.webkitAudioContext)();
  return ctxAudio;
}

const cacheRms = new Map(); // mediaId -> { sr_rms, data: Float32Array (0..1) }

async function rmsDuMedia(media, fenetre_ms = 20) {
  if (cacheRms.has(media.id)) return cacheRms.get(media.id);
  const r = await fetch(media.src);
  const buf = await r.arrayBuffer();
  const audio = await audioCtx().decodeAudioData(buf);
  const sr = audio.sampleRate;
  const nbCh = audio.numberOfChannels;
  const tailleFen = Math.max(1, Math.round((fenetre_ms / 1000) * sr));
  const total = audio.length;
  const nbFen = Math.floor(total / tailleFen);
  const rms = new Float32Array(nbFen);
  const canaux = [];
  for (let c = 0; c < nbCh; c++) canaux.push(audio.getChannelData(c));
  for (let i = 0; i < nbFen; i++) {
    let sum = 0;
    const d = i * tailleFen;
    const f = d + tailleFen;
    for (let c = 0; c < nbCh; c++) {
      const data = canaux[c];
      for (let j = d; j < f; j++) sum += data[j] * data[j];
    }
    rms[i] = Math.sqrt(sum / (tailleFen * nbCh));
  }
  const out = { sr_rms: 1000 / fenetre_ms, data: rms, duree_ms: Math.round((total / sr) * 1000) };
  cacheRms.set(media.id, out);
  return out;
}

function dbVersAmp(db) { return Math.pow(10, db / 20); }

// Repère les segments de silence DANS le clip (temps timeline relatif au clip :
// 0..clip.duree_ms). Les segments sortent fusionnés et élargis d'un padding.
export async function detecterSilences(clip, opts = {}) {
  const { seuil_db = -40, duree_min_ms = 300, padding_ms = 50 } = opts;
  const media = trouverMedia(clip.media);
  if (!media?.src) throw new Error('Média introuvable.');

  const { sr_rms, data } = await rmsDuMedia(media);
  const seuilAmp = dbVersAmp(seuil_db);
  const vitesse = clip.vitesse || 1;
  const offsetS = (clip.offset_ms ?? 0) / 1000;
  const fenMs = 1000 / sr_rms;

  // Indices de la source qui correspondent à la portion du clip.
  const dureeSource_s = (clip.duree_ms / 1000) * vitesse;
  const i0 = Math.floor(offsetS * sr_rms);
  const i1 = Math.min(data.length, Math.ceil((offsetS + dureeSource_s) * sr_rms));

  const seg = [];
  let enSilence = false;
  let debutIdx = 0;
  const dureeMinFen = Math.max(1, Math.round(duree_min_ms / fenMs / vitesse));
  for (let i = i0; i < i1; i++) {
    const silencieux = data[i] < seuilAmp;
    if (silencieux && !enSilence) { enSilence = true; debutIdx = i; }
    else if (!silencieux && enSilence) {
      if (i - debutIdx >= dureeMinFen) {
        const debut_clip_ms = Math.round(((debutIdx - i0) * fenMs) / vitesse);
        const fin_clip_ms = Math.round(((i - i0) * fenMs) / vitesse);
        seg.push({
          debut_ms: Math.max(0, debut_clip_ms + padding_ms),
          fin_ms: Math.min(clip.duree_ms, fin_clip_ms - padding_ms),
        });
      }
      enSilence = false;
    }
  }
  if (enSilence && i1 - debutIdx >= dureeMinFen) {
    const debut_clip_ms = Math.round(((debutIdx - i0) * fenMs) / vitesse);
    seg.push({
      debut_ms: Math.max(0, debut_clip_ms + padding_ms),
      fin_ms: clip.duree_ms,
    });
  }
  // Filtrer les segments trop courts après padding et fusionner.
  return seg
    .filter((s) => s.fin_ms - s.debut_ms >= 80)
    .sort((a, b) => a.debut_ms - b.debut_ms);
}

// Coupe effectivement les silences. Ripple uniquement sur la piste du clip.
export function couperSilences(clip, piste, segments) {
  if (!segments?.length) return { nb_coupes: 0, duree_coupee_ms: 0 };
  pousser({ type: 'silences-couper' });

  // On traite de la fin vers le début, pour garder les offsets du clip valides.
  const triDesc = [...segments].sort((a, b) => b.debut_ms - a.debut_ms);
  const vitesse = clip.vitesse || 1;
  const clipDebut = clip.debut_ms;
  let totalCoupe = 0;
  let nbCoupes = 0;

  for (const seg of triDesc) {
    // Position timeline absolue des bornes du silence.
    const t1 = clipDebut + seg.debut_ms;
    const t2 = clipDebut + seg.fin_ms;
    if (t2 <= t1 + 50) continue;

    // Clip à ré-ouvrir à t2 : morceau "après le silence"
    const apres_duree = (clip.debut_ms + clip.duree_ms) - t2;
    const apres_offset = (clip.offset_ms ?? 0) + (seg.fin_ms * vitesse);
    // Clip courant est raccourci à t1
    const avant_duree = t1 - clip.debut_ms;

    // Créer d'abord le "après", puis trim le "avant".
    if (apres_duree > 50) {
      ajouterClip(piste.id, {
        ...clipAProprietesConservees(clip),
        media: clip.media,
        debut_ms: t2,
        duree_ms: apres_duree,
        offset_ms: apres_offset,
      });
    }
    if (avant_duree > 50) {
      clip.duree_ms = avant_duree;
    } else {
      supprimerClip(clip.id);
    }
    totalCoupe += (t2 - t1);
    nbCoupes++;
  }

  // Ripple : reculer tout ce qui venait après le clip d'origine, sur CETTE piste.
  const cibleFin = clipDebut + (clip.duree_ms || 0);
  for (const c of piste.clips) {
    if (c.debut_ms > cibleFin && c.id !== clip.id) {
      // Déjà déplacés par supprimerClip ? Non : on reculait sans ripple.
      // On applique ici un décalage simple du total coupé.
      c.debut_ms = Math.max(0, c.debut_ms - totalCoupe);
    }
  }
  // Et recoller les morceaux "après" créés : leurs debut_ms sont en absolu
  // avant ripple. On les ramène en recoupant la piste proprement.
  compacterPiste(piste);

  emit('timeline:change', projet.pistes);
  emit('coupe');
  return { nb_coupes: nbCoupes, duree_coupee_ms: Math.round(totalCoupe) };
}

function clipAProprietesConservees(clip) {
  // On duplique les propriétés d'un clip qu'on scinde, sauf id et timing.
  return {
    vitesse: clip.vitesse,
    sens_inverse: clip.sens_inverse,
    volume: clip.volume,
    effets: clip.effets ? [...clip.effets] : undefined,
    transform: clip.transform ? { ...clip.transform } : undefined,
    recadrage: clip.recadrage ? { ...clip.recadrage } : undefined,
    fige: clip.fige,
    filtre: clip.filtre,
  };
}

// Recolle les clips de la piste bout à bout sans trous, en gardant l'ordre.
function compacterPiste(piste) {
  const tris = [...piste.clips].sort((a, b) => a.debut_ms - b.debut_ms);
  let curseur = tris[0]?.debut_ms ?? 0;
  for (const c of tris) {
    c.debut_ms = curseur;
    curseur += c.duree_ms;
  }
}

// Ouvre une petite modale : seuil, durée min, padding, aperçu, OK/Annuler.
export async function ouvrirModaleSilences(clip, piste) {
  if (!clip || !piste) return;
  if (!['audio', 'video'].includes(piste.type)) {
    alert('Sélectionne un clip vidéo ou audio.'); return;
  }
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal" style="min-width:440px;max-width:520px">
      <div class="modal-haut">
        <h3>Couper les silences</h3>
        <button class="modal-fermer" type="button" aria-label="Fermer">×</button>
      </div>
      <div class="modal-corps">
        <label style="display:block;margin:6px 0">Seuil (dB) : <span class="mono" id="sil-aff-seuil">-40</span>
          <input type="range" min="-60" max="-20" step="1" value="-40" id="sil-seuil" style="width:100%"/>
        </label>
        <label style="display:block;margin:6px 0">Durée minimum (ms) : <span class="mono" id="sil-aff-duree">300</span>
          <input type="range" min="100" max="2000" step="50" value="300" id="sil-duree" style="width:100%"/>
        </label>
        <label style="display:block;margin:6px 0">Garder autour (ms) : <span class="mono" id="sil-aff-pad">50</span>
          <input type="range" min="0" max="300" step="10" value="50" id="sil-pad" style="width:100%"/>
        </label>
        <div id="sil-resume" style="margin-top:10px;padding:10px;background:var(--fond-2, #1a1a1a);border-radius:6px">Analyse en cours…</div>
      </div>
      <div class="modal-bas">
        <button class="btn btn-ghost" id="sil-annuler">Annuler</button>
        <button class="btn btn-primary" id="sil-ok" disabled>Appliquer</button>
      </div>
    </div>
  `;
  document.body.appendChild(fond);
  const resume = fond.querySelector('#sil-resume');
  const btnOk = fond.querySelector('#sil-ok');
  let segmentsCourants = [];

  async function reanalyser() {
    const seuil_db = Number(fond.querySelector('#sil-seuil').value);
    const duree_min_ms = Number(fond.querySelector('#sil-duree').value);
    const padding_ms = Number(fond.querySelector('#sil-pad').value);
    fond.querySelector('#sil-aff-seuil').textContent = seuil_db;
    fond.querySelector('#sil-aff-duree').textContent = duree_min_ms;
    fond.querySelector('#sil-aff-pad').textContent = padding_ms;
    btnOk.disabled = true;
    resume.textContent = 'Analyse en cours…';
    try {
      segmentsCourants = await detecterSilences(clip, { seuil_db, duree_min_ms, padding_ms });
      const total = segmentsCourants.reduce((s, x) => s + (x.fin_ms - x.debut_ms), 0);
      resume.innerHTML = `<strong>${segmentsCourants.length}</strong> silence(s) détecté(s) · total à couper : <strong>${(total / 1000).toFixed(1)}&nbsp;s</strong> sur ${(clip.duree_ms / 1000).toFixed(1)} s`;
      btnOk.disabled = segmentsCourants.length === 0;
    } catch (e) {
      resume.textContent = `Erreur : ${e.message || e}`;
      btnOk.disabled = true;
    }
  }

  let timer;
  fond.querySelectorAll('input[type=range]').forEach((inp) => {
    inp.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(reanalyser, 150); });
  });
  fond.querySelector('#sil-annuler').addEventListener('click', () => fond.remove());
  fond.querySelector('.modal-fermer').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
  btnOk.addEventListener('click', () => {
    const res = couperSilences(clip, piste, segmentsCourants);
    fond.remove();
    alert(`${res.nb_coupes} silence(s) coupé(s) · ${(res.duree_coupee_ms / 1000).toFixed(1)}&nbsp;s gagnées. Ctrl+Z pour annuler.`.replace(/&nbsp;/g, ' '));
  });

  reanalyser();
}
