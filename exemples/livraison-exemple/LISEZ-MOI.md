# Livraison IA pour Cutbox — exemple

Voici comment une IA externe (Claude en ligne, par exemple) doit livrer un montage à Cutbox pour que Crédo puisse l'ouvrir et le retoucher à la main.

## Structure du dossier

```
mon-montage/
├── livraison.json    ← le plan de montage
└── medias/
    ├── rush1.mp4
    ├── rush2.mp4
    ├── voix.mp3
    └── musique.mp3
```

## Ouvrir une livraison dans Cutbox

1. Accueil → **Créer avec l'IA** → *Importer une livraison IA*
2. Choisir le dossier.
3. Cutbox pose chaque média sur sa piste, applique les filtres, les volumes, les sous-titres.
4. Crédo relit, retouche, exporte.

## Règles du format `cutbox-livraison-v1`

- **Jamais d'aplatissement.** Chaque coupe, chaque voix off, chaque sous-titre est un élément séparé sur sa piste.
- **IDs locaux** : les médias ont des IDs (`m1`, `m2`...) utilisés par les clips pour référencer le fichier. Cutbox remappe en interne.
- **Temps en millisecondes** : `debut_ms` (position sur la timeline), `in_ms`/`out_ms` (zone utile dans le média source), `duree_ms` (durée pour texte/audio sans trim).
- **Règles utilisateur** : le champ `regles_utilisateur` embarque les préférences de Crédo (rythme, pauses, cadrage). Cuti les lit à chaque session.

## Champs par type de piste

### Vidéo
```json
{
  "media": "m1",
  "debut_ms": 0, "in_ms": 500, "out_ms": 2800,
  "vitesse": 1.0, "filtre": "chaud", "effets": ["flou"],
  "transform": { "x": 0, "y": 0, "echelle": 1, "rotation": 0 },
  "cadrage": { "mode": "cover" },
  "transition_sortie": { "type": "fondu", "duree_ms": 300 }
}
```

### Audio
```json
{ "media": "m4", "debut_ms": 200, "duree_ms": 7500, "volume": 1.2 }
```

### Texte (sous-titres)
```json
{
  "debut_ms": 300, "duree_ms": 1800, "texte": "Chaque matin.",
  "style": { "police": "Inter", "taille": 64, "couleur": "#FFFFFF" }
}
```

## Instructions pour l'IA qui livre

- Fournis la matière (voix générée, plans récupérés, musique), jamais un rendu vidéo final.
- Chaque coupe = un clip séparé. Si tu veux montrer 3 plans successifs, écris 3 clips.
- Respecte le `regles_utilisateur` que Crédo donne en brief.
- Si tu ne sais pas (durée exacte d'un média), laisse `out_ms` absent, Cutbox prend la durée complète.

Voir le fichier `livraison.json` à côté pour un exemple complet.
