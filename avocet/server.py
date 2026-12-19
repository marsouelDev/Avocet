import html
import json
import os
import socket
import time
import urllib.parse
import urllib.request
import urllib.error
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

# --- Lecture du fichier .env (clé Brevo, jamais dans le JS du site) ---
env_file = Path(__file__).with_name(".env")
if env_file.exists():
    for line in env_file.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.strip().startswith("#"):
            k, v = line.split("=", 1)
            # le .env l'emporte sur les variables système, et on retire guillemets/espaces
            os.environ[k.strip()] = v.strip().strip('"').strip("'").strip()

BREVO_API_KEY = os.environ.get("BREVO_API_KEY", "")
SENDER_EMAIL = os.environ.get("SENDER_EMAIL", "")       # expéditeur validé dans Brevo
SENDER_NAME = os.environ.get("SENDER_NAME", "AVOCET QHSE Consulting")
RECEIVER_EMAIL = os.environ.get("RECEIVER_EMAIL", "njoyaahmed272@gmail.com")
PORT = int(os.environ.get("PORT", "8000"))
PUBLIC = Path(__file__).parent   # racine du projet (index.html, css/, js/ ...)
# Seuls ces types de fichiers peuvent être téléchargés : .env, .py, .md, .yaml, .git... restent invisibles
EXTENSIONS_OK = {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp",
                 ".avif", ".ico", ".woff", ".woff2", ".ttf", ".otf", ".pdf", ".mp4",
                 ".webm", ".txt", ".xml"}

# Anti-abus : max 5 demandes / 10 min / visiteur (évite qu'on utilise votre Brevo pour spammer)
LIMITE, FENETRE = 5, 600
historique = {}


def trop_de_demandes(ip):
    maintenant = time.time()
    recentes = [t for t in historique.get(ip, []) if maintenant - t < FENETRE]
    if len(recentes) >= LIMITE:
        historique[ip] = recentes
        return True
    recentes.append(maintenant)
    historique[ip] = recentes
    return False


def brevo_send(payload):
    req = urllib.request.Request(
        "https://api.brevo.com/v3/smtp/email",
        data=json.dumps(payload).encode("utf-8"),
        headers={"api-key": BREVO_API_KEY, "Content-Type": "application/json",
                 "Accept": "application/json"},
        method="POST",
    )
    derniere = None
    for essai in range(3):  # 3 tentatives si le réseau est lent
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.status
        except urllib.error.HTTPError:
            raise  # refus de Brevo : inutile de réessayer
        except Exception as e:
            derniere = e
            print(f"Réseau : tentative {essai + 1}/3 échouée ({e})")
            time.sleep(2)
    raise ConnectionError(str(derniere))


ORANGE = "#ea580c"
SLATE = "#0f172a"


def enveloppe(titre, contenu):
    """Cadre commun des emails : en-tête AVOCET, corps, pied de page."""
    return f"""<!DOCTYPE html><html lang="fr"><body style="margin:0;padding:0;background:#f1f5f9;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <tr><td style="background:{SLATE};padding:26px 32px;">
    <span style="font-size:26px;font-weight:800;letter-spacing:1px;color:#ffffff;">AVOCET</span>
    <span style="background:{ORANGE};color:#ffffff;font-size:11px;font-weight:bold;padding:3px 8px;border-radius:5px;margin-left:6px;vertical-align:4px;">QHSE</span>
    <div style="font-size:11px;letter-spacing:2px;color:#94a3b8;margin-top:6px;text-transform:uppercase;">Consulting &amp; Ingénierie</div>
  </td></tr>
  <tr><td style="height:4px;background:{ORANGE};font-size:0;line-height:0;">&nbsp;</td></tr>
  <tr><td style="padding:32px;">
    <h1 style="margin:0 0 18px;font-size:21px;color:{SLATE};">{titre}</h1>
    {contenu}
  </td></tr>
  <tr><td style="background:#f8fafc;padding:22px 32px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.7;color:#64748b;">
    <strong style="color:{SLATE};">AVOCET QHSE Consulting</strong><br>
    Quartier Bastos, Yaoundé — Cameroun<br>
    +237 696 559 029 / +237 688 597 960<br>
    njoyaahmed272@gmail.com
  </td></tr>
</table>
</td></tr></table></body></html>"""


