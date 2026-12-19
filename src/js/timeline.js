// Timeline multi-pistes, zoom, glisser de média depuis le panneau,
// déplacement d'un clip, sélection, tête de lecture, coupe.

import { projet, ajouterClip, supprimerClip, trouverMedia } from './projet.js';
import { on, emit } from './events.js';
import { pousser } from './historique.js';
import { enRecevant } from './drag.js';
export { ajouterPiste, ajouterMarqueur, supprimerMarqueurs } from './projet.js';

let pxParSeconde = 50;
let teteMs = 0;
let clipSelId = null;
let conteneur;

const SEUIL_GLISSER = 4; // px avant de considérer que l'utilisateur déplace

export function monterTimeline(container) {
  conteneur = container;

  on('options:change', (o) => {
    container.querySelector('.tl')?.setAttribute('data-mode', o.mode || 'selection');
  });

  enRecevant(({ cible, charge, x }) => {
    if (!cible.matches('[data-drop="piste"]')) return;
    const pisteId = cible.dataset.pisteId;
    const piste = projet.pistes.find((p) => p.id === pisteId);
    if (!piste || piste.verrou) return;
    const debut_ms = Math.max(0, Math.round((x / pxParSeconde) * 1000));
    // Dépose d'un modèle de texte
    if (charge?.type === 'texte') {
      import('./textes-ui.js').then((m) => m.poserModeleSurTimeline(charge.modele_id, debut_ms));
      return;
    }
    // Dépose d'une transition : la pose sur la jonction la plus proche, sur la piste vidéo.
    if (charge?.type === 'transition') {
      const v = projet.pistes.find((p) => p.type === 'video' && p.clips.length >= 2);
      if (!v) { alert('Pose au moins deux clips vidéo pour appliquer une transition.'); return; }
      const tris = [...v.clips].sort((a, b) => a.debut_ms - b.debut_ms);
      let meilleur = null; let distMin = Infinity;
      for (let i = 0; i < tris.length - 1; i++) {
        const jonction = (tris[i].debut_ms + tris[i].duree_ms); // ms
        const dist = Math.abs(jonction - debut_ms);
        if (dist < distMin) { distMin = dist; meilleur = tris[i]; }
      }
      if (!meilleur) return;
      pousser({ type: 'poser-transition' });
      import('./effets.js').then((m) => {
        const t = m.trouverTransition(charge.transition_id);
        meilleur.transition_sortie = { type: charge.transition_id, duree_ms: t.duree || 500 };
        emit('timeline:change', projet.pistes);
        emit('transition:selection', { clip: meilleur, piste: v });
      });
      return;
    }
    // Dépose d'un effet : crée un clip effet sur une piste "effet" (en crée une au besoin).
    if (charge?.type === 'effet') {
      let cible2 = projet.pistes.find((p) => p.type === 'effet');
      if (!cible2) {
        cible2 = { id: `e${Date.now().toString(36)}`, type: 'effet', nom: 'Effet 1', verrou: false, muet: false, solo: false, cache: false, clips: [] };
        projet.pistes.push(cible2);
        import('./projet.js').then((m) => m.trierPistes());
      }
      pousser({ type: 'ajouter-effet' });
      const clip = ajouterClip(cible2.id, { effet_id: charge.effet_id, debut_ms, duree_ms: 3000 });
      clipSelId = clip.id;
      emit('clip:selection', { clip, piste: cible2 });
      return;
    }
    if (charge?.type !== 'media') return;
    const media = trouverMedia(charge.mediaId);
    if (!media) return;
    if ((piste.type === 'video' && media.type === 'audio') || (piste.type === 'audio' && media.type === 'video')) return;
    pousser({ type: 'ajouter-clip' });
    const clip = ajouterClip(piste.id, { media: media.id, debut_ms, duree_ms: media.duree_ms });
    clipSelId = clip.id;
    emit('clip:selection', { clip, piste });
  });

  container.innerHTML = `
    <div class="tl" data-mode="selection">
      <div class="tl-regle"><canvas id="tl-regle-canvas"></canvas></div>
      <div class="tl-pistes" id="tl-pistes"></div>
      <div class="tl-playhead" id="tl-playhead"></div>
      <div class="tl-guide" id="tl-guide"></div>
      <div class="tl-placeholder">
        <span>⤓</span> Fais glisser des médias ici et commence à créer
      </div>
    </div>
  `;

  // Trait de précision en mode division : suit la souris horizontalement
  const guide = container.querySelector('#tl-guide');
  const tl = container.querySelector('.tl');
  tl.addEventListener('pointermove', (e) => {
    if (tl.getAttribute('data-mode') !== 'division') return;
    const rect = tl.getBoundingClientRect();
    const x = e.clientX - rect.left;
    guide.style.left = `${x}px`;
    guide.classList.add('actif');
  });
  tl.addEventListener('pointerleave', () => guide.classList.remove('actif'));
  rendre();
  on('timeline:change', rendre);
  on('marqueurs:change', dessinerRegle);
  on('duree:change', () => dessinerRegle());
  on('lecteur:temps', (ms) => {
    teteMs = Math.max(0, ms);
    positionnerPlayhead();
  });

  // Redessiner les formes d'onde quand le zoom change ou qu'un clip bouge
  const redessinerOndes = () => {
    container.querySelectorAll('.tl-clip canvas.tl-clip-onde').forEach((cv) => {
      const clipEl = cv.closest('.tl-clip');
      const id = clipEl?.dataset.clipId;
      if (!id) return;
      for (const piste of projet.pistes) {
        const cl = piste.clips.find((c) => c.id === id);
        if (cl) {
          const media = trouverMedia(cl.media);
          import('./forme-onde.js').then((m) => m.dessinerSurClip(cv, media, cl));
          return;
        }
      }
    });
  };

  // Molette + Ctrl = zoom
  container.addEventListener('wheel', (e) => {
    if (e.ctrlKey) {
      e.preventDefault();
      pxParSeconde = Math.max(10, Math.min(300, pxParSeconde * (e.deltaY < 0 ? 1.15 : 0.87)));
      rendre();
      redessinerOndes();
    }
  }, { passive: false });

  // Règle : clic ou glisser pour déplacer la tête
  const regle = container.querySelector('.tl-regle');
  function deplacerTeteDepuis(ev) {
    const rect = regle.getBoundingClientRect();
    teteMs = Math.max(0, Math.round(((ev.clientX - rect.left) / pxParSeconde) * 1000));
    positionnerPlayhead();
    emit('playhead:change', teteMs);
  }
  regle.addEventListener('pointerdown', (e) => {
    deplacerTeteDepuis(e);
    try { regle.setPointerCapture?.(e.pointerId); } catch (_) {}
    const onMove = (ev) => deplacerTeteDepuis(ev);
    const onUp = () => {
      regle.removeEventListener('pointermove', onMove);
      regle.removeEventListener('pointerup', onUp);
      regle.removeEventListener('pointercancel', onUp);
    };
    regle.addEventListener('pointermove', onMove);
    regle.addEventListener('pointerup', onUp);
    regle.addEventListener('pointercancel', onUp);
  });
}

