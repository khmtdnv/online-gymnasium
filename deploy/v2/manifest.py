#!/usr/bin/env python3
"""Compile a deliberately closed VPS topology from the tracked service contracts."""
import collections
from copy import deepcopy
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PROJECT = 'online-gymnasium-v2'
ENV_DIR = f'/etc/{PROJECT}'
PORT = 41821
APP_DATABASES = {
    'schedule': 'schedule', 'gateway': 'gateway', 'journal': 'journal',
    'backoffice': 'backoffice', 'homework': 'homework', 'document': 'documents',
    'pen': 'pen', 'billing': 'billing', 'notifications': 'notifications',
}
DATABASE_ALIASES = {f'{name}-postgres' for name in APP_DATABASES}
STORES = {
    # Rebalanced 2026-12-10 from cgroup measurements: gateway-api was
    # cgroup-OOM-killed (uvicorn, 137 MiB) on its first user creation —
    # bcrypt + insert pushed it past the old 136 MiB API cap while stores
    # had large unused headroom (kafka 463/768, clickhouse 149/608,
    # redis 23/96, rabbitmq 86/256). MinIO caps stay at the 2026-12-09
    # values because they genuinely saturated 224 during init.
    'postgres': 448, 'schedule-kafka': 576, 'schedule-redis': 64,
    'analytics-clickhouse': 512, 'document-rabbitmq': 224,
    'homework-minio': 384, 'document-minio': 384,
}
JOBS = (
    'schedule-migrations', 'journal-migrations', 'gateway-migrations',
    'backoffice-migrations', 'analytics-audit-migrations', 'homework-migrations',
    'document-migrations', 'pen-migrations', 'billing-migrations',
    'notifications-migrations', 'homework-minio-init', 'document-minio-init',
    'backoffice-static',
)
APIS = {
    'schedule-api', 'journal-api', 'gateway-api', 'backoffice-api', 'analytics-api',
    'homework-api', 'document-api', 'pen-api', 'billing-api', 'notifications-api',
}
WORKERS = {
    'schedule-outbox-relay', 'schedule-cache-invalidator', 'analytics-worker',
    'analytics-audit-worker', 'homework-outbox-relay', 'journal-outbox-relay',
    'gateway-outbox-relay', 'backoffice-outbox-relay', 'notifications-worker',
    'document-outbox-relay', 'document-dispatcher', 'document-worker',
    'billing-outbox-relay', 'billing-reconcile', 'billing-invoices',
}
RUNTIME = APIS | WORKERS | {'web', 'frontend'}
VOL_NAMES = {'db', 'kafka', 'kafka_config', 'kafka_secrets', 'rabbitmq', 'analytics_clickhouse_data',
             'homework_minio_data', 'document_minio_data', 'backoffice_static'}
POSTGRES_INIT = './deploy/v2/postgres-init.sh:/docker-entrypoint-initdb.d/10-domain-databases.sh:ro'
CLICKHOUSE_LIMITS = './deploy/v2/clickhouse-budget.xml:/etc/clickhouse-server/config.d/og-v2-budget.xml:ro'
RABBIT_LIMITS = './deploy/v2/rabbitmq-budget.conf:/etc/rabbitmq/conf.d/90-og-v2-budget.conf:ro'
KAFKA_READY = './deploy/v2/kafka-ready.sh:/usr/local/lib/og-v2/kafka-ready.sh:ro'
KAFKA_HEALTH = {
    'test': ['CMD', '/usr/bin/timeout', '4s', '/bin/bash', '/usr/local/lib/og-v2/kafka-ready.sh'],
    'interval': '10s', 'timeout': '6s', 'retries': 8, 'start_period': '90s',
}
REPO_BINDS = {'./services/homework/minio:/init:ro', POSTGRES_INIT, CLICKHOUSE_LIMITS, RABBIT_LIMITS, KAFKA_READY}


def env_name(path):
    _, service, basename = Path(path).parts
    if not basename.startswith('.') or not basename.endswith('.env'):
        raise ValueError(f'Unexpected template path {path}')
    return f'{service}{basename}'


def limit(name):
    if name in STORES:
        return STORES[name]
    if name == 'backoffice-api':
        return 240
    if name in APIS:
        # FastAPI services idled at 96-121 MiB; the first write path
        # (bcrypt + DB insert) added ~27 MiB and killed gateway at 137.
        # 168 leaves 2x the observed spike above the largest idle usage.
        return 168
    if name == 'document-worker':
        return 224
    if name in WORKERS:
        return 104
    if name in JOBS:
        return 192
    if name in {'web', 'frontend'}:
        return 48
    raise ValueError(f'No memory budget for {name}')


