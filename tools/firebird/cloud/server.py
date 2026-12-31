"""Endpoint para conversões efêmeras. A API do Lizzo é a única emissora de autorizações."""
import asyncio
import ctypes
import hashlib
import hmac
import json
import os
from tempfile import TemporaryFile

import uvicorn

from .process import convert
from .ticket import ACTIONS, ORIGIN, Rejected, authorize, prepare

active = asyncio.Lock()


async def upload(receive, stream, claims):
    digest = hashlib.sha256()
    while True:
        event = await receive()
        if event["type"] == "http.disconnect":
            raise ConnectionAbortedError
        chunk = event["body"]
        if stream.tell() + len(chunk) > claims["size"]:
            raise Rejected(413, "Tamanho diferente do autorizado.")
        digest.update(chunk)
        stream.write(chunk)
        if not event.get("more_body"):
            break
    if stream.tell() != claims["size"] or not hmac.compare_digest(digest.hexdigest(), claims["sha256"]):
        raise Rejected(403, "O arquivo ou a seleção mudou. Selecione a cópia novamente.")
    prepare(stream, claims)


async def app(scope, receive, send):
    headers = dict(scope["headers"])
    origin = headers.get(b"origin", b"").decode("latin1")
    response_headers = [(b"cache-control", b"no-store"), (b"vary", b"Origin"),
                        (b"x-content-type-options", b"nosniff")]
    if origin == ORIGIN:
        response_headers.append((b"access-control-allow-origin", ORIGIN.encode()))

    async def respond(status, message=""):
        body = json.dumps({"error": message}, ensure_ascii=False).encode() if message else b""
        await send({"type": "http.response.start", "status": status, "headers": [
            *response_headers, (b"content-type", b"application/json; charset=utf-8")]})
        await send({"type": "http.response.body", "body": body})

    path, method = scope["path"], scope["method"]
    if path == "/health" and method == "GET":
        return await respond(204)
    if origin != ORIGIN:
        return await respond(403, "Origem não permitida.")
    action = path.removeprefix("/v1/")
    if not path.startswith("/v1/") or action not in ACTIONS or scope["query_string"]:
        return await respond(404, "Operação desconhecida.")
    if method == "OPTIONS":
        response_headers.extend([(b"access-control-allow-methods", b"POST"),
                                 (b"access-control-allow-headers", b"authorization, content-type"),
                                 (b"access-control-max-age", b"600")])
        return await respond(204)
    if method != "POST" or headers.get(b"content-type") != b"application/octet-stream":
        return await respond(400, "Envie uma cópia pelo Lizzo.")
    if active.locked():
        return await respond(429, "Conversor ocupado. Aguarde um momento e tente novamente.")
    async with active:
        try:
            claims = authorize(headers.get(b"authorization", b"").decode("latin1"), action)
            if b"content-length" in headers and int(headers[b"content-length"]) != claims["size"]:
                raise Rejected(413, "Tamanho diferente do autorizado.")
            # Arquivos anônimos com descritores privados, liberados inclusive em falhas.
            # O filho lê o descritor do sistema. Um seek em BufferedRandom pode
            # mover só o cursor do Python e deixar o descritor após o cabeçalho.
            with TemporaryFile(buffering=0) as source, TemporaryFile(buffering=0) as result:
                await asyncio.wait_for(upload(receive, source, claims), timeout=180)
                await convert(source, result, action)
                mime = b"application/octet-stream" if action in {"template", "export"} else b"application/json"
                await send({"type": "http.response.start", "status": 200, "headers": [
                    *response_headers, (b"content-type", mime),
                    (b"content-length", str(os.fstat(result.fileno()).st_size).encode())]})
                while block := result.read(256 * 1024):
                    await send({"type": "http.response.body", "body": block, "more_body": True})
                await send({"type": "http.response.body", "body": b""})
        except Rejected as error:
            await respond(error.status, str(error))
        except TimeoutError:
            await respond(504, "Tempo de conversão esgotado. Tente uma cópia menor.")
        except ConnectionError:
            return
        except (ValueError, TypeError, KeyError, RecursionError):
            await respond(400, "Dados de conversão inválidos.")
        except Exception:
            await respond(500, "Conversor indisponível. Tente novamente.")


if __name__ == "__main__":
    # Restringe a leitura do ambiente do processo HTTP pelo filho sem privilégios.
    if ctypes.CDLL(None).prctl(4, 0, 0, 0, 0):
        raise RuntimeError("Não foi possível isolar as credenciais.")
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ["PORT"]), lifespan="off",
                access_log=False, ws="none", proxy_headers=False, limit_concurrency=16)