function dessinerRegle() {
  const canvas = conteneur.querySelector('#tl-regle-canvas');
  if (!canvas) return;
  const w = canvas.clientWidth;
  const h = 24;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.font = '10px var(--font-mono), monospace';
  const pas = pxParSeconde >= 40 ? 1 : (pxParSeconde >= 20 ? 2 : 5);
  for (let s = 0; s * pxParSeconde < w; s += pas) {
    const x = s * pxParSeconde;
    ctx.beginPath();
    ctx.moveTo(x, h - 6);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, x + 2, h - 8);
  }
  // Marqueurs (losange ; coloré selon type pour notes client)
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#14C38E';
  for (const m of projet.marqueurs ?? []) {
    const x = (m.ms / 1000) * pxParSeconde;
    if (x < 0 || x > w) continue;
    ctx.fillStyle = m.couleur || accent;
    ctx.beginPath();
    ctx.moveTo(x, 4);
    ctx.lineTo(x + 4, 10);
    ctx.lineTo(x, 16);
    ctx.lineTo(x - 4, 10);
    ctx.closePath();
    ctx.fill();
  }
}

function positionnerPlayhead() {
  const ph = conteneur.querySelector('#tl-playhead');
  if (!ph) return;
  const x = 96 + (teteMs / 1000) * pxParSeconde;
  // On utilise transform pour le compositor GPU → mouvement totalement fluide
  ph.style.transform = `translateX(${x - 0}px)`;
  ph.style.left = '0';
}

