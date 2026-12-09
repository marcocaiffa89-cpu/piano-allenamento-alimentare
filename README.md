# Piano allenamento e pasti

Web app personale (PWA): settimana di allenamento, scheda palestra con diario dei carichi, menu, lista della spesa. Nessun server: i dati che inserisci restano nel browser del telefono (localStorage) e funziona anche offline.

## Installarla sul telefono
- **Android (Chrome):** apri il link, menu ⋮ → "Installa app" (o "Aggiungi a schermata Home").
- **iPhone (Safari):** apri il link, tasto Condividi → "Aggiungi alla schermata Home".

## Struttura
- `index.html`, `style.css`, `app.js`: l'interfaccia (Giorno, Settimana, Palestra, Pasti, Spesa, Diario).
- `dati/settimana.json`, `dati/scheda.json`, `dati/pasti.json`: i contenuti del piano.
- `data.js`: generato da `build.py` a partire da `dati/` (non modificarlo a mano).
- `pianifica.js`, `menu.js`: logica di settimana e menu.
- `manifest.webmanifest`, `sw.js`, `icone/`: installazione e funzionamento offline.

## Modificare il piano
1. Cambia i file in `dati/` (o il codice).
2. `python3 build.py`: rigenera `data.js` e la versione del service worker.
3. Commit e push su `main`: GitHub Pages pubblica da solo. Sul telefono la nuova versione arriva alla riapertura dell'app (compare "Nuova versione pronta: tocca qui per aggiornare").

## I tuoi dati
Restano solo nel browser del dispositivo. Per spostarli: Diario → "Copia backup", poi sull'altro dispositivo "Ripristina da un backup".
