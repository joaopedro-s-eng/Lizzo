"""Credenciais curtas para uma operação e um corpo exato, sem cookies da loja."""
import base64
import hmac
import json
import os
import re
from time import time
from urllib.parse import urlsplit

ORIGIN = os.environ["LIZZO_APP_URL"].rstrip("/")
KEY = os.environ["LIZZO_FIREBIRD_SECRET"].encode()
URL = urlsplit(ORIGIN)
if not (re.fullmatch(rb"[!-~]{32,256}", KEY)
        and (URL.scheme == "https" or URL.scheme == "http" and URL.hostname in {"127.0.0.1", "localhost"})
        and URL.hostname and not (URL.username or URL.password or URL.query or URL.path or URL.fragment)):
    raise RuntimeError("Confira a origem do Lizzo e o segredo do conversor.")

ACTIONS = {"inspect", "import", "export", "template"}
SECTIONS = {"produtos", "clientes", "fornecedores"}
MIB = 1024 * 1024
HEADER = 16 * 1024
used = {}


class Rejected(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


def authorize(header, action):
    invalid = Rejected(403, "Autorização inválida ou vencida. Tente novamente.")
    if len(header) > 2048 or not header.startswith("Bearer "):
        raise invalid
    data, _, signature = header[7:].partition(".")
    mac = hmac.digest(KEY, data.encode(), "sha256")
    if not hmac.compare_digest(base64.urlsafe_b64encode(mac).rstrip(b"="), signature.encode()):
        raise invalid
    claims = json.loads(base64.urlsafe_b64decode(data + "==="))
    now = int(time())
    if (claims["v"] != 1 or claims["origin"] != ORIGIN or claims["action"] != action
            or not now < claims["exp"] <= now + 135 or claims["nonce"] in used):
        raise invalid
    if not 0 < claims["size"] <= limit(action) + HEADER:
        raise Rejected(413, "O arquivo excede o limite da conversão.")
    # Uma instância mantém uma única fila e nenhum dado do arquivo entre pedidos.
    for nonce, expiry in list(used.items()):
        if expiry <= now:
            del used[nonce]
    used[claims["nonce"]] = claims["exp"]
    return claims


def limit(action):
    return (128 if action in {"inspect", "import"} else 10) * MIB


def prepare(stream, claims):
    """Valida a moldura antes de entregar os dados ao leitor nativo."""
    action = claims["action"]
    stream.seek(0)
    line = stream.readline(HEADER)
    size = claims["size"] - len(line)
    if not line.endswith(b"\n") or not 0 < size <= limit(action):
        raise Rejected(413, "Confira o arquivo e o tamanho do mapeamento.")
    command = json.loads(line)
    allowed = set(claims["sections"])
    if not allowed.issubset(SECTIONS):
        raise Rejected(403, "Seleção de cadastros inválida.")
    if action == "import":
        if (set(command) != {"action", "mapping"} or command["action"] != "import"
                or not allowed or set(command["mapping"]) != allowed):
            raise Rejected(403, "Confira as tabelas selecionadas.")
    elif action == "inspect":
        if command != {"action": "inspect"} or allowed:
            raise Rejected(403, "Arquivo de inspeção inválido.")
    else:
        if command != {"action": "export"}:
            raise Rejected(403, "Exportação inválida.")
        packet = json.loads(stream.read())
        if not isinstance(packet, dict) or packet.get("formato") != "lizzo.cadastros.v1":
            raise Rejected(400, "Pacote de cadastros inválido.")
        if action == "template" and packet != {"formato": "lizzo.cadastros.v1"}:
            raise Rejected(403, "O modelo deve estar vazio.")
        if action == "export" and (not allowed or set(packet) != allowed | {"formato"}):
            raise Rejected(403, "Seleção de exportação inválida.")
    stream.seek(0)
