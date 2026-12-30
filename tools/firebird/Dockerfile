FROM python:3.12-slim-trixie
RUN apt-get update && apt-get install -y --no-install-recommends firebird3.0-server-core firebird4.0-server-core libfbclient2 \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --no-cache-dir firebird-driver==2.1.2
# A ordem dos provedores define o formato de criação (ODS 12) e permite ler ODS 13.0.
RUN cd /usr/lib/*/firebird && cp 3.0/plugins/libEngine12.so 4.0/plugins/ \
    && sed -i 's/^Providers = .*/Providers = Engine12,Engine13/' /etc/firebird/4.0/firebird.conf
ENV PYTHONDONTWRITEBYTECODE=1
WORKDIR /opt/lizzo
COPY converter.py .
USER 65534:65534
ENTRYPOINT ["python", "converter.py"]
