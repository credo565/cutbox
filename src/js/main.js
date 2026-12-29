// Cutbox — point d'entrée.

import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebview } from '@tauri-apps/api/webview';

import { monterListeMedias, ouvrirDialogue, importerDepuisChemins } from './medias.js';
import { monterLecteur } from './lecteur.js';
import { monterTimeline, diviserAuPlayhead, supprimerSelection, getTeteMs, setTeteMs, getSelection, deselectionner } from './timeline.js';
import { monterInspecteur } from './inspecteur.js';
import { enregistrer, ouvrir } from './projet-io.js';
import { exporter } from './export.js';
import { annuler, retablir } from './historique.js';
import { projet, ajouterMedia, ajouterClip, supprimerMedia, supprimerClip } from './projet.js';
import { emit, on } from './events.js';
import { initRaccourcis } from './raccourcis.js';
import { monterBarreOutils } from './barre-outils.js';
import { monterEcranRaccourcis } from './ecran-raccourcis.js';
import { initDisposition } from './disposition.js';
import { initVuMeter } from './vu-meter.js';
import { monterOngletsSequences } from './sequences-ui.js';
import { monterAccueil } from './accueil.js';
import { installerDialoguesHtml } from './dialogues.js';

installerDialoguesHtml();

// Thème
const btnTheme = document.getElementById('btn-theme');
function appliquerTheme(nom) {
  document.documentElement.setAttribute('data-theme', nom);
  btnTheme.textContent = nom === 'dark' ? '🌙' : '☀';
  localStorage.setItem('cutbox-theme', nom);
}
appliquerTheme(localStorage.getItem('cutbox-theme') || 'dark');
btnTheme.addEventListener('click', () => {
  appliquerTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
});

// Zones
initDisposition();
monterOngletsSequences(document.getElementById('seq-onglets'));
monterListeMedias(document.getElementById('media-list'));
import('./biblio-ui.js').then((m) => {
  m.monterBiblio(document.getElementById('biblio-area'));
  m.monterFavoris(document.getElementById('favoris-area'));
});
import('./effets-ui.js').then((m) => {
  m.monterFiltres(document.getElementById('filtres-area'));
  m.monterEffets(document.getElementById('effets-area'));
  m.monterTransitions(document.getElementById('transitions-area'));
});
import('./textes-ui.js').then((m) => {
  m.monterTextes(document.getElementById('textes-area'));
});
import('./panneaux-plus.js').then((m) => {
  m.monterStickers(document.getElementById('stickers-area'));
  m.monterLegendes(document.getElementById('legendes-area'));
  m.monterAjustementPanneau(document.getElementById('ajustement-area'));
  m.monterModeles(document.getElementById('modeles-area'));
});
import('./son-ui.js').then((m) => {
  m.monterSon(document.getElementById('son-area'));
});
// Onglets de la section médias
document.querySelectorAll('#onglets-medias .onglet').forEach((bt) => {
  bt.addEventListener('click', () => {
    document.querySelectorAll('#onglets-medias .onglet').forEach((b) => b.classList.toggle('actif', b === bt));
    const nom = bt.dataset.onglet;
    document.querySelectorAll('[data-vue]').forEach((v) => {
      v.hidden = v.dataset.vue !== nom;
    });
  });
});
// Overflow : si la barre d'onglets est trop étroite, les onglets qui dépassent
// vont dans un menu « › » plutôt que de sortir du panneau.
import('./onglets-overflow.js').then((m) => {
  const nav = document.getElementById('onglets-medias');
  if (nav) m.ajouterOverflow(nav);
});
monterLecteur(document.getElementById('player-area'));
monterTimeline(document.getElementById('timeline-area'));
monterInspecteur(document.getElementById('inspector-area'));
import('./ratio.js').then((mod) => mod.monterSelecteurRatio(document.getElementById('zone-ratio')));
import('./audio-mix.js').then((mod) => mod.monterAudioMix());
initVuMeter();

// Raccourcis + écran de personnalisation
initRaccourcis();
monterEcranRaccourcis();

// Barre d'outils de la timeline
const zoneBO = document.getElementById('barre-outils');
if (zoneBO) monterBarreOutils(zoneBO);

// Boutons de la titlebar
document.getElementById('btn-import').addEventListener('click', ouvrirDialogue);
document.getElementById('btn-export').addEventListener('click', exporter);
document.getElementById('btn-lame')?.addEventListener('click', diviserAuPlayhead);
document.getElementById('btn-undo')?.addEventListener('click', annuler);
document.getElementById('btn-redo')?.addEventListener('click', retablir);

