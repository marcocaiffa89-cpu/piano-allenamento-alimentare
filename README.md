# Stacco · allenamento e pasti

Web app personale (PWA): settimana di allenamento, scheda palestra con diario dei carichi, menu, lista della spesa. Nessun server: i dati che inserisci restano nel browser del telefono (localStorage) e funziona anche offline.

## Installarla sul telefono
- **Android (Chrome):** apri il link, menu ⋮ → "Installa app" (o "Aggiungi a schermata Home").
- **iPhone (Safari):** apri il link, tasto Condividi → "Aggiungi alla schermata Home".

## Struttura
- `index.html`, `style.css`, `app.js`: l'interfaccia (Giorno, Settimana, Palestra, Pasti, Spesa, Diario).
- `dati/settimana.json`, `dati/scheda.json`, `dati/pasti.json`: i contenuti del piano.
- `data.js`: generato da `build.py` a partire da `dati/` (non modificarlo a mano).
- `pianifica.js`, `menu.js`: logica di settimana e menu.
- `manifest.webmanifest`, `sw.js`, `pwa.js`, `icone/`: installazione e funzionamento offline.
- `font/`: font Barlow e Barlow Condensed (SIL Open Font License), ospitati qui.

## Modificare il piano
1. Cambia i file in `dati/` (o il codice).
2. `python3 build.py`: rigenera `data.js` e la versione del service worker.
3. Commit e push su `main`: GitHub Pages pubblica da solo. Sul telefono la nuova versione arriva alla riapertura dell'app (compare "Nuova versione pronta: tocca qui per aggiornare").

## I tuoi dati
Restano solo nel browser del dispositivo. Per spostarli: Diario → "Copia backup", poi sull'altro dispositivo "Ripristina da un backup".

## Sicurezza
- Nessuna dipendenza esterna: niente librerie, font ospitati nel repository, nessuna richiesta verso altri siti (i link ai video si aprono su YouTube solo quando li tocchi).
- Content Security Policy in `index.html`: solo script di questo sito, nessuno script inline.
- I dati letti dal browser o da un backup incollato vengono ripuliti (`pulisci` in `app.js`) prima di essere mostrati.
- Nel repository non ci sono password né chiavi; i tuoi log non vengono mai caricati qui.
