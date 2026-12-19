// Onglet Son façon CapCut : sous-sidebar (Importer, Les tiennes, Musique,
// Effets sonores, Droit d'auteur) + recherche + liste + mini-player.

import { getReglage } from './reglages.js';
import { emit } from './events.js';
import { projet, ajouterMedia, ajouterClip, trouverMedia } from './projet.js';
import { getTeteMs } from './timeline.js';

let sousVue = 'musique';
let resultats = [];
let enApercu = null; // HTMLAudioElement
let idEnApercu = null;

async function chercherPixabayMusique(q) {
  const cle = getReglage('pixabay_cle', '');
  if (!cle) throw new Error('pas-de-cle-pixabay');
  // Pixabay audio est limité : on utilise search par mot-clé.
  const r = await fetch(`https://pixabay.com/api/?key=${cle}&q=${encodeURIComponent(q)}&audio=true&per_page=30`).catch(() => null);
  if (!r?.ok) throw new Error(`pixabay ${r?.status}`);
  const d = await r.json();
  // L'API Pixabay publique ne renvoie pas d'audio direct, on retourne vide.
  return d.hits?.filter((h) => h.audio).map((h) => ({
    id: `pixabay-a-${h.id}`,
    source: 'Pixabay',
    titre: h.tags || 'Audio',
    auteur: h.user || '',
    duree: h.duration || 0,
    url: h.audio,
    apercu: h.previewURL || '',
    licence: 'Pixabay',
  })) || [];
}

async function chercherFreesound(q) {
  const cle = getReglage('freesound_cle', '');
  if (!cle) throw new Error('pas-de-cle-freesound');
  const r = await fetch(`https://freesound.org/apiv2/search/text/?query=${encodeURIComponent(q)}&page_size=30&fields=id,name,username,duration,previews,license,images&token=${cle}`);
  if (!r.ok) throw new Error(`freesound ${r.status}`);
  const d = await r.json();
  return (d.results || []).map((s) => ({
    id: `freesound-${s.id}`,
    source: 'Freesound',
    titre: s.name,
    auteur: s.username,
    duree: s.duration,
    url: s.previews?.['preview-hq-mp3'] || s.previews?.['preview-lq-mp3'],
    apercu: s.images?.waveform_m || '',
    licence: s.license,
  }));
}

async function chercherJamendo(q) {
  const cle = getReglage('jamendo_cle', '');
  if (!cle) throw new Error('pas-de-cle-jamendo');
  const r = await fetch(`https://api.jamendo.com/v3.0/tracks/?client_id=${cle}&format=json&limit=30&search=${encodeURIComponent(q)}&audioformat=mp31`);
  if (!r.ok) throw new Error(`jamendo ${r.status}`);
  const d = await r.json();
  return (d.results || []).map((t) => ({
    id: `jamendo-${t.id}`,
    source: 'Jamendo',
    titre: t.name,
    auteur: t.artist_name,
    duree: t.duration,
    url: t.audio,
    apercu: t.image,
    licence: 'Jamendo',
  }));
}

async function chercher(q, type) {
  if (!q?.trim()) return [];
  emit('biblio:recherche', q.trim());
  const sources = type === 'sfx'
    ? [chercherFreesound.bind(null, q), chercherPixabayMusique.bind(null, q)]
    : [chercherJamendo.bind(null, q), chercherPixabayMusique.bind(null, q)];
  const out = [];
  const err = [];
  await Promise.all(sources.map(async (fn) => {
    try { out.push(...(await fn())); } catch (e) { err.push(e.message || String(e)); }
  }));
  if (!out.length && err.length) throw new Error(err.join(' / '));
  return out;
}

function fmtDuree(s) {
  if (!s) return '—';
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function ecouter(item, bouton) {
  if (enApercu && idEnApercu === item.id) { enApercu.pause(); enApercu = null; idEnApercu = null; bouton.textContent = '▶'; return; }
  if (enApercu) enApercu.pause();
  enApercu = new Audio(item.url);
  enApercu.volume = 0.6;
  enApercu.play().catch(() => alert('Impossible de lire cet extrait.'));
  idEnApercu = item.id;
  bouton.textContent = '❚❚';
  enApercu.onended = () => { bouton.textContent = '▶'; enApercu = null; idEnApercu = null; };
}

async function ajouterSurTimeline(item) {
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const { convertFileSrc } = await import('@tauri-apps/api/core');
    const nom = `${item.source}-${item.id}.mp3`;
    const chemin = await invoke('telecharger_vers_cache', { url: item.url, nomFichier: nom });
    const m = ajouterMedia({ chemin, src: convertFileSrc(chemin), nom: item.titre, type: 'audio', duree_ms: (item.duree || 0) * 1000, auteur: item.auteur, source: item.source, licence: item.licence });
    const piste = projet.pistes.find((p) => p.type === 'audio');
    if (piste) {
      const clip = ajouterClip(piste.id, { media: m.id, debut_ms: getTeteMs(), duree_ms: m.duree_ms });
      emit('clip:selection', { clip, piste });
    }
  } catch (e) {
    // Fallback : on ajoute juste l'URL comme média (lecture en streaming).
    const m = ajouterMedia({ chemin: item.url, src: item.url, nom: item.titre, type: 'audio', duree_ms: (item.duree || 0) * 1000 });
    const piste = projet.pistes.find((p) => p.type === 'audio');
    if (piste) {
      const clip = ajouterClip(piste.id, { media: m.id, debut_ms: getTeteMs(), duree_ms: m.duree_ms });
      emit('clip:selection', { clip, piste });
    }
  }
}

