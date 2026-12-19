// Formes d'onde audio pour les clips de la timeline.
// On décode une fois par média (via AudioContext.decodeAudioData) et on garde
// un tableau de pics. La timeline demande le dessin sur canvas au rendu.

const cachePics = new Map();   // mediaId -> Float32Array pics (0..1)
const enCours = new Map();     // mediaId -> Promise

let ctx;
function audioCtx() {
  if (ctx) return ctx;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  return ctx;
}

function largeur() {
  return window.__cutbox_profil?.formeOnde?.picsParMedia || 4000;
}

async function decoder(media) {
  if (!media?.src) return null;
  if (cachePics.has(media.id)) return cachePics.get(media.id);
  if (enCours.has(media.id)) return enCours.get(media.id);
  const p = (async () => {
    try {
      const r = await fetch(media.src);
      const buf = await r.arrayBuffer();
      const audio = await audioCtx().decodeAudioData(buf);
      const ch = audio.getChannelData(0);
      const lg = largeur();
      const pics = new Float32Array(lg);
      const pas = Math.floor(ch.length / lg);
      for (let i = 0; i < lg; i++) {
        let max = 0;
        const start = i * pas;
        const end = Math.min(ch.length, start + pas);
        for (let j = start; j < end; j++) {
          const v = Math.abs(ch[j]);
          if (v > max) max = v;
        }
        pics[i] = max;
      }
      cachePics.set(media.id, pics);
      return pics;
    } catch (e) {
      console.warn('[forme-onde] decode échoué', media.nom, e);
      return null;
    } finally {
      enCours.delete(media.id);
    }
  })();
  enCours.set(media.id, p);
  return p;
}

export async function dessinerSurClip(canvas, media, clip) {
  if (!canvas || !media) return;
  const pics = await decoder(media);
  if (!pics) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  g.clearRect(0, 0, w, h);
  // Vagues claires sur fond sombre, bien visibles sans zoom
  g.fillStyle = '#5ce7bf';
  // On suit la fenêtre offset_ms → offset+duree dans la source.
  const srcDuree = media.duree_ms || 1;
  const debutRatio = (clip.offset_ms ?? 0) / srcDuree;
  const finRatio = Math.min(1, ((clip.offset_ms ?? 0) + (clip.duree_ms || 0)) / srcDuree);
  const picDebut = Math.floor(debutRatio * pics.length);
  const picFin = Math.ceil(finRatio * pics.length);
  const picsClip = picFin - picDebut;
  if (picsClip <= 0) return;
  const parPix = Math.max(1, Math.floor(picsClip / w));
  // Barres verticales symétriques autour de l'axe, pas 2px (à la CapCut)
  const pas = 2;
  const centre = h / 2;
  for (let x = 0; x < w; x += pas) {
    const i0 = picDebut + Math.floor((x / w) * picsClip);
    const i1 = Math.min(picFin, i0 + Math.max(1, parPix));
    let max = 0;
    for (let i = i0; i < i1; i++) if (pics[i] > max) max = pics[i];
    const ph = Math.max(2, max * h * 0.9);
    g.fillRect(x, centre - ph / 2, 1, ph);
  }
}
