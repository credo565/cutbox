// Connexion Google (et autres services connectables) partagée pour Cutbox.
// Le même mécanisme sert à TeraBox, MEGA et tout fournisseur ajouté plus tard.
// Pour l'instant : on ouvre l'accueil Google dans une fenêtre Tauri dédiée,
// l'utilisateur se connecte normalement, puis Cutbox demande l'email pour
// l'associer localement. Plus tard : vraie OAuth 2.0 avec un Google Cloud
// Project officiel Cutbox et un token d'accès.

import { emit, on } from './events.js';

const CLE = 'cutbox-compte-google';

function lire() {
  try { return JSON.parse(localStorage.getItem(CLE) || 'null'); } catch { return null; }
}
function ecrire(c) {
  if (c) localStorage.setItem(CLE, JSON.stringify(c));
  else localStorage.removeItem(CLE);
  emit('compte:change', c);
}

export function getCompte() { return lire(); }
export function estConnecte() { return !!lire(); }

export async function connecterAvecGoogle() {
  const url = 'https://accounts.google.com/signin';
  try {
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
    new WebviewWindow(`google-${Date.now()}`, {
      url,
      title: 'Se connecter avec Google',
      width: 480,
      height: 640,
      resizable: true,
    });
  } catch {
    window.open(url, '_blank');
  }
  // Demander l'email une fois la connexion faite dans l'autre fenêtre.
  setTimeout(() => {
    const email = prompt('Une fois connecté sur la fenêtre Google, saisis ton adresse Gmail pour terminer la connexion à Cutbox :');
    if (!email?.includes('@')) return;
    ecrire({
      email: email.trim(),
      nom: email.trim().split('@')[0],
      connecte_le: new Date().toISOString(),
      services: ['drive'], // plus tard : agenda, contacts, youtube, etc.
    });
  }, 600);
}

export function deconnecter() {
  if (!confirm('Déconnecter ton compte Google ?')) return;
  ecrire(null);
}

export function surChangement(cb) { on('compte:change', cb); }

// Bouton Google normalisé, réutilisable partout.
export function boutonGoogle(label = 'Se connecter avec Google') {
  const b = document.createElement('button');
  b.className = 'btn btn-google';
  b.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.6 2.3 30.2 0 24 0 14.6 0 6.5 5.4 2.5 13.3l7.9 6.1C12.3 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.2-.4-4.7H24v9h12.7c-.6 3.1-2.3 5.7-4.8 7.5l7.6 5.9c4.5-4.1 7-10.2 7-17.7z"/><path fill="#FBBC05" d="M10.4 28.5c-.5-1.5-.8-3.1-.8-4.8s.3-3.3.8-4.8l-7.9-6.1C.9 16.2 0 20 0 24s.9 7.8 2.5 11.1l7.9-6.6z"/><path fill="#34A853" d="M24 48c6.2 0 11.5-2 15.3-5.5l-7.6-5.9c-2.1 1.4-4.8 2.3-7.7 2.3-6.3 0-11.7-4.2-13.6-10l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
    <span>${label}</span>
  `;
  b.addEventListener('click', connecterAvecGoogle);
  return b;
}
