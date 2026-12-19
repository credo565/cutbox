# Cutbox : éditeur vidéo de bureau, inspiré de CapCut

Ce fichier décrit la vision et les décisions déjà prises avec l'utilisateur (Crédo, monteur freelance). Lis-le en entier avant d'écrire du code. Ce qui est listé comme "Décidé" ne se rediscute pas. Ce qui est listé comme "À trancher" doit être proposé à l'utilisateur avant de coder.

## 0. CONSIGNE PRIORITAIRE : comment démarrer

L'utilisateur veut gagner du temps. C'est toi (Claude Code) qui fais tout le travail de plan et de détail. Lui ne fait que répondre.

1. Ne commence PAS à coder tout de suite.
2. Commence par lui poser beaucoup de questions, en une ou deux séries, pour tout cadrer d'un coup. Utilise l'outil de questions à choix multiples quand c'est possible, avec une option recommandée en premier, pour qu'il réponde en un clic.
3. Pour tout ce qui est déjà décidé dans ce fichier, ne rouvre pas la discussion : pose des questions de confirmation du type « je fais comme ça, d'accord ? » et avance dès qu'il valide.
4. Pose en priorité les questions encore ouvertes (section 12) : pile technique de l'interface, liste finale des sources, premières fonctions à livrer, performance sur les PC du travail, etc. Propose toi-même des choix argumentés et simples, il n'est pas développeur.
5. Une fois ses réponses reçues, écris toi-même le plan détaillé (architecture, structure des dossiers, étapes de la première couche), fais-le valider en bref, puis construis.
6. Ensuite, travaille en autonomie couche par couche. Ne le sollicite que pour les vraies décisions, jamais pour des détails techniques que tu peux trancher toi-même.

---

## 1. Objectif

Construire un éditeur de montage vidéo pour ordinateur, gratuit, qui reprend le fonctionnement et la disposition de CapCut pour que l'utilisateur garde ses réflexes. Usage principal : pubs vidéo verticales (9:16) montées vite, avec sous-titres, voix off, musiques et effets sonores libres de droits.

Le logiciel doit pouvoir être partagé plus tard avec d'autres monteurs (équipe, voire distribution plus large).

## 2. Contraintes d'usage (Décidé)

