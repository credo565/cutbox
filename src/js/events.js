// Bus d'événements minimal pour l'UI.

const abonnes = new Map();

export function on(evt, cb) {
  if (!abonnes.has(evt)) abonnes.set(evt, new Set());
  abonnes.get(evt).add(cb);
  return () => abonnes.get(evt)?.delete(cb);
}

export function emit(evt, donnee) {
  abonnes.get(evt)?.forEach((cb) => {
    try { cb(donnee); } catch (e) { console.error(`[events] ${evt}`, e); }
  });
}
