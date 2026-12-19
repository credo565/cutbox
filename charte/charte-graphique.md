# Cutbox : charte graphique

Document de référence pour Claude Code. Toutes les couleurs et tailles ci-dessous vont dans UN SEUL fichier de thème (variables), jamais écrites en dur dans les composants.

## 1. Identité en bref

- Nom : Cutbox. Signature : « Coupe vite. Livre propre. »
- Esprit : outil de pro, rapide, sobre. Fond neutre, une seule couleur vive pour guider l'œil.
- Icône de l'application : la piste B (timeline et tête de lecture verte), fichier `icones/B-timeline.svg`, choisie par l'utilisateur. Les pistes A et C sont écartées. Le logo « boîte » ci-dessous n'est plus retenu pour l'icône.
- Logo : une boîte (cube) traversée par une lame verte en diagonale (voir `logo.svg`). Version sombre (fond encre, boîte sable, lame verte) par défaut. Pour fond clair, inverser : boîte encre, lame verte.
- Ne ressemble volontairement pas à CapCut : l'accent de marque est un vert émeraude, pas le cyan. Pas d'vert (choix de l'utilisateur).

## 2. Couleurs de marque (fixes, ne changent jamais)

| Nom | Hex | Usage |
|---|---|---|
| Vert Lame (primaire) | #14C38E | bouton principal (Exporter), éléments actifs, tête de lecture, logo |
| Encre | #14161B | fond du logo, texte sur vert, fond sombre profond |
| Sable | #F4F1EC | boîte du logo, fond du mode clair, texte sur fond encre |

Règles : texte sur vert = Encre (contraste 8:1), jamais blanc (insuffisant). Vert en texte sur fond clair = Vert foncé #0B7A56 (5,3:1), pas #14C38E (trop clair sur blanc).

## 3. Thèmes de l'interface

Le mode sombre est le mode par défaut. Un bouton bascule vers le mode clair. Le choix est mémorisé.

### Mode sombre
| Rôle | Hex |
|---|---|
| fond de la fenêtre | #0F1115 |
| panneaux | #171A21 |
| éléments surélevés (cartes, menus) | #1F232C |
| bordures décoratives (séparations) | #2A2F3A |
| bordures de boutons et champs | #6B7384 |
| texte principal | #E8EAEE |
| texte secondaire | #9AA1AE |
| accent actif | #14C38E |

### Mode clair
| Rôle | Hex |
|---|---|
| fond de la fenêtre | #F5F4F1 |
| panneaux | #FFFFFF |
| éléments surélevés | #ECEAE5 |
| bordures décoratives (séparations) | #D9D6CF |
| bordures de boutons et champs | #6B7280 |
| texte principal | #1A1D23 |
| texte secondaire | #4B5260 (contraste 7,9:1) |
| accent actif (texte et icônes) | #0B7A56 |
| accent actif (fonds, boutons) | #14C38E avec texte Encre |

### Couleur d'accent au choix de l'utilisateur (réglage facultatif)
Vert Lame (défaut, #14C38E), Bleu #3E7BFA, Violet #8B5CF6, Rose #F472B6. Seul l'accent change : le logo, lui, reste vert.

## 4. Couleurs fonctionnelles (identiques dans les deux thèmes)

| Rôle | Hex |
|---|---|
| succès | #2FBF71 (proche du vert de marque : toujours accompagné d'une icône) |
| avertissement | #F5B93A |
| erreur | #E5484D |
| information | #4C8DFF |

## 5. Couleurs de la timeline

| Élément | Hex |
|---|---|
| clip vidéo | #3E7BFA |
| clip audio / musique | #19C3D6 |
| texte / sous-titres | #F5B93A |
| effets / transitions / filtres | #B05CF0 |
| image clé | #FFD54A |
| tête de lecture | #14C38E |
| sélection d'un clip | liseré blanc (sombre) ou Encre (clair), 2 px |

## 6. Typographie

- Interface : Inter (libre). Repli : Segoe UI, system-ui.
- Codes temporels, valeurs numériques, raccourcis : JetBrains Mono (libre).
- Tailles : 12 px (secondaire), 13 px (interface), 14 px (champs), 16 px (titres de panneaux), 20 px (titres de fenêtres).
- Graisses : 400 normal, 500 libellés, 600 titres. Pas d'italique dans l'interface.

## 7. Formes, espaces, mouvement

- Grille d'espacement : multiples de 4 px (4, 8, 12, 16, 24).
- Rayons : 6 px (boutons, champs), 10 px (cartes, fenêtres), 4 px (clips de timeline).
- Bordures de 1 px, pas d'ombres lourdes. Un ombrage léger seulement sur les menus et fenêtres flottantes.
- Icônes : tracé simple de 1,5 px, coins arrondis, 20 px par défaut, couleur du texte secondaire, accent au survol et à l'état actif. Pas d'icônes copiées de CapCut.
- Transitions d'interface : 120 à 180 ms, sans effet spectaculaire. Respecter « réduire les animations » du système.

## 8. Boutons

Visibilité : les boutons secondaires (Annuler, etc.) doivent se repérer de loin, surtout en mode clair.

- Principal (Exporter) : fond Vert Lame, texte Encre, rayon 6 px.
- Secondaire (Annuler, Fermer...) : texte principal en graisse 600, taille 14 px, bordure de 1,5 px. En mode clair : fond blanc #FFFFFF, bordure #6B7280 (contraste 4,8:1), texte #1A1D23. En mode sombre : fond élevé #1F232C, bordure #6B7384 (3,7:1), texte #E8EAEE. Ne jamais utiliser un texte gris pâle sur fond gris pour un bouton.
- Discret : sans fond, texte secondaire, fond léger au survol.
- Focus clavier : contour de 2 px couleur accent, toujours visible.

## 9. Accessibilité

- Règle de visibilité de loin : tout contrôle cliquable (bouton, champ, case, menu) a une bordure ou un fond qui contraste à au moins 3:1 avec son voisinage. Les libellés d'action sont en graisse 500 ou 600, jamais en gris clair.

- Contraste minimum 4,5:1 pour le texte, 3:1 pour les éléments graphiques.
- Ne jamais coder une information par la couleur seule (ajouter une icône ou un libellé).
- Tout est utilisable au clavier (cohérent avec les raccourcis personnalisables).

## 10. Mise en œuvre

- Un fichier de thème unique (par exemple `theme.json` ou des variables CSS) avec les jetons : `bg`, `panel`, `raised`, `border`, `text`, `text-muted`, `accent`, `accent-text`, `success`, `warning`, `error`, `info`, `track-video`, `track-audio`, `track-text`, `track-fx`, `keyframe`.
- Les deux thèmes remplissent les mêmes jetons. Aucun composant n'utilise un hex en dur.

## Versions du logo et règles d'usage

Icône retenue : `icones/B-timeline.svg` (timeline + tête de lecture verte). Aperçu : `apercu-logo-regles.png`.

| Fichier (charte/icones/) | Usage |
|---|---|
| icone-sombre.svg | Par défaut : fond sombre, icône de l'application |
| icone-claire.svg | Fond clair : strictement la même icône (tuile noire + tête verte), posée directement sur le fond blanc, sans cadre, avec une petite ombre douce (dy 5, flou 5, noir 28 %) pour la détacher du blanc |
| icone-mono-noir.svg / icone-mono-blanc.svg | Une seule couleur : impression, tampon, filigrane |
| logo-horizontal-sombre.svg / -clair.svg | Icône + mot « Cutbox », fond transparent (mot clair sur fond sombre, mot noir sur fond clair) |

### À faire
- L'icône garde toujours sa tuile noire et sa tête de lecture verte. Sur fond clair, on la pose telle quelle, sans cadre ; le mono sert seulement pour une seule couleur (impression, tampon).
- Laisser une marge libre autour ≥ ¼ de la taille de l'icône.
- Vert émeraude uniquement (#14C38E, aussi en version claire). L'accent réglable de l'app ne change pas le logo.
- Taille minimale 16 px.

### À ne pas faire
- Pas d'orange ni d'autre couleur pour la tête de lecture.
- Ne pas étirer, pivoter, déformer.
- Pas d'ombre, de contour ni d'effet, sauf la petite ombre douce de la version claire (déjà dans le fichier icone-claire.svg), seulement sur fond clair.
- Pas sur fond chargé, photo ou vert.
- Sous 16 px : n'afficher que la tête de lecture verte.
- Texte « Cutbox » : Inter 600 (à convertir en contours avant diffusion externe).

### Logo vertical (icône en haut, « Cutbox » en dessous)
- Fichiers : `icones/logo-vertical-sombre.svg` et `icones/logo-vertical-clair.svg` (fond transparent, ombre douce sur le clair).
- Usage : c'est le logo « de fond » de l'app, à l'emplacement où CapCut affiche son propre logo/nom (écran d'accueil, zone vide du lecteur, à-propos). Le logo horizontal sert pour la barre de titre et les petits espaces.
- Mêmes règles que l'icône (tuile noire, vert émeraude, pas d'orange, pas d'étirement).