function rendre() {
  const zone = conteneur.querySelector('#tl-pistes');
  if (!zone) return;
  zone.innerHTML = '';
  const aucunClip = projet.pistes.every((p) => !p.clips?.length);
  conteneur.querySelector('.tl')?.classList.toggle('tl-vide', aucunClip);
  for (const piste of projet.pistes) {
    const el = document.createElement('div');
    el.className = 'tl-piste';
    el.dataset.type = piste.type;
    el.dataset.pisteId = piste.id;
    el.innerHTML = `
      <div class="tl-piste-entete">
        <div class="nom">${piste.nom}</div>
        <div class="boutons">
          ${piste.type !== 'texte' ? `<button data-act="solo" title="Isoler (solo)" class="${piste.solo ? 'actif' : ''}">S</button>` : ''}
          <button data-act="muet" title="Muet" class="${piste.muet ? 'actif' : ''}">🔇</button>
          <button data-act="verrou" title="Verrouiller" class="${piste.verrou ? 'actif' : ''}">🔒</button>
          <button data-act="cache" title="Cacher" class="${piste.cache ? 'actif' : ''}">👁</button>
        </div>
      </div>
      <div class="tl-piste-contenu" data-piste-id="${piste.id}" data-drop="piste"></div>
    `;
    const contenu = el.querySelector('.tl-piste-contenu');

    // Clic sur le vide d'une piste = déplacer la tête de lecture + désélectionner
    contenu.addEventListener('pointerdown', (e) => {
      if (e.target !== contenu) return;
      const rect = contenu.getBoundingClientRect();
      teteMs = Math.max(0, Math.round(((e.clientX - rect.left) / pxParSeconde) * 1000));
      positionnerPlayhead();
      emit('playhead:change', teteMs);
      if (clipSelId) {
        clipSelId = null;
        emit('clip:selection', null);
        rendre();
      }
    });

    for (const clip of piste.clips) {
      const c = document.createElement('div');
      c.className = 'tl-clip' + (clip.id === clipSelId ? ' selection' : '');
      c.dataset.type = piste.type;
      c.style.left = `${(clip.debut_ms / 1000) * pxParSeconde}px`;
      c.style.width = `${Math.max(2, (clip.duree_ms / 1000) * pxParSeconde)}px`;
      let etiquette;
      let canvasOnde = null;
      if (piste.type === 'texte') {
        etiquette = clip.texte?.split('\n')[0]?.slice(0, 40) || 'T';
        c.innerHTML = `<span class="tl-clip-nom">${etiquette}</span>`;
      } else if (piste.type === 'effet') {
        etiquette = `✦ ${clip.effet_id}`;
        c.innerHTML = `<span class="tl-clip-nom">${etiquette}</span>`;
      } else {
        const media = trouverMedia(clip.media);
        if (media && piste.type === 'video') {
          if (media.filmstrip?.data && media.filmstrip.largeur && media.filmstrip.hauteur && media.duree_ms) {
            // Filmstrip = bande horizontale de nb frames collées.
            // On garde le RATIO NATIF de chaque frame : hauteur affichée = hauteur du clip (48px),
            // largeur affichée de chaque frame = 48 × (largeur_frame / hauteur_frame).
            const fs = media.filmstrip;
            const hauteurClip = 48;
            const largeurFrameAffichee = hauteurClip * (fs.largeur / fs.hauteur);
            const totalImagePx = largeurFrameAffichee * fs.nb;
            // Position : on décale pour afficher la frame qui correspond à offset_ms,
            // à peu près. Chaque frame représente (duree/nb) secondes du média.
            const srcDuree = media.duree_ms;
            const posFraction = Math.max(0, Math.min(1, (clip.offset_ms ?? 0) / srcDuree));
            const offsetPx = posFraction * totalImagePx;
            c.style.backgroundImage = `url("${fs.data}")`;
            c.style.backgroundRepeat = 'no-repeat';
            c.style.backgroundSize = `${totalImagePx}px ${hauteurClip}px`;
            c.style.backgroundPosition = `-${offsetPx}px center`;
          } else if (media.vignette) {
            c.style.backgroundImage = `url("${media.vignette}")`;
            c.style.backgroundSize = 'auto 100%';
            c.style.backgroundRepeat = 'repeat-x';
            c.style.backgroundPosition = 'left center';
          }
        }
        etiquette = media?.nom ?? '(clip)';
        if (piste.type === 'audio') {
          c.innerHTML = `<canvas class="tl-clip-onde"></canvas><span class="tl-clip-nom">${etiquette}</span>`;
          canvasOnde = c.querySelector('canvas');
        } else {
          c.innerHTML = `<span class="tl-clip-nom">${etiquette}</span>`;
        }
      }
      // Poignées de trim (gauche / droite)
      if (piste.type !== 'texte' || true) {
        const pg = document.createElement('span');
        pg.className = 'tl-poignee tl-poignee-g';
        const pd = document.createElement('span');
        pd.className = 'tl-poignee tl-poignee-d';
        c.appendChild(pg);
        c.appendChild(pd);
        attacherTrim(pg, clip, piste, 'gauche');
        attacherTrim(pd, clip, piste, 'droite');
      }
      c.dataset.clipId = clip.id;
      // Petits badges effets/filtre/transition
      const badges = [];
      if (clip.filtre && clip.filtre !== 'aucun') badges.push('<span class="tl-badge" title="Filtre : '+clip.filtre+'">●</span>');
      if (clip.effets?.length) badges.push(`<span class="tl-badge" title="Effets">✦${clip.effets.length}</span>`);
      if (clip.transition_sortie?.type && clip.transition_sortie.type !== 'aucune') badges.push('<span class="tl-badge" title="Transition : '+clip.transition_sortie.type+'">⇄</span>');
      if (clip.desactive) badges.push('<span class="tl-badge" title="Désactivé">∅</span>');
      if (badges.length) {
        const bw = document.createElement('span');
        bw.className = 'tl-badges';
        bw.innerHTML = badges.join('');
        c.appendChild(bw);
      }
      if (clip.desactive) c.classList.add('tl-clip-desactive');
      attacherGlisserClip(c, clip, piste);
      contenu.appendChild(c);
      if (canvasOnde && piste.type === 'audio') {
        const media = trouverMedia(clip.media);
        import('./forme-onde.js').then((m) => m.dessinerSurClip(canvasOnde, media, clip));
      }
    }
    // Indicateurs de transitions entre clips adjacents
    if (piste.type === 'video') {
      const tris = [...piste.clips].sort((a, b) => a.debut_ms - b.debut_ms);
      for (let i = 0; i < tris.length - 1; i++) {
        const c = tris[i];
        if (!c.transition_sortie?.type) continue;
        const t = c.transition_sortie;
        const finA = c.debut_ms + c.duree_ms;
        const debutB = tris[i + 1].debut_ms;
        // La transition est centrée sur la jonction, largeur = duree
        const centrePx = (Math.min(finA, debutB) / 1000) * pxParSeconde;
        const largeurPx = Math.max(20, (t.duree_ms / 1000) * pxParSeconde);
        const el = document.createElement('div');
        el.className = 'tl-transition';
        el.style.left = `${centrePx - largeurPx / 2}px`;
        el.style.width = `${largeurPx}px`;
        el.title = `Transition : ${t.type} (${(t.duree_ms / 1000).toFixed(2)}s)`;
        el.dataset.clipA = c.id;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          emit('transition:selection', { clip: c, piste });
        });
        contenu.appendChild(el);
      }
    }

    el.querySelectorAll('button[data-act]').forEach((b) => {
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const act = b.dataset.act;
        const prop = act === 'muet' ? 'muet' : act === 'verrou' ? 'verrou' : act === 'cache' ? 'cache' : 'solo';
        piste[prop] = !piste[prop];
        rendre();
        emit('timeline:change', projet.pistes);
      });
    });

    zone.appendChild(el);
  }
  dessinerRegle();
  positionnerPlayhead();
}

