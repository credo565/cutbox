# Format du fichier projet Cutbox (`.cutbox`)

Format ouvert JSON, lisible et modifiable par un programme ou une IA (voir CLAUDE.md section 13).
Objectif : un projet généré par un script peut s'ouvrir tel quel dans Cutbox, avec chaque piste et chaque clip séparés.

## Structure

```json
{
  "cutbox": "0.1",
  "projet": {
    "nom": "Ma pub",
    "cree": "2026-12-12T20:00:00Z",
    "modifie": "2026-12-12T20:30:00Z",
    "duree_ms": 0,
    "ratio": "9:16",
    "resolution": { "l": 1080, "h": 1920 },
    "fps": 30
  },
  "medias": [
    {
      "id": "m1",
      "chemin": "exemples/rush-01.mp4",
      "type": "video",
      "duree_ms": 12400,
      "largeur": 1920,
      "hauteur": 1080,
      "fps": 30
    }
  ],
  "pistes": [
    {
      "id": "v1",
      "type": "video",
      "nom": "Vidéo 1",
      "verrou": false,
      "muet": false,
      "cache": false,
      "clips": [
        {
          "id": "c1",
          "media": "m1",
          "debut_ms": 0,
          "duree_ms": 3200,
          "offset_ms": 0,
          "vitesse": 1.0,
          "sens_inverse": false,
          "volume": 1.0,
          "transform": { "x": 0, "y": 0, "echelle": 1.0, "rotation": 0 },
          "cadrage": { "mode": "contain" },
          "effets": [],
          "images_cles": []
        }
      ]
    },
    {
      "id": "a1",
      "type": "audio",
      "nom": "Audio 1",
      "verrou": false,
      "muet": false,
      "clips": []
    }
  ],
  "regles_utilisateur": {
    "rythme": null,
    "respirations_ms": null,
    "notes": null
  }
}
```

## Règles

- Champs manquants : Cutbox applique les valeurs par défaut (vitesse 1.0, volume 1.0, transform neutre).
- Durées en millisecondes (entiers).
- Chemins de médias : relatifs au dossier du projet si possible, sinon absolus.
- Ratio supportés : `9:16`, `16:9`, `1:1`, `4:3`, `4:5`, `3:4`, `2.39:1`.
- Un clip référence un média par son `id`. Supprimer un média qui a encore des clips : refusé par Cutbox.
- `regles_utilisateur` : règles de montage personnelles du monteur (rythme, pauses), pour Cuti et les livraisons IA (CLAUDE.md section 14.1).

## Compatibilité

- Numéro `cutbox` suit un versionnage simple (0.1, 0.2…). Un fichier plus récent ouvert par un Cutbox plus ancien : avertissement et champs inconnus conservés tels quels à la ré-écriture.
