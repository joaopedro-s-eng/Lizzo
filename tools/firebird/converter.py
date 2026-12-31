"""Processa uma cópia efêmera em um contêiner sem rede nem volumes da loja."""
import json
import os
import shutil
import sys
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path

from firebird.driver import Isolation, TraAccessMode, connect, create_database, driver_config, tpb

if os.environ.get("LIZZO_JOB_DIR"):
    # Evita a execução de ferramentas do sistema para localizar o cliente nativo.
    driver_config.fb_client_library.value = "/usr/lib/" + os.uname().machine + "-linux-gnu/libfbclient.so.2"

DB = Path(os.environ.get("LIZZO_JOB_DIR", "/tmp")) / "cadastros.fdb"
OPTIONS = {"user": "SYSDBA", "charset": "UTF8"}
FORMAT = "lizzo.cadastros.v1"
MAX_RECORDS = 10_000
MAX_PACKET = 10 * 1024 * 1024
TEXT = "VARCHAR(260)"
MONEY = "NUMERIC(11,2)"
QUANTITY = "NUMERIC(12,3)"
COMMON = {"nome": "VARCHAR(120)", "categoria": TEXT, "observacoes": "VARCHAR(2000)"}
CONTACT = {**COMMON, "telefone": TEXT, "email": TEXT, "endereco": TEXT}
MODEL = {
    "fornecedores": CONTACT,
    "clientes": CONTACT,
    "produtos": {
        **COMMON, "sku": TEXT, "gtin": TEXT, "marca": TEXT, "unidade": "VARCHAR(32)",
        "preco": MONEY, "custo": MONEY, "saldo": QUANTITY, "minimo": QUANTITY,
        "fornecedor": "VARCHAR(120)", "lote": TEXT, "validade": "DATE",
    },
}
REQUIRED = {"nome", "preco"}


class InvalidData(Exception):
    pass


def quoted(name):
    return '"' + name.replace('"', '""') + '"'


def catalog(cursor):
    # Somente tabelas físicas e colunas escalares armazenadas, sem views ou expressões.
    cursor.execute("""
        SELECT TRIM(TRAILING FROM r.RDB$RELATION_NAME), TRIM(TRAILING FROM c.RDB$FIELD_NAME)
        FROM RDB$RELATIONS r
        JOIN RDB$RELATION_FIELDS c ON c.RDB$RELATION_NAME = r.RDB$RELATION_NAME
        JOIN RDB$FIELDS f ON f.RDB$FIELD_NAME = c.RDB$FIELD_SOURCE
        WHERE COALESCE(r.RDB$SYSTEM_FLAG,0) = 0 AND r.RDB$RELATION_TYPE = 0
          AND r.RDB$VIEW_BLR IS NULL AND r.RDB$EXTERNAL_FILE IS NULL
          AND f.RDB$COMPUTED_BLR IS NULL AND f.RDB$DIMENSIONS IS NULL
          AND f.RDB$FIELD_TYPE IN (7,8,10,12,14,16,27,35,37)
        ORDER BY 1, c.RDB$FIELD_POSITION
    """)
    tables = {}
    for table, column in cursor:
        tables.setdefault(table, []).append(column)
    return tables


def convert_value(field, kind, value):
    if value is None or (isinstance(value, str) and not value.strip()):
        if field in REQUIRED:
            raise ValueError()
        return None
    if kind in (MONEY, QUANTITY):
        number = Decimal(str(value).strip().replace(",", "."))
        scale = 2 if kind == MONEY else 3
        if not number.is_finite() or not 0 <= number < 10**9 or number != round(number, scale):
            raise ValueError()
        return number
    if kind == "DATE":
        if isinstance(value, datetime):
            return value.date()
        return date.fromisoformat(str(value))
    text = str(value).strip()
    if len(text) > int(kind[8:-1]) or "\x00" in text:
        raise ValueError()
    return text


def values(section, item, line):
    for field, kind in MODEL[section].items():
        try:
            yield field, convert_value(field, kind, item.get(field))
        except (ValueError, TypeError, InvalidOperation, OverflowError) as cause:
            raise InvalidData(f"{section}, linha {line} · confira o campo {field}.") from cause


