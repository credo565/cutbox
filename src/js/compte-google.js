// Connexion Google — vrai OAuth 2.0 PKCE (loopback 127.0.0.1).
// Besoin : un Client ID Google Cloud de type "Application de bureau".
// Crédo colle son Client ID dans Réglages (ou dans config.js), aucun secret.
// Scopes : Drive readonly (lire les fichiers), Gmail readonly en option.

import { invoke } from '@tauri-apps/api/core';
import { emit, on } from './events.js';
import { getReglage } from './reglages.js';

const CLE = 'cutbox-compte-google';
const CLE_TOK = 'cutbox-google-tokens';
const PORT = 8752; // loopback redirect
const REDIRECT = `http://127.0.0.1:${PORT}/`;

function lire() {
  try { return JSON.parse(localStorage.getItem(CLE) || 'null'); } catch { return null; }
}
function ecrire(c) {
  if (c) localStorage.setItem(CLE, JSON.stringify(c));
  else { localStorage.removeItem(CLE); localStorage.removeItem(CLE_TOK); }
  emit('compte:change', c);
}
function lireTokens() {
  try { return JSON.parse(localStorage.getItem(CLE_TOK) || 'null'); } catch { return null; }
}
function ecrireTokens(t) {
  if (t) localStorage.setItem(CLE_TOK, JSON.stringify(t));
  else localStorage.removeItem(CLE_TOK);
}

export function getCompte() { return lire(); }
export function estConnecte() { return !!lire() && !!lireTokens(); }
export function surChangement(cb) { on('compte:change', cb); }

// Client ID public de Cutbox (embarqué par défaut).
// Un Client ID OAuth est public par design — chaque utilisateur signe quand même
// Allow dans son propre navigateur pour accorder l'accès à SON Drive.
// Un utilisateur avancé peut mettre son propre Client ID dans Réglages s'il veut.
const CLIENT_ID_CUTBOX = '886928830664-2rvt3ugodkgfsgnnqe00gsjn91m485bk.apps.googleusercontent.com';

function getClientId() {
  const perso = (getReglage('google_client_id', '') || '').trim();
  return perso || CLIENT_ID_CUTBOX;
}

// PKCE helpers
async function sha256b64url(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function randStr(n = 64) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, n);
}

export async function connecterAvecGoogle() {
  const client_id = getClientId();
  if (!client_id) {
    alert(
      "Pas de Client ID Google.\n\n" +
      "Dans Réglages, colle ton Client ID Google OAuth (type « Application de bureau »).\n" +
      "Crée-le gratuitement sur https://console.cloud.google.com → APIs & Services → Credentials.\n" +
      `Ajoute ${REDIRECT} dans les URIs de redirection autorisés.`
    );
    return;
  }
  const scope = [
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
  ].join(' ');
  const verifier = randStr(64);
  const challenge = await sha256b64url(verifier);
  const state = randStr(16);
  const url = `https://accounts.google.com/o/oauth2/v2/auth?` + new URLSearchParams({
    client_id,
    redirect_uri: REDIRECT,
    response_type: 'code',
    scope,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    access_type: 'offline',
    prompt: 'consent',
  }).toString();

  let code;
  try {
    code = await invoke('oauth_loopback', { url, port: PORT, timeoutS: 180 });
  } catch (e) {
    alert(`Connexion Google annulée : ${e}`);
    return;
  }

  // Échange code → tokens
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id,
      code,
      redirect_uri: REDIRECT,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }).toString(),
  });
  if (!r.ok) {
    alert(`Google a refusé l'échange du code : ${r.status}`);
    return;
  }
  const t = await r.json();
  const expire_a = Date.now() + (t.expires_in || 3600) * 1000;
  ecrireTokens({ ...t, expire_a });

  // Récupérer profil
  try {
    const u = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${t.access_token}` },
    }).then((x) => x.json());
    ecrire({
      email: u.email || 'inconnu@google',
      nom: u.name || u.email || 'Google',
      image: u.picture || null,
      connecte_le: new Date().toISOString(),
      services: ['drive'],
    });
  } catch {
    ecrire({ email: 'connecté', nom: 'Google', connecte_le: new Date().toISOString(), services: ['drive'] });
  }
}

export function deconnecter() {
  if (!confirm('Déconnecter ton compte Google ? (les rushs déjà importés restent)')) return;
  ecrire(null);
}

async function rafraichir() {
  const client_id = getClientId();
  const t = lireTokens();
  if (!client_id || !t?.refresh_token) throw new Error('Pas de refresh token, reconnecte-toi.');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id,
      refresh_token: t.refresh_token,
      grant_type: 'refresh_token',
    }).toString(),
  });
  if (!r.ok) throw new Error(`refresh ${r.status}`);
  const n = await r.json();
  const expire_a = Date.now() + (n.expires_in || 3600) * 1000;
  ecrireTokens({ ...t, ...n, expire_a });
  return n.access_token;
}

export async function getAccessToken() {
  const t = lireTokens();
  if (!t) throw new Error('Pas connecté à Google.');
  if (!t.expire_a || Date.now() > t.expire_a - 60_000) return await rafraichir();
  return t.access_token;
}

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
