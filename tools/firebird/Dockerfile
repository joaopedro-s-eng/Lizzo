FROM python:3.12-slim-trixie AS base
RUN apt-get update && apt-get install -y --no-install-recommends firebird3.0-server-core firebird4.0-server-core libfbclient2 \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --no-cache-dir firebird-driver==2.1.2
# A ordem dos provedores define o formato de criação (ODS 12) e permite ler ODS 13.0.
RUN cd /usr/lib/*/firebird && cp 3.0/plugins/libEngine12.so 4.0/plugins/ \
    && sed -i 's/^Providers = .*/Providers = Engine12,Engine13/' /etc/firebird/4.0/firebird.conf
ENV PYTHONDONTWRITEBYTECODE=1
WORKDIR /opt/lizzo
COPY converter.py .
FROM base AS local
USER 65534:65534
ENTRYPOINT ["python", "converter.py"]

FROM base AS hosted
RUN pip install --no-cache-dir uvicorn==0.58.0 h11==0.16.0 click==8.5.1 \
    && python -c 'import ctypes; ctypes.CDLL("libseccomp.so.2")'
COPY cloud/ ./cloud/
USER 65534:65534
ENV PORT=8080
CMD ["python", "-m", "cloud.server"]
