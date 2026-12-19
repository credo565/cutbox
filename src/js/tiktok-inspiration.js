// §18.1 — Outil recherche TikTok (planche d'inspiration).
// Version pragmatique : Firecrawl search sur TikTok, retourne 3 vidéos avec
// vignette + titre + auteur + description. Pas d'extraction de 6 frames
// (fragile, lent, cher) — l'utilisateur ouvre la vidéo en 1 clic si besoin.
// Traduction FR→EN via MyMemory pour une 2e recherche en anglais en parallèle.

import { getReglage } from './reglages.js';

async function traduire(texte, src, cible) {
  if (!texte?.trim()) return texte;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texte)}&langpair=${src}|${cible}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`MyMemory ${r.status}`);
  const d = await r.json();
  return d.responseData?.translatedText || texte;
}

const FIRECRAWL = 'https://api.firecrawl.dev/v2/search';

async function chercherFirecrawl(cle, requete) {
  const r = await fetch(FIRECRAWL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cle}` },
    body: JSON.stringify({
      query: `site:tiktok.com ${requete}`,
      limit: 15,
      sources: ['web'],
      lang: 'fr',
    }),
  });
  if (!r.ok) throw new Error(`Firecrawl ${r.status}`);
  const d = await r.json();
  const items = d?.data?.web || d?.data || [];
  return items.filter((it) => /tiktok\.com\/.*\/video\/|vm\.tiktok\.com/i.test(it.url || it.link || ''));
}

function extraireMetaTikTok(it) {
  // Firecrawl renvoie souvent description + title + favicon. On fait au mieux.
  const url = it.url || it.link || '';
  const m = url.match(/@([^/]+)/);
  const auteur = m ? m[1] : (it.author || '');
  return {
    url,
    titre: it.title || '',
    auteur,
    description: it.description || it.snippet || '',
    vignette: it.image || it.thumbnail || `https://www.tiktok.com/favicon.ico`,
  };
}

export async function ouvrirRechercheTikTok() {
  const cle = (getReglage('firecrawl_cle', '') || '').trim();
  if (!cle) {
    alert(
      "Pas de clé Firecrawl.\n\n" +
      "Dans Réglages → Clé Firecrawl, colle ta clé.\n" +
      "Crée-la gratuitement sur https://www.firecrawl.dev/ (plan gratuit : 500 crédits)."
    );
    return;
  }

  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal" style="max-width:800px;width:92vw">
      <div class="modal-tete"><h2>🎬 Inspiration TikTok</h2><button class="modal-fermer" data-fermer>×</button></div>
      <div class="modal-corps">
        <p class="aide">Décris ce que tu veux trouver (en français). 2 recherches en parallèle : FR + traduction EN. ~2 crédits Firecrawl.</p>
        <div style="display:flex;gap:8px;margin-bottom:10px">
          <input id="tt-q" placeholder="ex: étudiant qui révise la nuit, ambiance cosy" style="flex:1" />
          <button class="btn btn-primary" id="tt-go">Chercher</button>
        </div>
        <div id="tt-liste"></div>
      </div>
    </div>
  `;
  document.body.appendChild(fond);
  fond.querySelector('[data-fermer]').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });

  const liste = fond.querySelector('#tt-liste');
  const input = fond.querySelector('#tt-q');
  const bt = fond.querySelector('#tt-go');

  async function chercher() {
    const q = input.value.trim();
    if (!q) return;
    bt.disabled = true;
    bt.textContent = '⏳';
    liste.innerHTML = '<p style="color:#94a3b8;text-align:center;padding:20px">Recherche en cours…</p>';
    try {
      // Requêtes FR + EN en parallèle
      let qEn = q;
      try { qEn = await traduire(q, 'fr', 'en'); } catch {}
      const [fr, en] = await Promise.all([
        chercherFirecrawl(cle, q).catch(() => []),
        qEn !== q ? chercherFirecrawl(cle, qEn).catch(() => []) : Promise.resolve([]),
      ]);
      const vus = new Set();
      const tous = [...fr, ...en].map(extraireMetaTikTok).filter((v) => {
        if (vus.has(v.url)) return false;
        vus.add(v.url);
        return true;
      }).slice(0, 3);

      if (!tous.length) {
        liste.innerHTML = '<p style="color:#94a3b8;text-align:center;padding:20px">Aucun résultat. Essaie d\'autres mots-clés.</p>';
        return;
      }

      liste.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px"></div>`;
      const grid = liste.firstElementChild;
      for (const v of tous) {
        const c = document.createElement('div');
        c.style.cssText = 'background:#1a2230;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:6px';
        c.innerHTML = `
          <div style="aspect-ratio:9/16;max-height:280px;background:#0b0f14 center/cover no-repeat url('${v.vignette}');border-radius:6px;display:flex;align-items:flex-end;justify-content:center;color:#fff;padding:8px"></div>
          <div style="font-size:13px;font-weight:600">${(v.titre || v.auteur || 'TikTok').replace(/</g, '&lt;').slice(0, 80)}</div>
          <div style="font-size:11px;color:#94a3b8">@${v.auteur || '?'}</div>
          <div style="font-size:12px;color:#cbd5e1;max-height:60px;overflow:hidden">${(v.description || '').replace(/</g, '&lt;').slice(0, 200)}</div>
          <div style="display:flex;gap:6px">
            <a href="${v.url}" target="_blank" class="btn btn-ghost" style="flex:1;text-align:center;text-decoration:none;font-size:12px">↗ Ouvrir</a>
            <button class="btn btn-ghost" data-copier="${v.url}" style="font-size:12px">⎘</button>
          </div>
        `;
        c.querySelector('[data-copier]').addEventListener('click', (e) => {
          navigator.clipboard.writeText(e.currentTarget.dataset.copier);
          e.currentTarget.textContent = '✓';
          setTimeout(() => (e.currentTarget.textContent = '⎘'), 1000);
        });
        grid.appendChild(c);
      }
    } catch (e) {
      liste.innerHTML = `<p style="color:#EF4444;padding:20px">Erreur : ${e.message || e}</p>`;
    } finally {
      bt.disabled = false;
      bt.textContent = 'Chercher';
    }
  }

  bt.addEventListener('click', chercher);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') chercher(); });
  input.focus();
}
