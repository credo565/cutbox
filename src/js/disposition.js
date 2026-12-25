// Redimensionnement des panneaux par l'utilisateur, mémorisé dans localStorage.

const CLE = 'cutbox-disposition';

function charger() {
  try { return JSON.parse(localStorage.getItem(CLE) || '{}'); } catch { return {}; }
}
function sauver(d) { localStorage.setItem(CLE, JSON.stringify(d)); }

function valeurRaisonnable(v, maxFrac = 0.4) {
  // Rejette les valeurs farfelues (plus de 40% de la fenêtre pour une colonne latérale).
  if (!v) return null;
  const vw = window.innerWidth;
  if (typeof v === 'string' && v.endsWith('px')) {
    const px = parseFloat(v);
    if (px > vw * maxFrac) return null;
    return v;
  }
  if (typeof v === 'string' && v.endsWith('%')) {
    const pct = parseFloat(v);
    if (pct > maxFrac * 100) return null;
    return v;
  }
  return v;
}
function appliquer(d) {
  const root = document.documentElement;
  const cm = valeurRaisonnable(d['col-media']);
  const ci = valeurRaisonnable(d['col-inspector']);
  if (cm) root.style.setProperty('--col-media', cm);
  if (ci) root.style.setProperty('--col-inspector', ci);
  if (d['row-timeline']) root.style.setProperty('--row-timeline', d['row-timeline']);
}

export function initDisposition() {
  const d = charger();
  appliquer(d);

  document.querySelectorAll('.sep').forEach((sep) => {
    const type = sep.dataset.sep;
    const estLigne = type === 'row-timeline';
    sep.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { sep.setPointerCapture(e.pointerId); } catch {}
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const onMove = (ev) => {
        if (estLigne) {
          const h = Math.max(140, Math.min(vh - 140, vh - ev.clientY));
          document.documentElement.style.setProperty('--row-timeline', `${Math.round(h)}px`);
        } else if (type === 'col-media') {
          const w = Math.max(160, Math.min(vw * 0.6, ev.clientX));
          document.documentElement.style.setProperty('--col-media', `${Math.round(w)}px`);
        } else if (type === 'col-inspector') {
          const w = Math.max(160, Math.min(vw * 0.6, vw - ev.clientX));
          document.documentElement.style.setProperty('--col-inspector', `${Math.round(w)}px`);
        }
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        const d = charger();
        d['col-media'] = document.documentElement.style.getPropertyValue('--col-media') || d['col-media'];
        d['col-inspector'] = document.documentElement.style.getPropertyValue('--col-inspector') || d['col-inspector'];
        d['row-timeline'] = document.documentElement.style.getPropertyValue('--row-timeline') || d['row-timeline'];
        sauver(d);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
    // Double-clic : remettre à la taille d'origine
    sep.addEventListener('dblclick', () => {
      const root = document.documentElement.style;
      if (type === 'col-media') root.setProperty('--col-media', '22%');
      else if (type === 'col-inspector') root.setProperty('--col-inspector', '24%');
      else if (type === 'row-timeline') root.setProperty('--row-timeline', '320px');
      const d = charger();
      delete d[type];
      sauver(d);
    });
  });
}

export function reinitialiserDisposition() {
  localStorage.removeItem(CLE);
  const root = document.documentElement.style;
  root.removeProperty('--col-media');
  root.removeProperty('--col-inspector');
  root.removeProperty('--row-timeline');
}