def compile_manifest(base):
    source = base['services']
    recognized = set(RUNTIME) | set(JOBS) | (set(STORES) - {'postgres'}) | DATABASE_ALIASES | {'homework-cleanup'}
    if set(source) != recognized:
        raise ValueError(f'Review service inventory drift: {set(source) ^ recognized}')
    services = {}
    for name in sorted(set(source) - DATABASE_ALIASES - {'homework-cleanup'}):
        original = source[name]
        if set(original) - {'build', 'image', 'command', 'entrypoint', 'ports', 'volumes', 'env_file', 'healthcheck', 'depends_on', 'hostname', 'restart'}:
            raise ValueError(f'Review definition drift: {name}')
        if set(original.get('build', {})) - {'context'}:
            raise ValueError(f'Review build context changes: {name}')
        current = {k: v for k, v in original.items() if k not in {'ports', 'hostname', 'restart', 'env_file', 'depends_on'}}
        if 'build' in current:
            # Share the built image of a codebase across its API, jobs and workers.
            context = Path(current['build']['context'])
            if context.parent not in (Path('services'), Path('deploy')) or not (ROOT / context / 'Dockerfile').is_file():
                raise ValueError(f'Unexpected build context: {name}')
            current['image'] = f'og-v2/{context.name}:preview'
            if name in APIS | {'web', 'frontend'}:
                current['build'] = {'context': './' + context.as_posix()}
            else:
                current.pop('build')
            current['pull_policy'] = 'never'
        if original.get('env_file'):
            current['env_file'] = [f'{ENV_DIR}/{env_name(path)}' for path in original['env_file']]
        if original.get('depends_on'):
            current['depends_on'] = {('postgres' if dependency in DATABASE_ALIASES else dependency): value
                                     for dependency, value in original['depends_on'].items()}
        services[name] = current

    services['postgres'] = {
        'image': 'postgres:18.7', 'env_file': [f'{ENV_DIR}/postgres.env'],
        'command': ['postgres', '-c', 'shared_buffers=128MB', '-c', 'max_connections=80'],
        'healthcheck': {'test': ['CMD-SHELL', 'pg_isready -h 127.0.0.1 -U "$${POSTGRES_USER}" -d postgres && test -f "$${PGDATA}/.og-v2-initialized"'],
                        'interval': '5s', 'timeout': '3s', 'retries': 20, 'start_period': '10s'},
        'volumes': ['db:/var/lib/postgresql', POSTGRES_INIT],
    }
    services['schedule-kafka'].update(
        volumes=['kafka:/var/lib/kafka/data', 'kafka_config:/mnt/shared/config',
                 'kafka_secrets:/etc/kafka/secrets', KAFKA_READY],
        healthcheck=deepcopy(KAFKA_HEALTH),
    )
    services['schedule-redis']['command'] = ['redis-server', '--maxmemory', '48mb', '--maxmemory-policy', 'allkeys-lru', '--save', '', '--appendonly', 'no']
    services['analytics-clickhouse']['ulimits'] = {'nofile': {'soft': 32768, 'hard': 32768}}
    services['analytics-clickhouse']['volumes'].append(CLICKHOUSE_LIMITS)
    services['document-rabbitmq'].update(image='rabbitmq:4.1.8-alpine', volumes=['rabbitmq:/var/lib/rabbitmq', RABBIT_LIMITS], hostname='document-rabbitmq')
    services['document-minio-init'].update(env_file=[f'{ENV_DIR}/documents.minio.env'],
        entrypoint=['/bin/sh', '/init/init.sh'], command=[],
        volumes=['./services/homework/minio:/init:ro'])
    services['backoffice-api'].pop('volumes')  # built from Git, not an old live bind mount
    services['backoffice-api']['command'] = [
        'poetry', 'run', 'gunicorn', 'backoffice.wsgi:application', '--bind', '0.0.0.0:8000',
        '--workers', '1', '--threads', '4', '--timeout', '120', '--access-logfile', '-',
    ]
    worker = services['document-worker']['command']
    if not isinstance(worker, list) or 'worker' not in worker or any('concurrency' in arg for arg in worker):
        raise ValueError('Review Celery worker configuration')
    services['document-worker']['command'] = [*worker, '--concurrency=1', '--max-tasks-per-child=30']
    services['web']['ports'] = [f'127.0.0.1:{PORT}:80']

    for name, service in services.items():
        service['networks'] = {'core': {'aliases': sorted(DATABASE_ALIASES)} if name == 'postgres' else {}}
        if name == 'web':
            service['networks']['edge'] = {}
        service.update(mem_limit=f'{limit(name)}m', memswap_limit=f'{limit(name)}m',
                       pids_limit=384 if name in {'analytics-clickhouse', 'schedule-kafka'} else 128,
                       cpus=2 if name in STORES else 1,
                       restart='no' if name in JOBS else 'unless-stopped',
                       logging={'driver': 'json-file', 'options': {'max-size': '8m', 'max-file': '3'}},
                       security_opt=['no-new-privileges:true'])
    return {'name': PROJECT, 'services': services, 'volumes': {name: {} for name in sorted(VOL_NAMES)},
            'networks': {'core': {'internal': True}, 'edge': {}}}