def tableau(lignes):
    rows = ""
    for i, (label, val) in enumerate(lignes):
        fond = "#f8fafc" if i % 2 == 0 else "#ffffff"
        rows += (f'<tr style="background:{fond};">'
                 f'<td style="padding:11px 14px;font-size:12px;font-weight:bold;text-transform:uppercase;'
                 f'letter-spacing:.5px;color:#64748b;width:38%;vertical-align:top;">{label}</td>'
                 f'<td style="padding:11px 14px;font-size:14px;color:{SLATE};">{val}</td></tr>')
    return (f'<table width="100%" cellpadding="0" cellspacing="0" '
            f'style="border:1px solid #e2e8f0;border-radius:8px;border-collapse:separate;">{rows}</table>')


def bouton(texte, lien):
    return (f'<a href="{lien}" style="display:inline-block;background:{ORANGE};color:#ffffff;'
            f'text-decoration:none;font-weight:bold;font-size:14px;padding:12px 22px;'
            f'border-radius:8px;margin:0 8px 8px 0;">{texte}</a>')


def numero_whatsapp(tel):
    chiffres = "".join(c for c in tel if c.isdigit())
    return "237" + chiffres if len(chiffres) == 9 else chiffres


def ip_locale():
    """Adresse IP de l'ordinateur sur le réseau Wi-Fi (pour ouvrir le site depuis le téléphone)."""
    try:
        sk = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sk.connect(("8.8.8.8", 80))  # aucun paquet envoyé, sert juste à trouver l'interface
        ip = sk.getsockname()[0]
        sk.close()
        return ip
    except Exception:
        return "IP-DE-VOTRE-PC"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def fichier_autorise(self):
        chemin = urllib.parse.unquote(urllib.parse.urlparse(self.path).path)
        if chemin in ("", "/"):
            return True  # index.html
        parties = [x for x in chemin.replace("\\", "/").split("/") if x]
        if any(x.startswith(".") for x in parties):      # .env, .git, .gitignore, ..
            return False
        return Path(parties[-1]).suffix.lower() in EXTENSIONS_OK

    def list_directory(self, path):          # pas de liste des fichiers des dossiers
        self.send_error(404, "File not found")
        return None

    def do_GET(self):
        if not self.fichier_autorise():
            return self.send_error(404, "File not found")
        super().do_GET()

    def do_HEAD(self):
        if not self.fichier_autorise():
            return self.send_error(404, "File not found")
        super().do_HEAD()

    def do_POST(self):
        if self.path != "/api/contact":
            return self._json(404, {"error": "not found"})
        # derrière l'hébergeur, la vraie IP du visiteur est dans X-Forwarded-For
        ip = (self.headers.get("X-Forwarded-For") or self.client_address[0]).split(",")[0].strip()
        if trop_de_demandes(ip):
            return self._json(429, {"error": "trop de demandes, réessayez plus tard"})
        try:
            size = int(self.headers.get("Content-Length", 0))
            if size > 20_000:
                return self._json(413, {"error": "trop volumineux"})
            d = json.loads(self.rfile.read(size))
            champs = ["nom", "entreprise", "telephone", "email", "secteur",
                      "besoin", "message", "dateDemande"]
            d = {k: html.escape(str(d.get(k, ""))[:2000]) for k in champs}
            if not (d["nom"] and d["entreprise"] and "@" in d["email"]):
                return self._json(400, {"error": "champs invalides"})
            if not (BREVO_API_KEY and SENDER_EMAIL):
                return self._json(500, {"error": "BREVO_API_KEY / SENDER_EMAIL manquants dans .env"})

            sender = {"name": SENDER_NAME, "email": SENDER_EMAIL}

            msg_html = d["message"].replace("\n", "<br>")
            email_client = html.unescape(d["email"])
            nom_client = html.unescape(d["nom"])
            wa = numero_whatsapp(html.unescape(d["telephone"]))

            # 1) Notification pour AVOCET : volontairement SOBRE (pas de bandeau, pas de boutons)
            #    pour que Gmail la classe en "Principale" et non en "Promotions".
            def ligne(label, val):
                return (f"<tr><td style='padding:6px 14px 6px 0;color:#64748b;white-space:nowrap;"
                        f"vertical-align:top'>{label}</td>"
                        f"<td style='padding:6px 0;color:#0f172a'><b>{val}</b></td></tr>")

            contenu = (
                "<div style='font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#0f172a;"
                "max-width:560px;line-height:1.5'>"
                "<p style='margin:0 0 4px;font-size:16px'><b>Nouvelle demande de diagnostic</b></p>"
                f"<p style='margin:0 0 16px;color:#64748b'>Reçue le {d['dateDemande']}</p>"
                f"<div style='border-left:3px solid {ORANGE};padding-left:14px'>"
                "<table cellpadding='0' cellspacing='0' style='font-size:14px'>"
                + ligne("Entreprise", d["entreprise"]) + ligne("Contact", d["nom"])
                + ligne("Téléphone", d["telephone"]) + ligne("Email", d["email"])
                + ligne("Secteur", d["secteur"]) + ligne("Prestation", d["besoin"])
                + "</table></div>"
                "<p style='margin:18px 0 6px;color:#64748b'>Description du besoin</p>"
                f"<p style='margin:0;padding:12px 14px;background:#f8fafc;border-radius:6px'>{msg_html}</p>"
                "</div>")
            print("-> envoi email 1/2 (notification AVOCET)...")
            brevo_send({
                "sender": sender,
                "to": [{"email": RECEIVER_EMAIL, "name": SENDER_NAME}],
                "replyTo": {"email": email_client, "name": nom_client},
                "subject": f"[AVOCET QHSE] Demande de diagnostic - {html.unescape(d['entreprise'])}",
                "htmlContent": contenu,
            })

            # 2) Accusé de réception au client (expéditeur = AVOCET QHSE Consulting)
            contenu = (
                f'<p style="margin:0 0 14px;font-size:15px;line-height:1.7;">Bonjour <strong>{d["nom"]}</strong>,</p>'
                '<p style="margin:0 0 22px;font-size:15px;line-height:1.7;">Nous avons bien reçu votre demande et '
                'vous remercions de votre confiance. <strong>Un auditeur vous contactera sous 24h.</strong></p>'
                '<p style="margin:0 0 10px;font-size:13px;font-weight:bold;color:#64748b;text-transform:uppercase;'
                'letter-spacing:.5px;">Récapitulatif de votre demande</p>'
                + tableau([("Entreprise", d["entreprise"]), ("Secteur", d["secteur"]),
                           ("Prestation", d["besoin"]), ("Description", msg_html)])
                + '<p style="margin:24px 0 0;font-size:14px;line-height:1.7;">Cordialement,<br>'
                  f'<strong style="color:{SLATE};">L\'équipe AVOCET QHSE Consulting</strong></p>')
            print("   email 1/2 envoyé")
            print("-> envoi email 2/2 (accusé au client)...")
            brevo_send({
                "sender": sender,
                "to": [{"email": email_client, "name": nom_client}],
                "replyTo": {"email": RECEIVER_EMAIL, "name": SENDER_NAME},
                "subject": "Votre demande de diagnostic - AVOCET QHSE Consulting",
                "htmlContent": enveloppe("Votre demande a bien été reçue", contenu),
            })
            print("   email 2/2 envoyé : tout est OK")
            return self._json(200, {"ok": True})
        except urllib.error.HTTPError as e:
            print("Erreur Brevo :", e.read().decode("utf-8", "ignore"))
            return self._json(502, {"error": "Brevo a refusé la requête"})
        except ConnectionError as e:
            print("Brevo injoignable :", e)
            return self._json(504, {"error": "connexion à Brevo impossible (réseau)"})
        except Exception as e:
            print("Erreur :", e)
            return self._json(500, {"error": "erreur serveur"})

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    cle = BREVO_API_KEY
    print("Clé Brevo lue :", (cle[:10] + "..." + cle[-4:] + f" ({len(cle)} caractères)") if cle else "AUCUNE")
    print("Expéditeur    :", SENDER_EMAIL or "AUCUN")
    print(f"\nSur cet ordinateur  : http://localhost:{PORT}")
    print(f"Sur votre téléphone : http://{ip_locale()}:{PORT}   (même Wi-Fi)")
    print("Ctrl+C pour arrêter\n")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()