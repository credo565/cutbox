// Barre d'onglets en scroll horizontal avec flèches ‹ › aux extrémités,
// comme CapCut. La barre reste contenue dans son panneau — rien ne déborde.

const OBSERVES = new Set();

function maj(nav, gauche, droite) {
  const peutGauche = nav.scrollLeft > 2;
  const peutDroite = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2;
  gauche.style.display = peutGauche ? '' : 'none';
  droite.style.display = peutDroite ? '' : 'none';
}

export function ajouterOverflow(nav) {
  if (!nav || OBSERVES.has(nav)) return;
  OBSERVES.add(nav);

  const wrap = document.createElement('div');
  wrap.className = 'onglets-wrap';
  nav.parentNode.insertBefore(wrap, nav);

  const gauche = document.createElement('button');
  gauche.type = 'button';
  gauche.className = 'onglets-fleche onglets-gauche';
  gauche.innerHTML = '‹';
  gauche.title = 'Précédent';
  gauche.setAttribute('aria-label', 'Précédent');

  const droite = document.createElement('button');
  droite.type = 'button';
  droite.className = 'onglets-fleche onglets-droite';
  droite.innerHTML = '›';
  droite.title = 'Suivant';
  droite.setAttribute('aria-label', 'Suivant');

  wrap.appendChild(gauche);
  wrap.appendChild(nav);
  wrap.appendChild(droite);

  const pas = () => Math.max(80, nav.clientWidth * 0.6);
  gauche.addEventListener('click', () => nav.scrollBy({ left: -pas(), behavior: 'smooth' }));
  droite.addEventListener('click', () => nav.scrollBy({ left: pas(), behavior: 'smooth' }));

  nav.addEventListener('scroll', () => maj(nav, gauche, droite), { passive: true });
  // Molette verticale → scroll horizontal (plus naturel sur cette barre)
  nav.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      nav.scrollBy({ left: e.deltaY, behavior: 'auto' });
      e.preventDefault();
    }
  }, { passive: false });

  const update = () => maj(nav, gauche, droite);
  new ResizeObserver(update).observe(nav);
  window.addEventListener('resize', update);
  update();

  // Quand on clique un onglet partiellement visible, le scroller dans la vue
  nav.addEventListener('click', (e) => {
    const bt = e.target.closest('.onglet');
    if (!bt) return;
    const r = bt.getBoundingClientRect();
    const nr = nav.getBoundingClientRect();
    if (r.left < nr.left + 4) nav.scrollBy({ left: r.left - nr.left - 8, behavior: 'smooth' });
    else if (r.right > nr.right - 4) nav.scrollBy({ left: r.right - nr.right + 8, behavior: 'smooth' });
  });
}
