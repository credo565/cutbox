// Sous-titres : import / export SRT, ajout rapide, rendu sur le lecteur.

import { projet, ajouterClip, STYLE_TEXTE_DEFAUT, trouverClip } from './projet.js';
import { emit, on } from './events.js';
import { pousser } from './historique.js';

function pisteTexte() {
  let p = projet.pistes.find((x) => x.type === 'texte');
  if (!p) {
    p = { id: 't1', type: 'texte', nom: 'Sous-titres', verrou: false, muet: false, cache: false, clips: [] };
    projet.pistes.push(p);
  }
  return p;
}

// ---- SRT ----

function msToSrt(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
}

function srtToMs(h) {
  const m = h.match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/);
  if (!m) return 0;
  return (+m[1]) * 3600000 + (+m[2]) * 60000 + (+m[3]) * 1000 + Number(m[4].padEnd(3, '0'));
}

export function importerSRT(texte) {
  const piste = pisteTexte();
  if (piste.verrou) return 0;
  const lignes = texte.replace(/\r/g, '').split('\n');
  const blocs = [];
  let i = 0;
  while (i < lignes.length) {
    if (!lignes[i].trim()) { i++; continue; }
    if (/^\d+$/.test(lignes[i].trim())) i++;              // numéro
    const tc = lignes[i++] ?? '';
    const m = tc.match(/(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[,.]\d{1,3})/);
    if (!m) continue;
    const lignesTexte = [];
    while (i < lignes.length && lignes[i].trim() !== '') lignesTexte.push(lignes[i++]);
    blocs.push({ debut: srtToMs(m[1]), fin: srtToMs(m[2]), texte: lignesTexte.join('\n') });
  }
  pousser({ type: 'importer-srt' });
  for (const b of blocs) {
    ajouterClip(piste.id, {
      debut_ms: b.debut,
      duree_ms: Math.max(50, b.fin - b.debut),
      texte: b.texte,
      style: { ...STYLE_TEXTE_DEFAUT },
    });
  }
  emit('timeline:change', projet.pistes);
  return blocs.length;
}

export function exporterSRT() {
  const piste = pisteTexte();
  const tris = [...piste.clips].sort((a, b) => a.debut_ms - b.debut_ms);
  let out = '';
  tris.forEach((c, i) => {
    out += `${i + 1}\n${msToSrt(c.debut_ms)} --> ${msToSrt(c.debut_ms + c.duree_ms)}\n${c.texte ?? ''}\n\n`;
  });
  return out;
}

export function ajouterTexteIci(teteMs, texte = 'Nouveau texte', duree_ms = 2500) {
  const piste = pisteTexte();
  if (piste.verrou) return null;
  pousser({ type: 'ajouter-texte' });
  const clip = ajouterClip(piste.id, {
    debut_ms: Math.max(0, Math.round(teteMs)),
    duree_ms,
    texte,
    style: { ...STYLE_TEXTE_DEFAUT },
  });
  emit('clip:selection', { clip, piste });
  return clip;
}

// ---- Rendu sur le lecteur ----

export function monterCalqueSousTitres(zoneVue) {
  const calque = document.createElement('div');
  calque.className = 'calque-sous-titres';
  calque.innerHTML = `<div class="sous-titre" id="sous-titre"></div>`;
  zoneVue.appendChild(calque);
  const el = calque.querySelector('#sous-titre');

  function trouverTextesA(t) {
    const p = pisteTexte();
    if (p.cache) return [];
    return p.clips.filter((c) => t >= c.debut_ms && t < c.debut_ms + c.duree_ms);
  }

  function rendre(t) {
    const actifs = trouverTextesA(t);
    if (!actifs.length) { el.style.display = 'none'; el.textContent = ''; return; }
    const c = actifs[actifs.length - 1];
    const s = c.style || STYLE_TEXTE_DEFAUT;
    el.style.display = 'block';
    el.textContent = c.texte ?? '';
    el.style.fontFamily = s.police;
    el.style.fontWeight = s.gras ? '700' : '400';
    el.style.fontStyle = s.italique ? 'italic' : 'normal';
    el.style.color = s.couleur;
    el.style.background = s.fond;
    el.style.textAlign = s.align;
    const vertical = s.position === 'haut' ? 'top' : s.position === 'centre' ? 'middle' : 'bottom';
    calque.dataset.vertical = vertical;
    el.style.fontSize = `${(s.taille / projet.resolution.h) * 100}%`;
  }

  on('lecteur:temps', rendre);
  on('timeline:change', () => rendre(dernierT));
  let dernierT = 0;
  on('lecteur:temps', (t) => { dernierT = t; });
  rendre(0);
  return calque;
}