// Menus déroulants HTML (remplacent les prompt() natifs hideux)
function menuDeroulant(bouton, items) {
  // Ferme tout menu déjà ouvert
  document.querySelectorAll('.menu-deroulant').forEach((m) => m.remove());
  const r = bouton.getBoundingClientRect();
  const m = document.createElement('div');
  m.className = 'menu-deroulant';
  m.style.cssText = `position:fixed;top:${r.bottom + 2}px;left:${r.left}px;z-index:10000;background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:4px;min-width:200px;box-shadow:0 10px 40px rgba(0,0,0,0.5)`;
  for (const it of items) {
    if (it === '---') {
      const s = document.createElement('div');
      s.style.cssText = 'height:1px;background:var(--border);margin:4px 0';
      m.appendChild(s);
      continue;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = it.label;
    b.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;background:transparent;border:0;color:var(--text);padding:8px 12px;text-align:left;cursor:pointer;border-radius:4px;font:inherit';
    if (it.raccourci) {
      const r = document.createElement('span');
      r.textContent = it.raccourci;
      r.style.cssText = 'color:var(--text-muted);font-size:11px;margin-left:24px';
      b.appendChild(r);
    }
    b.addEventListener('mouseenter', () => { b.style.background = 'var(--raised)'; });
    b.addEventListener('mouseleave', () => { b.style.background = 'transparent'; });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      m.remove();
      try { it.action(); } catch (err) { console.error(err); }
    });
    m.appendChild(b);
  }
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener('click', function fermer() {
    m.remove();
    document.removeEventListener('click', fermer);
  }, { once: true }), 0);
}

document.getElementById('menu-fichier').addEventListener('click', (e) => {
  e.stopPropagation();
  menuDeroulant(e.currentTarget, [
    { label: 'Nouveau projet', raccourci: 'Ctrl+N', action: async () => {
      const a = await import('./accueil.js'); a.afficherAccueil();
    } },
    { label: 'Ouvrir…', raccourci: 'Ctrl+O', action: () => ouvrir() },
    { label: 'Enregistrer sous…', raccourci: 'Ctrl+Shift+S', action: () => enregistrer() },
    '---',
    { label: 'Retour à l\'accueil', action: async () => {
      const a = await import('./accueil.js'); a.afficherAccueil();
    } },
  ]);
});
document.getElementById('menu-edition').addEventListener('click', (e) => {
  e.stopPropagation();
  menuDeroulant(e.currentTarget, [
    { label: 'Annuler', raccourci: 'Ctrl+Z', action: annuler },
    { label: 'Rétablir', raccourci: 'Ctrl+Shift+Z', action: retablir },
    '---',
    { label: 'Raccourcis clavier…', action: () => emit('ecran:raccourcis') },
  ]);
});
document.getElementById('menu-affichage')?.addEventListener('click', (e) => {
  e.stopPropagation();
  menuDeroulant(e.currentTarget, [
    { label: document.documentElement.getAttribute('data-theme') === 'dark' ? 'Thème clair' : 'Thème sombre', action: () => btnTheme.click() },
    { label: 'Plein écran lecteur', action: () => {
      const p = document.querySelector('.panel-player');
      if (!document.fullscreenElement) p?.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.();
    } },
  ]);
});
document.getElementById('menu-aide')?.addEventListener('click', (e) => {
  e.stopPropagation();
  menuDeroulant(e.currentTarget, [
    { label: '🎓 Rejouer la visite guidée', action: async () => {
      const vg = await import('./visite-guidee.js'); vg.demarrerVisite();
    } },
    { label: '⌨ Raccourcis clavier', action: () => emit('ecran:raccourcis') },
    { label: '🧩 Mes services', action: async () => {
      const m = await import('./mes-services.js'); m.ouvrirMesServices?.();
    } },
    { label: '⚙ Réglages', action: async () => {
      const r = await import('./reglages.js'); r.ouvrirReglages();
    } },
  ]);
});
// Event global : n'importe quel composant peut demander à ouvrir les réglages
import('./events.js').then(({ on }) => {
  on('reglages:ouvrir', async () => {
    const r = await import('./reglages.js'); r.ouvrirReglages();
  });
});
document.getElementById('btn-raccourcis-clavier')?.addEventListener('click', () => emit('ecran:raccourcis'));
document.getElementById('btn-plein-ecran')?.addEventListener('click', () => {
  const panneau = document.querySelector('.panel-player');
  if (!panneau) return;
  if (!document.fullscreenElement) panneau.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.();
});
document.addEventListener('fullscreenchange', () => {
  document.body.classList.toggle('plein-ecran', !!document.fullscreenElement);
});

// Glisser-déposer natif Tauri
try {
  getCurrentWebview().onDragDropEvent(async (ev) => {
    if (ev.payload.type === 'drop' && ev.payload.paths?.length) {
      await importerDepuisChemins(ev.payload.paths);
    }
  });
} catch (e) {
  console.warn('[Cutbox] onDragDropEvent non disponible', e);
}

// Profil machine : badge cliquable qui ouvre le modal de profil
try {
  const p = await invoke('mesurer_machine');
  const badge = document.getElementById('profil-machine');
  if (badge) {
    badge.textContent = `${p.profil} · ${p.cpus} cœurs · ${p.memoire_go} Go`;
    badge.style.cursor = 'pointer';
    badge.title = 'Cliquer pour changer le profil de performance';
    badge.addEventListener('click', async () => {
      const m = await import('./profil-performance.js');
      m.ouvrirModalProfil();
    });
  }
} catch (e) {
  console.warn('[Cutbox] mesurer_machine indisponible', e);
}

