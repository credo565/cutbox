// Registre central des actions. Chaque action a un id stable, un nom en
// français, une icône, un raccourci par défaut et un handler. La barre d'outils
// et le gestionnaire de raccourcis puisent tous les deux ici.

import {
  diviserAuPlayhead,
  supprimerSelection,
  supprimerAvecRipple,
  toutAligner,
  allerMarqueurPrecedent,
  allerMarqueurSuivant,
  diviserAuxMarqueurs,
  imageFigeeIci,
  getTeteMs,
  getSelection,
  ajouterPiste,
  ajouterMarqueur,
  supprimerMarqueurs,
  toutDiviser,
  supprimerAvantTete,
  supprimerApresTete,
  basculerClip,
  extraireAudio,
  posePointEntree,
  posePointSortie,
  imageSuivante,
  imagePrecedente,
  zoomAvant,
  zoomArriere,
  zoomAjuster,
  basculerAimant,
  basculerLienAudio,
  basculerMode,
  pointCoupeSuivant,
  pointCoupePrecedent,
  setMode,
  allerDebut,
  allerFin,
  nudgeAvant,
  nudgeArriere,
  selectionnerParClip,
  deselectionnerTout,
} from './timeline.js';
import { ajouterImageCle } from './projet.js';
import { ajouterTexteIci, importerSRT, exporterSRT } from './sous-titres.js';
import { transcrireSelection, instructionsWhisperLocal } from './transcrire.js';
import { ouvrirReglages } from './reglages.js';
import { annuler, retablir } from './historique.js';
import { enregistrer, ouvrir } from './projet-io.js';
import { exporter } from './export.js';
import { ouvrirDialogue } from './medias.js';
import { emit } from './events.js';

// Lecture est importée dynamiquement pour éviter les cycles.
async function basculerLecture() {
  const mod = await import('./lecteur.js');
  mod.jouerPause();
}

