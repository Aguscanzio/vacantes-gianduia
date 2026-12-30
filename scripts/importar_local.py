"""Importación privada desde VACANTES local. Sin --apply solo cuenta los registros."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import urllib.error
import urllib.request

parser = argparse.ArgumentParser()
parser.add_argument("--db", required=True, type=Path)
parser.add_argument("--folder", type=Path, default=Path.home() / "Desktop" / "CV")
parser.add_argument("--apply", action="store_true")
parser.add_argument("--partner-name", help="Nombre del segundo socio gerente")
args = parser.parse_args()
db = sqlite3.connect(args.db.resolve().as_uri() + "?mode=ro", uri=True)
rev, raw = db.execute("select rev, body from config").fetchone()
rows = list(db.execute("""select cv.id, cv.body, min(archivos.path)
    from cv join archivos on cv.id=archivos.id group by cv.id"""))
db.close()
print("Búsquedas:", len(json.loads(raw)["sgcv"]["rows"]), "CV únicos:", len(rows))
if not args.apply:
    print("Solo lectura. Para importar a Supabase usá --apply con las variables configuradas.")
    raise SystemExit(0)
if not args.partner_name:
    raise SystemExit("Indicá --partner-name para conservar los dos socios gerentes.")
url = os.environ["SUPABASE_URL"].rstrip("/")
secret = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
if not url.startswith("https://"):
    raise SystemExit("SUPABASE_URL debe usar HTTPS.")
headers = {"apikey": secret}
if secret.count(".") == 2:
    headers["Authorization"] = "Bearer " + secret

def send(endpoint, data, content_type="application/json", prefer=None):
    h = {**headers, "Content-Type": content_type}
    if prefer:
        h["Prefer"] = prefer
    req = urllib.request.Request(url + endpoint, data=data, headers=h, method="POST")
    with urllib.request.urlopen(req, timeout=90) as response:
        return response.read()

def payload(obj):
    return json.dumps(obj, ensure_ascii=False).encode("utf-8")

root = args.folder.resolve()
failures = 0
for index, (uid, body, relative) in enumerate(rows, 1):
    try:
        file = (root / relative).resolve()
        if not file.is_relative_to(root):
            raise ValueError("Ruta fuera de CV")
        data = file.read_bytes()
        if hashlib.sha256(data).hexdigest() != uid:
            raise ValueError("El archivo cambió")
        path = uid + file.suffix.lower()
        try:
            send("/storage/v1/object/vacantes-cv/" + path, data, "application/octet-stream")
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", errors="replace").lower()
            if error.code not in (400, 409) or not any(s in detail for s in ("duplicate", "already exists", "resource already")):
                raise
        record = json.loads(body)
        record["originalName"] = Path(relative).name
        send("/rest/v1/vacantes_cv?on_conflict=id", payload({"id": uid, "path": path, "body": record}),
             prefer="resolution=ignore-duplicates,return=minimal")
    except Exception:
        failures += 1
    if index % 100 == 0:
        print("Procesados", index, "de", len(rows), "errores", failures, flush=True)
if failures:
    raise SystemExit(f"Hubo {failures} errores. Corregí el acceso o los archivos y repetí la importación.")
state = json.loads(raw)
state["reporting"]["partner"] = {"id": "org-joint-partner", "name": args.partner_name, "role": "Socio gerente", "sector": "Dirección", "site": "Fábrica"}
send("/rest/v1/vacantes_state?on_conflict=id", payload({"id": 1, "rev": 1, "body": state}),
     prefer="resolution=ignore-duplicates,return=minimal")
print("Importación terminada. Una base web existente conserva su estado.")

