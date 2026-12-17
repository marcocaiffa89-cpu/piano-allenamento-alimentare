// Registra il service worker (offline) e avvisa quando c'è una nuova versione.
// Controlla gli aggiornamenti all'apertura, ogni volta che l'app torna in primo piano e ogni 30 minuti.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const giaAttivo = !!navigator.serviceWorker.controller;
  const avvisa = () => {
    const b = document.getElementById('sync');
    if (b) { b.textContent = 'Nuova versione pronta: tocca qui per aggiornare'; b.style.cursor = 'pointer'; b.onclick = () => location.reload(); }
  };
  if (giaAttivo) navigator.serviceWorker.addEventListener('controllerchange', avvisa);
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    const controlla = () => r.update().catch(() => {});
    controlla();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') controlla(); });
    setInterval(controlla, 30 * 60 * 1000);
  }).catch(() => {});
}
// Aggiornamento forzato (pulsante nel Diario): cancella le copie salvate dell'app e ricarica. I dati del diario restano.
window.forzaAggiornamento = async () => {
  try {
    if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    if (window.caches) for (const k of await caches.keys()) if (k.startsWith('piano-')) await caches.delete(k);
  } catch (e) {}
  location.reload();
};
