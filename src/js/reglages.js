// Réglages locaux (clés d'API, préférences). Stockage localStorage.
// Pour un vrai chiffrement, voir couche "intégrations" plus tard.

const CLE = 'cutbox-reglages';

function charger() {
  try { return JSON.parse(localStorage.getItem(CLE) || '{}'); } catch { return {}; }
}

function sauver(r) { localStorage.setItem(CLE, JSON.stringify(r)); }

export function getReglage(cle, defaut = null) {
  const r = charger();
  return r[cle] ?? defaut;
}

export function setReglage(cle, valeur) {
  const r = charger();
  if (valeur == null || valeur === '') delete r[cle];
  else r[cle] = valeur;
  sauver(r);
}

export function ouvrirReglages() {
  const r = charger();
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal modal-large" role="dialog" aria-label="Réglages">
      <h3>Réglages</h3>
      <div class="insp-bloc" id="r-compte-google"></div>
      <div class="insp-bloc">
        <h4>Aperçus des presets</h4>
        <div class="insp-boutons">
          <button class="btn btn-ghost" data-action-r="vider-apercus">Vider cache aperçus</button>
        </div>
        <p class="aide">Chaque filtre, effet et transition récupère sa propre photo depuis Pexels (une par preset). Il faut ta clé Pexels.</p>
      </div>
      <div class="insp-bloc">
        <h4>Bibliothèque en ligne</h4>
        <label class="insp-champ">
          <span>Clé Pexels</span>
          <input type="password" data-r="pexels_cle" value="${(r.pexels_cle||'').replace(/"/g,'&quot;')}" placeholder="…" />
          <span></span>
        </label>
        <label class="insp-champ">
          <span>Clé Pixabay</span>
          <input type="password" data-r="pixabay_cle" value="${(r.pixabay_cle||'').replace(/"/g,'&quot;')}" placeholder="…" />
          <span></span>
        </label>
        <label class="insp-champ">
          <span>Clé Jamendo</span>
          <input type="password" data-r="jamendo_cle" value="${(r.jamendo_cle||'').replace(/"/g,'&quot;')}" placeholder="client_id" />
          <span></span>
        </label>
        <label class="insp-champ">
          <span>Clé Freesound</span>
          <input type="password" data-r="freesound_cle" value="${(r.freesound_cle||'').replace(/"/g,'&quot;')}" placeholder="token" />
          <span></span>
        </label>
        <label class="insp-champ">
          <span>Clé Remove.bg</span>
          <input type="password" data-r="removebg_cle" value="${(r.removebg_cle||'').replace(/"/g,'&quot;')}" placeholder="…" />
          <span></span>
        </label>
        <label class="insp-champ">
          <span>Taille cache (Go)</span>
          <input type="number" min="1" max="200" step="1" data-r="cache_go" value="${r.cache_go || 20}" />
          <span></span>
        </label>
        <p class="aide">Les clés sont gratuites sur pexels.com/api et pixabay.com/api. Elles restent sur ce PC.</p>
      </div>
      <div class="insp-bloc">
        <h4>Sous-titres automatiques</h4>
        <label class="insp-champ">
          <span>Moteur par défaut</span>
          <select data-r="whisper_moteur">
            <option value="auto" ${(r.whisper_moteur||'auto')==='auto'?'selected':''}>Automatique (local d'abord)</option>
            <option value="local" ${r.whisper_moteur==='local'?'selected':''}>Local uniquement</option>
            <option value="groq" ${r.whisper_moteur==='groq'?'selected':''}>Groq uniquement</option>
          </select>
          <span></span>
        </label>
        <label class="insp-champ">
          <span>Clé Groq</span>
          <input type="password" data-r="groq_cle" value="${(r.groq_cle||'').replace(/"/g,'&quot;')}" placeholder="gsk_..." />
          <span></span>
        </label>
        <label class="insp-champ">
          <span>Langue</span>
          <select data-r="whisper_langue">
            <option value="auto" ${(r.whisper_langue||'auto')==='auto'?'selected':''}>Détection auto</option>
            <option value="fr" ${r.whisper_langue==='fr'?'selected':''}>Français</option>
            <option value="en" ${r.whisper_langue==='en'?'selected':''}>Anglais</option>
            <option value="nl" ${r.whisper_langue==='nl'?'selected':''}>Néerlandais</option>
            <option value="sw" ${r.whisper_langue==='sw'?'selected':''}>Swahili</option>
          </select>
          <span></span>
        </label>
        <p class="aide">La clé reste sur ce PC. Le local marche sans internet ; Groq prend le relais s'il est en panne.</p>
      </div>
      <div class="modal-boutons">
        <button class="btn" data-fermer>Fermer</button>
      </div>
    </div>
  `;
  document.body.appendChild(fond);
  fond.querySelectorAll('[data-r]').forEach((input) => {
    input.addEventListener('change', () => setReglage(input.dataset.r, input.value));
  });
  fond.querySelectorAll('[data-action-r]').forEach((bt) => {
    bt.addEventListener('click', async () => {
      const act = bt.dataset.actionR;
      if (act === 'vider-apercus') {
        const m = await import('./sujet-apercu.js');
        m.viderCacheApercu();
        bt.textContent = '✓ vidé';
        setTimeout(() => { bt.textContent = 'Vider cache aperçus'; }, 1200);
      }
    });
  });
  fond.querySelector('[data-fermer]').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });

  // Bloc Compte Google partout dans les réglages
  (async () => {
    const { getCompte, deconnecter, boutonGoogle } = await import('./compte-google.js');
    const slot = fond.querySelector('#r-compte-google');
    if (!slot) return;
    const c = getCompte();
    slot.innerHTML = c
      ? `<h4>Compte Google</h4>
         <div class="insp-ligne"><span>Connecté</span><strong>${c.email}</strong></div>
         <div class="insp-boutons"><button class="btn btn-ghost" id="r-g-deco">Se déconnecter</button></div>`
      : `<h4>Compte Google</h4>
         <p class="aide">Connecte-toi une fois, actif partout (Espaces, Drive, Gmail, YouTube…).</p>
         <div id="r-g-slot"></div>`;
    if (c) slot.querySelector('#r-g-deco').addEventListener('click', () => { deconnecter(); ouvrirReglages(); fond.remove(); });
    else slot.querySelector('#r-g-slot').appendChild(boutonGoogle());
  })();
}