function attacherGlisserClip(el, clip, piste) {
  el.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (piste.verrou) return;
    // Mode division : clic sur un clip = couper à l'endroit du clic
    if (options.mode === 'division') {
      const rect = el.getBoundingClientRect();
      const offsetPx = e.clientX - rect.left;
      const dansClipMs = Math.round((offsetPx / pxParSeconde) * 1000);
      teteMs = clip.debut_ms + dansClipMs;
      positionnerPlayhead();
      emit('playhead:change', teteMs);
      diviserAuPlayhead();
      return;
    }
    const depart = { x: e.clientX, debut_ms: clip.debut_ms };
    let aBouge = false;
    let aPousse = false;

    // Sélection immédiate
    if (clipSelId !== clip.id) {
      clipSelId = clip.id;
      emit('clip:selection', { clip, piste });
      rendre();
    }

    try { el.setPointerCapture?.(e.pointerId); } catch (_) {}

    const onMove = (ev) => {
      const dx = ev.clientX - depart.x;
      if (!aBouge && Math.abs(dx) < SEUIL_GLISSER) return;
      if (!aBouge) {
        aBouge = true;
        el.classList.add('glisse');
      }
      if (!aPousse) {
        pousser({ type: 'deplacer-clip' });
        aPousse = true;
      }
      const dMs = Math.round((dx / pxParSeconde) * 1000);
      clip.debut_ms = Math.max(0, depart.debut_ms + dMs);
      const node = conteneur.querySelector(`[data-clip-id="${clip.id}"]`);
      if (node) node.style.left = `${(clip.debut_ms / 1000) * pxParSeconde}px`;
    };
    const onUp = () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.classList.remove('glisse');
      if (aBouge) {
        piste.clips.sort((a, b) => a.debut_ms - b.debut_ms);
        emit('timeline:change', projet.pistes);
      }
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  });
}

