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

export async function envoyer(messageUtilisateur, { image = null } = {}) {
  const cle = getReglage('groq_cle', '');
  const preferLocal = getReglage('cuti_prefere_local', false);
  const modele = getReglage('cuti_modele', MODELE_PAR_DEFAUT);
  const lecture = getReglage('cuti_lecture', true);
  const suggestion = getReglage('cuti_suggestion', true);
  const action = getReglage('cuti_action', false);

  historique.push({ role: 'user', content: messageUtilisateur });

  const contexte = lecture
    ? `\n\n=== CONTEXTE PROJET ACTUEL ===\n${resumerProjet()}\n\n=== OBSERVATION TEMPS RÉEL ===\n${resumerObservation()}`
    : '';
  const pouvoirs = `\n\nPOUVOIRS ACTIFS : lecture=${lecture}, suggestion=${suggestion}, action=${action}.`;

  // Si une image est jointe, on transforme le dernier user en content multimodal
  const messagesHist = historique.slice(-10);
  if (image && messagesHist.length) {
    const dernier = messagesHist[messagesHist.length - 1];
    messagesHist[messagesHist.length - 1] = {
      role: 'user',
      content: [
        { type: 'text', text: dernier.content },
        { type: 'image_url', image_url: { url: image } },
      ],
    };
  }

  const messages = [
    { role: 'system', content: construireSystemPrompt() + pouvoirs + contexte },
    ...messagesHist,
  ];

  // Choix du moteur : préférence utilisateur OU repli automatique si pas de clé Groq.
  // Si une image est jointe, on route vers le local vision (Qwen 2.5 VL) en priorité :
  // les modèles Groq par défaut (Llama 3.3 70B) sont texte seul.
  const local = await import('./cuti-local.js');
  const localPret = await local.estPrete().catch(() => false);
  let localVoit = false;
  if (localPret) {
    try {
      const st = await local.statut();
      localVoit = !!(st.nom_modele || '').toLowerCase().includes('vl');
    } catch {}
  }

  let reponse = '';
  const utiliserLocal = (image && localPret && localVoit)
    || (preferLocal && localPret)
    || (!cle && localPret);

  if (image && !utiliserLocal) {
    throw new Error("Image jointe mais Cuti locale vision n'est pas prête. Prépare-la dans Réglages (modèle Qwen 2.5 VL).");
  }

  if (utiliserLocal) {
    try {
      reponse = await local.appeler(messages, { max_tokens: 1200, temperature: 0.3 });
    } catch (e) {
      if (!cle) throw new Error(`Cuti locale a échoué (${e.message}) et pas de clé Groq.`);
      // Bascule silencieuse vers Groq
      reponse = await appelerGroq(cle, modele, messages);
    }
  } else if (cle) {
    try {
      reponse = await appelerGroq(cle, modele, messages);
    } catch (e) {
      if (localPret) reponse = await local.appeler(messages, { max_tokens: 1200, temperature: 0.3 });
      else throw e;
    }
  } else {
    throw new Error('Cuti ne peut pas répondre : pas de clé Groq et Cuti locale pas prête. Ouvre les Réglages pour préparer Cuti locale (téléchargement unique).');
  }

  historique.push({ role: 'assistant', content: reponse });

  // Parser le bloc de commandes éventuel
  const commandes = extraireCommandes(reponse);
  return { texte: reponse, commandes };
}

async function appelerGroq(cle, modele, messages) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cle}` },
    body: JSON.stringify({ model: modele, messages, max_tokens: 1200, temperature: 0.3 }),
  });
  if (!r.ok) throw new Error(`Groq ${r.status}`);
  const d = await r.json();
  return d.choices?.[0]?.message?.content || '';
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
