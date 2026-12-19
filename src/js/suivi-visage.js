// §17.4 — Suivi de visage pour cadrage dynamique (9:16, 1:1, etc.).
// Charge MediaPipe FaceDetector à la demande (CDN, ~6 Mo, mis en cache navigateur),
// échantillonne le clip à faible fréquence, pose des clés de recadrage lissées.
// Si le réseau n'est pas disponible OU que le visage n'est pas vu, on retombe
// sur un recadrage centré, propre, pour que le bouton ne « plante » jamais.

import { projet, trouverMedia } from './projet.js';
import { emit } from './events.js';
import { pousser } from './historique.js';

let detecteurP = null; // promesse, pour partager entre appels

async function chargerDetecteur() {
  if (detecteurP) return detecteurP;
  detecteurP = (async () => {
    const vision = await import(
      /* @vite-ignore */
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm'
    );
    const { FilesetResolver, FaceDetector } = vision;
    const fileset = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
    );
    return FaceDetector.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
      },
      runningMode: 'IMAGE',
      minDetectionConfidence: 0.3,
    });
  })().catch((e) => { detecteurP = null; throw e; });
  return detecteurP;
}

function tailleCrop(videoW, videoH, ratioCible) {
  const srcRatio = videoW / videoH;
  if (srcRatio > ratioCible) return { l: ratioCible / srcRatio, h: 1 };
  return { l: 1, h: srcRatio / ratioCible };
}

function lisser(cles, fenetre = 2) {
  return cles.map((_, i) => {
    const seg = cles.slice(Math.max(0, i - fenetre), Math.min(cles.length, i + fenetre + 1));
    const mx = seg.reduce((s, c) => s + c.x, 0) / seg.length;
    const my = seg.reduce((s, c) => s + c.y, 0) / seg.length;
    return { ...cles[i], x: mx, y: my };
  });
}

export async function suivreVisage(clip, piste, opts = {}) {
  const { onProgres, pas_s = 0.5 } = opts;
  if (!clip) throw new Error('Aucun clip.');
  const media = trouverMedia(clip.media);
  if (!media?.src) throw new Error('Média introuvable.');

  const res = projet.resolution || { l: 1080, h: 1920 };
  const ratioCible = res.l / res.h;

  // Charger la vidéo hors écran.
  const video = document.createElement('video');
  video.src = media.src;
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  await new Promise((resolve, reject) => {
    video.addEventListener('loadedmetadata', resolve, { once: true });
    video.addEventListener('error', () => reject(new Error('Vidéo illisible.')), { once: true });
  });

  const vw = video.videoWidth || 1920;
  const vh = video.videoHeight || 1080;
  const crop = tailleCrop(vw, vh, ratioCible);

  // Si la vidéo a déjà le bon ratio, rien à faire.
  if (crop.l >= 0.999 && crop.h >= 0.999) {
    delete clip.cles_recadrage;
    clip.recadrage = { x: 0, y: 0, l: 1, h: 1, rotation: clip.recadrage?.rotation || 0 };
    emit('timeline:change', projet.pistes);
    return { nb_cles: 0, message: 'La vidéo a déjà le bon ratio.' };
  }

  let det = null;
  try { det = await chargerDetecteur(); } catch (e) { det = null; }

  const vitesse = clip.vitesse || 1;
  const offsetStart = (clip.offset_ms ?? 0) / 1000;
  const dureeSource = (clip.duree_ms / 1000) * vitesse; // seconds dans la source
  const nbEch = Math.max(2, Math.ceil(dureeSource / pas_s));

  const can = document.createElement('canvas');
  const dw = 320;
  can.width = dw;
  can.height = Math.round(dw * vh / vw);
  const ctx = can.getContext('2d', { willReadFrequently: false });

  const cles = [];
  let nbDetectes = 0;
  let cx = 0.5, cy = 0.5; // dernière position vue (persistance si pas de visage)

  for (let i = 0; i <= nbEch; i++) {
    const t = offsetStart + (i * dureeSource) / nbEch;
    try {
      await new Promise((resolve, reject) => {
        const to = setTimeout(() => reject(new Error('seek lent')), 4000);
        const onSeek = () => { clearTimeout(to); video.removeEventListener('seeked', onSeek); resolve(); };
        video.addEventListener('seeked', onSeek, { once: true });
        video.currentTime = Math.max(0, Math.min(video.duration || t, t));
      });
    } catch {}
    try { ctx.drawImage(video, 0, 0, can.width, can.height); } catch {}
    if (det) {
      try {
        const r = det.detect(can);
        if (r.detections?.length) {
          // Prendre le visage le plus grand (celui qui porte la pub)
          let best = r.detections[0];
          let bestA = best.boundingBox.width * best.boundingBox.height;
          for (const d of r.detections) {
            const a = d.boundingBox.width * d.boundingBox.height;
            if (a > bestA) { best = d; bestA = a; }
          }
          const bb = best.boundingBox;
          cx = (bb.originX + bb.width / 2) / can.width;
          cy = (bb.originY + bb.height / 2) / can.height;
          nbDetectes++;
        }
      } catch {}
    }
    // Rectangle centré sur (cx, cy), contenu dans [0..1].
    let x = cx - crop.l / 2;
    let y = cy - crop.h / 2;
    x = Math.max(0, Math.min(1 - crop.l, x));
    y = Math.max(0, Math.min(1 - crop.h, y));
    cles.push({
      t_ms: Math.round((i * clip.duree_ms) / nbEch),
      x, y, l: crop.l, h: crop.h,
    });
    if (onProgres) onProgres((i + 1) / (nbEch + 1));
  }

  const lisses = lisser(cles, 2);
  pousser({ type: 'suivi-visage' });
  clip.cles_recadrage = lisses;
  clip.recadrage = { ...lisses[0], rotation: clip.recadrage?.rotation || 0 };
  emit('timeline:change', projet.pistes);
  emit('clip:selection', { clip, piste });

  return {
    nb_cles: lisses.length,
    nb_detectes: nbDetectes,
    visage_trouve: nbDetectes > 0,
    moteur: det ? 'mediapipe' : 'centre',
  };
}

// Retrouver le recadrage à un instant donné à l'intérieur d'un clip (ms depuis
// debut_ms du clip, dans le temps de la timeline). Utilisé par le lecteur.
export function recadrageInterpole(clip, ms_dans_clip) {
  const cles = clip?.cles_recadrage;
  if (!cles?.length) return null;
  if (ms_dans_clip <= cles[0].t_ms) return cles[0];
  const dernier = cles[cles.length - 1];
  if (ms_dans_clip >= dernier.t_ms) return dernier;
  for (let i = 0; i < cles.length - 1; i++) {
    const a = cles[i], b = cles[i + 1];
    if (ms_dans_clip >= a.t_ms && ms_dans_clip < b.t_ms) {
      const p = (ms_dans_clip - a.t_ms) / (b.t_ms - a.t_ms);
      return {
        x: a.x + (b.x - a.x) * p,
        y: a.y + (b.y - a.y) * p,
        l: a.l + (b.l - a.l) * p,
        h: a.h + (b.h - a.h) * p,
      };
    }
  }
  return cles[0];
}

export function effacerSuivi(clip) {
  if (!clip) return;
  pousser({ type: 'suivi-visage-effacer' });
  delete clip.cles_recadrage;
  emit('timeline:change', projet.pistes);
}
