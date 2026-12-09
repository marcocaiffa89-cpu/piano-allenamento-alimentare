// Registra il service worker (offline) e avvisa quando c'è una nuova versione.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const giaAttivo = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => {
    r.addEventListener('updatefound', () => {
      const n = r.installing;
      n && n.addEventListener('statechange', () => {
        if (n.state === 'activated' && giaAttivo) {
          const b = document.getElementById('sync');
          if (b) { b.textContent = 'Nuova versione pronta: tocca qui per aggiornare'; b.style.cursor = 'pointer'; b.onclick = () => location.reload(); }
        }
      });
    });
  }).catch(() => {});
}
