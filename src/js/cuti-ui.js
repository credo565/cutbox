// Panneau Cuti : chat rétractable à droite.

import { envoyer, appliquerCommandes, getHistorique, reset } from './cuti.js';
import { getReglage, setReglage } from './reglages.js';

let ouvert = false;
let enTrain = false;

function bulle(role, texte, commandes) {
  const b = document.createElement('div');
  b.className = `cuti-bulle cuti-${role}`;
  const body = document.createElement('div');
  body.className = 'cuti-texte';
  // Enlève le bloc cuti-commandes du texte affiché (il sera résumé visuellement)
  const propre = texte.replace(/```cuti-commandes[\s\S]*?```/, '').trim();
  body.textContent = propre;
  b.appendChild(body);
  if (commandes?.length && role === 'assistant') {
    const bloc = document.createElement('div');
    bloc.className = 'cuti-propose';
    bloc.innerHTML = `
      <div class="cuti-propose-tete">Cuti propose ${commandes.length} action${commandes.length>1?'s':''} :</div>
      <ul>${commandes.map(resumeCommande).join('')}</ul>
      <div class="cuti-propose-boutons">
        <button class="btn btn-primary" data-app>Appliquer</button>
        <button class="btn btn-ghost" data-ign>Ignorer</button>
      </div>
    `;
    bloc.querySelector('[data-app]').addEventListener('click', async () => {
      bloc.querySelector('[data-app]').disabled = true;
      const res = await appliquerCommandes(commandes);
      const msg = res.map((r) => r.ignore ? `❌ ${r.type} (pouvoir "Action" désactivé)` : r.erreur ? `❌ ${r.type}${r.id?' '+r.id:''} : ${r.erreur}` : `✓ ${r.type}${r.id?' '+r.id:''}`).join(' — ');
      const confirm = document.createElement('div');
      confirm.className = 'cuti-confirm';
      confirm.textContent = msg;
      bloc.appendChild(confirm);
    });
    bloc.querySelector('[data-ign]').addEventListener('click', () => bloc.remove());
    b.appendChild(bloc);
  }
  return b;
}

function resumeCommande(c) {
  if (c.type === 'action') return `<li><code>action</code> ${c.id}</li>`;
  if (c.type === 'muter') return `<li><code>muter</code> ${c.chemin} ← ${JSON.stringify(c.valeur).slice(0, 40)}</li>`;
  if (c.type === 'js') return `<li><code>js</code> <span class="cuti-js">${c.code.slice(0, 80)}${c.code.length > 80 ? '…' : ''}</span></li>`;
  if (c.type === 'lire') return `<li><code>lire</code> ${c.chemin}</li>`;
  return `<li>${JSON.stringify(c).slice(0, 80)}</li>`;
}

function rendreHistorique(zone) {
  zone.innerHTML = '';
  for (const m of getHistorique()) {
    zone.appendChild(bulle(m.role, m.content, extraireCommandes(m.content)));
  }
  zone.scrollTop = zone.scrollHeight;
}
function extraireCommandes(texte) {
  const m = texte.match(/```cuti-commandes\s*([\s\S]+?)```/);
  if (!m) return null;
  try { return JSON.parse(m[1].trim()); } catch { return null; }
}

