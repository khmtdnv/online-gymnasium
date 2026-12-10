#!/usr/bin/env python3
"""Generate private, fresh preview settings without reading an old environment.

init  — create /etc/online-gymnasium-v2 once: fresh secrets plus compose.json.
sync  — regenerate compose.json only, after the repository drifts; secrets stay.
check — prove the directory is private, billing is sandbox-only and compose.json
        still matches the committed topology.
"""
import argparse
import base64
import json
import os
import re
import secrets
import shutil
import stat
import subprocess
import sys
import tempfile
from pathlib import Path

import yaml

from manifest import compile_manifest, verify_manifest

ROOT = Path(__file__).resolve().parents[2]
ENV_DIR = Path('/etc/online-gymnasium-v2')
COMPOSE_NAME = 'compose.json'
ORIGIN = 'http://127.0.0.1:41821'
DB_SERVICES = ('schedule', 'gateway', 'journal', 'backoffice', 'homework', 'documents', 'pen', 'billing', 'notifications')
NAME = re.compile(r'^[A-Z_][A-Z_0-9]*$')
TEMPLATE = re.compile(r'(?:replace-with|change-me)', re.IGNORECASE)


def parse(path):
    pairs = {}
    for raw in path.read_text().splitlines():
        if not raw or raw.lstrip().startswith('#'):
            continue
        key, equals, value = raw.partition('=')
        scoped_db_key = path.name == 'postgres.env' and key in {
            f'OGV2_PG_{name}' for name in DB_SERVICES
        }
        if not equals or not (NAME.fullmatch(key) or scoped_db_key) or key in pairs:
            raise ValueError(f'Unsupported or duplicate assignment in {path.name}')
        pairs[key] = value
    return pairs


def build_values(root):
    """Run the tracked secret generator in a scratch copy; never print values."""
    with tempfile.TemporaryDirectory(prefix='og-v2-env-') as name:
        scratch = Path(name)
        original = root / 'tools/init_local_env.py'
        if original.is_symlink():
            raise ValueError('Generator cannot be a symlink')
        helper = scratch / 'tools/init_local_env.py'
        helper.parent.mkdir()
        shutil.copyfile(original, helper)
        for path in sorted((root / 'services').glob('*/.*.env.example')) + sorted((root / 'services').glob('*/.env.example')):
            if path.is_symlink():
                raise ValueError('Env template cannot be a symlink')
            target = scratch / path.relative_to(root)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, target)
        subprocess.run([sys.executable, '-B', str(helper)], check=True, stdout=subprocess.DEVNULL)
        settings = {path.parent.name + path.name: parse(path)
                    for path in scratch.glob('services/*/.*.env') if path.is_file()}
        settings.update({path.parent.name + path.name: parse(path)
                         for path in scratch.glob('services/*/.env')})

    db = {'POSTGRES_USER': 'og_v2_bootstrap', 'POSTGRES_DB': 'postgres',
          'POSTGRES_PASSWORD': secrets.token_hex(24), 'POSTGRES_INITDB_ARGS': '--auth-host=scram-sha-256'}
    for name in DB_SERVICES:
        db[f'OGV2_PG_{name}'] = settings.pop(f'{name}.postgres.env')['POSTGRES_PASSWORD']
    settings['postgres.env'] = db
    settings['gateway.env'].update(PUBLIC_ORIGIN=ORIGIN, REFRESH_COOKIE_SECURE='false', ENFORCE_TUITION_ACCESS='false')
    settings['backoffice.env'].update(BACKOFFICE_DEBUG='False', BACKOFFICE_CSRF_TRUSTED_ORIGINS=ORIGIN,
                                      BACKOFFICE_SECURE_COOKIES='False', BACKOFFICE_TRUST_PROXY='False')
    settings['billing.env'].update(PUBLIC_ORIGIN=ORIGIN, YOOKASSA_SHOP_ID='',
                                   YOOKASSA_SECRET_KEY='', BILLING_LOCAL_PREVIEW='false')
    kafka = settings['schedule.kafka.env']
    kafka.update(CLUSTER_ID=base64.urlsafe_b64encode(secrets.token_bytes(16)).decode().rstrip('='),
                 KAFKA_LISTENER_SECURITY_PROTOCOL_MAP='CONTROLLER:PLAINTEXT,PLAINTEXT:PLAINTEXT',
                 KAFKA_ADVERTISED_LISTENERS='PLAINTEXT://schedule-kafka:19092',
                 KAFKA_LISTENERS='CONTROLLER://:29093,PLAINTEXT://:19092',
                 KAFKA_LOG_DIRS='/var/lib/kafka/data', KAFKA_HEAP_OPTS='-Xms192m -Xmx352m',
                 KAFKA_LOG_RETENTION_HOURS='168', KAFKA_LOG_RETENTION_BYTES='67108864',
                 KAFKA_LOG_SEGMENT_BYTES='16777216')
    settings['documents.rabbitmq.env']['RABBITMQ_SERVER_ADDITIONAL_ERL_ARGS'] = '+S 2:2 +A 4'
    documents = settings['documents.env']
    documents.update(MINIO_ACCESS_KEY='documents-files', MINIO_SECRET_KEY=secrets.token_hex(24))
    settings['documents.minio.env'].update(MINIO_ENDPOINT='http://document-minio:9000',
        MINIO_BUCKET=documents['MINIO_BUCKET'], MINIO_ACCESS_KEY=documents['MINIO_ACCESS_KEY'],
        MINIO_SECRET_KEY=documents['MINIO_SECRET_KEY'])
    for filename, values in settings.items():
        for value in values.values():
            if TEMPLATE.search(value) or any(c in value for c in ('\x00', '\n', '\r')):
                raise ValueError(f'Unsafe value in {filename}')
    return settings


