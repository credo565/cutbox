// Nouveaux panneaux haut : Stickers, Légendes, Ajustement, Modèles.
// Chacun est léger, extensible, aligné sur la logique des autres onglets.

import { projet, STYLE_TEXTE_DEFAUT, ajouterClip } from './projet.js';
import { emit } from './events.js';
import { getTeteMs } from './timeline.js';

// ---------- STICKERS ----------
const STICKERS = [
  { cat: 'Émotions', items: ['😀','😂','🥰','😎','🤩','😮','😴','😭','🤯','😤','🤔','🙄'] },
  { cat: 'Mains',   items: ['👍','👎','👏','🙌','🤝','🙏','✌','🤞','👊','🖐','👌','🤌'] },
  { cat: 'Signes',  items: ['❤','🔥','⭐','💯','✨','⚡','💥','🎯','🏆','💎','🎉','🎁'] },
  { cat: 'Flèches', items: ['⬅','⬆','➡','⬇','↖','↗','↘','↙','🔃','🔄','↩','↪'] },
];

function poserStickerSurTimeline(emoji) {
  let piste = projet.pistes.find((p) => p.type === 'texte');
  if (!piste) {
    piste = { id: 't1', type: 'texte', nom: 'Sous-titres', verrou: false, muet: false, cache: false, clips: [] };
    projet.pistes.push(piste);
  }
  const clip = ajouterClip(piste.id, {
    debut_ms: Math.max(0, getTeteMs()),
    duree_ms: 2000,
    texte: emoji,
    style: { ...STYLE_TEXTE_DEFAUT, taille: 120, gras: false, fond: 'rgba(0,0,0,0)', align: 'center', position: 'centre' },
  });
  emit('clip:selection', { clip, piste });
}

export function monterStickers(container) {
  container.innerHTML = `
    <div class="bib-etat">Clique un sticker pour l'ajouter à la timeline.</div>
  `;
  for (const bloc of STICKERS) {
    const titre = document.createElement('div');
    titre.className = 'txt-section-titre';
    titre.textContent = bloc.cat;
    container.appendChild(titre);
    const g = document.createElement('div');
    g.className = 'stickers-grille';
    for (const e of bloc.items) {
      const b = document.createElement('button');
      b.className = 'sticker-btn';
      b.textContent = e;
      b.addEventListener('click', () => poserStickerSurTimeline(e));
      g.appendChild(b);
    }
    container.appendChild(g);
  }
}

// ---------- LÉGENDES ----------
export function monterLegendes(container) {
  container.innerHTML = `
    <div class="bib-etat" style="padding:16px;">
      <h3 style="margin:0 0 12px;color:var(--text)">Légendes et sous-titres</h3>
      <p>Génère les sous-titres automatiquement depuis l'audio d'un clip vidéo, ou importe un fichier SRT.</p>
      <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
        <button class="btn btn-primary" data-leg="auto">🎙 Générer automatiquement</button>
        <button class="btn btn-ghost" data-leg="import">📥 Importer un SRT</button>
        <button class="btn btn-ghost" data-leg="export">📤 Exporter en SRT</button>
        <button class="btn btn-ghost" data-leg="manuel">T Ajouter manuellement</button>
      </div>
    </div>
    <div class="txt-section-titre">Styles de sous-titres rapides</div>
    <div class="legendes-grille">
      ${['TikTok','Classique','Jaune impact','Néon','Karaoké','Ciné','Journalier','Sport'].map((s)=>`
        <button class="legende-carte" data-style="${s}">
          <div class="legende-apercu legende-${s.toLowerCase().replace(/\\s/g,'-')}">
            <span>Sous-titre</span>
          </div>
          <div class="preset-nom">${s}</div>
        </button>`).join('')}
    </div>
  `;
  container.querySelector('[data-leg="auto"]').addEventListener('click', async () => {
    const { getSelection } = await import('./timeline.js');
    const sel = getSelection();
    if (!sel || sel.piste.type !== 'video') { alert('Sélectionne un clip vidéo.'); return; }
    const { transcrireSelection } = await import('./transcrire.js');
    try { const { source, n } = await transcrireSelection(sel.clip); alert(`${n} sous-titres via ${source}.`); }
    catch (e) { alert(`Échec : ${e.message || e}`); }
  });
  container.querySelector('[data-leg="import"]').addEventListener('click', async () => {
    const { executer } = await import('./actions.js');
    executer('importer-srt');
  });
  container.querySelector('[data-leg="export"]').addEventListener('click', async () => {
    const { executer } = await import('./actions.js');
    executer('exporter-srt');
  });
  container.querySelector('[data-leg="manuel"]').addEventListener('click', async () => {
    const { executer } = await import('./actions.js');
    executer('ajouter-texte');
  });
}