export const ACTIONS = {
  // Fichier
  nouveau: {
    nom: 'Nouveau', categorie: 'fichier', icone: '📄',
    raccourci: 'Ctrl+N',
    handler: () => { if (confirm('Vider le projet ?')) location.reload(); },
  },
  ouvrir: {
    nom: 'Ouvrir…', categorie: 'fichier', icone: '📂',
    raccourci: 'Ctrl+O', handler: ouvrir,
  },
  enregistrer: {
    nom: 'Enregistrer', categorie: 'fichier', icone: '💾',
    raccourci: 'Ctrl+S', handler: enregistrer,
  },
  importer: {
    nom: 'Importer un média', categorie: 'fichier', icone: '➕',
    raccourci: 'Ctrl+I', handler: ouvrirDialogue,
  },
  exporter: {
    nom: 'Exporter', categorie: 'fichier', icone: '🎬',
    raccourci: 'Ctrl+E', handler: exporter,
  },

  // Édition
  annuler: {
    nom: 'Annuler', categorie: 'edition', icone: '↶',
    raccourci: 'Ctrl+Z', handler: annuler,
  },
  retablir: {
    nom: 'Rétablir', categorie: 'edition', icone: '↷',
    raccourci: 'Ctrl+Y', handler: retablir,
  },
  supprimer: {
    nom: 'Supprimer', categorie: 'edition', icone: '🗑',
    raccourci: 'Delete', handler: supprimerSelection,
  },
  ripple: {
    nom: 'Supprimer et refermer', categorie: 'edition', icone: '⌦',
    raccourci: 'Shift+Delete', handler: supprimerAvecRipple,
  },

  // Timeline
  diviser: {
    nom: 'Diviser', categorie: 'timeline', icone: '][',
    raccourci: 'Ctrl+B', handler: diviserAuPlayhead,
  },
  marqueur: {
    nom: 'Poser un marqueur', categorie: 'timeline', icone: '🚩',
    raccourci: 'M', handler: () => ajouterMarqueur(getTeteMs()),
  },
  'marqueur-suivant': {
    nom: 'Marqueur suivant', categorie: 'timeline', icone: '⇥',
    raccourci: 'Shift+M', handler: allerMarqueurSuivant,
  },
  'marqueur-precedent': {
    nom: 'Marqueur précédent', categorie: 'timeline', icone: '⇤',
    raccourci: 'Alt+Shift+M', handler: allerMarqueurPrecedent,
  },
  'diviser-marqueurs': {
    nom: 'Couper sur tous les marqueurs', categorie: 'timeline', icone: '⚑',
    raccourci: 'Shift+C', handler: diviserAuxMarqueurs,
  },
  'effacer-marqueurs': {
    nom: 'Effacer les marqueurs', categorie: 'timeline', icone: '⊘',
    raccourci: '', handler: supprimerMarqueurs,
  },
  'tout-aligner': {
    nom: 'Tout aligner', categorie: 'timeline', icone: '≡',
    raccourci: 'A', handler: toutAligner,
  },
  'image-figee': {
    nom: 'Image figée ici', categorie: 'timeline', icone: '❄',
    raccourci: '', handler: () => imageFigeeIci(),
  },
  'recadrer': {
    nom: 'Recadrer', categorie: 'edition', icone: '▭',
    raccourci: 'R',
    handler: async () => {
      const sel = getSelection();
      if (!sel || sel.piste.type !== 'video') { alert('Sélectionne un clip vidéo.'); return; }
      const { ouvrirRecadrer } = await import('./recadrer.js');
      ouvrirRecadrer(sel.clip, sel.piste);
    },
  },
  'extension-ia': {
    nom: 'Extension IA', categorie: 'edition', icone: '⎊',
    raccourci: '',
    handler: () => alert('Extension IA : à venir dans une prochaine couche.'),
  },
  'edition-pen': {
    nom: 'Éditer (pen)', categorie: 'edition', icone: '✎',
    raccourci: '', handler: () => {
      const insp = document.getElementById('inspector-area');
      insp?.scrollIntoView({ behavior: 'smooth' });
    },
  },
  'grouper': {
    nom: 'Grouper les clips', categorie: 'edition', icone: '⛓',
    raccourci: 'Ctrl+G', handler: () => alert('Grouper : à venir.'),
  },
  'tout-diviser': {
    nom: 'Tout diviser', categorie: 'timeline', icone: ']≡[',
    raccourci: 'Ctrl+Shift+B', handler: toutDiviser,
  },
  'supprimer-gauche': {
    nom: 'Supprimer le contenu à gauche', categorie: 'timeline', icone: ']◂',
    raccourci: 'Q', handler: supprimerAvantTete,
  },
  'supprimer-droite': {
    nom: 'Supprimer le contenu à droite', categorie: 'timeline', icone: '▸[',
    raccourci: 'W', handler: supprimerApresTete,
  },
  'activer-desactiver': {
    nom: 'Activer / désactiver le clip', categorie: 'edition', icone: '👁',
    raccourci: 'V', handler: basculerClip,
  },
  'extraire-audio': {
    nom: 'Extraire l\'audio', categorie: 'edition', icone: '🎧',
    raccourci: 'F', handler: extraireAudio,
  },
  'point-entree': {
    nom: 'Point d\'entrée ici', categorie: 'timeline', icone: '⟦',
    raccourci: 'I', handler: posePointEntree,
  },
  'point-sortie': {
    nom: 'Point de sortie ici', categorie: 'timeline', icone: '⟧',
    raccourci: 'O', handler: posePointSortie,
  },
  'image-suivante': {
    nom: 'Image suivante', categorie: 'lecture', icone: '▸',
    raccourci: 'Right', handler: imageSuivante,
  },
  'image-precedente': {
    nom: 'Image précédente', categorie: 'lecture', icone: '◂',
    raccourci: 'Left', handler: imagePrecedente,
  },
  'nudge-avant': {
    nom: 'Avancer de 5 images', categorie: 'lecture', icone: '▸▸',
    raccourci: 'Shift+Right', handler: () => nudgeAvant(5),
  },
  'nudge-arriere': {
    nom: 'Reculer de 5 images', categorie: 'lecture', icone: '◂◂',
    raccourci: 'Shift+Left', handler: () => nudgeArriere(5),
  },
  'aller-debut': {
    nom: 'Début de la chronologie', categorie: 'lecture', icone: '⏮',
    raccourci: 'Home', handler: allerDebut,
  },
  'aller-fin': {
    nom: 'Fin de la chronologie', categorie: 'lecture', icone: '⏭',
    raccourci: 'End', handler: allerFin,
  },
  'selectionner-par-clip': {
    nom: 'Sélectionner par clip', categorie: 'edition', icone: '⊞',
    raccourci: 'Shift+X', handler: selectionnerParClip,
  },
  'deselectionner': {
    nom: 'Désélectionner', categorie: 'edition', icone: '⊡',
    raccourci: 'Alt+X', handler: deselectionnerTout,
  },
  'generer-sous-titres': {
    nom: 'Générer les légendes', categorie: 'edition', icone: '📝',
    raccourci: '',
    handler: async () => {
      const sel = getSelection();
      if (!sel) { alert('Sélectionne un clip vidéo.'); return; }
      const { transcrireSelection } = await import('./transcrire.js');
      try { await transcrireSelection(sel.clip); } catch (e) { alert(`Échec : ${e.message || e}`); }
    },
  },
  'ouvrir-dossier-media': {
    nom: 'Ouvrir l\'emplacement du fichier', categorie: 'edition', icone: '📂',
    raccourci: '',
    handler: () => {
      const sel = getSelection();
      if (!sel) return;
      alert(`Le fichier est ici :\n${sel.clip.media || '(media interne)'}`);
    },
  },
  'zoom-avant': {
    nom: 'Zoom avant', categorie: 'timeline', icone: '⊕',
    raccourci: '2', handler: zoomAvant,
  },
  'zoom-arriere': {
    nom: 'Zoom arrière', categorie: 'timeline', icone: '⊖',
    raccourci: '1', handler: zoomArriere,
  },
  'zoom-ajuster': {
    nom: 'Ajuster le zoom', categorie: 'timeline', icone: '⇔',
    raccourci: 'Z', handler: zoomAjuster,
  },
  'aimant': {
    nom: 'Aimant', categorie: 'timeline', icone: '🧲',
    raccourci: 'P', handler: basculerAimant,
  },
  'lien-audio': {
    nom: 'Lier vidéo + audio', categorie: 'timeline', icone: '🔗',
    raccourci: '~', handler: basculerLienAudio,
  },
  'mode-division': {
    nom: 'Mode division', categorie: 'edition', icone: '✂▤',
    raccourci: 'B', handler: basculerMode,
  },
  'mode-selection': {
    nom: 'Sélectionner', categorie: 'edition', icone: '↖',
    raccourci: 'A', handler: () => setMode('selection'),
  },
  'mode-selection-gauche': {
    nom: 'Sélectionner vers la gauche', categorie: 'edition', icone: '◄◻',
    raccourci: '[', handler: () => setMode('selection-gauche'),
  },
  'mode-selection-droite': {
    nom: 'Sélectionner vers la droite', categorie: 'edition', icone: '◻►',
    raccourci: ']', handler: () => setMode('selection-droite'),
  },
  'point-coupe-suivant': {
    nom: 'Point de coupe suivant', categorie: 'lecture', icone: '⇲',
    raccourci: '', handler: pointCoupeSuivant,
  },
  'point-coupe-precedent': {
    nom: 'Point de coupe précédent', categorie: 'lecture', icone: '⇱',
    raccourci: '', handler: pointCoupePrecedent,
  },
  'enregistrer-voix': {
    nom: 'Enregistrer une voix off', categorie: 'edition', icone: '🎙',
    raccourci: '',
    handler: async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chunks = [];
        const rec = new MediaRecorder(stream);
        rec.ondataavailable = (e) => chunks.push(e.data);
        rec.onstop = async () => {
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const url = URL.createObjectURL(blob);
          const { ajouterMedia } = await import('./projet.js');
          ajouterMedia({ chemin: url, src: url, nom: `voix-${Date.now()}.webm`, type: 'audio', duree_ms: 0 });
          alert('Voix enregistrée, ajoutée dans Médias.');
          stream.getTracks().forEach((t) => t.stop());
        };
        rec.start();
        setTimeout(() => { if (rec.state === 'recording') { alert('Clique OK pour arrêter.'); rec.stop(); } }, 30000);
      } catch (e) { alert(`Micro non disponible : ${e.message}`); }
    },
  },
  'sens-inverse': {
    nom: 'Inverser le sens', categorie: 'timeline', icone: '↩',
    raccourci: '',
    handler: () => {
      const sel = getSelection();
      if (!sel) return;
      sel.clip.sens_inverse = !sel.clip.sens_inverse;
      emit('clip:selection', sel);
    },
  },
  'image-cle-volume': {
    nom: 'Image clé volume ici', categorie: 'timeline', icone: '◆',
    raccourci: 'K',
    handler: () => {
      const sel = getSelection();
      if (!sel) return;
      const t = getTeteMs() - sel.clip.debut_ms;
      if (t < 0 || t > sel.clip.duree_ms) return;
      ajouterImageCle(sel.clip.id, 'volume', t, sel.clip.volume ?? 1);
    },
  },
  'nouvelle-piste-video': {
    nom: 'Nouvelle piste vidéo', categorie: 'timeline', icone: '🎬',
    raccourci: '', handler: () => ajouterPiste('video'),
  },
  'nouvelle-piste-audio': {
    nom: 'Nouvelle piste audio', categorie: 'timeline', icone: '🎵',
    raccourci: '', handler: () => ajouterPiste('audio'),
  },

  // Lecture
  'jouer-pause': {
    nom: 'Lecture / Pause', categorie: 'lecture', icone: '▶',
    raccourci: 'Space', handler: basculerLecture,
  },
  // Sous-titres / textes
  'ajouter-texte': {
    nom: 'Ajouter un texte ici', categorie: 'timeline', icone: 'T',
    raccourci: 'T', handler: () => ajouterTexteIci(getTeteMs()),
  },
  'importer-srt': {
    nom: 'Importer un fichier SRT', categorie: 'fichier', icone: '⇣',
    raccourci: '',
    handler: async () => {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.srt,.vtt,text/plain' });
      input.addEventListener('change', async () => {
        const f = input.files?.[0];
        if (!f) return;
        const txt = await f.text();
        const n = importerSRT(txt);
        alert(`${n} sous-titre(s) importé(s).`);
      });
      input.click();
    },
  },
  'exporter-srt': {
    nom: 'Exporter les sous-titres (SRT)', categorie: 'fichier', icone: '⇡',
    raccourci: '',
    handler: () => {
      const txt = exporterSRT();
      const blob = new Blob([txt], { type: 'text/plain' });
      const a = Object.assign(document.createElement('a'), {
        href: URL.createObjectURL(blob),
        download: 'sous-titres.srt',
      });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  },
  'sous-titres-auto': {
    nom: 'Sous-titres automatiques', categorie: 'edition', icone: '🎙',
    raccourci: 'Ctrl+Shift+T',
    handler: async () => {
      const sel = getSelection();
      if (!sel || sel.piste.type !== 'video') {
        alert('Sélectionne d\'abord un clip vidéo (ou audio).');
        return;
      }
      try {
        const { source, n } = await transcrireSelection(sel.clip);
        alert(`${n} sous-titre(s) ajouté(s) (via ${source}).`);
      } catch (e) {
        if (String(e).includes('Aucun moteur')) alert(instructionsWhisperLocal());
        else alert(`Échec : ${e.message || e}`);
      }
    },
  },
  'reglages': {
    nom: 'Réglages…', categorie: 'edition', icone: '⚙',
    raccourci: '', handler: ouvrirReglages,
  },
  'profil-performance': {
    nom: 'Profil de performance…', categorie: 'edition', icone: '⚡',
    raccourci: '',
    handler: async () => { const m = await import('./profil-performance.js'); m.ouvrirModalProfil(); },
  },
  'historique-sauvegardes': {
    nom: 'Historique des sauvegardes…', categorie: 'fichier', icone: '🕑',
    raccourci: '',
    handler: async () => { const m = await import('./autosave.js'); m.ouvrirHistoriqueModal(); },
  },
  'sauver-maintenant': {
    nom: 'Sauvegarder maintenant', categorie: 'fichier', icone: '💾',
    raccourci: 'Ctrl+Shift+S',
    handler: async () => {
      const m = await import('./autosave.js'); m.sauverMaintenant();
      alert('Sauvegarde automatique faite.');
    },
  },
  'modeles-perso': {
    nom: 'Mes modèles de projet…', categorie: 'fichier', icone: '📐',
    raccourci: '',
    handler: async () => { const m = await import('./modeles-perso.js'); m.ouvrirModelesModal(); },
  },
  'enregistrer-modele': {
    nom: 'Enregistrer comme modèle', categorie: 'fichier', icone: '📐＋',
    raccourci: '',
    handler: async () => {
      const nom = prompt('Nom du modèle (ex. "Pub BSCale 9:16") :');
      if (!nom) return;
      const regles = prompt('Règles utilisateur (facultatif) :', '') || '';
      const m = await import('./modeles-perso.js');
      m.enregistrerModele(nom, regles);
      alert('Modèle enregistré. Tu le retrouveras dans Mes modèles de projet.');
    },
  },
  'serie-pubs': {
    nom: 'Générer une série de pubs…', categorie: 'fichier', icone: '⚏',
    raccourci: '',
    handler: async () => { const m = await import('./serie-pubs.js'); m.ouvrirSerieModal(); },
  },
  // Bloc B
  'marquage-rapide': {
    nom: 'Marquer rapidement (pose repère)', categorie: 'timeline', icone: '🏷',
    raccourci: 'J',
    handler: async () => { const m = await import('./outils-rapides.js'); m.fluxMarquageRapide(); },
  },
  'couper-tous-marqueurs-vider': {
    nom: 'Couper sur tous les marqueurs et vider', categorie: 'timeline', icone: '✂⚑',
    raccourci: 'Shift+J',
    handler: async () => { const m = await import('./outils-rapides.js'); m.cutterTousLesMarqueurs(); },
  },
  'favoris-reglages': {
    nom: 'Favoris de réglages…', categorie: 'edition', icone: '⭐',
    raccourci: '',
    handler: async () => {
      const m = await import('./outils-rapides.js');
      const { getSelection } = await import('./timeline.js');
      const sel = getSelection();
      m.ouvrirFavorisModal(sel?.clip, sel?.piste);
    },
  },
  'detecter-scenes': {
    nom: 'Découper aux changements de plan', categorie: 'timeline', icone: '🎞✂',
    raccourci: '',
    handler: async () => { const m = await import('./scenes.js'); await m.detecterScenes(); },
  },
  'aimant-voix-beat': {
    nom: 'Aimant sur voix ou beat', categorie: 'edition', icone: '🧲♪',
    raccourci: '',
    handler: async () => { const m = await import('./aimant-audio.js'); await m.aimanterAutomatique(); },
  },
  'cadrage-auto-916': {
    nom: 'Cadrage auto 9:16', categorie: 'edition', icone: '📱',
    raccourci: '',
    handler: async () => { const m = await import('./aimant-audio.js'); await m.cadrerPour916(); },
  },
  // Bloc C
  'traduire-sous-titres': {
    nom: 'Traduire les sous-titres…', categorie: 'edition', icone: '🌐',
    raccourci: '',
    handler: async () => { const m = await import('./traduction.js'); m.ouvrirTraductionModal(); },
  },
  'export-reseaux': {
    nom: 'Export direct réseaux sociaux…', categorie: 'fichier', icone: '📱',
    raccourci: '',
    handler: async () => { const m = await import('./export-reseaux.js'); m.ouvrirReseauxModal(); },
  },
  'detourer-fond': {
    nom: 'Détourer le fond du clip', categorie: 'edition', icone: '✂🖼',
    raccourci: '',
    handler: async () => { const m = await import('./detourage.js'); await m.detourerClipCourant(); },
  },
  'nettoyer-audio': {
    nom: 'Nettoyer l\'audio du clip', categorie: 'edition', icone: '🎚',
    raccourci: '',
    handler: async () => { const m = await import('./nettoyage-audio.js'); await m.nettoyerClipAudio(); },
  },
  'cuti-ouvrir': {
    nom: 'Ouvrir Cuti (assistante)', categorie: 'edition', icone: '🪄',
    raccourci: 'Ctrl+/',
    handler: () => document.getElementById('btn-cuti')?.click(),
  },
  'couper-silences': {
    nom: 'Couper les silences…', categorie: 'clip', icone: '✂',
    raccourci: '',
    handler: async () => {
      const t = await import('./timeline.js');
      const sel = t.getSelection?.();
      if (!sel?.clip) { alert('Sélectionne d\'abord un clip audio ou vidéo.'); return; }
      const s = await import('./silences.js');
      s.ouvrirModaleSilences(sel.clip, sel.piste);
    },
  },
  'exporter-relecture': {
    nom: 'Exporter pour relecture client…', categorie: 'fichier', icone: '📤',
    raccourci: '',
    handler: async () => {
      const r = await import('./relecture.js');
      r.exporterPourRelecture();
    },
  },
  'importer-notes-relecture': {
    nom: 'Importer les notes client (JSON)…', categorie: 'fichier', icone: '📥',
    raccourci: '',
    handler: async () => {
      const r = await import('./relecture.js');
      r.importerNotesRelecture();
    },
  },
  'ouvrir-notes-client': {
    nom: 'Voir les notes client', categorie: 'fichier', icone: '📋',
    raccourci: '',
    handler: async () => {
      const r = await import('./relecture.js');
      r.ouvrirPanneauNotes();
    },
  },
  'drive-picker': {
    nom: 'Importer depuis Google Drive…', categorie: 'fichier', icone: '📁',
    raccourci: '',
    handler: async () => {
      const m = await import('./drive-picker.js');
      m.ouvrirPickerDrive();
    },
  },
  'tiktok-inspiration': {
    nom: 'Chercher sur TikTok (inspiration)…', categorie: 'fichier', icone: '🎬',
    raccourci: '',
    handler: async () => {
      const m = await import('./tiktok-inspiration.js');
      m.ouvrirRechercheTikTok();
    },
  },
  'suivi-visage': {
    nom: 'Suivi de visage (cadrage auto 9:16)', categorie: 'clip', icone: '🎯',
    raccourci: '',
    handler: async () => {
      const t = await import('./timeline.js');
      const sel = t.getSelection?.();
      if (!sel?.clip) { alert('Sélectionne d\'abord un clip vidéo.'); return; }
      const sv = await import('./suivi-visage.js');
      try {
        const r = await sv.suivreVisage(sel.clip, sel.piste);
        alert(r.visage_trouve
          ? `Suivi posé : ${r.nb_detectes}/${r.nb_cles} images avec visage détecté.`
          : `Aucun visage détecté. Cadré au centre (${r.nb_cles} clés).`);
      } catch (e) {
        alert(`Échec : ${e.message || e}`);
      }
    },
  },
  'livraison-importer': {
    nom: 'Importer une livraison IA…', categorie: 'fichier', icone: '📦',
    raccourci: '',
    handler: async () => {
      const m = await import('./livraison.js');
      const r = await m.ouvrirLivraison();
      if (r.ok) {
        alert(`Livraison importée : ${r.nb_medias} média(s), ${r.nb_pistes} piste(s), ${r.nb_clips} clip(s). Relis tout, retouche à la main, puis exporte.`);
      } else if (r.raison !== 'annulé') {
        alert(`Échec : ${r.raison}`);
      }
    },
  },
  'decrire-tous-medias': {
    nom: 'Décrire tous les médias (recherche visuelle)', categorie: 'fichier', icone: '👁',
    raccourci: '',
    handler: async () => {
      const rv = await import('./recherche-visuelle.js');
      rv.decrireManquants();
      alert('Analyse des vignettes lancée en arrière-plan. Tu pourras rechercher par contenu dans quelques instants.');
    },
  },
  'personnaliser-raccourcis': {
    nom: 'Personnaliser les raccourcis…', categorie: 'edition', icone: '⌨',
    raccourci: '', handler: () => emit('ecran:raccourcis'),
  },
};

export function executer(id) {
  const a = ACTIONS[id];
  if (!a) { console.warn('[actions] inconnue:', id); return; }
  try { a.handler(); emit('action:executee', id); }
  catch (e) { console.error('[actions]', id, e); }
}