def compose_document(root):
    """Compile the bounded stack from the tracked contracts; refuse unreviewed drift."""
    base = yaml.safe_load((root / 'compose.yaml').read_text())
    document = compile_manifest(base)
    verify_manifest(document)
    return json.dumps(document, indent=2) + '\n'


def write_exclusive(path, text, mode=0o600):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, mode)
    with os.fdopen(fd, 'w') as stream:
        stream.write(text)


def write_settings(destination, settings):
    if destination.parent.resolve(strict=True) != destination.parent or destination.is_symlink():
        raise ValueError('Do not use a symlink for the secret directory')
    if destination.exists():
        raise FileExistsError('Refusing to overwrite an existing V2 secret directory')
    destination.mkdir(mode=0o700)
    for filename, pairs in sorted(settings.items()):
        if not re.fullmatch(r'[a-z0-9]+(?:[.-][a-z0-9]+)*\.env', filename):
            raise ValueError('Unsafe config filename')
        write_exclusive(destination / filename,
                        ''.join(f'{key}={value}\n' for key, value in pairs.items()))
    write_exclusive(destination / '.preview-only-v1', 'online-gymnasium-v2\n')


def write_compose(destination, root):
    """Create or atomically replace the compiled manifest; never touch secrets."""
    path = destination / COMPOSE_NAME
    if path.is_symlink() or not destination.is_dir():
        raise ValueError('Compose manifest must live in the private V2 directory')
    text = compose_document(root)
    if path.exists():
        if not path.is_file() or stat.S_IMODE(path.stat().st_mode) != 0o600 or path.stat().st_uid != os.geteuid():
            raise ValueError('Refusing to replace an unsafe compose manifest')
        temporary = destination / f'.{COMPOSE_NAME}.next'
        if temporary.exists():
            temporary.unlink()
        write_exclusive(temporary, text)
        os.replace(temporary, path)
    else:
        write_exclusive(path, text)


def check_directory(path):
    if path.resolve(strict=True) != path or stat.S_IMODE(path.stat().st_mode) != 0o700:
        raise ValueError('Unsafe preview secret directory')
    for file in path.iterdir():
        if file.is_symlink() or not file.is_file() or file.stat().st_uid != os.getuid() or stat.S_IMODE(file.stat().st_mode) != 0o600:
            raise ValueError('Insecure preview secret file')
    if (path / '.preview-only-v1').read_text() != 'online-gymnasium-v2\n':
        raise ValueError('Missing preview marker')
    billing = parse(path / 'billing.env')
    if billing.get('PUBLIC_ORIGIN') != ORIGIN or billing.get('YOOKASSA_SHOP_ID') != '' or billing.get('YOOKASSA_SECRET_KEY') != '':
        raise ValueError('External billing credentials are prohibited')
    mode = billing.get('BILLING_LOCAL_PREVIEW', 'false')
    if mode not in {'true', 'false'}:
        raise ValueError('Invalid local billing mode')
    if mode == 'true':
        db = parse(path / 'postgres.env')
        password = db.get('OGV2_PG_billing', '')
        if not re.fullmatch(r'[0-9a-f]{48}', password) or billing.get('DATABASE_URL') != (
            f'postgresql+asyncpg://billing:{password}@postgres:5432/billing'
        ):
            raise ValueError('Local settlement must use scoped V2 billing credentials')


def check_compose(path, root):
    """Fail closed when the compiled manifest no longer matches the repository."""
    document = path / COMPOSE_NAME
    if not document.is_file():
        raise ValueError('Missing compose.json; run bootstrap.py init or sync')
    text = document.read_text()
    expected = compose_document(root)
    if text != expected:
        raise ValueError('compose.json drifted from the repository; run bootstrap.py sync')
    verify_manifest(json.loads(text))


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('mode', choices=['init', 'sync', 'check'])
    mode = args.parse_args().mode
    if os.geteuid() != 0:
        raise SystemExit('Run as root; secrets belong to the isolated VPS configuration.')
    if mode == 'init':
        if ENV_DIR.exists() or ENV_DIR.is_symlink():
            raise SystemExit('Refusing to overwrite the existing V2 configuration.')
        write_settings(ENV_DIR, build_values(ROOT))
        write_compose(ENV_DIR, ROOT)
    elif mode == 'sync':
        check_directory(ENV_DIR)
        write_compose(ENV_DIR, ROOT)
    check_directory(ENV_DIR)
    check_compose(ENV_DIR, ROOT)
    print('V2_SECRETS_BOUNDARY_OK')
