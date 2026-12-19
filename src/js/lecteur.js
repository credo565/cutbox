// Lecteur central : lit la composition de la timeline (clips enchaînés).
// Pour la couche 1 : on lit la première piste vidéo. L'audio mélangé viendra plus tard.

import { on, emit } from './events.js';
import { projet, trouverMedia, soloActifSurType } from './projet.js';

function appliquerRatioVue() {
  const vue = document.getElementById('lecteur-vue');
  if (!vue) return;
  const r = projet.resolution;
  if (r?.l && r?.h) vue.style.aspectRatio = `${r.l} / ${r.h}`;
}

let elVideo;
let elTempsCourant;
let elTempsTotal;
let elPlayPause;
let elBarre;

let mediaCourant = null;
let clipCourant = null;   // clip en cours de lecture (ou sélectionné)
let enLecture = false;    // vrai quand la timeline joue

function fmt(s) {
  if (!isFinite(s)) return '00:00';
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function pisteVideoPrincipale() {
  return projet.pistes.find((p) => p.type === 'video' && !p.cache);
}

function clipAuTemps(ms) {
  const v = pisteVideoPrincipale();
  if (!v) return null;
  return v.clips.find((c) => ms >= c.debut_ms && ms < c.debut_ms + c.duree_ms) ?? null;
}

function clipApres(ms) {
  const v = pisteVideoPrincipale();
  if (!v) return null;
  return v.clips
    .filter((c) => c.debut_ms >= ms)
    .sort((a, b) => a.debut_ms - b.debut_ms)[0] ?? null;
}

export function monterLecteur(container) {
  container.innerHTML = `
    <div class="lecteur">
      <div class="lecteur-cadre" id="lecteur-cadre">
        <div class="lecteur-vue" id="lecteur-vue">
          <div class="welcome" id="lecteur-vide">
            <img src="../charte/icones/logo-vertical-sombre.svg" alt="" onerror="this.style.display='none'" />
            <div class="tagline">Coupe vite. Livre propre.</div>
          </div>
          <video id="lecteur-video" playsinline></video>
        </div>
      </div>
      <div class="lecteur-controles">
        <button class="btn btn-ghost" id="lecteur-play" type="button" aria-label="Lecture">▶</button>
        <span class="lecteur-temps" id="lecteur-temps-courant">00:00</span>
        <input type="range" id="lecteur-barre" min="0" max="1000" value="0" step="1" />
        <span class="lecteur-temps" id="lecteur-temps-total">00:00</span>
      </div>
    </div>
  `;
  appliquerRatioVue();
  on('ratio:change', appliquerRatioVue);

  // Calque des sous-titres au-dessus de la vidéo.
  import('./sous-titres.js').then((m) => {
    const vue = container.querySelector('#lecteur-vue');
    if (vue) m.monterCalqueSousTitres(vue);
  });

  // Cadre de transformation à la souris (poignées).
  const vue = container.querySelector('#lecteur-vue');
  const cadre = document.createElement('div');
  cadre.className = 'lecteur-transform';
  cadre.innerHTML = `
    <div class="lt-rect" id="lt-rect">
      <div class="lt-rot" data-lt-rot></div>
      ${['nw','n','ne','e','se','s','sw','w'].map((d)=>`<span class="lt-poignee lt-${d}" data-lt="${d}"></span>`).join('')}
    </div>
  `;
  vue.appendChild(cadre);
  const rect = cadre.querySelector('#lt-rect');
  function majCadre() {
    if (!clipCourant || !clipCourant.transform) { cadre.classList.remove('actif'); return; }
    cadre.classList.add('actif');
    const t = clipCourant.transform;
    const sc = t.echelle || 1;
    const tx = (t.x || 0) / (projet.resolution?.l || 1080) * 100;
    const ty = (t.y || 0) / (projet.resolution?.h || 1920) * 100;
    rect.style.transform = `translate(${tx}%, ${ty}%) scale(${sc}) rotate(${t.rotation || 0}deg)`;
  }
  on('clip:selection', (sel) => {
    if (sel?.piste?.type !== 'video') cadre.classList.remove('actif');
    else majCadre();
  });
  on('timeline:change', majCadre);

  // Déplacement + redimensionnement + rotation à la souris
  let drag = null;
  rect.addEventListener('pointerdown', (e) => {
    if (!clipCourant?.transform) return;
    e.preventDefault(); e.stopPropagation();
    const poignee = e.target.closest('[data-lt]');
    const rot = e.target.closest('[data-lt-rot]');
    const vueRect = vue.getBoundingClientRect();
    const res = projet.resolution || { l: 1080, h: 1920 };
    drag = {
      type: rot ? 'rot' : poignee ? `poign-${poignee.dataset.lt}` : 'move',
      x0: e.clientX, y0: e.clientY,
      t0: { ...clipCourant.transform },
      ratioX: res.l / vueRect.width,
      ratioY: res.h / vueRect.height,
      centreX: vueRect.left + vueRect.width / 2,
      centreY: vueRect.top + vueRect.height / 2,
    };
    try { rect.setPointerCapture(e.pointerId); } catch {}
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
  function onMove(ev) {
    if (!drag || !clipCourant) return;
    const t = clipCourant.transform;
    const dx = ev.clientX - drag.x0;
    const dy = ev.clientY - drag.y0;
    if (drag.type === 'move') {
      t.x = drag.t0.x + dx * drag.ratioX;
      t.y = drag.t0.y + dy * drag.ratioY;
    } else if (drag.type === 'rot') {
      const a0 = Math.atan2(drag.y0 - drag.centreY, drag.x0 - drag.centreX);
      const a1 = Math.atan2(ev.clientY - drag.centreY, ev.clientX - drag.centreX);
      t.rotation = (drag.t0.rotation || 0) + (a1 - a0) * 180 / Math.PI;
    } else {
      // poignée : on change l'échelle proportionnellement à la distance au centre
      const d0 = Math.hypot(drag.x0 - drag.centreX, drag.y0 - drag.centreY);
      const d1 = Math.hypot(ev.clientX - drag.centreX, ev.clientY - drag.centreY);
      if (d0 > 5) t.echelle = Math.max(0.05, Math.min(6, (drag.t0.echelle || 1) * (d1 / d0)));
    }
    majCadre();
    if (clipCourant) appliquerStyleClip(clipCourant);
  }
  function onUp() {
    if (drag) emit('clip:selection', { clip: clipCourant, piste: pisteVideoPrincipale() });
    drag = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  }

  elVideo = container.querySelector('#lecteur-video');
  elTempsCourant = container.querySelector('#lecteur-temps-courant');
  elTempsTotal = container.querySelector('#lecteur-temps-total');
  elPlayPause = container.querySelector('#lecteur-play');
  elBarre = container.querySelector('#lecteur-barre');

  elPlayPause.addEventListener('click', basculerLecture);
  elVideo.addEventListener('play', () => {
    elPlayPause.textContent = '❚❚';
    emit('lecteur:etat', 'lecture');
    demarrerBouclePlayhead();
  });
  elVideo.addEventListener('pause', () => {
    elPlayPause.textContent = '▶';
    emit('lecteur:etat', 'pause');
    arreterBouclePlayhead();
  });
  elVideo.addEventListener('loadedmetadata', () => {
    elTempsTotal.textContent = fmt(elVideo.duration);
    elBarre.max = Math.round(elVideo.duration * 1000);
  });
  elVideo.addEventListener('timeupdate', onTimeupdate);
  elVideo.addEventListener('ended', passerAuProchainClip);
  elBarre.addEventListener('input', () => {
    elVideo.currentTime = Number(elBarre.value) / 1000;
  });

  // (Barre d'espace gérée par raccourcis.js, action "jouer-pause")

  // Prévisualisation depuis le panneau médias (double-clic)
  window.addEventListener('cutbox:preview', (e) => {
    chargerMedia(e.detail);
  });

  // Chargement auto du média du clip sélectionné dans la timeline.
  on('clip:selection', (sel) => {
    if (!sel?.clip) { clipCourant = null; return; }
    clipCourant = sel.clip;
    const m = trouverMedia(sel.clip.media);
    if (m && m.src && m.id !== mediaCourant?.id) chargerMedia(m);
    appliquerStyleClip(sel.clip);
  });
  // Quand un proxy devient disponible pour le média courant, on bascule dessus.
  on('proxy:pret', ({ mediaId, proxy }) => {
    if (mediaCourant?.id === mediaId && proxy?.src && elVideo.src !== proxy.src) {
      const pos = elVideo.currentTime;
      elVideo.src = proxy.src;
      elVideo.load();
      elVideo.addEventListener('loadedmetadata', () => { elVideo.currentTime = pos; }, { once: true });
    }
  });

  function effetsActifsALaTete(ms) {
    const ids = [];
    for (const p of projet.pistes) {
      if (p.type !== 'effet' || p.cache) continue;
      for (const c of p.clips) {
        if (ms >= c.debut_ms && ms < c.debut_ms + c.duree_ms) ids.push(c.effet_id);
      }
    }
    return ids;
  }

  function appliquerStyleClip(clip) {
    import('./effets.js').then((mod) => {
      // On combine effets du clip + effets des pistes 'effet' actifs à la tête
      const clipAvecEffetsPiste = { ...clip, effets: [...(clip.effets || []), ...effetsActifsALaTete(teteConnue)] };
      const s = mod.cssAperçu(clipAvecEffetsPiste);
      elVideo.style.filter = s.filter;
      elVideo.style.animation = s.animation;
      elVideo.style.boxShadow = s.boxShadow;
      // Transform utilisateur (échelle / position / rotation)
      const tr = clip.transform || { x: 0, y: 0, echelle: 1, rotation: 0 };
      // Recadrage : clés de suivi auto si présentes, sinon statique.
      let r = clip.recadrage || { x: 0, y: 0, l: 1, h: 1 };
      if (clip.cles_recadrage?.length) {
        const msDansClip = teteConnue - clip.debut_ms;
        const cles = clip.cles_recadrage;
        let interp = cles[0];
        if (msDansClip >= cles[cles.length - 1].t_ms) {
          interp = cles[cles.length - 1];
        } else if (msDansClip > cles[0].t_ms) {
          for (let i = 0; i < cles.length - 1; i++) {
            const a = cles[i], b = cles[i + 1];
            if (msDansClip >= a.t_ms && msDansClip < b.t_ms) {
              const p = (msDansClip - a.t_ms) / (b.t_ms - a.t_ms);
              interp = {
                x: a.x + (b.x - a.x) * p,
                y: a.y + (b.y - a.y) * p,
                l: a.l + (b.l - a.l) * p,
                h: a.h + (b.h - a.h) * p,
              };
              break;
            }
          }
        }
        r = { ...r, ...interp };
      }
      const crop = (r.l < 1 || r.h < 1 || r.x > 0 || r.y > 0);
      const res = projet.resolution || { l: 1080, h: 1920 };
      const tx = (tr.x || 0) / res.l * 100;
      const ty = (tr.y || 0) / res.h * 100;
      const sc = tr.echelle || 1;
      const rot = tr.rotation || 0;
      if (crop) {
        const insetT = (r.y * 100).toFixed(2);
        const insetR = ((1 - r.x - r.l) * 100).toFixed(2);
        const insetB = ((1 - r.y - r.h) * 100).toFixed(2);
        const insetL = (r.x * 100).toFixed(2);
        elVideo.style.clipPath = `inset(${insetT}% ${insetR}% ${insetB}% ${insetL}%)`;
        const zoomX = 1 / r.l;
        const zoomY = 1 / r.h;
        const zoom = Math.min(zoomX, zoomY) * sc;
        const tcx = (0.5 - (r.x + r.l / 2)) * 100 + tx;
        const tcy = (0.5 - (r.y + r.h / 2)) * 100 + ty;
        elVideo.style.transform = `translate(${tcx}%, ${tcy}%) scale(${zoom}) rotate(${rot}deg) ${s.transform !== 'none' ? s.transform : ''}`;
      } else {
        elVideo.style.clipPath = 'none';
        elVideo.style.transform = `translate(${tx}%, ${ty}%) scale(${sc}) rotate(${rot}deg) ${s.transform !== 'none' ? s.transform : ''}`;
      }
    }).catch(() => {});
  }
  on('timeline:change', () => {
    if (clipCourant) appliquerStyleClip(clipCourant);
    appliquerSoloVideo();
  });
  on('lecteur:temps', () => { if (clipCourant) appliquerStyleClip(clipCourant); });

  function appliquerSoloVideo() {
    const piste = pisteVideoPrincipale();
    if (!elVideo || !piste) return;
    const soloV = soloActifSurType('video');
    const audible = !piste.muet && (!soloV || piste.solo);
    elVideo.muted = !audible;
  }

  // Si la tête bouge en cours de lecture (clic règle, clic piste), on resynchronise.
  on('playhead:change', (ms) => {
    if (enLecture) demarrerLectureA(ms);
  });
}

function calculerTempsTimeline() {
  if (!clipCourant) return 0;
  const v = clipCourant.vitesse || 1;
  const posDansMedia = elVideo.currentTime * 1000;
  const dansMedia = posDansMedia - (clipCourant.offset_ms ?? 0);
  const dansTl = Math.max(0, dansMedia / v);
  return clipCourant.debut_ms + dansTl;
}

function onTimeupdate() {
  elTempsCourant.textContent = fmt(elVideo.currentTime);
  elBarre.value = Math.round(elVideo.currentTime * 1000);
  if (clipCourant) {
    const dansTl = calculerTempsTimeline() - clipCourant.debut_ms;
    if (enLecture && dansTl >= clipCourant.duree_ms) {
      passerAuProchainClip();
    }
  }
}

// Boucle requestAnimationFrame pour une tête de lecture fluide (60fps).
let rafPlayhead = null;
function demarrerBouclePlayhead() {
  if (rafPlayhead) return;
  const tick = () => {
    if (!enLecture || !clipCourant) { rafPlayhead = null; return; }
    emit('lecteur:temps', calculerTempsTimeline());
    rafPlayhead = requestAnimationFrame(tick);
  };
  rafPlayhead = requestAnimationFrame(tick);
}
function arreterBouclePlayhead() {
  if (rafPlayhead) cancelAnimationFrame(rafPlayhead);
  rafPlayhead = null;
}

function passerAuProchainClip() {
  if (!clipCourant) { pause(); return; }
  const finActuel = clipCourant.debut_ms + clipCourant.duree_ms;
  const prochain = clipApres(finActuel);
  if (!prochain) { pause(); return; }
  demarrerClip(prochain, prochain.debut_ms);
}

function demarrerClip(clip, teteMs) {
  const media = trouverMedia(clip.media);
  if (!media?.src) { pause(); return; }
  clipCourant = clip;
  emit('clip:selection', { clip, piste: pisteVideoPrincipale() });
  const v = clip.vitesse || 1;
  // Temps dans le clip (timeline) × vitesse = temps consommé dans le média
  const dansTl = Math.max(0, teteMs - clip.debut_ms);
  const offsetMedia = dansTl * v + (clip.offset_ms ?? 0);
  const demarrer = () => {
    elVideo.playbackRate = v;
    elVideo.currentTime = offsetMedia / 1000;
    if (clip.fige) {
      // Image figée : on tient la frame, pas de lecture, on simule l'avance timeline.
      enLecture = true;
      emit('lecteur:etat', 'lecture');
      demarrerFige(clip, teteMs);
      return;
    }
    elVideo.play().then(() => { enLecture = true; }).catch((e) => console.warn('[lecteur]', e));
  };
  if (media.id !== mediaCourant?.id) {
    chargerMedia(media);
    elVideo.addEventListener('loadedmetadata', demarrer, { once: true });
  } else {
    demarrer();
  }
}

let figeTimer = null;
function arreterFige() {
  if (figeTimer) { clearInterval(figeTimer); figeTimer = null; }
}
function demarrerFige(clip, teteMs) {
  arreterFige();
  const debut = Date.now();
  const tete0 = teteMs;
  figeTimer = setInterval(() => {
    if (!enLecture || clipCourant !== clip) { arreterFige(); return; }
    const t = tete0 + (Date.now() - debut);
    const finTl = clip.debut_ms + clip.duree_ms;
    emit('lecteur:temps', Math.min(t, finTl));
    if (t >= finTl) {
      arreterFige();
      passerAuProchainClip();
    }
  }, 60);
}

function demarrerLectureA(teteMs) {
  const clip = clipAuTemps(teteMs) || clipApres(teteMs);
  if (!clip) { pause(); return; }
  demarrerClip(clip, teteMs);
}

function basculerLecture() {
  if (enLecture || (elVideo && !elVideo.paused)) { pause(); return; }
  // Si un clip est déjà chargé et posé à la bonne place, on reprend sur place.
  if (clipCourant && mediaCourant && mediaCourant.id === clipCourant.media) {
    elVideo.play().then(() => { enLecture = true; }).catch((e) => console.warn('[lecteur]', e));
    return;
  }
  const tete = getTeteMsCourante();
  demarrerLectureA(tete);
}

function pause() {
  if (elVideo && !elVideo.paused) elVideo.pause();
  arreterFige();
  enLecture = false;
  emit('lecteur:etat', 'pause');
}

// Accès à la tête de lecture sans import circulaire : on la recoit via l'événement.
let teteConnue = 0;
on('playhead:change', (ms) => { teteConnue = ms; });
function getTeteMsCourante() { return teteConnue; }

function isEditable(el) {
  return el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.isContentEditable;
}

export function chargerMedia(media) {
  if (!media?.src) return;
  mediaCourant = media;
  // Utiliser le proxy basse résolution si disponible (aperçu fluide).
  const src = media.proxy?.src || media.src;
  elVideo.src = src;
  elVideo.style.display = 'block';
  document.getElementById('lecteur-vide')?.style.setProperty('display', 'none');
  elVideo.load();
}

export function jouerPause() { basculerLecture(); }
