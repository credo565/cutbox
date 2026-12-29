// Écran d'accueil à la CapCut : barre latérale, bouton "Créer un projet",
// grille des projets récents avec vignettes. Rend l'éditeur masqué tant qu'aucun
// projet n'est actif.

import { projet, trierPistes, initSequences } from './projet.js';
import { emit, on } from './events.js';

const CLE_RECENTS = 'cutbox-projets-recents';

function projetAUnContenu(p) {
  if (!p) return false;
  if ((p.medias || []).length > 0) return true;
  for (const pi of (p.pistes || [])) if ((pi.clips || []).length > 0) return true;
  return false;
}

function lireRecents() {
  try {
    const liste = JSON.parse(localStorage.getItem(CLE_RECENTS) || '[]');
    // Nettoyage : on filtre les projets qui n'ont jamais eu de contenu
    // (empêche les coquilles vides créées à chaque clic sur "Créer un projet")
    return liste.filter((x) => (x.nbMedias || 0) + (x.nbClips || 0) > 0 || x.chemin);
  } catch { return []; }
}
function sauverRecents(l) {
  localStorage.setItem(CLE_RECENTS, JSON.stringify(l.slice(0, 40)));
}

export function enregistrerDansRecents(p) {
  if (!projetAUnContenu(p) && !p.chemin) return; // pas de coquille vide
  const liste = (() => {
    try { return JSON.parse(localStorage.getItem(CLE_RECENTS) || '[]'); } catch { return []; }
  })().filter((x) => x.id !== p.id);
  const nbClips = (p.pistes || []).reduce((n, pi) => n + ((pi.clips || []).length), 0);
  liste.unshift({
    id: p.id,
    nom: p.nom,
    chemin: p.chemin || null,
    vignette: p.vignette || null,
    modifie: new Date().toISOString(),
    duree_ms: p.duree_ms || 0,
    nbMedias: (p.medias || []).length,
    nbClips,
  });
  sauverRecents(liste);
}

// Dès que le projet gagne un média ou un clip, on l'enregistre dans les récents.
let _recentsInit = false;
function initEnregistrementAuto() {
  if (_recentsInit) return;
  _recentsInit = true;
  const check = () => { if (projet.id && projetAUnContenu(projet)) enregistrerDansRecents(projet); };
  on('medias:change', check);
  on('timeline:change', check);
}