def verify_manifest(manifest):
    services = manifest['services']
    if set(services) != set(STORES) | set(JOBS) | RUNTIME or manifest['name'] != PROJECT:
        raise ValueError('Project/service inventory mismatch')
    if manifest['networks'] != {'core': {'internal': True}, 'edge': {}} or manifest['volumes'] != dict.fromkeys(VOL_NAMES, {}):
        raise ValueError('External/misnamed networks or volumes')
    for name, service in services.items():
        if service.get('ports', []) != ([f'127.0.0.1:{PORT}:80'] if name == 'web' else []):
            raise ValueError(f'Non-loopback port at {name}')
        expected_nets = {'core', 'edge'} if name == 'web' else {'core'}
        if set(service['networks']) != expected_nets or set(service) & {'network_mode','privileged','cap_add','devices','pid','ipc','extra_hosts','environment','secrets'}:
            raise ValueError(f'Untrusted topology/config at {name}')
        if service.get('mem_limit') != f'{limit(name)}m' or service.get('memswap_limit') != service['mem_limit']:
            raise ValueError(f'No memory ceiling at {name}')
        for path in service.get('env_file', []):
            if Path(path).parent != Path(ENV_DIR):
                raise ValueError(f'Env path escaped at {name}')
        for bind in service.get('volumes', []):
            if bind not in REPO_BINDS and bind.split(':', 1)[0] not in VOL_NAMES:
                raise ValueError(f'Mount escaped at {name}')
    kafka = services['schedule-kafka']
    if kafka.get('healthcheck') != KAFKA_HEALTH or KAFKA_READY not in kafka.get('volumes', []):
        raise ValueError('Kafka must use the bounded readiness probe')
    counts = collections.Counter(service['image'] for service in services.values() if 'build' in service)
    if any(n != 1 for n in counts.values()) or set(counts) != {service['image'] for service in services.values() if service.get('pull_policy') == 'never'}:
        raise ValueError('Build image sharing mismatch')
    peak = sum(map(limit, set(STORES) | RUNTIME)) + max(map(limit, JOBS))
    # VPS totals ~7.75 GiB RAM; ~1.25 GiB goes to the OS, so caps may sum to at
    # most 6360 MiB (94% of the remainder) before the runtime availability checks
    # in run-preview.py become the live guard. 2026-12-10 rebalance after the
    # gateway cgroup OOM kill on first user creation (bcrypt + insert reached
    # 137 MiB against a 136 MiB API cap): API caps 136 -> 168 (FastAPI idled at
    # 96-121), backoffice 192 -> 240; paid for by kafka 768 -> 576 (measured
    # 463), clickhouse 608 -> 512 (149), redis 96 -> 64 (23), rabbitmq 256 ->
    # 224 (86). MinIO stays at the 2026-12-09 rebalance (384, genuinely
    # saturated at 224 during init). Peak caps-sum is 6312.
    if peak > 6360:
        raise ValueError(f'VPS memory budget exceeded: {peak} MiB')
    return peak


if __name__ == '__main__':
    import yaml

    result = compile_manifest(yaml.safe_load((ROOT / 'compose.yaml').read_text()))
    verify_manifest(result)
    print(json.dumps(result, indent=2, ensure_ascii=False))
