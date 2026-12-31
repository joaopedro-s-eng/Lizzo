"""Uma conversão por processo. O consumo de CPU, memória e arquivos é limitado."""
import ctypes
import errno
import resource
import runpy
from pathlib import Path


def isolate():
    mib = 1024 * 1024
    for limit, value in [
        (resource.RLIMIT_CORE, 0), (resource.RLIMIT_CPU, 90),
        (resource.RLIMIT_AS, 768 * mib), (resource.RLIMIT_FSIZE, 160 * mib),
        (resource.RLIMIT_NOFILE, 128),
    ]:
        resource.setrlimit(limit, (value, value))
    # A API HTTP precisa de rede. O processo que abre o FDB não herda sockets
    # nem pode abrir conexões. Se o host não aceitar o filtro, falhe fechado.
    lib = ctypes.CDLL("libseccomp.so.2")
    lib.seccomp_init.restype = ctypes.c_void_p
    lib.seccomp_rule_add.argtypes = (ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int, ctypes.c_uint)
    lib.seccomp_load.argtypes = lib.seccomp_release.argtypes = (ctypes.c_void_p,)
    context = lib.seccomp_init(0x7fff0000)  # SCMP_ACT_ALLOW
    if not context:
        raise RuntimeError("Filtro indisponível.")
    try:
        for name in (b"socket", b"connect", b"bind", b"listen", b"accept", b"accept4",
                     b"ptrace", b"process_vm_readv", b"process_vm_writev", b"execve", b"execveat"):
            number = lib.seccomp_syscall_resolve_name(name)
            if number < 0 or lib.seccomp_rule_add(context, 0x50000 | errno.EPERM, number, 0):
                raise RuntimeError("Regra indisponível.")
        if lib.seccomp_load(context):
            raise RuntimeError("Filtro indisponível.")
    finally:
        lib.seccomp_release(context)


if __name__ == "__main__":
    isolate()
    runpy.run_path(str(Path(__file__).parent.parent / "converter.py"), run_name="__main__")
