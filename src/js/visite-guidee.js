// Visite guidée au 1er lancement, rejouable depuis Aide → 1.
// Scénario : 1) tour de l'Accueil, 2) crée un projet, 3) tour de l'éditeur,
// 4) démo guidée (tu importes → sous-titres auto → export).

const CLE = 'cutbox-visite-faite';

// Appelé AVANT d'afficher l'étape — peut créer un projet, changer d'onglet,
// retourner à l'accueil, ouvrir Cuti, etc.
async function allerAccueil() {
  const m = await import('./accueil.js');
  m.afficherAccueil?.();
  await new Promise((r) => setTimeout(r, 300));
}
async function creerProjetSiBesoin() {
  const acc = document.getElementById('accueil');
  if (acc && !acc.hidden) {
    const bt = document.getElementById('accueil-creer-projet');
    if (bt) bt.click();
    else {
      const m = await import('./accueil.js');
      m.masquerAccueil?.();
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}
function cliquerOnglet(nom) {
  const bt = document.querySelector(`#onglets-medias [data-onglet="${nom}"], #onglets-medias [data-vue="${nom}"]`);
  if (bt) bt.click();
}
async function ouvrirCutiPanel() {
  const m = await import('./cuti-ui.js');
  m.ouvrirCuti?.();
}
function cliquerAccueilSection(nom) {
  const bt = document.querySelector(`#accueil-nav [data-section="${nom}"], .accueil-nav [data-section="${nom}"], [data-accueil-section="${nom}"]`);
  if (bt) bt.click();
}

const ETAPES = [
  // === A. Accueil ===
  {
    cible: null,
    titre: '👋 Bienvenue sur Cutbox',
    texte: 'Petite visite guidée. Je vais te montrer en 3 temps : d\'abord cette page d\'Accueil, puis l\'éditeur de montage, et on finira par un petit exercice pratique. Suivant pour commencer.',
    position: 'centre',
    avant: allerAccueil,
  },
  {
    cible: '#accueil-creer-projet',
    titre: '➕ Créer un projet',
    texte: "C'est ici que tout commence. Un clic et tu te retrouves dans l'éditeur. Chaque projet est un .cutbox.json dans le dossier projets/ à côté de Cutbox.exe.",
    position: 'droite',
  },
  {
    cible: '#accueil-grille, .accueil-grille',
    titre: '📂 Tes projets récents',
    texte: "Tes derniers projets apparaissent ici, avec une vignette, la date, la durée. Un clic rouvre là où tu t'étais arrêté. Clic droit pour renommer ou supprimer.",
    position: 'bas',
  },
  {
    cible: '.accueil-nav, #accueil-nav',
    titre: '🧭 Les sections de l\'Accueil',
    texte: "4 sections : **Projets** (ici), **Autres outils** (relecture client, Drive, TikTok, série de pubs, détection de scènes…), **Créer avec l'IA** (livraison IA, Cuti), **Mes services** (tes abonnements Envato, Pexels, etc.).",
    position: 'droite',
  },
  {
    cible: '#btn-cuti',
    titre: '🪄 Cuti, ton assistante (en haut à droite)',
    texte: "Déjà ouverte à droite. Elle lit ton projet en direct, répond aux questions, propose des actions. Tu peux lui demander : « Où se trouve X ? », « Comment je fais Y ? », « Fais Z ». On la verra en vrai dans un instant.",
    position: 'bas',
    avant: ouvrirCutiPanel,
  },

  // === B. On crée un projet et on passe dans l'éditeur ===
  {
    cible: null,
    titre: '✨ On passe dans l\'éditeur',
    texte: "Je te crée un projet vide pour te montrer où se trouvent les choses. Clique Suivant.",
    position: 'centre',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#menu-fichier',
    titre: '📂 Menu Fichier',
    texte: "Nouveau, Ouvrir, Enregistrer sous. Ton travail est enregistré automatiquement en continu, mais tu peux aussi enregistrer une version manuelle avec Ctrl+S.",
    position: 'bas',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#onglets-medias, .panel-media .onglets',
    titre: '🗂 Onglets de ressources',
    texte: "Tes rushs (Médias), Audio, Bibliothèque en ligne (Freesound, Pexels, Pixabay…), Textes, Effets, Filtres, Transitions, Favoris de réglages. Clique pour changer.",
    position: 'bas',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#media-list, [data-vue="medias"]',
    titre: '📁 Zone Médias',
    texte: "Tes rushs atterrissent ici. Glisse depuis l'explorateur Windows, ou clique « + Importer ». Un clic sur un rush = lecture dans le lecteur. Glisse-le sur la timeline pour l'utiliser.",
    position: 'droite',
    avant: async () => { await creerProjetSiBesoin(); cliquerOnglet('medias'); },
  },
  {
    cible: '#player-area, .panel-player',
    titre: '▶ Lecteur (au centre)',
    texte: "Aperçu. Espace = play/pause. J/K/L = navigation. Molette = zoom. ⛶ en bas à droite = plein écran.",
    position: 'bas',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#inspector-area, .panel-inspector',
    titre: '⚙ Panneau de réglages (à droite)',
    texte: "Quand tu sélectionnes un clip sur la timeline, tous ses réglages apparaissent ici : vitesse, courbes, images clés, filtres, volume, recadrage, suivi de visage auto, couper les silences…",
    position: 'gauche',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#barre-outils',
    titre: '🛠 Barre d\'outils de la timeline',
    texte: "Lame, diviser, ripple, aimant, marquer, retourner, image figée. Personnalisable : clic droit pour choisir ce que tu veux garder sous la main.",
    position: 'bas',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#timeline-area',
    titre: '🎞 Timeline (en bas)',
    texte: "Même fonctionnement que CapCut. B = lame, Ctrl+B = diviser à la tête, Suppr = ripple delete, N = aimant, J = marquer. Molette = zoom.",
    position: 'haut',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#btn-export',
    titre: '📤 Exporter (en haut à droite)',
    texte: "MP4 au ratio du projet. Dans Accueil → Autres outils, tu as aussi « Exporter pour relecture client » : MP4 basse-def + page HTML autonome où ton client note aux instants précis.",
    position: 'bas',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#menu-aide',
    titre: '❓ Aide',
    texte: "Rejouer cette visite, raccourcis clavier, Mes services, Réglages (clés API).",
    position: 'bas',
    avant: creerProjetSiBesoin,
  },

  // === C. Démo pratique guidée ===
  {
    cible: '#btn-import, #media-list',
    titre: '🎯 Essaie maintenant — étape 1/3',
    texte: "À toi. Clique **+ Importer** en bas à gauche OU glisse une vidéo dans la zone Médias depuis l'explorateur Windows. Un rush court de ta pub fonctionne bien. Reviens ensuite ici et clique Suivant.",
    position: 'droite',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#inspector-area',
    titre: '🎯 Essaie maintenant — étape 2/3',
    texte: "Clique sur ton rush dans la timeline en bas pour le sélectionner. Les réglages apparaissent à droite. Pour extraire les sous-titres automatiquement : trouve le bloc « Sous-titres » et clique « Transcrire ». Whisper (local ou Groq) va faire le travail.",
    position: 'gauche',
    avant: creerProjetSiBesoin,
  },
  {
    cible: '#btn-export',
    titre: '🎯 Essaie maintenant — étape 3/3',
    texte: "Clique **Exporter** en haut à droite. Choisis où enregistrer ton MP4. FFmpeg assemble tout : vidéo, audio, sous-titres incrustés si tu en as. Tu peux fermer la visite maintenant.",
    position: 'bas',
    avant: creerProjetSiBesoin,
  },
  {
    cible: null,
    titre: '🎓 Prêt. Quelques derniers conseils',
    texte: "• Pour Cuti : Aide → 4 → colle ta clé Groq (gratuite sur console.groq.com).\n• Pour que Cuti marche hors ligne avec vision : dépose llama-server.exe dans bin/ à côté de Cutbox.exe.\n• Pour rejouer cette visite : Aide → 1.\n\nBon montage.",
    position: 'centre',
  },
];

let etapeActuelle = 0;
let overlay, bulle;

function trouverCible(sel) {
  if (!sel) return null;
  for (const s of sel.split(',').map((x) => x.trim())) {
    const el = document.querySelector(s);
    if (!el) continue;
    // offsetParent ne suffit pas (un élément masqué par display:none peut avoir des coords résiduelles)
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    if (el.offsetParent === null) continue;
    return el;
  }
  return null;
}

function positionnerBulle(cible, position) {
  bulle.style.visibility = 'hidden';
  bulle.style.display = 'block';
  const bb = bulle.getBoundingClientRect();
  const vw = window.innerWidth, vh = window.innerHeight;
  let x, y;
  if (!cible || position === 'centre') {
    x = (vw - bb.width) / 2;
    y = (vh - bb.height) / 2;
  } else {
    const r = cible.getBoundingClientRect();
    const marge = 16;
    if (position === 'droite') { x = r.right + marge; y = r.top; }
    else if (position === 'gauche') { x = r.left - bb.width - marge; y = r.top; }
    else if (position === 'bas') { x = r.left; y = r.bottom + marge; }
    else if (position === 'haut') { x = r.left; y = r.top - bb.height - marge; }
    x = Math.max(12, Math.min(vw - bb.width - 12, x));
    y = Math.max(12, Math.min(vh - bb.height - 12, y));
  }
  bulle.style.left = `${x}px`;
  bulle.style.top = `${y}px`;
  bulle.style.visibility = 'visible';
}

function dessinerSpot(cible) {
  const svg = overlay.querySelector('svg');
  svg.innerHTML = '';
  if (!cible) {
    svg.innerHTML = '<rect width="100%" height="100%" fill="rgba(0,0,0,0.75)"/>';
    return;
  }
  const r = cible.getBoundingClientRect();
  const pad = 6;
  svg.innerHTML = `
    <defs>
      <mask id="spot-mask">
        <rect width="100%" height="100%" fill="white"/>
        <rect x="${r.left - pad}" y="${r.top - pad}" width="${r.width + pad * 2}" height="${r.height + pad * 2}" rx="8" fill="black"/>
      </mask>
    </defs>
    <rect width="100%" height="100%" fill="rgba(0,0,0,0.75)" mask="url(#spot-mask)"/>
    <rect x="${r.left - pad}" y="${r.top - pad}" width="${r.width + pad * 2}" height="${r.height + pad * 2}" rx="8" fill="none" stroke="#14C38E" stroke-width="2"/>
  `;
}

async function montrerEtape(i) {
  etapeActuelle = i;
  const et = ETAPES[i];
  if (et.avant) { try { await et.avant(); } catch {} }
  await new Promise((r) => setTimeout(r, 180));
  // Le markup simple est transformé en HTML : **gras**
  const texteHtml = et.texte
    .replace(/</g, '&lt;')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
  const cible = trouverCible(et.cible);
  dessinerSpot(cible);
  bulle.querySelector('.vg-titre').textContent = et.titre;
  bulle.querySelector('.vg-texte').innerHTML = texteHtml;
  bulle.querySelector('.vg-progres').textContent = `${i + 1} / ${ETAPES.length}`;
  bulle.querySelector('.vg-prec').disabled = i === 0;
  const suiv = bulle.querySelector('.vg-suiv');
  suiv.textContent = i === ETAPES.length - 1 ? '✓ Terminer' : 'Suivant →';
  positionnerBulle(cible, et.position);
  if (cible) cible.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

export function demarrerVisite() {
  fermerVisite();
  overlay = document.createElement('div');
  overlay.id = 'visite-guidee';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99998;pointer-events:none';
  // SVG en pointer-events:none pour laisser les clics passer vers l'interface
  // (seule la bulle a pointer-events:auto via son z-index + position normale)
  overlay.innerHTML = '<svg width="100%" height="100%" style="position:absolute;inset:0;pointer-events:none"></svg>';
  document.body.appendChild(overlay);

  bulle = document.createElement('div');
  bulle.id = 'visite-bulle';
  bulle.style.cssText = 'position:fixed;z-index:99999;max-width:360px;background:#11161d;border:2px solid #14C38E;border-radius:12px;padding:16px;color:#e6edf3;font:14px/1.5 system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.6)';
  bulle.innerHTML = `
    <div class="vg-titre" style="font-size:16px;font-weight:700;color:#14C38E;margin-bottom:8px"></div>
    <div class="vg-texte" style="margin-bottom:14px"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <span class="vg-progres" style="font-size:12px;color:#94a3b8"></span>
      <div style="display:flex;gap:6px">
        <button class="vg-passer btn btn-ghost" style="font-size:12px;padding:6px 10px">Passer</button>
        <button class="vg-prec btn btn-ghost" style="font-size:12px;padding:6px 10px">← Préc.</button>
        <button class="vg-suiv btn btn-primary" style="font-size:13px;padding:6px 14px">Suivant →</button>
      </div>
    </div>
  `;
  document.body.appendChild(bulle);

  bulle.querySelector('.vg-passer').addEventListener('click', terminer);
  bulle.querySelector('.vg-prec').addEventListener('click', () => montrerEtape(Math.max(0, etapeActuelle - 1)));
  bulle.querySelector('.vg-suiv').addEventListener('click', () => {
    if (etapeActuelle >= ETAPES.length - 1) terminer();
    else montrerEtape(etapeActuelle + 1);
  });
  document.addEventListener('keydown', toucheEcoute);
  window.addEventListener('resize', relocaliser);

  montrerEtape(0);
}

function toucheEcoute(e) {
  if (!overlay) return;
  if (e.key === 'Escape') terminer();
  else if (e.key === 'ArrowRight' || e.key === 'Enter') { bulle.querySelector('.vg-suiv').click(); }
  else if (e.key === 'ArrowLeft') { bulle.querySelector('.vg-prec').click(); }
}

function relocaliser() {
  if (!overlay) return;
  const et = ETAPES[etapeActuelle];
  const cible = trouverCible(et.cible);
  dessinerSpot(cible);
  positionnerBulle(cible, et.position);
}

function terminer() {
  localStorage.setItem(CLE, '1');
  fermerVisite();
}

function fermerVisite() {
  document.removeEventListener('keydown', toucheEcoute);
  window.removeEventListener('resize', relocaliser);
  overlay?.remove();
  bulle?.remove();
  overlay = bulle = null;
}

export function visiteFaite() { return localStorage.getItem(CLE) === '1'; }
export function reinitialiserVisite() { localStorage.removeItem(CLE); }