function fmtDuree(ms) {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
function fmtTaille(_n) { return ''; }

function creerProjet() {
  projet.id = `p${Date.now().toString(36)}`;
  projet.nom = `Projet ${new Date().toLocaleDateString('fr-FR')}`;
  projet.duree_ms = 0;
  projet.medias = [];
  projet.pistes = [
    { id: 't1', type: 'texte', nom: 'Sous-titres', verrou: false, muet: false, solo: false, cache: false, clips: [] },
    { id: 'v1', type: 'video', nom: 'Vidéo 1', verrou: false, muet: false, solo: false, cache: false, clips: [] },
    { id: 'a1', type: 'audio', nom: 'Audio 1', verrou: false, muet: false, solo: false, clips: [] },
  ];
  projet.marqueurs = [];
  projet.sequences = [];
  initSequences();
  trierPistes();
  initEnregistrementAuto();
  emit('projet:ouvert', projet);
  emit('medias:change', projet.medias);
  emit('timeline:change', projet.pistes);
  masquerAccueil();
}

function masquerAccueil() {
  const a = document.getElementById('accueil');
  if (a) a.hidden = true;
  document.body.classList.remove('mode-accueil');
}
function afficherAccueil() {
  const a = document.getElementById('accueil');
  if (a) a.hidden = false;
  document.body.classList.add('mode-accueil');
  rendreGrille();
}

function rendreGrille() {
  const grille = document.getElementById('accueil-grille');
  if (!grille) return;
  const liste = lireRecents();
  grille.innerHTML = '';
  if (!liste.length) {
    const vide = document.createElement('div');
    vide.className = 'accueil-vide';
    vide.textContent = 'Aucun projet récent. Clique sur "+ Créer un projet" pour commencer.';
    grille.appendChild(vide);
    return;
  }
  for (const p of liste) {
    const c = document.createElement('div');
    c.className = 'accueil-carte';
    c.innerHTML = `
      <div class="accueil-vignette">
        ${p.vignette ? `<img src="${p.vignette}" alt="" />` : '<span>🎬</span>'}
        <span class="accueil-duree">${fmtDuree(p.duree_ms)}</span>
      </div>
      <div class="accueil-nom">${p.nom}</div>
      <div class="accueil-date">${new Date(p.modifie).toLocaleDateString('fr-FR')}</div>
    `;
    c.addEventListener('click', () => ouvrirProjet(p));
    grille.appendChild(c);
  }
}

async function ouvrirProjet(p) {
  if (p.chemin) {
    try {
      const { ouvrir } = await import('./projet-io.js');
      await ouvrir(p.chemin);
      masquerAccueil();
      return;
    } catch {}
  }
  // Pas de chemin : on ouvre un projet vide portant son nom.
  creerProjet();
  projet.nom = p.nom;
  emit('projet:ouvert', projet);
}

export function monterAccueil() {
  const existant = document.getElementById('accueil');
  if (existant) existant.remove();
  const accueil = document.createElement('div');
  accueil.id = 'accueil';
  accueil.className = 'accueil';
  accueil.innerHTML = `
    <aside class="accueil-nav">
      <div class="accueil-marque">
        <img src="/icones/icone-sombre.svg" alt="" onerror="this.style.display='none'"/>
        <strong>Cutbox</strong>
      </div>
      <nav>
        <button class="actif" data-nav="accueil"><span>🏠</span> Accueil</button>
        <button data-nav="modeles"><span>🎞</span> Modèles</button>
        <button data-nav="ia"><span>✦</span> Créer avec l'IA</button>
        <button data-nav="outils"><span>⚙</span> Autres outils</button>
      </nav>
      <div class="accueil-section-nav">Gestion</div>
      <nav>
        <button data-nav="bibliotheque"><span>📚</span> Bibliothèque</button>
        <button data-nav="services"><span>🧩</span> Mes services</button>
        <button data-nav="espaces"><span>☁</span> Espaces</button>
      </nav>
      <div class="accueil-bas">
        <button class="btn btn-ghost" data-nav="reglages">Réglages</button>
      </div>
    </aside>
    <main class="accueil-contenu" id="accueil-main"></main>
  `;
  document.body.appendChild(accueil);
  // Navigation sidebar
  accueil.querySelectorAll('[data-nav]').forEach((bt) => {
    bt.addEventListener('click', async () => {
      accueil.querySelectorAll('[data-nav]').forEach((b) => b.classList.remove('actif'));
      bt.classList.add('actif');
      const nav = bt.dataset.nav;
      if (nav === 'reglages') { const { ouvrirReglages } = await import('./reglages.js'); ouvrirReglages(); return; }
      rendreVue(nav);
    });
  });
  rendreVue('accueil');
  if (!projet.id) afficherAccueil();
}

function rendreVue(nav) {
  const main = document.getElementById('accueil-main');
  if (!main) return;
  if (nav === 'accueil') {
    main.innerHTML = `
      <div class="accueil-creer">
        <button class="accueil-bouton-creer" id="accueil-creer-projet"><span class="plus">+</span> Créer un projet</button>
      </div>
      <h2 class="accueil-section">Projets récents</h2>
      <div class="accueil-grille" id="accueil-grille"></div>
    `;
    document.getElementById('accueil-creer-projet').addEventListener('click', creerProjet);
    rendreGrille();
    return;
  }
  if (nav === 'espaces') { rendreEspaces(main); return; }
  if (nav === 'services') {
    import('./mes-services.js').then((m) => m.monterServices(main));
    return;
  }
  if (nav === 'bibliotheque') {
    main.innerHTML = `
      <h2 class="accueil-section">Bibliothèque</h2>
      <p class="accueil-vide">Tes médias et modèles enregistrés. À brancher dans la prochaine étape.</p>
    `;
    return;
  }
  if (nav === 'outils') { rendreOutils(main); return; }
  if (nav === 'ia') { rendreIA(main); return; }
  if (nav === 'modeles') { rendreModeles(main); return; }
  main.innerHTML = `
    <h2 class="accueil-section">${nav}</h2>
    <p class="accueil-vide">Bientôt disponible.</p>
  `;
}

async function rendreModeles(main) {
  const { getModeles, appliquerModele, supprimerModele } = await import('./modeles-perso.js');
  const liste = getModeles();
  main.innerHTML = `
    <h2 class="accueil-section">Mes modèles</h2>
    <p class="accueil-vide" style="margin-top:0">Démarre un nouveau projet sur une structure déjà prête (pistes, polices, styles de sous-titres, règles de voix off, réglages d'export). Tu crées un modèle depuis l'éditeur : <em>Fichier → Enregistrer comme modèle</em>.</p>
    ${liste.length ? '<div class="accueil-grille-outils" id="modeles-grille"></div>' : '<div class="accueil-vide">Aucun modèle pour l\'instant.</div>'}
  `;
  const grille = main.querySelector('#modeles-grille');
  if (!grille) return;
  for (const m of liste) {
    const c = document.createElement('div');
    c.className = 'outil-carte';
    c.innerHTML = `
      <div class="outil-icone">📐</div>
      <div class="outil-nom">${m.nom}</div>
      <div class="outil-desc">${m.regles ? m.regles.slice(0, 120) : 'Pas de notes'}</div>
      <div style="margin-top:10px;display:flex;gap:6px">
        <button class="btn btn-primary" data-app="${m.id}">Utiliser</button>
        <button class="btn btn-ghost" data-sup="${m.id}">Supprimer</button>
      </div>
    `;
    c.querySelector('[data-app]').addEventListener('click', (e) => {
      e.stopPropagation();
      appliquerModele(m.id);
      masquerAccueil();
    });
    c.querySelector('[data-sup]').addEventListener('click', async (e) => {
      e.stopPropagation();
      const { confirmerHtml } = await import('./dialogues.js');
      if (await confirmerHtml(`Supprimer le modèle « ${m.nom} » ?`, { oui: 'Supprimer', danger: true })) {
        supprimerModele(m.id);
        rendreModeles(main);
      }
    });
    grille.appendChild(c);
  }
}

function rendreOutils(main) {
  main.innerHTML = `
    <h2 class="accueil-section">Autres outils</h2>
    <div class="accueil-grille-outils">
      <button class="outil-carte" data-action="livraison-importer">
        <div class="outil-icone">📦</div>
        <div class="outil-nom">Importer une livraison IA</div>
        <div class="outil-desc">Charger un dossier produit par une IA externe (Claude, autre) : médias + plan de montage. Rien n'est aplati, tout reste modifiable.</div>
      </button>
      <button class="outil-carte" data-action="decrire-tous-medias">
        <div class="outil-icone">👁</div>
        <div class="outil-nom">Décrire tous les médias</div>
        <div class="outil-desc">Analyse visuelle (Groq Vision) pour rechercher ensuite par contenu.</div>
      </button>
      <button class="outil-carte" data-action="detecter-scenes">
        <div class="outil-icone">✂</div>
        <div class="outil-nom">Détecter les scènes</div>
        <div class="outil-desc">Découpe un rush aux changements de plan.</div>
      </button>
      <button class="outil-carte" data-action="serie-pubs">
        <div class="outil-icone">📐</div>
        <div class="outil-nom">Série de pubs (9:16 / 1:1 / 4:5…)</div>
        <div class="outil-desc">Dupliquer la séquence dans chaque format.</div>
      </button>
      <button class="outil-carte" data-action="exporter-relecture">
        <div class="outil-icone">📤</div>
        <div class="outil-nom">Exporter pour relecture client</div>
        <div class="outil-desc">MP4 basse-def + page HTML autonome. Le client note aux instants précis et renvoie un .json.</div>
      </button>
      <button class="outil-carte" data-action="importer-notes-relecture">
        <div class="outil-icone">📥</div>
        <div class="outil-nom">Importer les notes client</div>
        <div class="outil-desc">Chaque note devient un marqueur coloré sur la timeline (info / changement / question / bloquant).</div>
      </button>
      <button class="outil-carte" data-action="drive-picker">
        <div class="outil-icone">📁</div>
        <div class="outil-nom">Importer depuis Google Drive</div>
        <div class="outil-desc">Connecte-toi une fois, parcours tes rushs clients, un clic = importé dans Médias.</div>
      </button>
      <button class="outil-carte" data-action="tiktok-inspiration">
        <div class="outil-icone">🎬</div>
        <div class="outil-nom">Chercher sur TikTok (inspiration)</div>
        <div class="outil-desc">3 TikToks de référence avant de monter : vignette + description + lien direct. Via Firecrawl.</div>
      </button>
    </div>
  `;
  main.querySelectorAll('.outil-carte').forEach(b => {
    b.addEventListener('click', async () => {
      const { executer } = await import('./actions.js');
      executer(b.dataset.action);
    });
  });
}

function rendreIA(main) {
  main.innerHTML = `
    <h2 class="accueil-section">Créer avec l'IA</h2>
    <div class="accueil-grille-outils">
      <button class="outil-carte" data-action="cuti-ouvrir">
        <div class="outil-icone">🪄</div>
        <div class="outil-nom">Ouvrir Cuti (assistante)</div>
        <div class="outil-desc">Discute avec Cuti, demande-lui d'observer ton montage ou d'agir.</div>
      </button>
      <button class="outil-carte" data-action="livraison-importer">
        <div class="outil-icone">📦</div>
        <div class="outil-nom">Importer une livraison IA</div>
        <div class="outil-desc">Charger un dossier produit par une IA externe : médias + plan JSON. Chaque élément reste sur sa piste.</div>
      </button>
    </div>
    <p class="aide" style="margin-top:16px">Format de livraison : dossier avec <code>livraison.json</code> + sous-dossier <code>medias/</code>. Voir <code>exemples/livraison-exemple/</code> à côté de Cutbox.exe.</p>
  `;
  main.querySelectorAll('.outil-carte').forEach(b => {
    b.addEventListener('click', async () => {
      const { executer } = await import('./actions.js');
      executer(b.dataset.action);
    });
  });
}

async function rendreEspaces(main) {
  const { getCatalogue, carteService, surChangement, getTousConnectes } = await import('./services.js');
  surChangement(() => rendreEspaces(main));
  const cat = getCatalogue();
  const connectes = getTousConnectes();
  main.innerHTML = `
    <div class="espaces-haut">
      <h2 class="accueil-section" style="margin-bottom:4px">Espaces cloud</h2>
      <p class="aide" style="margin:0">Connecte un ou plusieurs comptes pour synchroniser tes projets et médias entre PC. Tu peux combiner Google Drive (15 Go), TeraBox (1 To) et MEGA (20 Go, chiffré) selon tes besoins.</p>
    </div>
    ${connectes.length ? `<p class="aide" style="margin-top:12px"><strong>${connectes.length}</strong> service${connectes.length>1?'s':''} connecté${connectes.length>1?'s':''} : ${connectes.map((c)=>c.nom).join(', ')}.</p>` : ''}
    <div class="svc-grille" id="svc-grille"></div>
  `;

  const grille = main.querySelector('#svc-grille');
  for (const id of Object.keys(cat)) grille.appendChild(carteService(id));
}

async function ouvrirDansWebview(url, titre) {
  try {
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
    const win = new WebviewWindow(`web-${Date.now()}`, {
      url,
      title: titre || 'Cutbox',
      width: 1100,
      height: 760,
      resizable: true,
    });
    win.once('tauri://error', () => window.open(url, '_blank'));
  } catch {
    window.open(url, '_blank');
  }
}

export { afficherAccueil, masquerAccueil };
