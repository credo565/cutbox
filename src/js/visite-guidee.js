// Visite guidée au 1er lancement (et rejouable depuis Aide → Visite guidée).
// Pointe chaque zone avec un spot lumineux + une bulle d'explication.

const CLE = 'cutbox-visite-faite';

const ETAPES = [
  {
    cible: null,
    titre: '👋 Bienvenue sur Cutbox',
    texte: 'Petite visite de 90 secondes. Je vais te montrer chaque zone de l\'interface, l\'une après l\'autre. Suivant pour commencer.',
    position: 'centre',
    avant: async () => {
      // Si on est sur l'accueil, créer un projet vide pour que l'éditeur soit visible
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
    },
  },
  {
    cible: '#menu-fichier',
    titre: '📂 Menu Fichier (en haut à gauche)',
    texte: "Nouveau projet, Ouvrir, Enregistrer sous. Tes projets vont dans le dossier `projets/` à côté de Cutbox.exe.",
    position: 'bas',
  },
  {
    cible: '#onglets-medias, .panel-media .onglets',
    titre: '🗂 Onglets du panneau Médias',
    texte: "Tout ce que tu peux ajouter est rangé ici : Médias (tes rushs), Audio, Bibliothèque en ligne, Textes, Effets, Filtres, Transitions, Favoris… Clique pour changer de vue.",
    position: 'bas',
  },
  {
    cible: '#media-list, [data-vue="medias"]',
    titre: '📁 Zone Médias',
    texte: "Glisse ici tes rushs vidéo, audio, images depuis l'explorateur Windows. Ou clique « + Importer ».",
    position: 'droite',
    avant: () => cliquerOnglet('medias'),
  },
  {
    cible: '#biblio-area, [data-vue="biblio"]',
    titre: '🎵 Bibliothèque en ligne',
    texte: "Recherche directement dans Freesound, Pexels, Pixabay, Jamendo… Un clic télécharge le fichier dans ton projet, libre de droits.",
    position: 'droite',
    avant: () => cliquerOnglet('biblio'),
  },
  {
    cible: '#player-area, .panel-player',
    titre: '▶ Lecteur (au centre)',
    texte: "Aperçu de ton montage. Barre d'espace = play/pause. J/K/L = navigation. ⛶ en bas à droite = plein écran. Molette = zoom.",
    position: 'bas',
    avant: () => cliquerOnglet('medias'),
  },
  {
    cible: '#inspector-area, .panel-inspector',
    titre: '⚙ Panneau de réglages (à droite)',
    texte: "Quand tu sélectionnes un clip sur la timeline, tous ses réglages apparaissent ici : vitesse, courbes, images clés, filtres, volume, recadrage, suivi de visage auto…",
    position: 'gauche',
  },
  {
    cible: '#barre-outils',
    titre: '🛠 Barre d\'outils de la timeline',
    texte: "Lame, diviser, ripple, aimant, marquer, retourner, image figée… Elle est personnalisable : clic droit pour choisir ce que tu veux garder sous la main.",
    position: 'bas',
  },
  {
    cible: '#timeline-area',
    titre: '🎞 Timeline (en bas)',
    texte: "Même fonctionnement que CapCut. B = lame, Ctrl+B = diviser à la tête, Suppr = ripple delete, N = aimant, J = marquer. Molette = zoom.",
    position: 'haut',
  },
  {
    cible: '#cuti.ouvert, #btn-cuti',
    titre: '🪄 Cuti, ton assistante',
    texte: "Elle est ouverte à droite. Elle voit ton projet en direct. Demande-lui : « où se trouve la piste audio ? », « comment je coupe un silence ? », « ajoute un sous-titre à 2 s ».",
    position: 'gauche',
    avant: async () => {
      const m = await import('./cuti-ui.js');
      m.ouvrirCuti?.();
    },
  },
  {
    cible: '#btn-export',
    titre: '📤 Exporter (en haut à droite)',
    texte: "MP4 au ratio de ton projet. Dans Accueil → Autres outils, tu as aussi « Exporter pour relecture client » : génère une page HTML où ton client note aux instants précis.",
    position: 'bas',
  },
  {
    cible: '#menu-aide',
    titre: '❓ Aide',
    texte: "Rejouer cette visite, voir les raccourcis clavier, gérer Mes services (Envato…), ouvrir Réglages (clés API).",
    position: 'bas',
  },
  {
    cible: null,
    titre: '🎯 Par où commencer',
    texte: "1) Aide → 4 → colle ta clé Groq (gratuite sur console.groq.com) pour Cuti.\n2) Pour que Cuti marche hors ligne avec vision : dépose llama-server.exe dans le dossier bin/ à côté de Cutbox.exe.\n3) Fichier → Nouveau, et glisse tes rushs dans Médias.\n\nBon montage.",
    position: 'centre',
  },
];

let etapeActuelle = 0;
let overlay, bulle;

function cliquerOnglet(nom) {
  const bt = document.querySelector(`#onglets-medias [data-onglet="${nom}"], #onglets-medias [data-vue="${nom}"]`);
  if (bt) bt.click();
}

function trouverCible(sel) {
  if (!sel) return null;
  for (const s of sel.split(',').map((x) => x.trim())) {
    const el = document.querySelector(s);
    if (el && el.offsetParent !== null) return el;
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
    // Garde dans l'écran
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
  // Laisser le DOM se mettre à jour
  await new Promise((r) => setTimeout(r, 160));
  const cible = trouverCible(et.cible);
  dessinerSpot(cible);
  bulle.querySelector('.vg-titre').textContent = et.titre;
  bulle.querySelector('.vg-texte').textContent = et.texte;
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
  overlay.innerHTML = '<svg width="100%" height="100%" style="position:absolute;inset:0;pointer-events:auto"></svg>';
  document.body.appendChild(overlay);

  bulle = document.createElement('div');
  bulle.id = 'visite-bulle';
  bulle.style.cssText = 'position:fixed;z-index:99999;max-width:360px;background:#11161d;border:2px solid #14C38E;border-radius:12px;padding:16px;color:#e6edf3;font:14px/1.5 system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.6)';
  bulle.innerHTML = `
    <div class="vg-titre" style="font-size:16px;font-weight:700;color:#14C38E;margin-bottom:8px"></div>
    <div class="vg-texte" style="white-space:pre-line;margin-bottom:14px"></div>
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
