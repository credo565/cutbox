// Google Fonts dans l'éditeur de texte. L'API Google Fonts n'a pas besoin de
// clé pour télécharger une police. On propose une liste des polices populaires
// qui se chargent à la demande, utilisables dans n'importe quel clip texte.

const POPULAIRES = [
  'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins',
  'Playfair Display', 'Oswald', 'Raleway', 'Nunito', 'Ubuntu',
  'Bebas Neue', 'Anton', 'Permanent Marker', 'Press Start 2P',
  'Pacifico', 'Caveat', 'Dancing Script', 'Satisfy', 'Lobster',
  'Bungee', 'Monoton', 'Righteous', 'Russo One', 'Alfa Slab One',
  'Fredoka One', 'Luckiest Guy', 'Shrikhand', 'Rubik', 'Space Grotesk',
];

const policesChargees = new Set();

export function chargerPolice(nom) {
  if (policesChargees.has(nom)) return;
  const nomUrl = nom.replace(/\s+/g, '+');
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${nomUrl}:wght@400;700&display=swap`;
  document.head.appendChild(link);
  policesChargees.add(nom);
}

export function getListePolices() {
  return [
    'Inter, system-ui, sans-serif',          // système (défaut)
    'Georgia, serif',
    'Impact, sans-serif',
    'Courier New, monospace',
    ...POPULAIRES,
  ];
}

export function labelPolice(valeur) {
  if (valeur.includes(',')) return valeur.split(',')[0].trim();
  return valeur;
}

// Précharge les 10 premières populaires pour que le dropdown les montre
// déjà en aperçu.
export function preloadPopulaires() {
  for (const p of POPULAIRES.slice(0, 10)) chargerPolice(p);
}
