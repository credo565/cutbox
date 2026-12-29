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
      <div class="modal-entete">
        <h3>Réglages</h3>
        <button class="btn-close" data-fermer title="Fermer (Échap)" aria-label="Fermer">✕</button>
      </div>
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
          <span>Client ID Google</span>
          <input type="text" data-r="google_client_id" value="${(r.google_client_id||'').replace(/"/g,'&quot;')}" placeholder="xxxxx.apps.googleusercontent.com" />
          <span></span>
        </label>
        <p class="aide">Pour Drive : crée un Client ID OAuth « Application de bureau » sur console.cloud.google.com, et ajoute <code>http://127.0.0.1:8752/</code> dans les URIs de redirection autorisés.</p>
        <label class="insp-champ">
          <span>Clé Firecrawl</span>
          <input type="password" data-r="firecrawl_cle" value="${(r.firecrawl_cle||'').replace(/"/g,'&quot;')}" placeholder="fc-..." />
          <span></span>
        </label>
        <p class="aide">Pour la recherche TikTok. Gratuit sur firecrawl.dev (500 crédits).</p>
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

      <div class="insp-bloc">
        <h3>Cuti locale (hors ligne)</h3>
        <div id="cuti-local-statut" class="aide">Chargement…</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          <button class="btn" data-action-r="cuti-local-preparer">⬇ Télécharger le modèle (une fois)</button>
          <button class="btn" data-action-r="cuti-local-demarrer">▶ Démarrer</button>
          <button class="btn" data-action-r="cuti-local-arreter">■ Arrêter</button>
        </div>
        <label class="insp-champ" style="margin-top:10px">
          <span>Préférer Cuti locale</span>
          <input type="checkbox" data-r="cuti_prefere_local" ${r.cuti_prefere_local ? 'checked' : ''} />
          <span></span>
        </label>
        <p class="aide">Si activé, Cuti utilise le modèle local même quand une clé Groq est présente. Sinon, Groq passe en premier et le local sert de secours quand il n'y a pas de clé ou pas d'internet.</p>
      </div>

      <div class="modal-boutons">
        <button class="btn" data-fermer>Fermer</button>
      </div>
    </div>
  `;
  document.body.appendChild(fond);
  fond.querySelectorAll('[data-r]').forEach((input) => {
    const ev = input.type === 'checkbox' ? 'change' : 'change';
    input.addEventListener(ev, () => {
      const val = input.type === 'checkbox' ? input.checked : input.value;
      setReglage(input.dataset.r, val);
    });
  });
  fond.querySelectorAll('[data-action-r]').forEach((bt) => {
    bt.addEventListener('click', async () => {
      const act = bt.dataset.actionR;
      if (act === 'vider-apercus') {
        const m = await import('./sujet-apercu.js');
        m.viderCacheApercu();
        bt.textContent = '✓ vidé';
        setTimeout(() => { bt.textContent = 'Vider cache aperçus'; }, 1200);
      } else if (act === 'cuti-local-preparer') {
        const cl = await import('./cuti-local.js');
        const m = cl.modeleRecommande();
        if (!confirm(`Télécharger "${m.nom}" (~${m.taille_go} Go, libre de droits) ?\n\nTéléchargement unique. Ensuite Cuti marche hors ligne.`)) return;
        bt.disabled = true;
        bt.textContent = '⏳ Téléchargement…';
        try {
          await cl.telechargerModele();
          await cl.demarrer();
          bt.textContent = '✓ Prêt';
          rafraichirStatutCutiLocal(fond);
        } catch (e) {
          bt.textContent = `Échec : ${(e.message || e).slice(0, 40)}`;
        } finally {
          bt.disabled = false;
        }
      } else if (act === 'cuti-local-demarrer') {
        const cl = await import('./cuti-local.js');
        try { await cl.demarrer(); } catch (e) { alert(`Échec démarrage : ${e.message || e}`); }
        rafraichirStatutCutiLocal(fond);
      } else if (act === 'cuti-local-arreter') {
        const cl = await import('./cuti-local.js');
        await cl.arreter();
        rafraichirStatutCutiLocal(fond);
      }
    });
  });
  rafraichirStatutCutiLocal(fond);
  const fermer = () => { document.removeEventListener('keydown', onKey); fond.remove(); };
  fond.querySelectorAll('[data-fermer]').forEach((bt) => bt.addEventListener('click', fermer));
  fond.addEventListener('click', (e) => { if (e.target === fond) fermer(); });
  const onKey = (e) => { if (e.key === 'Escape') fermer(); };
  document.addEventListener('keydown', onKey);

  async function rafraichirStatutCutiLocal(f) {
    try {
      const cl = await import('./cuti-local.js');
      const s = await cl.statut();
      const el = f.querySelector('#cuti-local-statut');
      if (!el) return;
      const go = (s.taille_modele_octets / (1024 * 1024 * 1024)).toFixed(1);
      el.innerHTML = `
        Binaire llama-server : <strong style="color:${s.binaire_present ? '#14C38E' : '#EF4444'}">${s.binaire_present ? '✓ présent' : '✗ absent (bin/llama-server.exe)'}</strong><br>
        Modèle : <strong style="color:${s.modele_present ? '#14C38E' : '#F5A524'}">${s.modele_present ? `✓ ${s.nom_modele} (${go} Go)` : '✗ aucun'}</strong><br>
        Serveur local : <strong style="color:${s.serveur_actif ? '#14C38E' : '#94a3b8'}">${s.serveur_actif ? `✓ actif (port ${s.port})` : 'arrêté'}</strong>
      `;
    } catch {}
  }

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
