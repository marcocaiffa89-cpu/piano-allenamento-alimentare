# Rigenera data.js dai file in dati/ e aggiorna la versione del service worker.
# Uso: python3 -I build.py   (da qualsiasi cartella)
import hashlib, json, pathlib, re

qui = pathlib.Path(__file__).resolve().parent

def j(nome):
    return json.dumps(json.load(open(qui / "dati" / nome, encoding="utf-8")), ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")

(qui / "data.js").write_text(
    "// Generato da build.py: dati di settimana, scheda e pasti. Non modificare a mano.\n"
    f"const SETTIMANA = {j('settimana.json')};\n"
    f"const SCHEDA = {j('scheda.json')};\n"
    f"const PASTI = {j('pasti.json')};\n",
    encoding="utf-8",
)

# Versione = impronta dei file dell'app: se cambia qualcosa, il telefono scarica la nuova versione.
h = hashlib.sha256()
for f in ["index.html", "pwa.js", "style.css", "app.js", "data.js", "menu.js", "anim.js", "pianifica.js", "manifest.webmanifest", "font/font.css"]:
    h.update((qui / f).read_bytes())
sw = qui / "sw.js"
sw.write_text(re.sub(r"const VERSIONE = '[^']*';", f"const VERSIONE = '{h.hexdigest()[:10]}';", sw.read_text(encoding="utf-8")), encoding="utf-8")
print("ok, versione", h.hexdigest()[:10])