// ---------- AJUSTEMENT (palettes rapides) ----------
export const PALETTES = [
  { id: 'aucun',     nom: 'Aucun' },
  { id: 'cinema',    nom: 'Cinéma',    luminosite: -0.05, contraste: 0.15, saturation: -0.1, temperature: -0.05 },
  { id: 'chaud',     nom: 'Chaud',     luminosite: 0.05, contraste: 0.1, saturation: 0.15, temperature: 0.2 },
  { id: 'froid',     nom: 'Froid',     luminosite: 0, contraste: 0.1, saturation: 0.1, temperature: -0.25 },
  { id: 'vintage',   nom: 'Vintage',   luminosite: 0.05, contraste: -0.1, saturation: -0.3, temperature: 0.15 },
  { id: 'nb',        nom: 'Noir & blanc', luminosite: 0, contraste: 0.2, saturation: -1, temperature: 0 },
  { id: 'eclat',     nom: 'Éclat',     luminosite: 0.1, contraste: 0.2, saturation: 0.3, temperature: 0 },
  { id: 'doux',      nom: 'Doux',      luminosite: 0.08, contraste: -0.1, saturation: -0.05, temperature: 0.05 },
];

export function monterAjustementPanneau(container) {
  container.innerHTML = `
    <div class="bib-etat">Clique une palette pour l'appliquer au clip sélectionné.</div>
    <div class="txt-section-titre">Palettes rapides</div>
    <div class="preset-grille" id="palettes-grille"></div>
    <p class="aide" style="padding:8px;">Pour un contrôle fin (luminosité, contraste, saturation, température, teinte) : panneau de droite → onglet Ajustement.</p>
  `;
  const g = container.querySelector('#palettes-grille');
  for (const p of PALETTES) {
    const c = document.createElement('button');
    c.className = 'preset-carte';
    c.innerHTML = `<div class="preset-apercu pal-${p.id}">Aa</div><div class="preset-nom">${p.nom}</div>`;
    c.addEventListener('click', async () => {
      const { getSelection } = await import('./timeline.js');
      const sel = getSelection();
      if (!sel || sel.piste.type !== 'video') { alert('Sélectionne un clip vidéo.'); return; }
      sel.clip.ajustement = {
        luminosite: p.luminosite || 0,
        contraste: p.contraste || 0,
        saturation: p.saturation || 0,
        temperature: p.temperature || 0,
        teinte: p.teinte || 0,
      };
      emit('clip:selection', sel);
    });
    g.appendChild(c);
  }
}

// ---------- MODÈLES DE PROJET ----------
export const MODELES_PROJET = [
  { id: 'pub-9-16', nom: 'Pub TikTok (9:16)', ratio: '9:16', duree: '15-30s', desc: 'Format vertical court' },
  { id: 'reel-9-16', nom: 'Reel Instagram', ratio: '9:16', duree: '30-60s' },
  { id: 'youtube-16-9', nom: 'YouTube (16:9)', ratio: '16:9', duree: '2-10min' },
  { id: 'short-9-16', nom: 'YouTube Shorts', ratio: '9:16', duree: '60s max' },
  { id: 'carre-1-1', nom: 'Post Instagram carré', ratio: '1:1', duree: '30-60s' },
  { id: 'cine-235', nom: 'Cinéma 2.35:1', ratio: '2.35:1', duree: 'libre' },
];

export function monterModeles(container) {
  container.innerHTML = `
    <div class="bib-etat">Choisis un format de projet. Le ratio et la résolution s'adaptent.</div>
    <div class="modeles-grille"></div>
  `;
  const g = container.querySelector('.modeles-grille');
  for (const m of MODELES_PROJET) {
    const c = document.createElement('button');
    c.className = 'modele-carte';
    c.innerHTML = `
      <div class="modele-apercu modele-${m.ratio.replace(/[:.]/g,'-')}"></div>
      <div class="modele-info">
        <div class="modele-nom">${m.nom}</div>
        <div class="modele-sous">${m.ratio} · ${m.duree}</div>
      </div>
    `;
    c.addEventListener('click', async () => {
      const { appliquerRatio } = await import('./ratio.js');
      appliquerRatio(m.ratio);
    });
    g.appendChild(c);
  }
}