export function monterCuti() {
  // Bouton d'ouverture dans la titlebar
  const tb = document.querySelector('.titlebar');
  if (tb && !document.getElementById('btn-cuti')) {
    const bt = document.createElement('button');
    bt.id = 'btn-cuti';
    bt.className = 'btn btn-ghost btn-cuti';
    bt.title = 'Cuti — assistante monteuse';
    bt.innerHTML = '🪄 Cuti';
    bt.addEventListener('click', basculer);
    // Insère avant le bouton Exporter
    const exportBt = document.getElementById('btn-export');
    tb.insertBefore(bt, exportBt || null);
  }
  // Panneau à droite (sidedrawer)
  const panneau = document.createElement('aside');
  panneau.id = 'cuti';
  panneau.className = 'cuti';
  panneau.innerHTML = `
    <div class="cuti-tete">
      <div class="cuti-titre">🪄 <strong>Cuti</strong> <span class="cuti-sous">assistante monteuse</span></div>
      <button class="cuti-reset" title="Nouvelle conversation">↺</button>
      <button class="cuti-fermer" title="Fermer">×</button>
    </div>
    <div class="cuti-pouvoirs">
      <label><input type="checkbox" data-pow="cuti_lecture" checked/> Lecture</label>
      <label><input type="checkbox" data-pow="cuti_suggestion" checked/> Suggestion</label>
      <label><input type="checkbox" data-pow="cuti_action"/> Action</label>
    </div>
    <div class="cuti-hist" id="cuti-hist">
      <div class="cuti-vide">Bonjour Crédo 👋<br/>Je peux lire ton projet, proposer des coupes, poser des sous-titres, appliquer des filtres… Dis-moi ce que tu veux.<br/><br/><em>Exemples :</em><br/>• "Résume mon projet"<br/>• "Propose un plan de coupe pour ma voix off"<br/>• "Ajoute un sous-titre « Bienvenue » à 2 s pendant 2 s"<br/>• "Change le ratio en 9:16"<br/>• "Détecte les scènes du clip sélectionné"</div>
    </div>
    <div class="cuti-saisie">
      <textarea id="cuti-input" placeholder="Parle à Cuti… (Ctrl+Entrée pour envoyer)" rows="2"></textarea>
      <div style="display:flex;gap:6px;margin-top:6px">
        <button class="btn btn-ghost" id="cuti-voir" title="Capturer la frame actuelle et l'envoyer à Cuti">📸 Montre-lui</button>
        <button class="btn btn-primary" id="cuti-envoyer" style="flex:1">Envoyer</button>
      </div>
      <div id="cuti-image-apercu" style="display:none;margin-top:6px;padding:4px;background:#1a2230;border-radius:6px;font-size:12px;color:#94a3b8">
        🖼 Image jointe à la prochaine question. <button class="btn btn-ghost" id="cuti-image-effacer" style="padding:2px 6px;font-size:11px">Retirer</button>
      </div>
    </div>
  `;
  document.body.appendChild(panneau);

  // Init toggles pouvoirs
  panneau.querySelectorAll('input[data-pow]').forEach((inp) => {
    const nom = inp.dataset.pow;
    inp.checked = !!getReglage(nom, nom !== 'cuti_action');
    inp.addEventListener('change', () => setReglage(nom, inp.checked));
  });

  panneau.querySelector('.cuti-fermer').addEventListener('click', basculer);
  panneau.querySelector('.cuti-reset').addEventListener('click', () => {
    if (confirm('Nouvelle conversation ? L\'historique actuel sera perdu.')) {
      reset();
      rendreHistorique(panneau.querySelector('#cuti-hist'));
    }
  });

  const input = panneau.querySelector('#cuti-input');
  const btEnv = panneau.querySelector('#cuti-envoyer');
  const btVoir = panneau.querySelector('#cuti-voir');
  const apercu = panneau.querySelector('#cuti-image-apercu');
  let imageJointe = null; // data URL base64

  btVoir.addEventListener('click', () => {
    const v = document.querySelector('video');
    if (!v || !v.videoWidth) { alert('Pas de vidéo en cours de lecture.'); return; }
    const c = document.createElement('canvas');
    // Downscale à max 640 px pour rester léger
    const ratio = Math.min(1, 640 / v.videoWidth);
    c.width = Math.round(v.videoWidth * ratio);
    c.height = Math.round(v.videoHeight * ratio);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    imageJointe = c.toDataURL('image/jpeg', 0.75);
    apercu.style.display = 'flex';
    apercu.style.alignItems = 'center';
    apercu.style.gap = '6px';
    btVoir.textContent = '📸 ✓ Vue !';
    setTimeout(() => (btVoir.textContent = '📸 Montre-lui'), 1200);
  });
  panneau.querySelector('#cuti-image-effacer').addEventListener('click', () => {
    imageJointe = null;
    apercu.style.display = 'none';
  });

  async function envoyerTexte() {
    const txt = input.value.trim();
    if (!txt || enTrain) return;
    enTrain = true;
    input.value = '';
    btEnv.disabled = true;
    btEnv.textContent = 'Cuti réfléchit…';
    const zone = panneau.querySelector('#cuti-hist');
    const indicateur = document.createElement('div');
    indicateur.className = 'cuti-bulle cuti-user';
    indicateur.innerHTML = `<div class="cuti-texte">${txt.replace(/</g,'&lt;').replace(/\n/g,'<br/>')}</div>`;
    panneau.querySelector('.cuti-vide')?.remove();
    zone.appendChild(indicateur);
    const chargement = document.createElement('div');
    chargement.className = 'cuti-bulle cuti-assistant cuti-chargement';
    chargement.innerHTML = `<div class="cuti-texte">●●● Cuti réfléchit…</div>`;
    zone.appendChild(chargement);
    zone.scrollTop = zone.scrollHeight;
    try {
      const { texte, commandes } = await envoyer(txt, { image: imageJointe });
      if (imageJointe) {
        imageJointe = null;
        apercu.style.display = 'none';
      }
      chargement.remove();
      zone.appendChild(bulle('assistant', texte, commandes));
      zone.scrollTop = zone.scrollHeight;
    } catch (e) {
      chargement.remove();
      const err = document.createElement('div');
      err.className = 'cuti-bulle cuti-erreur';
      err.innerHTML = `<div class="cuti-texte">⚠ ${e.message || e}</div>`;
      zone.appendChild(err);
    } finally {
      enTrain = false;
      btEnv.disabled = false;
      btEnv.textContent = 'Envoyer';
      input.focus();
    }
  }
  btEnv.addEventListener('click', envoyerTexte);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); envoyerTexte(); }
  });
}

function basculer() {
  ouvert = !ouvert;
  document.getElementById('cuti')?.classList.toggle('ouvert', ouvert);
  document.body.classList.toggle('cuti-ouvert', ouvert);
  localStorage.setItem('cuti-ouverte-defaut', ouvert ? '1' : '0');
  if (ouvert) setTimeout(() => document.getElementById('cuti-input')?.focus(), 350);
}

export function ouvrirCuti() {
  if (!ouvert) basculer();
}
export function fermerCuti() {
  if (ouvert) basculer();
}
export function estOuverte() { return ouvert; }