export function getTeteMs() { return teteMs; }
export function setTeteMs(ms) {
  teteMs = Math.max(0, ms);
  positionnerPlayhead();
  emit('playhead:change', teteMs);
}
export function getSelection() {
  if (!clipSelId) return null;
  for (const p of projet.pistes) {
    const c = p.clips.find((c) => c.id === clipSelId);
    if (c) return { clip: c, piste: p };
  }
  return null;
}
export function deselectionner() { clipSelId = null; emit('clip:selection', null); rendre(); }

export function diviserAuPlayhead() {
  let aFait = false;
  for (const piste of projet.pistes) {
    if (piste.verrou) continue;
    for (const clip of [...piste.clips]) {
      const debut = clip.debut_ms;
      const fin = clip.debut_ms + clip.duree_ms;
      if (teteMs > debut + 10 && teteMs < fin - 10) {
        if (!aFait) pousser({ type: 'diviser' });
        aFait = true;
        const d1 = teteMs - debut;
        const d2 = fin - teteMs;
        clip.duree_ms = d1;
        ajouterClip(piste.id, {
          media: clip.media,
          debut_ms: teteMs,
          duree_ms: d2,
          offset_ms: (clip.offset_ms ?? 0) + d1,
        });
      }
    }
  }
  if (aFait) { emit('timeline:change', projet.pistes); emit('coupe'); }
}

export function supprimerSelection() {
  if (!clipSelId) return;
  pousser({ type: 'supprimer-clip' });
  supprimerClip(clipSelId);
  clipSelId = null;
  emit('clip:selection', null);
}

