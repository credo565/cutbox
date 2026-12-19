// Couche 7 : panneau navigateur intégré. Petites icônes rangées, chaque icône
// ouvre une fenêtre webview Tauri dédiée avec profil persistant → ta session
// reste connectée entre les lancements.

const CLE = 'cutbox-mes-services';

const PREDEFS = [
  { id: 'envato',     nom: 'Envato Elements', url: 'https://elements.envato.com',       cat: 'Abonnement',    couleur: '#82b541' },
  { id: 'motion',     nom: 'Motion Array',    url: 'https://motionarray.com',           cat: 'Abonnement',    couleur: '#e94560' },
  { id: 'storybl',    nom: 'Storyblocks',     url: 'https://www.storyblocks.com',       cat: 'Abonnement',    couleur: '#2c7cfa' },
  { id: 'artlist',    nom: 'Artlist',         url: 'https://artlist.io',                cat: 'Musique',       couleur: '#ffffff' },
  { id: 'epidemic',   nom: 'Epidemic Sound',  url: 'https://www.epidemicsound.com',     cat: 'Musique',       couleur: '#ff4d4d' },
  { id: 'pexels',     nom: 'Pexels',          url: 'https://www.pexels.com',            cat: 'Gratuit',       couleur: '#05a081' },
  { id: 'pixabay',    nom: 'Pixabay',         url: 'https://pixabay.com',               cat: 'Gratuit',       couleur: '#1dba7f' },
  { id: 'freesound',  nom: 'Freesound',       url: 'https://freesound.org',             cat: 'Gratuit',       couleur: '#2b74b5' },
  { id: 'mixkit',     nom: 'Mixkit',          url: 'https://mixkit.co',                 cat: 'Gratuit',       couleur: '#d74b2d' },
  { id: 'jamendo',    nom: 'Jamendo',         url: 'https://www.jamendo.com',           cat: 'Gratuit',       couleur: '#ec8600' },
  { id: 'youtube',    nom: 'YouTube Studio',  url: 'https://studio.youtube.com',        cat: 'Diffusion',     couleur: '#ff0000' },
  { id: 'tiktok',     nom: 'TikTok Studio',   url: 'https://www.tiktok.com/creator-center', cat: 'Diffusion', couleur: '#000000' },
  { id: 'instagram',  nom: 'Instagram',       url: 'https://www.instagram.com',         cat: 'Diffusion',     couleur: '#e4405f' },
  { id: 'drive',      nom: 'Google Drive',    url: 'https://drive.google.com',          cat: 'Nuage',         couleur: '#4285f4' },
  { id: 'eleven',     nom: 'ElevenLabs',      url: 'https://elevenlabs.io',             cat: 'IA voix',       couleur: '#000000' },
  { id: 'remove',     nom: 'Remove.bg',       url: 'https://www.remove.bg',             cat: 'IA image',      couleur: '#ff5a5f' },
  { id: 'podcast',    nom: 'Adobe Podcast',   url: 'https://podcast.adobe.com',         cat: 'IA audio',      couleur: '#ff0a0a' },
  { id: 'fonts',      nom: 'Google Fonts',    url: 'https://fonts.google.com',          cat: 'Typographie',   couleur: '#4285f4' },
];

function lireActifs() {
  try { return JSON.parse(localStorage.getItem(CLE) || '[]'); }
  catch { return []; }
}
function sauver(l) { localStorage.setItem(CLE, JSON.stringify(l)); }

function tousLesServices() {
  const perso = lireActifs();
  const predefIds = new Set(PREDEFS.map((s) => s.id));
  const persoFiltres = perso.filter((p) => !predefIds.has(p.id));
  return [...PREDEFS, ...persoFiltres];
}

async function ouvrirService(s) {
  try {
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
    new WebviewWindow(`svc-${s.id}`, {
      url: s.url,
      title: s.nom,
      width: 1280,
      height: 820,
      resizable: true,
      // Profil persistant par service : les cookies restent entre deux lancements.
      incognito: false,
    });
  } catch {
    window.open(s.url, '_blank');
  }
}

function faviconOrLettre(s) {
  try {
    const u = new URL(s.url);
    return `<img src="https://${u.hostname}/favicon.ico" onerror="this.outerHTML='<span>${s.nom[0]}</span>'" alt=""/>`;
  } catch {
    return `<span>${s.nom[0]}</span>`;
  }
}

function carteService(s) {
  const c = document.createElement('button');
  c.className = 'ms-carte';
  c.style.setProperty('--couleur', s.couleur);
  c.innerHTML = `
    <div class="ms-icone">${faviconOrLettre(s)}</div>
    <div class="ms-info">
      <div class="ms-nom">${s.nom}</div>
      <div class="ms-cat">${s.cat || ''}</div>
    </div>
  `;
  c.addEventListener('click', () => ouvrirService(s));
  return c;
}

async function ajouterPerso(mainContainer) {
  const nom = prompt('Nom du site (ex. Mon abonnement perso) :');
  if (!nom?.trim()) return;
  const url = prompt('Adresse complète (ex. https://exemple.com) :');
  if (!url?.trim() || !/^https?:\/\//.test(url.trim())) {
    alert('L\'adresse doit commencer par http:// ou https://');
    return;
  }
  const perso = lireActifs();
  perso.push({
    id: 'perso-' + Date.now().toString(36),
    nom: nom.trim(),
    url: url.trim(),
    cat: 'Perso',
    couleur: '#14C38E',
  });
  sauver(perso);
  monterServices(mainContainer);
}

export function monterServices(main) {
  const services = tousLesServices();
  const cats = {};
  for (const s of services) (cats[s.cat || 'Autres'] = cats[s.cat || 'Autres'] || []).push(s);

  main.innerHTML = `
    <div class="ms-haut">
      <h2 class="accueil-section" style="margin-bottom:4px">Mes services</h2>
      <p class="aide" style="margin:0">Tes sites favoris et abonnements à portée de clic. Chaque service s'ouvre dans sa propre fenêtre Cutbox avec session persistante : pas besoin de te reconnecter à chaque fois.</p>
    </div>
    <div class="ms-actions"><button class="btn btn-primary" id="ms-ajouter">+ Ajouter un site</button></div>
  `;
  for (const cat of Object.keys(cats).sort()) {
    const titre = document.createElement('h3');
    titre.className = 'accueil-section';
    titre.textContent = cat;
    main.appendChild(titre);
    const g = document.createElement('div');
    g.className = 'ms-grille';
    for (const s of cats[cat]) g.appendChild(carteService(s));
    main.appendChild(g);
  }
  main.querySelector('#ms-ajouter').addEventListener('click', () => ajouterPerso(main));
}
