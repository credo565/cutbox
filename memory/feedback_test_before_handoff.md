---
name: feedback-tester-avant-de-rendre
description: Toujours tester soi-même dans le navigateur avant de rendre un geste UI à Crédo.
metadata:
  type: feedback
---

Règle : pour tout geste d'interface dans Cutbox (glisser, clic, coupe, sélection, raccourci), ouvrir le dev server dans le navigateur intégré et le tester moi-même avec `javascript_tool` AVANT de dire à Crédo que c'est prêt.

**Pourquoi :** Crédo est monteur, pas développeur. Il perd son temps à chaque aller-retour à me corriger. Il l'a dit explicitement (12 déc. 2026) : « il faut que tu trouves une méthode pour être sûr de ce que tu fais ».

**Comment appliquer :**
- Garder `window.__cutbox` dispo (seedTest, projet, ajouterMedia, ajouterClip, diviserAuPlayhead, setTeteMs, etc.).
- Vite dev tourne sur http://localhost:1420 : `preview_start` avec cette URL, puis `javascript_tool` pour dispatcher des PointerEvent et lire l'état.
- Attention : `setPointerCapture` jette sur des événements synthétiques → toujours entourer de `try/catch`.
- Vérifier : état (projet.pistes), DOM (left/width), inspecteur (zone.dataset.clipId).