// Supprimer et refermer le trou : les clips suivants de la même piste reculent
// de la durée du clip supprimé.
export function supprimerAvecRipple() {
  if (!clipSelId) return;
  for (const piste of projet.pistes) {
    const idx = piste.clips.findIndex((c) => c.id === clipSelId);
    if (idx < 0) continue;
    pousser({ type: 'ripple-delete' });
    const retiré = piste.clips[idx];
    const duree = retiré.duree_ms;
    piste.clips.splice(idx, 1);
    for (const c of piste.clips) {
      if (c.debut_ms >= retiré.debut_ms) c.debut_ms = Math.max(0, c.debut_ms - duree);
    }
    clipSelId = null;
    emit('clip:selection', null);
    emit('timeline:change', projet.pistes);
    return;
  }
}

// Recoller tous les clips de chaque piste bout à bout.
export function toutAligner() {
  let aFait = false;
  for (const piste of projet.pistes) {
    if (piste.verrou || piste.clips.length === 0) continue;
    const tris = [...piste.clips].sort((a, b) => a.debut_ms - b.debut_ms);
    let tete = 0;
    for (const c of tris) {
      if (c.debut_ms !== tete) { c.debut_ms = tete; aFait = true; }
      tete += c.duree_ms;
    }
    piste.clips = tris;
  }
  if (aFait) { pousser({ type: 'tout-aligner' }); emit('timeline:change', projet.pistes); }
}

export function allerMarqueurSuivant() {
  const suivants = (projet.marqueurs ?? []).filter((m) => m.ms > teteMs + 10).sort((a, b) => a.ms - b.ms);
  if (!suivants[0]) return;
  setTeteMs(suivants[0].ms);
}

export function allerMarqueurPrecedent() {
  const avant = (projet.marqueurs ?? []).filter((m) => m.ms < teteMs - 10).sort((a, b) => b.ms - a.ms);
  if (!avant[0]) return;
  setTeteMs(avant[0].ms);
}

// Image figée : coupe au playhead et insère un clip figé de 2s qui tient la frame.
// Les clips qui suivent dans la même piste reculent de 2s pour laisser la place.
export function imageFigeeIci(duree_ms = 2000) {
  const v = projet.pistes.find((p) => p.type === 'video');
  if (!v || v.verrou) return;
  const clip = v.clips.find((c) => teteMs >= c.debut_ms && teteMs < c.debut_ms + c.duree_ms);
  if (!clip) return;
  pousser({ type: 'image-figee' });
  const d1 = teteMs - clip.debut_ms;
  const d2 = clip.duree_ms - d1;
  const offset_fige = (clip.offset_ms ?? 0) + d1 * (clip.vitesse || 1);
  clip.duree_ms = d1;
  // Décaler les clips suivants pour faire de la place
  for (const c of v.clips) {
    if (c.id !== clip.id && c.debut_ms > teteMs - 1) c.debut_ms += duree_ms;
  }
  // Clip figé (une seule frame)
  ajouterClip(v.id, {
    media: clip.media,
    debut_ms: teteMs,
    duree_ms,
    offset_ms: offset_fige,
    fige: true,
  });
  // Suite du clip d'origine
  if (d2 > 0) {
    ajouterClip(v.id, {
      media: clip.media,
      debut_ms: teteMs + duree_ms,
      duree_ms: d2,
      offset_ms: offset_fige,
      vitesse: clip.vitesse,
      sens_inverse: clip.sens_inverse,
    });
  }
  emit('timeline:change', projet.pistes);
}

export function diviserAuxMarqueurs() {
  for (const m of [...(projet.marqueurs ?? [])].sort((a, b) => a.ms - b.ms)) {
    teteMs = m.ms;
    diviserAuPlayhead();
  }
}

// Tout diviser : coupe tous les clips de toutes les pistes à la tête.
export function toutDiviser() {
  diviserAuPlayhead();
}

// Supprimer le contenu à gauche de la tête (dans le clip survolé par la tête).
export function supprimerAvantTete() {
  let aFait = false;
  for (const piste of projet.pistes) {
    if (piste.verrou) continue;
    for (const clip of piste.clips) {
      const fin = clip.debut_ms + clip.duree_ms;
      if (teteMs > clip.debut_ms && teteMs < fin) {
        if (!aFait) pousser({ type: 'supprimer-gauche' });
        aFait = true;
        const coupe = teteMs - clip.debut_ms;
        clip.offset_ms = (clip.offset_ms ?? 0) + coupe * (clip.vitesse || 1);
        clip.duree_ms = fin - teteMs;
        clip.debut_ms = teteMs;
      }
    }
  }
  if (aFait) emit('timeline:change', projet.pistes);
}

