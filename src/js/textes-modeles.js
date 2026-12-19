// Modèles (presets) de texte à glisser sur la timeline, comme l'onglet
// "Texte" de CapCut. Chaque modèle définit le texte par défaut et le style.

export const MODELES_TEXTE = [
  { id: 'titre-centre',       nom: 'Titre',           categorie: 'Titres',
    texte: 'Mon titre',
    style: { police: 'Inter, system-ui, sans-serif', taille: 72, gras: true, italique: false,
             couleur: '#FFFFFF', fond: 'rgba(0,0,0,0)', align: 'center', position: 'centre', marge: 4 } },
  { id: 'titre-bande',        nom: 'Titre barré',     categorie: 'Titres',
    texte: 'BIG TITLE',
    style: { police: 'Inter, system-ui, sans-serif', taille: 80, gras: true, italique: false,
             couleur: '#FFFFFF', fond: 'rgba(0,0,0,0.9)', align: 'center', position: 'centre', marge: 6 } },
  { id: 'titre-jaune',        nom: 'Titre impact',    categorie: 'Titres',
    texte: 'IMPACT',
    style: { police: 'Impact, system-ui, sans-serif', taille: 96, gras: true, italique: false,
             couleur: '#FFD700', fond: 'rgba(0,0,0,0)', align: 'center', position: 'centre', marge: 4 } },

  { id: 'sous-titre-tiktok',  nom: 'TikTok',          categorie: 'Sous-titres',
    texte: 'Mon sous-titre',
    style: { police: 'Inter, system-ui, sans-serif', taille: 54, gras: true, italique: false,
             couleur: '#FFFFFF', fond: 'rgba(0,0,0,0.75)', align: 'center', position: 'bas', marge: 10 } },
  { id: 'sous-titre-blanc',   nom: 'Standard',        categorie: 'Sous-titres',
    texte: 'Sous-titre',
    style: { police: 'Inter, system-ui, sans-serif', taille: 48, gras: true, italique: false,
             couleur: '#FFFFFF', fond: 'rgba(0,0,0,0.55)', align: 'center', position: 'bas', marge: 8 } },
  { id: 'sous-titre-jaune',   nom: 'Jaune',           categorie: 'Sous-titres',
    texte: 'Sous-titre',
    style: { police: 'Inter, system-ui, sans-serif', taille: 52, gras: true, italique: false,
             couleur: '#FFEB3B', fond: 'rgba(0,0,0,0.6)', align: 'center', position: 'bas', marge: 10 } },

  { id: 'lower-third',        nom: 'Nom & rôle',      categorie: 'Lower-thirds',
    texte: 'Prénom Nom\nRôle',
    style: { police: 'Inter, system-ui, sans-serif', taille: 38, gras: true, italique: false,
             couleur: '#FFFFFF', fond: 'rgba(20,195,142,0.9)', align: 'left', position: 'bas', marge: 12 } },
  { id: 'lower-third-noir',   nom: 'Lower noir',      categorie: 'Lower-thirds',
    texte: 'Intervenant\nFonction',
    style: { police: 'Inter, system-ui, sans-serif', taille: 36, gras: true, italique: false,
             couleur: '#FFFFFF', fond: 'rgba(0,0,0,0.85)', align: 'left', position: 'bas', marge: 10 } },

  { id: 'intro-gros',         nom: 'Intro XL',        categorie: 'Intro / Outro',
    texte: 'ÇA COMMENCE\nMAINTENANT',
    style: { police: 'Impact, system-ui, sans-serif', taille: 100, gras: true, italique: false,
             couleur: '#FFFFFF', fond: 'rgba(0,0,0,0)', align: 'center', position: 'centre', marge: 4 } },
  { id: 'outro',              nom: 'Outro',           categorie: 'Intro / Outro',
    texte: 'Merci et à bientôt',
    style: { police: 'Inter, system-ui, sans-serif', taille: 56, gras: true, italique: true,
             couleur: '#FFFFFF', fond: 'rgba(0,0,0,0)', align: 'center', position: 'centre', marge: 4 } },

  { id: 'citation',           nom: 'Citation',        categorie: 'Social',
    texte: '« Une courte citation. »',
    style: { police: 'Georgia, serif', taille: 44, gras: false, italique: true,
             couleur: '#FFFFFF', fond: 'rgba(0,0,0,0)', align: 'center', position: 'centre', marge: 6 } },
  { id: 'hashtag',            nom: 'Hashtag',         categorie: 'Social',
    texte: '#mon_hashtag',
    style: { police: 'Inter, system-ui, sans-serif', taille: 60, gras: true, italique: false,
             couleur: '#14C38E', fond: 'rgba(0,0,0,0.7)', align: 'center', position: 'haut', marge: 8 } },
  { id: 'cta',                nom: 'Appel action',    categorie: 'Social',
    texte: 'ABONNE-TOI ↓',
    style: { police: 'Impact, system-ui, sans-serif', taille: 64, gras: true, italique: false,
             couleur: '#FFFFFF', fond: 'rgba(255,50,50,0.9)', align: 'center', position: 'bas', marge: 8 } },
];

export function trouverModele(id) {
  return MODELES_TEXTE.find((m) => m.id === id);
}

export const CATEGORIES_MODELES = ['Titres', 'Sous-titres', 'Lower-thirds', 'Intro / Outro', 'Social'];
