// Traduction des sous-titres via MyMemory (API gratuite sans clé, 5000
// mots / jour). Suffisant pour une pub vidéo. Pas de données personnelles
// envoyées hors du texte des sous-titres.

import { projet } from './projet.js';
import { emit } from './events.js';

const LANGUES = {
  fr: 'Français', en: 'Anglais', es: 'Espagnol', de: 'Allemand',
  it: 'Italien', pt: 'Portugais', nl: 'Néerlandais', sw: 'Swahili',
  ar: 'Arabe', zh: 'Chinois', ja: 'Japonais', ko: 'Coréen',
  ru: 'Russe', tr: 'Turc', hi: 'Hindi',
};

async function traduire(texte, sourceLangue, cibleLangue) {
  if (!texte?.trim()) return texte;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texte)}&langpair=${sourceLangue}|${cibleLangue}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`MyMemory ${r.status}`);
  const d = await r.json();
  return d.responseData?.translatedText || texte;
}

export async function traduirePisteTextes(langueSource = 'fr', langueCible = 'en') {
  const piste = projet.pistes.find((p) => p.type === 'texte');
  if (!piste) return 0;
  const clips = piste.clips.filter((c) => c.texte?.trim());
  let n = 0;
  for (const c of clips) {
    try {
      c.texte = await traduire(c.texte, langueSource, langueCible);
      n++;
    } catch (e) { console.warn('[traduction]', e); }
    await new Promise((r) => setTimeout(r, 120)); // petite pause pour ne pas rafaler
  }
  emit('timeline:change', projet.pistes);
  return n;
}

export function ouvrirTraductionModal() {
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal">
      <h3>Traduire les sous-titres</h3>
      <p class="aide">Traduit tous les textes de la piste sous-titres vers une autre langue. Via MyMemory (gratuit).</p>
      <label class="insp-champ"><span>Langue source</span>
        <select id="tr-src">${Object.entries(LANGUES).map(([k, n]) => `<option value="${k}" ${k==='fr'?'selected':''}>${n}</option>`).join('')}</select>
        <span></span>
      </label>
      <label class="insp-champ"><span>Langue cible</span>
        <select id="tr-dst">${Object.entries(LANGUES).map(([k, n]) => `<option value="${k}" ${k==='en'?'selected':''}>${n}</option>`).join('')}</select>
        <span></span>
      </label>
      <p class="aide">Astuce : enregistre d'abord ton projet en français, puis traduis-en une copie en anglais.</p>
      <div class="modal-boutons">
        <button class="btn btn-primary" id="tr-go">Traduire</button>
        <div style="flex:1"></div>
        <button class="btn" data-fermer>Fermer</button>
      </div>
    </div>
  `;
  document.body.appendChild(fond);
  fond.querySelector('#tr-go').addEventListener('click', async () => {
    const src = fond.querySelector('#tr-src').value;
    const dst = fond.querySelector('#tr-dst').value;
    if (src === dst) { alert('Langue source et cible identiques.'); return; }
    fond.querySelector('#tr-go').disabled = true;
    fond.querySelector('#tr-go').textContent = 'Traduction…';
    const n = await traduirePisteTextes(src, dst);
    alert(`${n} sous-titre(s) traduit(s) ${src} → ${dst}.`);
    fond.remove();
  });
  fond.querySelector('[data-fermer]').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
}
