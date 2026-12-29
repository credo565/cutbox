// Remplacement global des alert()/confirm() Windows natifs par du HTML :
// un toast discret pour les infos, une modale HTML pour les confirmations.
// On intercepte window.alert et window.confirm pour que TOUS les appels
// existants (et c'est long la liste) utilisent du HTML sans ré-écrire chaque
// callsite.
//
// window.alert reste synchrone (retourne undefined) → OK.
// window.confirm NE PEUT PAS être async (son contrat est sync). On fait donc
// afficher une modale et on renvoie `true` par défaut pour ne pas bloquer :
// à la place, les actions sensibles utilisent `confirmerHtml` (async), qui est
// la bonne voie.

let installed = false;

export function installerDialoguesHtml() {
  if (installed) return;
  installed = true;
  window.alert = (msg) => toastErr(String(msg == null ? '' : msg));
  // On NE touche PAS window.confirm — risque de régressions silencieuses
  // (un callsite qui lit la valeur verrait toujours true). À remplacer au
  // cas par cas via confirmerHtml.
}

export function toast(msg, opts = {}) {
  const t = document.createElement('div');
  t.className = 'cb-toast' + (opts.type ? ` cb-toast-${opts.type}` : '');
  t.textContent = String(msg);
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('entre'), 10);
  const duree = opts.duree || Math.max(2200, Math.min(6000, 1500 + String(msg).length * 40));
  setTimeout(() => { t.classList.remove('entre'); setTimeout(() => t.remove(), 300); }, duree);
}

function toastErr(msg) {
  // Pour une alert() historique : on détecte "Échec", "refusé", "Impossible"
  // pour choisir la couleur, sinon neutre.
  const bas = msg.toLowerCase();
  const type = /(échec|erreur|refus|impossible|annulé|pas de |invalide)/i.test(bas) ? 'warn' : 'info';
  toast(msg, { type });
}

export function confirmerHtml(message, { oui = 'Confirmer', non = 'Annuler', danger = false } = {}) {
  return new Promise((resolve) => {
    const fond = document.createElement('div');
    fond.className = 'modal-fond';
    fond.innerHTML = `
      <div class="modal" style="max-width: 460px">
        <div style="font-size: 14px; line-height: 1.5; margin-bottom: 18px">${escapeHtml(message)}</div>
        <div class="modal-boutons">
          <button class="btn btn-ghost" data-non>${escapeHtml(non)}</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-oui>${escapeHtml(oui)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(fond);
    const close = (v) => { fond.remove(); resolve(v); };
    fond.querySelector('[data-oui]').addEventListener('click', () => close(true));
    fond.querySelector('[data-non]').addEventListener('click', () => close(false));
    fond.addEventListener('click', (e) => { if (e.target === fond) close(false); });
    const onKey = (e) => {
      if (e.key === 'Escape') { document.removeEventListener('keydown', onKey); close(false); }
      if (e.key === 'Enter')  { document.removeEventListener('keydown', onKey); close(true); }
    };
    document.addEventListener('keydown', onKey);
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
