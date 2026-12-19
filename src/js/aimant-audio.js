// Aimant sur voix off et beat : analyse la forme d'onde d'un clip audio pour
// trouver les débuts de phrase (après silence) ou les temps musicaux (beats)
// et ajoute des points d'ancrage sur lesquels les clips voisins se collent.

import { projet, ajouterMarqueur } from './projet.js';
import { emit } from './events.js';
import { getSelection } from './timeline.js';

// Utilise AudioContext pour analyser l'audio local côté navigateur.
async function decoder(url) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const r = await fetch(url);
  const buf = await r.arrayBuffer();
  const audio = await ctx.decodeAudioData(buf);
  return audio;
}

function trouverDebutsDeParole(audio, seuil = 0.03, min_silence_s = 0.3) {
  const data = audio.getChannelData(0);
  const sr = audio.sampleRate;
  const fenetre = Math.floor(sr * 0.02); // 20 ms
  const debuts = [];
  let silence_depuis = 0;
  for (let i = 0; i < data.length; i += fenetre) {
    let sum = 0;
    for (let j = i; j < Math.min(i + fenetre, data.length); j++) sum += Math.abs(data[j]);
    const niv = sum / fenetre;
    const t = i / sr;
    if (niv < seuil) { silence_depuis += fenetre / sr; }
    else {
      if (silence_depuis >= min_silence_s) debuts.push(t);
      silence_depuis = 0;
    }
  }
  return debuts;
}

function trouverBeats(audio, bpm_min = 70, bpm_max = 180) {
  // Détection d'énergie : on prend les pics de volume glissants, supposant un beat.
  const data = audio.getChannelData(0);
  const sr = audio.sampleRate;
  const fenetre = Math.floor(sr * 0.02);
  const energies = [];
  for (let i = 0; i < data.length; i += fenetre) {
    let sum = 0;
    for (let j = i; j < Math.min(i + fenetre, data.length); j++) sum += data[j] * data[j];
    energies.push(sum / fenetre);
  }
  const moyenne = energies.reduce((a, b) => a + b, 0) / energies.length;
  const beats = [];
  const min_ecart = (60 / bpm_max) * 50; // en fenêtres (20 ms)
  let dernier = -1000;
  for (let i = 1; i < energies.length - 1; i++) {
    if (energies[i] > energies[i - 1] * 1.3 && energies[i] > moyenne * 1.5 && i - dernier > min_ecart) {
      beats.push(i * 0.02);
      dernier = i;
    }
  }
  return beats;
}

export async function aimanterSurVoix(clipAudio) {
  const media = projet.medias.find((m) => m.id === clipAudio.media);
  if (!media?.src) return 0;
  try {
    const audio = await decoder(media.src);
    const debuts = trouverDebutsDeParole(audio);
    let n = 0;
    for (const t of debuts) {
      const ms = clipAudio.debut_ms + t * 1000 - (clipAudio.offset_ms ?? 0);
      if (ms >= 0 && ms < clipAudio.debut_ms + clipAudio.duree_ms) {
        ajouterMarqueur(ms, 'voix');
        n++;
      }
    }
    emit('timeline:change', projet.pistes);
    return n;
  } catch (e) { console.warn('[aimant voix]', e); return 0; }
}

export async function aimanterSurBeats(clipMusique) {
  const media = projet.medias.find((m) => m.id === clipMusique.media);
  if (!media?.src) return 0;
  try {
    const audio = await decoder(media.src);
    const beats = trouverBeats(audio);
    let n = 0;
    for (const t of beats) {
      const ms = clipMusique.debut_ms + t * 1000 - (clipMusique.offset_ms ?? 0);
      if (ms >= 0 && ms < clipMusique.debut_ms + clipMusique.duree_ms) {
        ajouterMarqueur(ms, 'beat');
        n++;
      }
    }
    emit('timeline:change', projet.pistes);
    return n;
  } catch (e) { console.warn('[aimant beat]', e); return 0; }
}

export async function aimanterAutomatique() {
  const sel = getSelection();
  if (!sel || sel.piste.type !== 'audio') {
    alert('Sélectionne un clip audio (voix off ou musique) sur la timeline.');
    return;
  }
  const choix = prompt('Aimanter sur :\n1 = débuts de phrases (voix off)\n2 = temps musicaux (beat)', '1');
  if (choix === '1') {
    const n = await aimanterSurVoix(sel.clip);
    alert(`${n} début(s) de phrase détecté(s) et posé(s) comme marqueurs.`);
  } else if (choix === '2') {
    const n = await aimanterSurBeats(sel.clip);
    alert(`${n} beat(s) détecté(s) et posé(s) comme marqueurs.`);
  }
}

// ---------- Cadrage auto 9:16 ----------
// Version simple : recadre tous les clips vidéo sur la bande centrale pour
// qu'ils soient compatibles 9:16, en gardant le centre. Un vrai suivi de visage
// demanderait un modèle MediaPipe ou OpenCV, à ajouter plus tard.
export async function cadrerPour916() {
  if (!confirm('Cadrer automatiquement tous les clips vidéo pour le 9:16 (bande centrale) ?')) return;
  let n = 0;
  for (const p of projet.pistes) {
    if (p.type !== 'video') continue;
    for (const c of p.clips) {
      const media = projet.medias.find((m) => m.id === c.media);
      if (!media?.largeur || !media?.hauteur) continue;
      const srcR = media.largeur / media.hauteur;
      const dstR = 9 / 16;
      if (srcR > dstR) {
        // Paysage → portrait : on prend une bande verticale centrée
        const l = dstR / srcR;
        c.recadrage = { x: (1 - l) / 2, y: 0, l, h: 1 };
        n++;
      }
    }
  }
  emit('timeline:change', projet.pistes);
  alert(`${n} clip(s) recadré(s) pour le 9:16. Pour un vrai suivi de visage, dis-moi — ça demande un modèle local type MediaPipe à installer.`);
}
