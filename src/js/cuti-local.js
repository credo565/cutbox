// §13 — Cuti locale : llama.cpp server embarqué, aucun compte requis.
// Télécharge un modèle GGUF au 1er lancement (silencieux en arrière-plan),
// lance `llama-server.exe` sur 127.0.0.1:8099, parle l'API OpenAI-compatible.

import { invoke } from '@tauri-apps/api/core';
import { getProfilActif } from './profil-performance.js';

function getProfil() { return { nom: getProfilActif() }; }

const PORT = 8099;

// Modèles recommandés selon profil (noms Hugging Face, licences ouvertes).
// Vision = voit les images (miniatures de clips, frames de vidéo). Les modèles
// VL nécessitent un fichier mmproj (projecteur multimodal) séparé.
const MODELES = {
  // Petit : Gemma 2 2B (texte seul) pour PC vraiment faibles
  leger: {
    nom: 'gemma-2-2b-it-Q4_K_M.gguf',
    url: 'https://huggingface.co/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf',
    taille_go: 1.6,
    voit: false,
  },
  // Standard : Qwen 2.5 VL 3B Instruct — voit les images, bon FR + JSON (~2.5 Go)
  standard: {
    nom: 'Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf',
    url: 'https://huggingface.co/bartowski/Qwen2.5-VL-3B-Instruct-GGUF/resolve/main/Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf',
    mmproj_nom: 'mmproj-Qwen2.5-VL-3B-Instruct-f16.gguf',
    mmproj_url: 'https://huggingface.co/bartowski/Qwen2.5-VL-3B-Instruct-GGUF/resolve/main/mmproj-Qwen2.5-VL-3B-Instruct-f16.gguf',
    taille_go: 2.5,
    voit: true,
  },
  confort: {
    nom: 'Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf',
    url: 'https://huggingface.co/bartowski/Qwen2.5-VL-7B-Instruct-GGUF/resolve/main/Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf',
    mmproj_nom: 'mmproj-Qwen2.5-VL-7B-Instruct-f16.gguf',
    mmproj_url: 'https://huggingface.co/bartowski/Qwen2.5-VL-7B-Instruct-GGUF/resolve/main/mmproj-Qwen2.5-VL-7B-Instruct-f16.gguf',
    taille_go: 4.7,
    voit: true,
  },
};

export function modeleRecommande() {
  const p = getProfil?.() || { nom: 'standard' };
  return MODELES[p.nom] || MODELES.standard;
}

export async function statut() {
  return await invoke('cuti_local_statut');
}

export async function telechargerModele(onProgres) {
  const m = modeleRecommande();
  if (onProgres) onProgres({ phase: 'telechargement-modele', taille_go: m.taille_go });
  await invoke('cuti_local_telecharger_modele', { url: m.url, nomFichier: m.nom });
  if (m.voit && m.mmproj_url) {
    if (onProgres) onProgres({ phase: 'telechargement-vision' });
    await invoke('cuti_local_telecharger_modele', { url: m.mmproj_url, nomFichier: m.mmproj_nom });
  }
  return m;
}

export async function demarrer() {
  const p = getProfil?.() || { nom: 'standard' };
  const ctx = p.nom === 'leger' ? 2048 : 4096;
  const threads = p.nom === 'leger' ? 2 : 4;
  return await invoke('cuti_local_demarrer', { port: PORT, ctxTokens: ctx, threads });
}

export async function arreter() { return await invoke('cuti_local_arreter'); }

export async function estPrete() {
  const s = await statut();
  if (!s.serveur_actif) return false;
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/health`, { method: 'GET' });
    return r.ok;
  } catch { return false; }
}

// Appel OpenAI-compatible vers llama-server
export async function appeler(messages, { max_tokens = 1200, temperature = 0.3 } = {}) {
  const r = await fetch(`http://127.0.0.1:${PORT}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, max_tokens, temperature, stream: false }),
  });
  if (!r.ok) throw new Error(`Cuti locale HTTP ${r.status}`);
  const d = await r.json();
  return d.choices?.[0]?.message?.content || '';
}

// Au démarrage : si binaire + modèle présents, lance le serveur en silence.
export async function demarrerSiPret() {
  try {
    const s = await statut();
    if (s.binaire_present && s.modele_present && !s.serveur_actif) {
      await demarrer();
    }
    return s;
  } catch (e) {
    return { binaire_present: false, modele_present: false, serveur_actif: false, port: 0, taille_modele_octets: 0, dossier_modeles: '', nom_modele: null };
  }
}
