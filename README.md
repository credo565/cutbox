# Cutbox

Éditeur vidéo de bureau portable, inspiré de CapCut, pour monter des pubs 9:16 vite et bien.

**Coupe vite. Livre propre.**

---

## Démarrage rapide

1. Télécharge le dossier `Cutbox/` et pose-le où tu veux (SSD externe, clé USB, disque local).
2. Vérifie que `bin/ffmpeg.exe` est bien dedans.
3. Double-clique `Cutbox.exe`. La fenêtre s'ouvre, tu es sur l'accueil.
4. Clique **+ Créer un projet**, glisse tes rushs dans la zone Médias, édite.

Pas d'installation. Tout reste dans le dossier.

---

## Ce que Cutbox fait

### Montage
- Timeline multi-pistes (vidéo, audio, texte, effet)
- Coupe, division, ripple delete, tout aligner
- Marqueurs avec navigation
- Modes **Sélection** et **Division** (lame + trait de précision)
- Poignées de trim sur chaque clip
- Jauge audio stéréo + forme d'onde par clip
- Filmstrip multi-images sur chaque clip vidéo
- Séquences multiples (onglets au-dessus de la timeline)

### Vitesse et animation
- Vitesse 0.25× à 4× avec sync lèvres
- Image figée en un raccourci (F)
- Sens inverse
- Images clés sur volume et transformations

### Textes et sous-titres
- 13 modèles de texte prêts à l'emploi (titres, sous-titres, lower-thirds, intros, social)
- Import / export SRT
- Sous-titres automatiques (Whisper local ou Groq) avec bascule silencieuse
- 48 stickers émoji

### Filtres, effets, transitions
- 7 filtres colorimétriques
- 6 effets avec aperçu animé
- 7 transitions (fondu, glisser, zoom, vers noir/blanc)
- Glisser-déposer depuis le panneau vers la timeline
- Aperçu avec de vraies photos de sujets (Pexels + fallback picsum)

### Bibliothèque en ligne
- Pexels, Pixabay (vidéos, images)
- Jamendo, Freesound, Pixabay (musique et effets sonores)
- Bascule silencieuse entre sources
- Cache local 20 Go (réglable), favoris épinglés

### Lecteur
- Mode plein écran (⛶)
- 12 ratios : Originale, Personnalisé, 16:9, 4:3, 2.35:1, 2:1, 1.85:1, 9:16, 3:4, 4:5, 5,8 pouces, 1:1
- Sélecteur de ratio sous le viewer
- Tête de lecture 60 fps fluide (requestAnimationFrame)
- Poignées directes sur le viewer (déplacer, redimensionner, pivoter)

### Panneau de droite (clip sélectionné)
- Onglets Vidéo / Son / Vitesse / Animation / Ajustement
- Sous-onglets Basique / Supprimer l'arrière-plan / Masque
- Transformer complet : Échelle, Position X/Y, Pivoter, 6 alignements, images clés par paramètre
- Recadrage avec modal à poignées + grille de tiers + rotation + 7 ratios
- 5 sliders d'ajustement colorimétrique

### Accueil et projets
- Écran d'accueil avec grille de projets récents
- Sidebar : Accueil, Modèles, Créer avec l'IA, Autres outils
- Gestion : Bibliothèque, **Mes services**, Espaces cloud

### Mes services (couche 7)
Icônes rangées de tes abonnements et sites de ressources. Chaque service s'ouvre dans sa propre fenêtre Cutbox avec session persistante.

Pré-configurés : Envato Elements, Motion Array, Storyblocks, Artlist, Epidemic Sound, Pexels, Pixabay, Freesound, Mixkit, Jamendo, YouTube Studio, TikTok Studio, Instagram, Google Drive, ElevenLabs, Remove.bg, Adobe Podcast, Google Fonts.

Tu peux ajouter tes propres sites.