// Expose rechercheVisuelle pour que la liste Médias puisse filtrer.
import('./recherche-visuelle.js').then((rv) => { window.__cutbox = window.__cutbox || {}; window.__cutbox.rechVis = rv; });

// API de vérification (dev/test). Permet d'insérer un média factice et
// de valider les gestes sans vrai fichier.
window.__cutbox = {
  projet,
  ajouterMedia,
  ajouterClip,
  supprimerMedia,
  supprimerClip,
  diviserAuPlayhead,
  supprimerSelection,
  getTeteMs,
  setTeteMs,
  getSelection,
  deselectionner,
  emit,
  on,
  seedTest() {
    const m = ajouterMedia({ chemin: '/tmp/test.mp4', nom: 'test.mp4', type: 'video', duree_ms: 10000, src: '' });
    ajouterClip('v1', { media: m.id, debut_ms: 0, duree_ms: 5000 });
    ajouterClip('v1', { media: m.id, debut_ms: 6000, duree_ms: 3000 });
    return projet;
  },
};

monterAccueil();
import('./cuti-memoire.js').then((m) => m.initCutiMemoire());
import('./cuti-ui.js').then((m) => {
  m.monterCuti();
  // Cuti reste fermée par défaut : clic sur 🪄 pour l'ouvrir.
  // (L'ouverture auto causait trop de confusion au 1er lancement.)
});

// Splash helpers
const splash = document.getElementById('splash');
const splashStatut = document.getElementById('splash-statut');
const splashProgres = document.getElementById('splash-progres');
function etape(texte, pct) {
  if (splashStatut) splashStatut.textContent = texte;
  if (splashProgres) splashProgres.style.width = `${pct}%`;
}
function fermerSplash() {
  if (!splash) return;
  etape('Prêt', 100);
  setTimeout(() => {
    splash.classList.add('sorti');
    setTimeout(() => splash.remove(), 500);
  }, 220);
}

(async () => {
  etape('Mesure de la machine…', 15);
  try {
    const m = await import('./profil-performance.js');
    const info = await m.mesurerEtAppliquer();
    window.__cutbox_profil = m.getReglagesProfil();
    m.surChangement(({ reglages }) => { window.__cutbox_profil = reglages; });
    etape(`Profil : ${info?.profilActif || 'standard'}`, 55);
  } catch { etape('Profil par défaut', 55); }

  etape('Chargement des sauvegardes…', 75);
  try {
    const m = await import('./autosave.js');
    m.demarrerAutosave();
    setTimeout(() => m.proposerRestauration(), 1500);
  } catch {}

  etape('Préparation de Cuti…', 85);
  try {
    const cl = await import('./cuti-local.js');
    const st = await cl.demarrerSiPret();
    if (st.binaire_present && !st.modele_present && !localStorage.getItem('cuti-local-refuse')) {
      // 1er lancement : on propose le téléchargement, une seule fois.
      setTimeout(() => proposerPreparationCutiLocale(), 2000);
    }
  } catch {}

  etape('Préparation de l\'accueil…', 95);
  await new Promise((r) => setTimeout(r, 180));
  fermerSplash();
  console.log('[Cutbox] prêt');

  // Visite guidée désactivée au démarrage auto : trop de blocages constatés.
  // Pour la lancer : menu Aide → 1 (ou Ctrl+H).
})();

async function proposerPreparationCutiLocale() {
  const cl = await import('./cuti-local.js');
  const m = cl.modeleRecommande();
  const ok = confirm(
    `Préparer Cuti pour qu'elle marche hors ligne ?\n\n` +
    `Téléchargement unique du modèle "${m.nom}" (~${m.taille_go} Go, libre de droits).\n` +
    `Ensuite Cuti fonctionne sans connexion et sans aucune clé.\n\n` +
    `Tu peux travailler pendant le téléchargement. Continuer ?`
  );
  if (!ok) { localStorage.setItem('cuti-local-refuse', '1'); return; }
  const bandeau = document.createElement('div');
  bandeau.style.cssText = 'position:fixed;bottom:16px;right:16px;background:#14C38E;color:#0b0f14;padding:10px 14px;border-radius:8px;z-index:9999;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.4)';
  bandeau.textContent = `⏳ Téléchargement de Cuti locale (~${m.taille_go} Go)…`;
  document.body.appendChild(bandeau);
  try {
    await cl.telechargerModele();
    await cl.demarrer();
    bandeau.style.background = '#14C38E';
    bandeau.textContent = `✓ Cuti locale prête. Elle marche maintenant hors ligne.`;
    setTimeout(() => bandeau.remove(), 6000);
  } catch (e) {
    bandeau.style.background = '#EF4444';
    bandeau.style.color = '#fff';
    bandeau.textContent = `Échec téléchargement Cuti locale : ${e.message || e}`;
    setTimeout(() => bandeau.remove(), 8000);
  }
}
