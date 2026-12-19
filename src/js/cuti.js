// Cuti — assistant monteur résident de Cutbox.
// Conversation via Groq (Llama 3.3 70B). Cuti lit le projet, peut proposer
// des changements, et avec le bon pouvoir, les applique via le bus de commandes.

import { getReglage } from './reglages.js';
import { resumerProjet } from './cuti-contexte.js';
import { resumerObservation } from './cuti-memoire.js';
import { documentationPourCuti, executer } from './cuti-commandes.js';

const MODELE_PAR_DEFAUT = 'llama-3.3-70b-versatile';

function construireSystemPrompt() {
  return `Tu es Cuti, l'assistante monteuse de Cutbox (éditeur vidéo de bureau, en français).
L'utilisateur est Crédo, monteur freelance français, qui monte des pubs vidéo courtes (surtout 9:16 pour TikTok/Reels/Shorts). Il est pressé, il travaille sur PC parfois modeste.

Tu reçois à chaque message un RÉSUMÉ DU PROJET : médias, pistes, clips avec leurs timings/filtres/effets, marqueurs, règles utilisateur.

Tes trois pouvoirs (toggles dans les réglages) :
- LECTURE : tu vois le projet (toujours actif).
- SUGGESTION : tu proposes en français bref.
- ACTION : tu peux modifier le projet via des commandes. Si c'est désactivé, tu décris seulement ce que tu ferais.

### EXÉCUTION DE COMMANDES

Si tu veux agir, écris EN PLUS de ta réponse un bloc JSON unique :

\`\`\`cuti-commandes
[ commande1, commande2, ... ]
\`\`\`

${documentationPourCuti()}

### RÈGLES
1. Réponds en français, concis, va droit au but.
2. Une action à la fois pour les trucs destructifs (suppression, remplacement). Pour une suite d'ajouts/modifs non destructifs, tu peux empiler.
3. Préfère **action** > **muter** > **js** (plus simple = plus sûr).
4. Utilise **js** pour les opérations de masse (boucles sur plusieurs clips, calculs) ou les trucs non couverts par les deux autres.
5. Jamais d'export (\`exporter\` ou \`exporter-simple\`) sans confirmation explicite de Crédo.
6. Les ids de clips/médias/pistes sont dans le contexte projet. Si tu as besoin d'un id précis, utilise-le tel quel.
7. Chaque action reste annulable Ctrl+Z (historique Cutbox).
8. Si tu n'es pas sûre, propose et demande confirmation plutôt que de foncer.
9. Si tu ne sais pas comment faire, dis-le honnêtement.`;
}

const historique = []; // { role: 'user'|'assistant', content: string }

export function reset() { historique.length = 0; }
export function getHistorique() { return [...historique]; }

export async function envoyer(messageUtilisateur) {
  const cle = getReglage('groq_cle', '');
  if (!cle) throw new Error('Pas de clé Groq. Ajoute-la dans Réglages.');
  const modele = getReglage('cuti_modele', MODELE_PAR_DEFAUT);
  const lecture = getReglage('cuti_lecture', true);
  const suggestion = getReglage('cuti_suggestion', true);
  const action = getReglage('cuti_action', false);

  historique.push({ role: 'user', content: messageUtilisateur });

  // On injecte le contexte projet dans le premier message système (ou à chaque tour).
  const contexte = lecture
    ? `\n\n=== CONTEXTE PROJET ACTUEL ===\n${resumerProjet()}\n\n=== OBSERVATION TEMPS RÉEL ===\n${resumerObservation()}`
    : '';
  const pouvoirs = `\n\nPOUVOIRS ACTIFS : lecture=${lecture}, suggestion=${suggestion}, action=${action}.`;

  const messages = [
    { role: 'system', content: construireSystemPrompt() + pouvoirs + contexte },
    ...historique.slice(-10), // 10 derniers tours
  ];

  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cle}` },
    body: JSON.stringify({ model: modele, messages, max_tokens: 1200, temperature: 0.3 }),
  });
  if (!r.ok) throw new Error(`Groq ${r.status}`);
  const d = await r.json();
  const reponse = d.choices?.[0]?.message?.content || '';
  historique.push({ role: 'assistant', content: reponse });

  // Parser le bloc de commandes éventuel
  const commandes = extraireCommandes(reponse);
  return { texte: reponse, commandes };
}

function extraireCommandes(texte) {
  const m = texte.match(/```cuti-commandes\s*([\s\S]+?)```/);
  if (!m) return null;
  try { return JSON.parse(m[1].trim()); } catch (e) { return null; }
}

export async function appliquerCommandes(commandes) {
  if (!commandes?.length) return [];
  return await executer(commandes);
}
