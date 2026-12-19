# Cutbox — Version 1.0 alpha (test)

**Éditeur vidéo de bureau, inspiré de CapCut.** Portable, gratuit, français. Fait pour monter vite des pubs verticales (9:16) avec sous-titres, voix off, musiques et effets libres de droits.

Cette version est une **alpha de test**. Dis-moi ce qui marche, ce qui plante, ce qui te manque.

---

## 1. Installation (30 secondes)

1. **Dézippe** `Cutbox-V1-win.zip` où tu veux (SSD externe, Bureau, dossier Téléchargements — peu importe, c'est portable).
2. **Double-clic sur `Cutbox.exe`.** Windows va peut-être afficher « Windows a protégé votre ordinateur » → clique **Informations complémentaires** → **Exécuter quand même** (l'app n'est pas signée pour le moment).
3. Au 1er lancement, une **visite guidée** se lance et te montre chaque zone de l'interface.

**Pas de compte, pas d'inscription, pas d'installation système.** Rien n'est écrit en dehors du dossier `Cutbox-V1-win/`. Pour désinstaller : supprime le dossier.

---

## 2. Ce que tu peux faire **sans rien configurer**

- Importer tes rushs (glisser-déposer).
- Monter sur plusieurs pistes (vidéo + audio + sous-titres), même fonctionnement que CapCut.
- Couper, diviser, ripple, aimant, vitesse, courbes, images clés, image figée, sens inverse.
- Textes et sous-titres manuels, filtres, effets, transitions.
- Détection de scènes (découper un rush aux changements de plan).
- Détection et coupe automatique des silences (voix off).
- Suivi de visage pour cadrage 9:16 automatique.
- Série de pubs (9:16, 1:1, 4:5, 16:9 à partir d'un seul montage).
- Export MP4 au ratio de ton projet.
- Export relecture client : MP4 basse-def + page HTML autonome où le client note aux instants précis.

## 3. Ce qui demande une clé (gratuite) ou un fichier à ajouter

Tout ça se colle dans **Aide → 4 (Réglages)** :

| Fonction | Ce qu'il faut | Où le prendre |
|---|---|---|
| **Cuti en ligne** (assistante IA, rapide) | Clé Groq | [console.groq.com](https://console.groq.com) → Create API Key (gratuit, quotas quotidiens) |
| **Transcription / sous-titres auto** | Groq (ci-dessus) **ou** Whisper local (voir §4) | — |
| **Google Drive** (importer rushs clients) | Client ID Google OAuth | [console.cloud.google.com](https://console.cloud.google.com) → Credentials → OAuth type « Application de bureau » → ajoute `http://127.0.0.1:8752/` dans redirect URIs |
| **TikTok inspiration** (3 TikToks de référence) | Clé Firecrawl | [firecrawl.dev](https://firecrawl.dev) (500 crédits gratuits) |

## 4. Pour que **Cuti marche hors ligne avec vision** (optionnel)

1. Télécharge `llama.cpp` pour Windows : [github.com/ggml-org/llama.cpp/releases](https://github.com/ggml-org/llama.cpp/releases) (zip « llama-bin-win-cpu » ~15 Mo).
2. Dézippe et copie `llama-server.exe` dans le sous-dossier `bin/` à côté de `Cutbox.exe`.
3. Relance Cutbox → une boîte te propose de télécharger automatiquement le modèle de vision (**~2,5 Go, une seule fois**). Clique Oui.
4. Au bout de quelques minutes (selon ta connexion), un bandeau vert : **« Cuti locale prête »**. Elle marche maintenant offline, et voit les images.

## 5. Pour la **transcription locale offline** (Whisper, optionnel)

1. Télécharge `whisper.cpp` pour Windows : [github.com/ggerganov/whisper.cpp/releases](https://github.com/ggerganov/whisper.cpp/releases)
2. Copie `whisper.exe` dans `bin/`.
3. Télécharge un modèle (ex. `ggml-base.bin`, ~140 Mo) depuis le même dépôt.
4. Renomme-le en `whisper-model.bin` et copie-le dans `bin/`.

---

## 6. Structure du dossier (ne pas déplacer les sous-dossiers)

```
Cutbox-V1-win/
├── Cutbox.exe              ← lance l'app
├── bin/                    ← FFmpeg + outils externes
│   ├── ffmpeg.exe
│   ├── avcodec-*.dll, avformat-*.dll, ... (FFmpeg)
│   ├── (whisper.exe)       ← optionnel
│   ├── (whisper-model.bin) ← optionnel
│   └── (llama-server.exe)  ← optionnel pour Cuti offline
├── modeles-ia/             ← modèles .gguf téléchargés (créé à la demande)
├── cache/                  ← aperçus, proxys, fichiers Drive
├── projets/                ← tes projets Cutbox (.cutbox.json)
├── charte/                 ← icônes, charte graphique
└── LISEZ-MOI.md            ← ce fichier
```

---

## 7. Raccourcis clavier (comme CapCut, modifiables dans Réglages)

| Action | Touche |
|---|---|
| Play / Pause | Espace |
| Navigation image par image | ← / → |
| Diviser au playhead | Ctrl+B |
| Lame (toggle) | B |
| Supprimer avec ripple | Suppr |
| Aimant (toggle) | N |
| Marquer un point à la volée | J |
| Annuler / Rétablir | Ctrl+Z / Ctrl+Shift+Z |
| Enregistrer | Ctrl+S |
| Zoom timeline | Molette |
| Plein écran lecteur | ⛶ en bas à droite |

**Toute la liste : Aide → 2.**

---

## 8. Ça plante, c'est lent, il manque un truc ?

Signale-moi ce que tu vois. Pour que je puisse corriger vite, décris :

1. **Ton PC** : Windows 10 ou 11, mémoire vive (RAM), SSD ou HDD.
2. **Ce que tu voulais faire** : « j'ai cliqué sur X dans Y ».
3. **Ce qui s'est passé** : plante / rien ne se passe / message d'erreur (recopie le texte ou prends une capture).
4. **Capture d'écran** si possible (touche Impr. écran, puis colle dans un message).

Envoie à : [email ou canal à préciser par Crédo].

**Merci de tester. Tu m'aides à faire quelque chose de solide pour les monteurs.** — Crédo
