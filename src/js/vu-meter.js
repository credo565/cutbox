// Jauge VU : mesure le niveau audio des éléments en lecture et met à jour
// deux petites barres (gauche / droite) sous le lecteur.

import { on } from './events.js';

let ctx;
let analyserL, analyserR;
let elementsConnectes = new WeakSet();
let fillL, fillR;
let anim;
let enLecture = false;

function assurerContext() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const split = ctx.createChannelSplitter(2);
    analyserL = ctx.createAnalyser(); analyserL.fftSize = 512;
    analyserR = ctx.createAnalyser(); analyserR.fftSize = 512;
    split.connect(analyserL, 0);
    split.connect(analyserR, 1);
    split.connect(ctx.destination);
    assurerContext._split = split;
  } catch (e) {
    console.warn('[vu] AudioContext indispo', e);
    return null;
  }
  return ctx;
}

export function brancher(elementMedia) {
  if (!elementMedia || elementsConnectes.has(elementMedia)) return;
  const c = assurerContext();
  if (!c) return;
  try {
    const src = c.createMediaElementSource(elementMedia);
    src.connect(assurerContext._split);
    elementsConnectes.add(elementMedia);
  } catch (e) {
    // Déjà connecté ailleurs, on ignore
  }
}

function rms(data) {
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    const v = (data[i] - 128) / 128;
    sum += v * v;
  }
  return Math.sqrt(sum / data.length);
}

function boucle() {
  if (!fillL || !fillR || !analyserL || !analyserR) return;
  const bufL = new Uint8Array(analyserL.fftSize);
  const bufR = new Uint8Array(analyserR.fftSize);
  analyserL.getByteTimeDomainData(bufL);
  analyserR.getByteTimeDomainData(bufR);
  const l = Math.min(1, rms(bufL) * 3);
  const r = Math.min(1, rms(bufR) * 3);
  fillL.style.width = `${Math.round(l * 100)}%`;
  fillR.style.width = `${Math.round(r * 100)}%`;
  anim = requestAnimationFrame(boucle);
}

export function initVuMeter() {
  fillL = document.getElementById('vu-fill-l');
  fillR = document.getElementById('vu-fill-r');
  on('lecteur:etat', (etat) => {
    enLecture = etat === 'lecture';
    if (enLecture) {
      if (ctx?.state === 'suspended') ctx.resume();
      if (!anim) boucle();
    } else {
      if (anim) cancelAnimationFrame(anim);
      anim = null;
      if (fillL) fillL.style.width = '0%';
      if (fillR) fillR.style.width = '0%';
    }
  });
  // Connecter la vidéo principale dès qu'elle est prête
  const brancherVideo = () => {
    const v = document.getElementById('lecteur-video');
    if (v) brancher(v);
  };
  setTimeout(brancherVideo, 500);
  // Et chaque <audio> créé par audio-mix
  const observer = new MutationObserver(() => {
    document.querySelectorAll('audio').forEach(brancher);
  });
  observer.observe(document.body, { childList: true, subtree: true });
}