def write_database(packet):
    if not isinstance(packet, dict) or packet.get("formato") != FORMAT or set(packet) - MODEL.keys() - {"formato"}:
        raise InvalidData("Selecione um pacote de cadastros do Lizzo.")
    with create_database(DB, **OPTIONS) as conn:
        for section, model in MODEL.items():
            definitions = [quoted(k.upper()) + " " + kind + (" NOT NULL" if k in REQUIRED else "")
                           for k, kind in model.items()]
            conn.execute_immediate(f"CREATE TABLE {section.upper()} ({', '.join(definitions)})")
        conn.commit()
        cursor = conn.cursor()
        total = 0
        for section, model in MODEL.items():
            rows = packet.get(section, [])
            if not isinstance(rows, list) or len(rows) + total > MAX_RECORDS:
                raise InvalidData("Confira o formato e o limite de 10 mil cadastros.")
            total += len(rows)
            placeholders = ", ".join("?" for _ in model)
            sql = f"INSERT INTO {section.upper()} VALUES ({placeholders})"
            for i, row in enumerate(rows, 1):
                if not isinstance(row, dict) or set(row) - model.keys():
                    raise InvalidData(f"{section}, linha {i} · campos desconhecidos.")
                cursor.execute(sql, [v for _, v in values(section, row, i)])
        if total:
            conn.commit()
    with DB.open("rb") as saved:
        shutil.copyfileobj(saved, sys.stdout.buffer)


def extract(cursor, tables, mapping):
    if not isinstance(mapping, dict) or not mapping or set(mapping) - MODEL.keys():
        raise InvalidData("Escolha pelo menos uma tabela.")
    packet = {"formato": FORMAT}
    remaining = MAX_RECORDS
    for section, spec in mapping.items():
        table, columns = spec["table"], spec["fields"]
        model = MODEL[section]
        if (table not in tables or not isinstance(columns, dict) or set(columns) - model.keys()
                or not REQUIRED.intersection(model).issubset(columns)
                or any(name not in tables[table] for name in columns.values())):
            raise InvalidData(f"Confira as associações em {section}.")
        # Os únicos identificadores aceitos vêm do catálogo desta mesma cópia.
        selection = ", ".join(quoted(name) for name in columns.values())
        sql = f"SELECT FIRST {remaining + 1} {selection} FROM {quoted(table)}"
        params = []
        if "company" in spec:
            column = spec["company"]["column"]
            code = spec["company"]["value"].strip()
            if column not in tables[table] or not 1 <= len(code) <= 100:
                raise InvalidData(f"Confira o filtro de empresa em {section}.")
            sql += f" WHERE TRIM(CAST({quoted(column)} AS VARCHAR(260))) = ?"
            params.append(code)
        cursor.execute(sql, params)
        exported = packet[section] = []
        for i, row in enumerate(cursor, 1):
            if not remaining:
                raise InvalidData("Limite de 10 mil cadastros. Reduza a seleção de tabelas.")
            fields = values(section, dict(zip(columns, row)), i)
            exported.append({k: v for k, v in fields if v is not None})
            remaining -= 1
    if remaining == MAX_RECORDS:
        raise InvalidData("Nenhum cadastro encontrado nas tabelas escolhidas.")
    return packet


def as_json(value):
    if isinstance(value, Decimal):
        return float(value)
    return value.isoformat()


def main():
    source = sys.stdin.buffer
    options = json.loads(source.readline(16384))
    if options.get("action") not in ("inspect", "import", "export"):
        raise InvalidData("Ação de conversão inválida.")
    if options["action"] == "export":
        write_database(json.load(source, parse_float=Decimal))
        return
    with DB.open("xb") as copy:
        shutil.copyfileobj(source, copy)
    with connect(DB, **OPTIONS, no_db_triggers=True, no_gc=True) as conn:
        conn.begin(tpb(Isolation.SNAPSHOT, access_mode=TraAccessMode.READ))
        cursor = conn.cursor()
        tables = catalog(cursor)
        if options["action"] == "inspect":
            result = {"tables": tables, "model": MODEL, "required": sorted(REQUIRED)}
        else:
            result = extract(cursor, tables, options["mapping"])
        conn.rollback()
    payload = json.dumps(result, ensure_ascii=False, default=as_json, separators=(",", ":")).encode()
    if len(payload) > MAX_PACKET:
        raise InvalidData("Pacote maior que 10 MB. Reduza a seleção.")
    sys.stdout.buffer.write(payload)


if __name__ == "__main__":
    try:
        main()
    except InvalidData as error:
        print(error, file=sys.stderr)
        sys.exit(2)
    except Exception:
        # Erros do driver podem conter dados do cliente, comandos ou caminhos locais.
        print("Não foi possível converter. Confira o formato, a versão e a integridade da cópia.", file=sys.stderr)
        sys.exit(1)
