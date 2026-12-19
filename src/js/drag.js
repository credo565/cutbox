// Glisser interne avec des événements pointer (contourne le blocage Tauri
// du drag-and-drop HTML5 natif entre panneaux).

const abonnes = new Set();
let actif = null;

function fantome(label) {
  const f = document.createElement('div');
  f.className = 'drag-fantome';
  f.textContent = label;
  document.body.appendChild(f);
  return f;
}

export function demarrerGlisser(ev, charge, label) {
  ev.preventDefault();
  if (actif) finirGlisser();
  const f = fantome(label);
  f.style.left = `${ev.clientX}px`;
  f.style.top = `${ev.clientY}px`;
  actif = { charge, fantome: f, cible: null };

  function sousPointeur(x, y) {
    f.style.pointerEvents = 'none';
    return document.elementFromPoint(x, y);
  }

  function onMove(e) {
    f.style.left = `${e.clientX + 8}px`;
    f.style.top = `${e.clientY + 8}px`;
    const el = sousPointeur(e.clientX, e.clientY);
    const cible = el?.closest('[data-drop]');
    if (actif.cible && actif.cible !== cible) actif.cible.classList.remove('drop-cible');
    actif.cible = cible;
    if (cible) cible.classList.add('drop-cible');
  }

  function onUp(e) {
    const el = sousPointeur(e.clientX, e.clientY);
    const cible = el?.closest('[data-drop]');
    if (cible) {
      const rect = cible.getBoundingClientRect();
      for (const cb of abonnes) {
        try {
          cb({
            cible,
            charge: actif.charge,
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
        } catch (err) { console.error('[drag]', err); }
      }
    }
    finirGlisser();
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  }

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
}

function finirGlisser() {
  if (!actif) return;
  actif.fantome?.remove();
  if (actif.cible) actif.cible.classList.remove('drop-cible');
  actif = null;
}

export function enRecevant(cb) {
  abonnes.add(cb);
  return () => abonnes.delete(cb);
}
