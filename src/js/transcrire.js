// Transcription : Whisper local d'abord, Groq en secours. Bascule silencieuse.

import { invoke } from '@tauri-apps/api/core';
import { projet, trouverMedia } from './projet.js';
import { importerSRT } from './sous-titres.js';
import { getReglage } from './reglages.js';
import { emit } from './events.js';

async function whisperPret() {
  try { return await invoke('whisper_pret'); } catch { return false; }
}

async function extraireWav(media, debut_ms, duree_ms) {
  return await invoke('extraire_audio_wav', {
    source: media.chemin,
    debutMs: debut_ms,
    dureeMs: duree_ms,
  });
}

async function transcrireLocal(wav, langue) {
  // Le profil décide de la taille du modèle Whisper si plusieurs sont dispo.
  const modele = window.__cutbox_profil?.whisper?.modele;
  return await invoke('transcrire_local', { wav, langue, modele });
}

async function transcrireGroq(wav, langue) {
  const cle = getReglage('groq_cle', '');
  if (!cle) throw new Error('Pas de clé Groq.');
  // On lit le fichier via fetch sur le chemin local (Tauri convertFileSrc).
  const { convertFileSrc } = await import('@tauri-apps/api/core');
  const url = convertFileSrc(wav);
  const resp = await fetch(url);
  const blob = await resp.blob();
  const form = new FormData();
  form.append('file', new File([blob], 'audio.wav', { type: 'audio/wav' }));
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'srt');
  if (langue && langue !== 'auto') form.append('language', langue);
  const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cle}` },
    body: form,
  });
  if (!r.ok) throw new Error(`Groq ${r.status}`);
  return await r.text();
}

export async function transcrireSelection(clip) {
  if (!clip) throw new Error('Sélectionne d\'abord un clip.');
  const media = trouverMedia(clip.media);
  if (!media) throw new Error('Média introuvable.');
  const debut = clip.offset_ms ?? 0;
  const duree = clip.duree_ms;
  const moteur = getReglage('whisper_moteur', 'auto');
  const langue = getReglage('whisper_langue', 'auto');

  emit('transcrire:etat', { etape: 'audio' });
  const wav = await extraireWav(media, debut, duree);

  const essayerLocal = moteur === 'local' || moteur === 'auto';
  const essayerGroq = moteur === 'groq' || moteur === 'auto';

  let srt = null;
  let source = '';
  if (essayerLocal) {
    try {
      if (await whisperPret()) {
        emit('transcrire:etat', { etape: 'local' });
        srt = await transcrireLocal(wav, langue);
        source = 'local';
      }
    } catch (e) {
      console.warn('[transcrire] local a échoué, bascule:', e);
    }
  }
  if (!srt && essayerGroq) {
    try {
      emit('transcrire:etat', { etape: 'groq' });
      srt = await transcrireGroq(wav, langue);
      source = 'groq';
    } catch (e) {
      console.warn('[transcrire] groq a échoué:', e);
    }
  }

  if (!srt) {
    throw new Error('Aucun moteur disponible. Installe Whisper local (bouton "Télécharger") ou ajoute une clé Groq dans Réglages.');
  }

  // Décaler les sous-titres pour qu'ils correspondent au placement du clip sur la timeline.
  const srtDecale = decaler(srt, clip.debut_ms);
  const n = importerSRT(srtDecale);
  emit('transcrire:etat', { etape: 'fini', source, n });
  return { source, n };
}

function decaler(srt, offset_ms) {
  return srt.replace(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/g, (_m, h, m, s, ms) => {
    const t = (+h)*3600000 + (+m)*60000 + (+s)*1000 + (+ms) + offset_ms;
    const H = Math.floor(t/3600000);
    const M = Math.floor((t%3600000)/60000);
    const S = Math.floor((t%60000)/1000);
    const R = t%1000;
    return `${String(H).padStart(2,'0')}:${String(M).padStart(2,'0')}:${String(S).padStart(2,'0')},${String(R).padStart(3,'0')}`;
  });
}

export function instructionsWhisperLocal() {
  return [
    'Whisper local non trouvé. Pour l\'installer :',
    '1) Télécharge whisper.cpp pour Windows (binaire main.exe)',
    '2) Renomme-le en whisper.exe',
    '3) Télécharge un modèle (ggml-base.bin recommandé, ~140 Mo)',
    '4) Renomme le modèle en whisper-model.bin',
    '5) Mets les deux dans le dossier bin/ à côté de Cutbox.exe',
    'Ensuite relance Cutbox.',
  ].join('\n');
}