export function supprimerApresTete() {
  let aFait = false;
  for (const piste of projet.pistes) {
    if (piste.verrou) continue;
    for (const clip of piste.clips) {
      const fin = clip.debut_ms + clip.duree_ms;
      if (teteMs > clip.debut_ms && teteMs < fin) {
        if (!aFait) pousser({ type: 'supprimer-droite' });
        aFait = true;
        clip.duree_ms = teteMs - clip.debut_ms;
      }
    }
  }
  if (aFait) emit('timeline:change', projet.pistes);
}

// Active / désactive le clip sélectionné (volume 0 + classe 'desactive')
export function basculerClip() {
  if (!clipSelId) return;
  for (const piste of projet.pistes) {
    const c = piste.clips.find((x) => x.id === clipSelId);
    if (c) {
      c.desactive = !c.desactive;
      pousser({ type: 'desactive' });
      emit('timeline:change', projet.pistes);
      return;
    }
  }
}

// Extraire l'audio : duplique le clip vidéo vers une piste audio dédiée.
export function extraireAudio() {
  if (!clipSelId) return;
  for (const piste of projet.pistes) {
    const c = piste.clips.find((x) => x.id === clipSelId);
    if (c && piste.type === 'video') {
      let audioP = projet.pistes.find((p) => p.type === 'audio');
      if (!audioP) {
        audioP = { id: `a${Date.now().toString(36)}`, type: 'audio', nom: 'Audio', verrou: false, muet: false, clips: [] };
        projet.pistes.push(audioP);
      }
      pousser({ type: 'extraire-audio' });
      ajouterClip(audioP.id, {
        media: c.media,
        debut_ms: c.debut_ms,
        duree_ms: c.duree_ms,
        offset_ms: c.offset_ms ?? 0,
        vitesse: c.vitesse,
      });
      c.audio_detache = true;
      emit('timeline:change', projet.pistes);
      return;
    }
  }
}

// Points d'entrée/sortie du clip sélectionné.
export function posePointEntree() {
  if (!clipSelId) return;
  for (const piste of projet.pistes) {
    const c = piste.clips.find((x) => x.id === clipSelId);
    if (c) {
      const avancer = teteMs - c.debut_ms;
      if (avancer > 0 && avancer < c.duree_ms) {
        c.offset_ms = (c.offset_ms ?? 0) + avancer * (c.vitesse || 1);
        c.duree_ms -= avancer;
        c.debut_ms = teteMs;
        pousser({ type: 'point-entree' });
        emit('timeline:change', projet.pistes);
      }
      return;
    }
  }
}

export function posePointSortie() {
  if (!clipSelId) return;
  for (const piste of projet.pistes) {
    const c = piste.clips.find((x) => x.id === clipSelId);
    if (c) {
      const nouveau = teteMs - c.debut_ms;
      if (nouveau > 50 && nouveau < c.duree_ms) {
        c.duree_ms = nouveau;
        pousser({ type: 'point-sortie' });
        emit('timeline:change', projet.pistes);
      }
      return;
    }
  }
}

export function imageSuivante() { setTeteMs(teteMs + Math.round(1000 / (projet.fps || 30))); }
export function imagePrecedente() { setTeteMs(Math.max(0, teteMs - Math.round(1000 / (projet.fps || 30)))); }

