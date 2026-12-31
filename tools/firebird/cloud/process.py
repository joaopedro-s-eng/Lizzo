"""Entrega um stream conferido ao Firebird sem repassar o ambiente do servidor."""
import asyncio
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from .ticket import MIB, Rejected

WORKER = Path(__file__).with_name("worker.py").resolve()


async def convert(source, output, action):
    with TemporaryDirectory(prefix="lizzo-") as folder:
        env = {"LIZZO_JOB_DIR": folder, "TMPDIR": folder, "FIREBIRD_TMP": folder,
               "HOME": folder, "LANG": "C.UTF-8", "PATH": "/usr/local/bin:/usr/bin:/bin"}
        job = await asyncio.create_subprocess_exec(
            sys.executable, "-I", "-B", str(WORKER), cwd=folder, env=env,
            stdin=source, stdout=output, stderr=asyncio.subprocess.PIPE,
        )
        try:
            _, errors = await asyncio.wait_for(job.communicate(), timeout=120)
        finally:
            if job.returncode is None:
                job.kill()
                await job.wait()
        if job.returncode == 2:
            # Apenas as mensagens de validação do conversor são públicas.
            raise Rejected(422, errors[:320].decode("utf-8", errors="replace").strip())
        maximum = (128 if action in {"export", "template"} else 10) * MIB
        if job.returncode or not 0 < output.tell() <= maximum:
            raise Rejected(422, "Não foi possível converter. Confira o formato, a versão e a integridade da cópia.")
        output.seek(0)
