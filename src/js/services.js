// Catalogue des services cloud connectables depuis Cutbox.
// Même mécanisme que la connexion Google : fenêtre webview → email pour associer.
// Plusieurs services peuvent être connectés en même temps.

import { emit, on } from './events.js';

const CLE = 'cutbox-services-connectes';

const CATALOGUE = {
  google: {
    id: 'google', nom: 'Google', couleur: '#4285F4',
    quota_gratuit: '15 Go', description: 'Drive, Gmail, YouTube, Google Fonts',
    logo: '<svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.6 2.3 30.2 0 24 0 14.6 0 6.5 5.4 2.5 13.3l7.9 6.1C12.3 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.2-.4-4.7H24v9h12.7c-.6 3.1-2.3 5.7-4.8 7.5l7.6 5.9c4.5-4.1 7-10.2 7-17.7z"/><path fill="#FBBC05" d="M10.4 28.5c-.5-1.5-.8-3.1-.8-4.8s.3-3.3.8-4.8l-7.9-6.1C.9 16.2 0 20 0 24s.9 7.8 2.5 11.1l7.9-6.6z"/><path fill="#34A853" d="M24 48c6.2 0 11.5-2 15.3-5.5l-7.6-5.9c-2.1 1.4-4.8 2.3-7.7 2.3-6.3 0-11.7-4.2-13.6-10l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>',
    urls: {
      login: 'https://accounts.google.com/signin',
      home: 'https://drive.google.com',
    },
  },
  terabox: {
    id: 'terabox', nom: 'TeraBox', couleur: '#00c389',
    quota_gratuit: '1 To', description: 'Grand espace gratuit, idéal rushs lourds',
    logo: '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#00c389" d="M19 10h-1.3a7 7 0 0 0-13.4 0H3a4 4 0 0 0 0 8h16a4 4 0 0 0 0-8z"/></svg>',
    urls: {
      login: 'https://www.terabox.com/login',
      home: 'https://www.terabox.com/main',
    },
  },
  mega: {
    id: 'mega', nom: 'MEGA', couleur: '#d9272e',
    quota_gratuit: '20 Go', description: 'Chiffré bout en bout, basé en Nouvelle-Zélande',
    logo: '<svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#d9272e"/><path fill="#fff" d="M7 7l5 5 5-5v10l-5-5-5 5z"/></svg>',
    urls: {
      login: 'https://mega.nz/login',
      home: 'https://mega.nz/fm',
    },
  },
};

function lire() {
  try { return JSON.parse(localStorage.getItem(CLE) || '{}'); } catch { return {}; }
}
function ecrire(etat) {
  localStorage.setItem(CLE, JSON.stringify(etat));
  emit('services:change', etat);
}

export function getCatalogue() { return { ...CATALOGUE }; }
export function getService(id) { return CATALOGUE[id]; }
export function estConnecte(id) { return !!lire()[id]; }
export function getCompteService(id) { return lire()[id] || null; }
export function getTousConnectes() {
  const etat = lire();
  return Object.entries(etat).map(([id, c]) => ({ ...CATALOGUE[id], ...c, id }));
}

export async function connecterService(id) {
  const s = CATALOGUE[id];
  if (!s) return;
  await ouvrirWebview(s.urls.login, `Se connecter à ${s.nom}`);
  setTimeout(() => {
    const email = prompt(`Une fois connecté sur la fenêtre ${s.nom}, saisis l'email de ton compte pour l'associer à Cutbox :`);
    if (!email?.includes('@')) return;
    const etat = lire();
    etat[id] = {
      email: email.trim(),
      nom: email.trim().split('@')[0],
      connecte_le: new Date().toISOString(),
    };
    ecrire(etat);
  }, 600);
}

export function deconnecterService(id) {
  const s = CATALOGUE[id];
  if (!s) return;
  if (!confirm(`Déconnecter ton compte ${s.nom} ?`)) return;
  const etat = lire();
  delete etat[id];
  ecrire(etat);
}

export function surChangement(cb) { on('services:change', cb); }

export async function ouvrirHome(id) {
  const s = CATALOGUE[id];
  if (!s) return;
  await ouvrirWebview(s.urls.home, s.nom);
}

async function ouvrirWebview(url, titre) {
  try {
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
    new WebviewWindow(`svc-${Date.now()}`, {
      url, title: titre || 'Cutbox',
      width: 1100, height: 760, resizable: true,
    });
  } catch {
    window.open(url, '_blank');
  }
}

export function carteService(id) {
  const s = CATALOGUE[id];
  const compte = getCompteService(id);
  const c = document.createElement('div');
  c.className = 'svc-carte' + (compte ? ' connecte' : '');
  c.innerHTML = `
    <div class="svc-tete">
      <div class="svc-logo" style="background:${s.couleur}22">${s.logo}</div>
      <div>
        <div class="svc-nom">${s.nom}</div>
        <div class="svc-sous">${s.quota_gratuit} gratuit · ${s.description}</div>
      </div>
      <div style="flex:1"></div>
      ${compte ? `<span class="svc-badge" style="background:${s.couleur}22;color:${s.couleur}">✓ connecté</span>` : ''}
    </div>
    ${compte ? `
      <div class="svc-detail">
        <div class="svc-email">${compte.email}</div>
        <div class="svc-boutons">
          <button class="btn btn-primary" data-act="ouvrir">Ouvrir</button>
          <button class="btn btn-ghost" data-act="deco">Se déconnecter</button>
        </div>
      </div>
    ` : `
      <div class="svc-detail">
        <button class="btn btn-primary svc-connect" data-act="conn">Se connecter</button>
      </div>
    `}
  `;
  c.querySelector('[data-act="conn"]')?.addEventListener('click', () => connecterService(id));
  c.querySelector('[data-act="ouvrir"]')?.addEventListener('click', () => ouvrirHome(id));
  c.querySelector('[data-act="deco"]')?.addEventListener('click', () => deconnecterService(id));
  return c;
}