### Espaces cloud
Google, TeraBox (1 To), MEGA (20 Go chiffré). Connectables séparément ou combinables.

### Performance (couche 8)
- Mesure automatique de la machine (profil Léger / Standard / Confort)
- **Proxys automatiques** : les vidéos > 1080p ont une version 540p générée en tâche de fond. Le lecteur utilise le proxy pour un aperçu fluide. L'export utilise toujours la source d'origine pour la qualité finale.
- Cache des aperçus et images par preset

---

## Raccourcis clavier principaux

Tous personnalisables via l'icône ⌨ en haut du lecteur ou le menu Édition.

| Action | Raccourci |
|---|---|
| Lecture / pause | Espace |
| Diviser | Ctrl+B |
| Tout diviser | Ctrl+Shift+B |
| Supprimer gauche / droite | Q / W |
| Mode Sélection / Division | A / B |
| Activer/désactiver clip | V |
| Extraire audio | F |
| Recadrer | R |
| Marqueur | M |
| Marqueur suivant / précédent | Shift+M / Alt+Shift+M |
| Ajouter du texte | T |
| Sous-titres auto | Ctrl+Shift+T |
| Images clé volume | K |
| Aimant | P |
| Lien audio | ~ |
| Zoom avant / arrière | 2 / 1 |
| Zoom ajuster | Z |
| Points d'entrée / sortie | I / O |
| Image suivante / précédente | → / ← |
| Avancer / reculer 5 images | Shift+→ / Shift+← |
| Début / fin chronologie | Home / End |
| Sélectionner par clip | Shift+X |
| Désélectionner | Alt+X |

---

## Arborescence portable

```
Cutbox/
├── Cutbox.exe
├── bin/
│   ├── ffmpeg.exe          ← obligatoire pour l'export
│   ├── whisper.exe         ← optionnel pour sous-titres auto hors ligne
│   └── whisper-model.bin   ← optionnel (modèle Whisper, ex. ggml-base.bin)
├── cache/                  ← généré au premier lancement
│   ├── proxys/             ← vidéos 540p pour aperçu fluide
│   └── (téléchargements bibliothèque)
└── projets/                ← tes .cutbox
```

Rien ne s'écrit ailleurs sur ton PC. Déplace le dossier, Cutbox te suit.

---

## Clés d'API optionnelles

Toutes gratuites, à mettre dans Réglages (icône ⚙) :

- **Pexels** (pexels.com/api) — 15 Go d'images/vidéos libres
- **Pixabay** (pixabay.com/api) — musique + images
- **Jamendo** (jamendo.com/developer) — musique Creative Commons
- **Freesound** (freesound.org/apiv2/apply) — effets sonores
- **Groq** (console.groq.com) — sous-titres Whisper en ligne rapide

Sans clés, Cutbox marche quand même avec picsum.photos pour les aperçus et les sources hors ligne pour l'édition.

---

## Dépannage

**L'export échoue** : vérifie que `bin/ffmpeg.exe` existe et est lisible.

**Les sous-titres auto ne démarrent pas** : installe whisper.exe + modèle dans `bin/`, ou ajoute ta clé Groq dans Réglages.

**La lecture saccade sur un gros fichier** : attends quelques secondes que le proxy auto se termine (badge "⏳" discret en bas), ou lance l'export, la source d'origine sera utilisée quoi qu'il arrive.

**L'app met du temps à ouvrir** : au premier lancement elle mesure ta machine et choisit un profil Léger / Standard / Confort. Ça prend 2-5 secondes.

---

## Licence

Cutbox embarque **FFmpeg** sous licence LGPL (build BtbN avec libopenh264). Le code de Cutbox est privé.

Les ressources téléchargées depuis la bibliothèque gardent leur licence d'origine (CC-BY Jamendo, Pexels gratuit, etc.). Vérifie les crédits si tu fais du commercial.

---

Cutbox · Coupe vite. Livre propre.