- Application de bureau, pas une application web.
- Version portable : un seul dossier, sans installation, qui se lance depuis un SSD externe de 1 To (USB 3 / USB-C). Partage futur : zipper le dossier (un installateur classique pourra venir plus tard).
- Utilisé sur des PC de travail : il doit rester léger. Aperçu en basse qualité (proxys), rendu final seulement à l'export.
- Un seul écran. Les panneaux doivent pouvoir se réduire pour agrandir la timeline ou le lecteur.
- Interface en français (langue de l'utilisateur). Prévoir l'internationalisation dès le départ.

## 3. Moteur technique (Décidé, sauf mention)

- Moteur de traitement vidéo/audio : FFmpeg (libre), embarqué dans le dossier portable. Respecter sa licence (vérifier LGPL/GPL selon la build utilisée).
- Interface par-dessus FFmpeg : timeline, lecteur, panneaux.
- À trancher : la pile technique de l'interface (par exemple Electron ou Tauri). Propose les options avec leurs avantages et inconvénients (poids, performance sur PC modestes, facilité de portabilité), puis laisse l'utilisateur choisir.

## 4. Disposition de l'écran (Décidé : même organisation que CapCut)

- En haut à gauche : médias, avec sous-dossiers/onglets (médias, audio, texte, effets, transitions, filtres, etc.).
- Au centre : lecteur.
- À droite : panneau de réglages du clip sélectionné (vidéo, audio, vitesse, animation, etc.).
- En bas : timeline.
- Charte graphique de Cutbox : voir `charte/charte-graphique.md` et `charte/icones/B-timeline.svg` (icône retenue ; versions claire/mono/horizontale/verticale dans le même dossier ; le logo vertical, icône au-dessus de « Cutbox », remplace le logo CapCut de l'écran d'accueil et des fonds). Mode sombre par défaut, mode clair en option, accent vert émeraude (#14C38E), pas d'orange, toutes les couleurs dans un seul fichier de thème.
- Garder nos propres icônes, noms et visuels. Ne copier aucun élément protégé de CapCut (logo, icônes, textures, noms de fonctions, effets, modèles). On reprend l'organisation et les habitudes d'usage, pas les ressources.
- Captures d'écran de CapCut déjà disponibles dans le dossier `references/` (accueil, écran de montage complet). Regarde-les avant de dessiner l'interface. Lis aussi `references/capcut-panneau-droit-notes.md` (résumé du panneau de droite, tiré d'une vidéo d'écran) et regarde la vidéo `references/capcut-04-panneau-droit.mp4`. D'autres captures arriveront (courbe de vitesse, images clés) et seront ajoutées au même dossier.
- L'utilisateur fournira des captures d'écran de CapCut par zone (surtout panneau de vitesse et panneau d'images clés) pour reproduire fidèlement l'ordre des onglets et des contrôles. Attends-les avant de figer ces panneaux.

## 5. Formats d'image (Décidé)

- 9:16 par défaut (usage principal).
- Aussi : 4:3, 1:1, 16:9 et les autres ratios courants de CapCut, avec adaptation du cadrage.

## 6. Timeline (Décidé : même fonctionnement que CapCut)

- Plusieurs pistes vidéo et audio.
- Aimantation des clips (magnétisme) activable/désactivable.
- Zoom sur la ligne de temps, miniatures des clips.
- Petits outils du quotidien : lame (couper à la tête de lecture), diviser, assembler, cadenas pour verrouiller une piste, masquer une piste, couper le son d'une piste, sélection multiple, suppression qui referme le trou, annuler / rétablir.
- Idée à intégrer : barre d'outils personnalisable au-dessus de la timeline, où l'utilisateur choisit les outils qu'il veut garder sous la main.

## 7. Fonctions de montage prioritaires

Priorité haute pour l'utilisateur (il les utilise beaucoup) :
- Vitesse : accélérations, ralentis, courbes de vitesse.
- Transitions, effets, filtres.
- Musique et effets sonores.
- Sous-titres, voix off.

Aussi attendus : image figée, lecture en sens inverse, images clés pour animer.

Sous-titres automatiques : faisables via Whisper (l'utilisateur l'utilise déjà via l'API Groq). Mettre en place après le cœur du montage.

## 8. Raccourcis clavier (Décidé)

- Par défaut : exactement les raccourcis de CapCut, pour que les réflexes fonctionnent tout de suite. Les touches elles-mêmes ne sont pas protégées, mais les noms de fonctions restent les nôtres.
- Entièrement personnalisables : écran de réassignation de chaque action, stockage dans un fichier de réglages, bouton "revenir aux réglages d'origine".

## 9. Bibliothèque de sons, musiques, plans et transitions

### Principe (Décidé)
- Une recherche intégrée au logiciel qui interroge en ligne des bibliothèques libres de droits. Un clic télécharge le fichier dans le projet, sans quitter l'éditeur.
- Résultats fusionnés dans une seule liste. L'utilisateur voit un seul catalogue, avec un petit label discret indiquant la source et la licence de chaque fichier.
- Bascule automatique et silencieuse entre sources : si une source est limitée, en panne ou pauvre en résultats, passer à la suivante sans message d'erreur pour l'utilisateur.
- Utiliser les accès officiels (API, clés gratuites) de chaque plateforme et respecter leurs conditions. Pas d'aspiration sans autorisation.
- Ne PAS fabriquer nous-mêmes les transitions, musiques ou effets : l'utilisateur veut chercher et trouver, pas générer. Plus de sources plutôt que de la fabrication.

### Sources par catégorie (Décidé : première sélection, tu peux l'affiner)
L'utilisateur t'a laissé le choix final des sources. Vise 3 à 5 sources sérieuses et fiables par catégorie, avec relais automatique. Point de départ :
- Effets sonores : Freesound, Pixabay Sound, YouTube Audio Library, BBC Sound Effects.
- Musique : Pixabay Music, Jamendo, YouTube Audio Library, Free Music Archive.
- Plans vidéo et arrière-plans : Pexels, Pixabay Video, Mixkit.
- Transitions et effets prêts à l'emploi : Mixkit, Pexels, Pixabay, packs gratuits d'Envato Elements. Les sources vraiment libres de transitions sont rares, donc en prévoir plusieurs.
- Vérifie les conditions et la disponibilité réelles de chaque API avant de t'engager, et propose des remplaçants si une source ne convient pas.

### Cache (Décidé)
- Dossier de cache local pour les fichiers déjà téléchargés.
- Limite de taille réglable par l'utilisateur (exemple : 20 Go). Quand le cache est plein, supprimer les fichiers les moins utilisés.
- Favoris épinglables : jamais supprimés, toujours disponibles hors ligne.
- Une connexion internet est nécessaire pour chercher. Ce qui est déjà téléchargé reste utilisable hors ligne.

### Panneau navigateur intégré (Décidé)
- Un panneau navigateur dans l'application, où l'utilisateur se connecte à ses propres abonnements (Envato en premier, mais n'importe quel site) et télécharge normalement.
- Le fichier téléchargé arrive automatiquement dans la bibliothèque du projet et se glisse sur la timeline.
- Chaque utilisateur peut ajouter ses propres sites/abonnements.
- Ne jamais stocker les mots de passe de l'utilisateur en clair. Le navigateur intégré garde sa session comme un navigateur normal.

## 10. Plan de construction par couches (Décidé : ne pas tout faire d'un coup)

1. Cœur : projet, import de médias, timeline multi-pistes, coupe/division, lecteur, audio, export 9:16 et autres ratios.
2. Outils de timeline du quotidien, annuler/rétablir, raccourcis par défaut + écran de personnalisation.
3. Vitesse (courbes), images clés, image figée, sens inverse.
4. Textes et sous-titres (manuels, puis automatiques avec Whisper).
5. Bibliothèque en ligne : recherche, bascule entre sources, cache, favoris, licences.
6. Transitions, effets, filtres.
7. Panneau navigateur intégré pour les abonnements (Envato, etc.).
8. Finition : performance (proxys), packaging portable, documentation.

À chaque couche : livrer quelque chose d'utilisable et testable par l'utilisateur avant de passer à la suivante.

## 11. Façon de travailler avec l'utilisateur

- L'utilisateur parle français, il est monteur et pas développeur : explique les choix techniques simplement et propose des options claires quand il faut trancher.
- Il utilise les PC du travail, sans trop les charger : évite les installations lourdes et les processus gourmands.
- Avant de coder une couche, annonce brièvement ce que tu vas faire. Après, dis comment le tester.
- Ne rien décider seul sur les points marqués "À trancher".

## 12. Points ouverts

- Choix de la pile technique de l'interface.
- Captures d'écran de CapCut à recevoir (panneau de vitesse, images clés, onglets du panneau médias).
- Liste finale des sources par catégorie, après vérification des conditions de chaque API.
- Nom du logiciel : Cutbox (choisi par l'utilisateur). Dossier du projet : D:\Cutbox.

## 13. Idée à discuter plus tard (PAS décidée, ne rien coder dessus sans accord)

L'utilisateur a évoqué cette idée et veut en parler quand l'étape actuelle (cadrage et charte) sera terminée :
- Une IA (par exemple Claude) pourrait monter une vidéo dans son propre espace en ligne, puis envoyer le résultat directement dans Cutbox, sous forme de projet complet et modifiable : pistes vidéo, audio, musique, voix, sous-titres, effets, transitions, chacune à part, comme si l'utilisateur l'avait monté lui-même. L'utilisateur peut ensuite tout retoucher à la main (par exemple changer le son sans toucher à la vidéo).
- Variante possible : une IA qui pilote Cutbox, ou qui travaille dans le cloud et dépose son travail dans le logiciel.
- Ce qu'il faut garder en tête dès maintenant, sans coût : le fichier de projet Cutbox doit être un format ouvert et documenté (par exemple JSON), qui décrit les pistes, les clips, les points de coupe, les vitesses, les images clés, les effets et les transitions séparément. Un projet généré par un programme ou une IA pourrait alors être ouvert tel quel. À confirmer avec l'utilisateur avant de figer.
- Questions à poser à l'utilisateur le moment venu : comment il veut transférer le projet (fichier à ouvrir, dossier surveillé, import en un clic), si une connexion internet est acceptable pour cela, et quelle IA il imagine (Claude, autre).


### Précisions de l'utilisateur sur l'idée (12 déc. 2026, toujours PAS décidé : ne rien coder sans accord)
- **Deux fonctions liées** : (1) une IA résidente dans Cutbox, dans un panneau de discussion ; (2) la livraison de montages faits par une IA externe, déposés dans Cutbox.
- **IA résidente, nom choisi : « Cuti »** (écrit C-U-T-I). Elle connaît le projet de l'intérieur (pistes, clips, réglages) sans captures d'écran. **À volonté seulement** : jamais en continu ; l'utilisateur lui dit « regarde mon montage, je suis bloqué ». Elle ne modifie rien sans le montrer, avec annulation possible (Ctrl+Z).
- **Livraison** : l'IA externe (par exemple Claude en discussion) produit la matière (voix, plans, musique, sous-titres) plus une courte consigne en ligne de commande ou en JSON ; Cuti l'exécute dans le projet, chaque élément sur sa piste. L'IA externe ne monte pas dans le logiciel : elle livre, Cuti place. L'utilisateur retouche ensuite à la main (sous-titres, volume, etc.).
- **Coût** : voulu faible. Piste recommandée : mélange. Petite IA locale (modèle ouvert type Gemma ou Qwen, 1 à 4 milliards de paramètres, gratuite, hors ligne, légère pour les PC du travail) pour les gestes simples ; IA en ligne payante à l'usage seulement pour les gros montages. Un serveur dédié est écarté (trop cher). À valider avec l'utilisateur ; vérifier les prix actuels le moment venu.
- Réalisme à garder : l'IA fait la première version, l'utilisateur fait le fini.
- Prérequis inchangé : format de projet ouvert (JSON) et petite interface de commandes interne (ajouter une piste, placer un clip, couper, régler le volume, etc.) que Cuti et les scripts peuvent appeler.
- Place dans le plan : après le cœur du logiciel (dernière couche ou palier à part).

## 14. Souhaits d'extension validés par l'utilisateur (12 déc. 2026) : à construire APRÈS le cœur du logiciel

Objectif général : **pouvoir travailler du début à la fin sans quitter Cutbox**, avec une interface ouverte. Ordre exact et détails à fixer avec l'utilisateur par questions à choix multiples le moment venu.

### 14.1 Livraison d'un montage décomposé (lié à Cuti, section 13, qui reste « à décider »)
- Format de livraison : un **dossier de projet** = médias (voix, plans, musique, sous-titres) + un petit **fichier de consigne** (JSON) qui dit quoi placer sur quelle piste, début, fin et réglages. L'utilisateur glisse le dossier dans Cutbox ou Cutbox le lit à un emplacement convenu ; Cuti place chaque élément.
- Règle : jamais de montage « aplati ». Chaque coupe, voix off, musique, sous-titre est un élément séparé sur sa piste, modifiable, comme si l'utilisateur avait monté lui-même et s'était arrêté à mi-chemin.
- L'IA externe fournit la matière et le plan de montage ; elle ne monte pas dans le logiciel. Limites : synchronisation labiale et adaptation de vidéos passent par des outils spécialisés ; Cutbox range seulement leurs résultats sur les pistes.
- **Fichier de règles de l'utilisateur** embarqué dans chaque dossier de livraison (rythme de montage exigé par son boss, pauses et respirations de voix off, règles de choix des plans), pour que chaque montage les respecte d'avance. À demander à l'utilisateur au moment de construire.
- Usage visé : l'utilisateur lance l'IA sur des projets pendant qu'il fait autre chose, puis ouvre le résultat dans Cutbox, le relit « d'un œil humain », corrige et exporte.

### 14.2 Onglet « Mes services » (panneau navigateur rangé)
- Un onglet où l'utilisateur ajoute ses sites et abonnements en un clic (Envato, ElevenLabs, Pexels, etc.). Chaque service = une petite icône rangée dans un coin, sans encombrer l'interface.
- Clic sur l'icône : le site s'ouvre dans un panneau intégré, session déjà connectée (profil persistant). Tout ce qui est téléchargé arrive dans la bibliothèque, prêt à glisser sur la piste.
- Commencer par ce panneau navigateur (marche pour tout), puis ajouter des connexions directes une par une.
- **ElevenLabs avec la clé personnelle de l'utilisateur** : génération de voix off depuis Cutbox, posée directement sur sa piste.

### 14.3 Autres intégrations que l'utilisateur a toutes acceptées
1. Transcription et sous-titres automatiques en un clic (Groq / Whisper, qu'il utilise déjà) ; traduction des sous-titres (anglais, swahili, néerlandais, etc.).
2. Polices et styles de texte : Google Fonts (gratuit) pour titres et sous-titres.
3. Détourage de fond et nettoyage audio : outils type Remove.bg et Adobe Podcast, ou équivalents gratuits/locaux si possible.
4. Rushs en ligne : accès à son Google Drive pour récupérer les fichiers clients sans quitter le logiciel.
5. Export direct vers TikTok, YouTube, Instagram avec le bon format préréglé (9:16).
6. Recherche de plans stock par mots-clés directement dans la bibliothèque intégrée, avec filtre 9:16 par défaut (Pexels, TikTok, etc.).
Règles : clés d'API personnelles stockées localement et chiffrées, jamais dans le projet ; rien d'envoyé en ligne sans geste de l'utilisateur ; sources officielles (API) en priorité.

### 14.4 Sous-titres : fonction IMPORTANTE pour l'utilisateur (priorité haute dès la couche texte/sous-titres)
- **Trois façons d'obtenir des sous-titres** : (1) automatiques à partir de l'audio ; (2) **import d'un fichier SRT** (aussi VTT si facile) posé directement sur une piste de sous-titres ; (3) saisie/correction à la main. Export SRT aussi.
- **Moteur de transcription local par défaut** : Whisper (ex. whisper.cpp ou équivalent) tournant sur le PC, sans connexion, sans limite, sans clé. Plusieurs tailles de modèle au choix ; prévoir une taille légère par défaut, car les PC de travail n'ont pas de carte graphique.
- **Groq (Whisper hébergé) en option**, avec la clé personnelle de l'utilisateur, pour plus de vitesse. Groq tombe parfois en panne ou atteint ses limites gratuites : **bascule automatique et silencieuse** vers l'autre moteur si l'un ne répond pas (même principe que les sources de la bibliothèque).
- Les sous-titres générés ou importés sont des éléments de texte séparés par ligne, éditables (texte, début, fin, style), recoupables, et stylables comme dans CapCut.
- Choix du moteur par défaut et tailles de modèle : à confirmer avec l'utilisateur par questions à choix multiples.

## 15. RÈGLE N°1 DU PROJET : légèreté et adaptation à la machine (12 déc. 2026, décidé)

**Cutbox doit être léger avant d'être complet.** Cette règle prime sur l'ajout de fonctions. Modèle à éviter : After Effects (énorme, gourmand). Modèle à viser : un logiciel qui reste fluide même sur un PC faible.

### 15.1 Cas d'usage réels de l'utilisateur
- Il utilise des PC de bureau dont le disque C est presque plein. Il installe CapCut sur C mais garde tous les rushs lourds sur un autre disque (T chez lui) : ça rame un peu, mais il peut monter. Cutbox doit se comporter pareil : programme et modules installables dans un dossier au choix, rushs, cache et proxys sur un autre disque, aucune obligation d'écrire sur C.
- Il l'installera d'abord sur son SSD externe, puis fera tester des amis. Certains n'auront qu'un **disque dur HDD, peu d'espace libre, un petit processeur (type Core i3)**. Le logiciel doit tourner correctement quand même. Les testeurs vont le pousser dans ses retranchements (sous-titres, IA locale, longs projets) : prévoir des messages clairs et jamais de plantage silencieux.

### 15.2 Profils de performance automatiques
- **Au premier lancement, Cutbox mesure la machine** : processeur (cœurs, vitesse), mémoire, espace libre, type de disque (SSD ou HDD), présence d'une carte graphique. Il choisit seul un profil (par exemple Léger / Standard / Confort) et s'adapte ensuite.
- Le profil règle : résolution de l'aperçu (proxys basse résolution sur machine faible), taille du cache, taille du modèle de sous-titres (Whisper tiny/base sur petit PC, plus gros sur bonne machine), IA locale (minuscule ou **aucune** sur petit PC), nombre de tâches en parallèle, effets lourds désactivés ou simplifiés dans l'aperçu.
- **Réglage manuel** pour forcer un profil (utile pour les tests) et afficher ce que le profil a choisi.
- Rien ne tourne en arrière-plan tant que l'utilisateur ne s'en sert pas. Mesurer et afficher (mode diagnostic) la mémoire et le processeur utilisés.

### 15.3 Modules et emballage
- Programme de base **petit**. Les gros morceaux sont des **modules à part, installés seulement si voulus** : moteur de sous-titres Whisper et ses modèles, IA locale (Cuti), etc. Dossier de modules au choix (par exemple le SSD).
- Phase de test : **dossier portable sans installation**, copiable sur SSD et partageable avec les amis.
- Emballage complet « tout-en-un » (FFmpeg + Whisper + modèle inclus, fonctionne sans internet) et version allégée (modèles téléchargés au premier lancement) : **seulement bien plus tard**, après la phase de test, avec questions à l'utilisateur.
- Choix de la technologie d'interface (Electron, Tauri ou autre) à faire AUSSI selon ce critère : poids et consommation mémoire.

## 16. Fonctions proposées et acceptées par l'utilisateur (12 déc. 2026) : après le cœur du logiciel, ordre à fixer avec lui

Toutes à construire en respectant la règle n°1 (section 15 : légèreté, adaptation au PC). Précisions à demander par questions à choix multiples le moment venu.
1. **Mode « série de pubs »** : à partir d'une pub montée, générer en un clic les variantes de format (9:16, 1:1, 4:5, et autres de la section 5), avec sous-titres et textes repositionnés automatiquement dans les zones sûres. Évite de refaire chaque version à la main pour les clients.
2. **Modèles de projet personnels** : l'utilisateur enregistre sa structure habituelle (pistes, polices, styles de sous-titres, rythme de coupe, règles de voix off, réglages d'export) et démarre chaque pub dessus. Lié au fichier de règles du point 14.1.
3. **Détection des silences et temps morts** (couper vite les respirations, seuil réglable, aperçu avant d'appliquer) et **calage automatique des coupes sur le rythme de la musique** (détection des temps, marqueurs, coupes magnétiques sur les temps).
4. **Sauvegarde automatique avec historique des versions** (revenir en arrière même après fermeture, sans lourdeur : sauvegardes légères, nombre limité, taille plafonnée).
5. **Mode « relecture client »** : export léger (vidéo basse résolution avec repères de temps) où le client note ses retours à des moments précis ; ces notes peuvent revenir dans Cutbox comme marqueurs sur la timeline. Mode d'envoi du retour du client à discuter avec l'utilisateur.

## 17. Petits outils de montage proposés et acceptés par l'utilisateur (12 déc. 2026)

Tous acceptés. Les outils de coupe simples (1, 2, 5, 6) sont à glisser dans les couches « outils de la timeline » (section 10) car ils coûtent peu ; les outils d'analyse (3, 4, 7) viennent après le cœur et doivent respecter la règle n°1 (section 15, légèreté, désactivés ou simplifiés sur petit PC). Raccourcis par défaut à proposer, tous réassignables.
1. **Couper et fermer le trou** en une touche (ripple delete) : supprime la partie coupée et recolle les clips suivants.
2. **Marquage rapide pendant la lecture** : un raccourci pose un repère aux endroits où l'utilisateur veut couper, puis découpe en une fois sur tous les repères.
3. **Découpage automatique à chaque changement de plan** dans un long rush (détection de scènes, par exemple avec FFmpeg, seuil réglable, aperçu avant d'appliquer).
4. **Cadrage automatique pour le 9:16** : suivi d'un visage ou d'un sujet pour recadrer sans perdre le cadre, en version légère (détection locale, optionnelle).
5. **Aimantation sur la voix off et sur le beat** (en plus de l'aimantation classique de la timeline) : les clips se collent aux débuts de phrases de la voix ou aux temps de la musique.
6. **« Tout aligner »** : recolle les clips d'une piste sans trous, en un clic.
7. **Recherche de clips par contenu visuel** dans les rushs (par exemple « homme qui sourit »), indexation locale et légère, à la demande, jamais en arrière-plan.
8. **Favoris de réglages** : l'utilisateur enregistre ses réglages habituels (par exemple accélération 5x avec sa courbe de vitesse, un style de sous-titre, un effet) et les applique d'un clic. Lié aux modèles de projet (section 16).

## 18. Outils à venir (en attente, pas encore codés)

Section évolutive pour les fonctions discutées avec l'utilisateur mais pas encore implémentées. À déplacer dans une couche numérotée au moment de les faire.

### 18.1 Recherche TikTok (planche d'inspiration)

Décrit par l'utilisateur le 2026-12-18.

Outil qui aide à trouver 3 vidéos TikTok de référence avant de monter une pub, avec aperçu visuel pour juger des détails (couleur de peau, texte incrusté, marques).

**Pipeline attendu :**
1. **Recherche** via Firecrawl + ScrapeCreators (ou Firecrawl seul) : 2 requêtes en parallèle (anglais + français traduits via MyMemory, déjà présent). ~30 vidéos chacune. ~1 crédit Firecrawl par recherche.
2. **Filtrage côté client** : hors pubs, durée min/max, pays, description.
3. **Garder 3 candidats** (configurable).
4. **Extraction de 6 frames par candidat** via navigateur embarqué ou commande Rust FFmpeg sur l'URL TikTok. C'est l'étape **lente et fragile** — prévoir timeout 30 s par vidéo, retry une fois, boutons "Réessayer" et "Passer" si le browser ne répond plus.
5. **Analyse par frame** via Groq Vision (déjà branché) : texte incrusté, teint, marques visibles.
6. **Affichage** : modal avec 3 "planches" (3 × 6 vignettes), lien vers la vidéo, légende, description détaillée.
7. **Import** : clic sur une planche → importe le clip dans Médias Cutbox pour l'inspiration.

**Clés à demander à l'utilisateur :**
- Firecrawl (obligatoire)
- ScrapeCreators (optionnel, améliore les filtres TikTok)

**Où l'intégrer :**
- Nouvelle action "Chercher sur TikTok (inspiration)" accessible depuis l'accueil (Autres outils) et menu Fichier.
- Compteur de crédits Firecrawl affiché en modal.

**À faire aussi, plus tard :**
- Même outil pour Instagram Reels (quand une API équivalente sera disponible).
- Sauvegarder les planches dans la Bibliothèque Cutbox pour les retrouver.