export function zoomAvant() { pxParSeconde = Math.min(300, pxParSeconde * 1.25); emit('timeline:change', projet.pistes); }
export function zoomArriere() { pxParSeconde = Math.max(10, pxParSeconde * 0.8); emit('timeline:change', projet.pistes); }
function attacherTrim(poignee, clip, piste, cote) {
  poignee.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (piste.verrou) return;
    const depart = { x: e.clientX, debut: clip.debut_ms, duree: clip.duree_ms, offset: clip.offset_ms ?? 0 };
    let aPousse = false;
    try { poignee.setPointerCapture?.(e.pointerId); } catch {}
    const onMove = (ev) => {
      const dMs = Math.round(((ev.clientX - depart.x) / pxParSeconde) * 1000);
      if (!aPousse) { pousser({ type: 'trim' }); aPousse = true; }
      const v = clip.vitesse || 1;
      if (cote === 'gauche') {
        const nouvDebut = Math.max(0, depart.debut + dMs);
        const delta = nouvDebut - depart.debut;
        const nouvDuree = depart.duree - delta;
        if (nouvDuree < 100) return;
        clip.debut_ms = nouvDebut;
        clip.duree_ms = nouvDuree;
        clip.offset_ms = Math.max(0, depart.offset + delta * v);
      } else {
        const nouvDuree = Math.max(100, depart.duree + dMs);
        clip.duree_ms = nouvDuree;
      }
      const node = conteneur.querySelector(`[data-clip-id="${clip.id}"]`);
      if (node) {
        node.style.left = `${(clip.debut_ms / 1000) * pxParSeconde}px`;
        node.style.width = `${Math.max(2, (clip.duree_ms / 1000) * pxParSeconde)}px`;
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (aPousse) emit('timeline:change', projet.pistes);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
}

export function getPxParSeconde() { return pxParSeconde; }
export function setPxParSeconde(v) { pxParSeconde = Math.max(10, Math.min(300, v)); emit('timeline:change', projet.pistes); }
export function zoomAjuster() {
  const largeur = conteneur?.querySelector('.tl')?.clientWidth || 1000;
  const dureeS = Math.max(1, (projet.duree_ms || 1000) / 1000);
  pxParSeconde = Math.max(10, Math.min(300, (largeur - 120) / dureeS));
  emit('timeline:change', projet.pistes);
}

// Options (toggles) globaux
export const options = { aimant: true, lien_audio: true, mode: 'selection' /* selection | division | selection-gauche | selection-droite */ };
export function basculerAimant() { options.aimant = !options.aimant; emit('options:change', options); }
export function basculerLienAudio() { options.lien_audio = !options.lien_audio; emit('options:change', options); }
export function basculerMode() { options.mode = options.mode === 'selection' ? 'division' : 'selection'; emit('options:change', options); }
export function setMode(m) { options.mode = m; emit('options:change', options); }

// Point de coupe suivant / précédent : limite entre deux clips sur la piste vidéo principale
function pointsDecoupeV() {
  const v = projet.pistes.find((p) => p.type === 'video');
  if (!v) return [];
  const pts = new Set([0]);
  for (const c of v.clips) { pts.add(c.debut_ms); pts.add(c.debut_ms + c.duree_ms); }
  return [...pts].sort((a, b) => a - b);
}
export function pointCoupeSuivant() {
  const pts = pointsDecoupeV();
  const p = pts.find((x) => x > teteMs + 5);
  if (p != null) setTeteMs(p);
}
export function pointCoupePrecedent() {
  const pts = pointsDecoupeV();
  const p = [...pts].reverse().find((x) => x < teteMs - 5);
  if (p != null) setTeteMs(p);
}

// Navigation début / fin de timeline
export function allerDebut() { setTeteMs(0); }
export function allerFin() { setTeteMs(projet.duree_ms || 0); }

// Nudge : avancer / reculer de N frames à la fois
export function nudgeAvant(nbImages = 5) {
  setTeteMs(teteMs + Math.round((nbImages * 1000) / (projet.fps || 30)));
}
export function nudgeArriere(nbImages = 5) {
  setTeteMs(Math.max(0, teteMs - Math.round((nbImages * 1000) / (projet.fps || 30))));
}

// Sélectionner tous les clips d'une même piste que le clip sélectionné
export function selectionnerParClip() {
  if (!clipSelId) return;
  // Pour l'instant on ne gère pas la multi-sélection ; on émet juste un message.
  emit('selection:tous-clips', clipSelId);
}

export function deselectionnerTout() {
  clipSelId = null;
  emit('clip:selection', null);
  rendre();
}