function carteAudio(item) {
  const c = document.createElement('div');
  c.className = 'son-item';
  c.innerHTML = `
    <div class="son-apercu">${item.apercu ? `<img src="${item.apercu}" alt="" referrerpolicy="no-referrer"/>` : '♪'}</div>
    <button class="son-play" data-act="play">▶</button>
    <div class="son-info">
      <div class="son-titre">${item.titre}</div>
      <div class="son-meta">${item.auteur ? item.auteur + ' · ' : ''}${fmtDuree(item.duree)} · ${item.source}</div>
    </div>
    <button class="son-fav" title="Favori">☆</button>
    <button class="son-plus" data-act="plus" title="Ajouter">+</button>
  `;
  c.querySelector('[data-act="play"]').addEventListener('click', (e) => ecouter(item, e.currentTarget));
  c.querySelector('[data-act="plus"]').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    e.currentTarget.textContent = '⏳';
    await ajouterSurTimeline(item);
    e.currentTarget.textContent = '✓';
  });
  return c;
}

export function monterSon(container) {
  container.innerHTML = `
    <div class="son-wrap">
      <nav class="son-sidebar">
        <button data-sv="importer">Importer</button>
        <button data-sv="tiennes">Les tiennes</button>
        <button data-sv="musique" class="actif">Musique</button>
        <button data-sv="sfx">Effets sonores</button>
        <button data-sv="droit">Droit d'auteur</button>
      </nav>
      <div class="son-main">
        <div class="son-recherche">
          <input type="search" id="son-q" placeholder="Rechercher musique ou effet sonore…" />
          <button class="btn btn-primary" id="son-chercher">Chercher</button>
        </div>
        <div class="son-etat" id="son-etat"></div>
        <div class="son-liste" id="son-liste"></div>
      </div>
    </div>
  `;
  container.querySelectorAll('[data-sv]').forEach((bt) => {
    bt.addEventListener('click', () => {
      container.querySelectorAll('[data-sv]').forEach((b) => b.classList.remove('actif'));
      bt.classList.add('actif');
      sousVue = bt.dataset.sv;
      if (sousVue === 'importer') container.querySelector('#btn-import')?.click?.() || alert('Utilise le bouton "+ Importer" en haut à droite ou glisse ton fichier sur la liste Médias.');
      if (sousVue === 'droit') afficherDroitAuteur(container);
      else if (sousVue === 'musique' || sousVue === 'sfx') container.querySelector('#son-q').focus();
    });
  });
  const q = container.querySelector('#son-q');
  const bt = container.querySelector('#son-chercher');
  const etat = container.querySelector('#son-etat');
  const liste = container.querySelector('#son-liste');
  async function lancer() {
    if (!q.value.trim()) { etat.textContent = 'Tape un mot-clé.'; return; }
    liste.innerHTML = '';
    etat.textContent = 'Recherche…';
    try {
      resultats = await chercher(q.value, sousVue);
      etat.textContent = resultats.length ? `${resultats.length} résultat(s) pour « ${q.value} »` : 'Aucun résultat.';
      for (const item of resultats) liste.appendChild(carteAudio(item));
    } catch (e) {
      etat.innerHTML = String(e).includes('pas-de-cle')
        ? 'Pour écouter et télécharger : ajoute une clé <strong>Jamendo</strong> (jamendo.com/developer), <strong>Freesound</strong> (freesound.org/apiv2/apply) ou <strong>Pixabay</strong> (pixabay.com/api) dans Réglages.'
        : `Erreur : ${e.message || e}`;
    }
  }
  bt.addEventListener('click', lancer);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') lancer(); });
}

function afficherDroitAuteur(container) {
  const main = container.querySelector('.son-main');
  main.innerHTML = `
    <div style="padding:16px;color:var(--text-muted);font-size:13px;line-height:1.6">
      <h3 style="color:var(--text);margin:0 0 10px">À propos des droits d'auteur</h3>
      <p>Les musiques récupérées via la bibliothèque Cutbox proviennent de sources <strong>libres de droits</strong> (Jamendo Creative Commons, Pixabay, Freesound). Chaque source a sa propre licence : vérifie si l'attribution est requise pour un usage commercial.</p>
      <ul>
        <li><strong>Jamendo</strong> — musique Creative Commons, attribution souvent requise.</li>
        <li><strong>Pixabay</strong> — usage libre commercial, pas d'attribution obligatoire.</li>
        <li><strong>Freesound</strong> — mix de licences CC0, CC-BY, CC-BY-NC selon le fichier.</li>
      </ul>
      <p>En cas de doute, retrouve chaque piste sur le site d'origine (bouton source) pour vérifier sa licence précise.</p>
    </div>
  `;
}
