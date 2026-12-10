"""Local boundary tests; never require a server, credentials or Docker mutation."""
from copy import deepcopy
from pathlib import Path
import importlib
import shutil
import socket
import struct
import subprocess as sp
import tempfile
import types
import unittest
import json
from urllib.parse import urlsplit

import yaml

import bootstrap
import manifest


class PreviewContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        base = yaml.safe_load((manifest.ROOT / 'compose.yaml').read_text())
        cls.base = base
        cls.topology = manifest.compile_manifest(deepcopy(base))
        cls.settings = bootstrap.build_values(bootstrap.ROOT)

    def test_scoped_manifest_keeps_domains_and_workers(self):
        budget = manifest.verify_manifest(self.topology)
        self.assertLessEqual(budget, 6360)
        self.assertEqual(budget, 6312)
        services = self.topology['services']
        # 2026-12-09: both MinIO stores measured pinned at the old 224 MiB
        # ceiling (160 memory.max events, OOM restart during init).
        # 2026-12-10: gateway was cgroup-OOM-killed at 137 MiB on first user
        # creation, so API caps rose 136 -> 168 / backoffice 192 -> 240 paid
        # for by kafka/clickhouse/redis/rabbitmq headroom.
        self.assertEqual({name: manifest.limit(name) for name in
                          ('homework-minio', 'document-minio', 'postgres', 'document-rabbitmq',
                           'schedule-kafka', 'schedule-redis', 'analytics-clickhouse',
                           'gateway-api', 'backoffice-api')},
                         {'homework-minio': 384, 'document-minio': 384,
                          'postgres': 448, 'document-rabbitmq': 224,
                          'schedule-kafka': 576, 'schedule-redis': 64,
                          'analytics-clickhouse': 512,
                          'gateway-api': 168, 'backoffice-api': 240})
        for name in ('postgres', 'homework-minio', 'document-minio', 'document-rabbitmq',
                     'schedule-kafka', 'schedule-redis', 'analytics-clickhouse',
                     'gateway-api', 'backoffice-api'):
            self.assertEqual(services[name]['mem_limit'], f'{manifest.limit(name)}m')
        services = self.topology['services']
        self.assertEqual(set(services), (set(self.base['services']) - manifest.DATABASE_ALIASES - {'homework-cleanup'}) | {'postgres'})
        self.assertEqual(services['postgres']['networks']['core']['aliases'], sorted(manifest.DATABASE_ALIASES))
        for name in manifest.APIS - {'backoffice-api'}:
            self.assertEqual(services[name]['command'], self.base['services'][name]['command'])
        for name in manifest.JOBS:
            self.assertEqual(services[name]['restart'], 'no')
        used = {Path(path).name for service in services.values() for path in service.get('env_file', [])}
        self.assertEqual(used, set(self.settings))

    def test_rejects_bad_isolation_and_dependency_drift(self):
        for mutation in (
            lambda s: s['services']['web'].update(ports=['0.0.0.0:41821:80']),
            lambda s: s['services']['billing-api']['networks'].update(edge={}),
            lambda s: s['services']['gateway-api'].update(volumes=['/opt/online-gymnasium:/app']),
            lambda s: s['networks']['core'].update(internal=False),
            lambda s: s['services']['journal-api'].update(env_file=['/opt/online-gymnasium/.env']),
            lambda s: s['services']['document-worker'].pop('mem_limit'),
        ):
            with self.subTest(mutation=mutation):
                bad = deepcopy(self.topology)
                mutation(bad)
                with self.assertRaises((ValueError, KeyError)):
                    manifest.verify_manifest(bad)
        bad = deepcopy(self.base)
        bad['services']['foreign-api'] = {'image':'anything'}
        with self.assertRaises(ValueError):
            manifest.compile_manifest(bad)

    @unittest.skipUnless(shutil.which('bash') and shutil.which('od'), 'Probe requires bash and od')
    def test_kafka_readiness_requires_a_complete_protocol_response(self):
        # The listener sends an ApiVersions v0 response, not just a TCP SYN/ACK.
        valid = struct.pack('!i4shi3h', 16, b'OGV2', 0, 1, 18, 0, 4)
        variants = (
            (valid, True), (b'', False), (valid[:-1], False),
            (valid.replace(b'OGV2', b'FAIL'), False),
            (valid[:8] + b'\x00\x23' + valid[10:], False),
            (valid[:3] + b'\x0f' + valid[4:], False),
            (struct.pack('!i4shi', 10, b'OGV2', 0, 0), False),
        )
        probe = manifest.ROOT / 'deploy/v2/kafka-ready.sh'
        for response, ok in variants:
            with self.subTest(response=response), socket.socket() as listener:
                listener.bind(('127.0.0.1', 0))
                listener.listen(1)
                listener.settimeout(4)
                with sp.Popen(['bash', str(probe), str(listener.getsockname()[1])]) as process:
                    client, _ = listener.accept()
                    with client, client.makefile('rb') as request:
                        client.settimeout(4)
                        self.assertEqual(request.read(14), struct.pack('!ihh4sh', 10, 18, 0, b'OGV2', 0))
                        client.sendall(response)
                        client.shutdown(socket.SHUT_WR)
                        self.assertEqual(process.wait(timeout=4) == 0, ok)
        kafka = self.topology['services']['schedule-kafka']
        self.assertIn(manifest.KAFKA_READY, kafka['volumes'])
        self.assertEqual(kafka['healthcheck']['test'][:3], ['CMD', '/usr/bin/timeout', '4s'])
        changed = deepcopy(self.topology)
        changed['services']['schedule-kafka']['healthcheck']['test'] = ['CMD', 'true']
        with self.assertRaisesRegex(ValueError, 'bounded readiness probe'):
            manifest.verify_manifest(changed)

    def test_new_credentials_match_only_intended_resources(self):
        s = self.settings
        again = bootstrap.build_values(bootstrap.ROOT)
        self.assertEqual(s['billing.env']['YOOKASSA_SHOP_ID'], '')
        self.assertEqual(s['billing.env']['YOOKASSA_SECRET_KEY'], '')
        self.assertNotEqual(s['gateway.env']['JWT_SECRET'], again['gateway.env']['JWT_SECRET'])
        self.assertNotEqual(s['schedule.kafka.env']['CLUSTER_ID'], again['schedule.kafka.env']['CLUSTER_ID'])
        self.assertEqual(len({s['postgres.env'][f'OGV2_PG_{name}'] for name in bootstrap.DB_SERVICES}), 9)
        for name in bootstrap.DB_SERVICES:
            if name == 'backoffice':
                self.assertEqual(s[f'{name}.env']['BACKOFFICE_DB_PASSWORD'], s['postgres.env'][f'OGV2_PG_{name}'])
                self.assertEqual(s[f'{name}.env']['BACKOFFICE_DB_HOST'], 'backoffice-postgres')
            else:
                url = urlsplit(s[f'{name}.env']['DOCUMENT_DATABASE_URL' if name == 'documents' else 'DATABASE_URL'])
                self.assertEqual((url.username, url.password, url.path), (name, s['postgres.env'][f'OGV2_PG_{name}'], f'/{name}'))
                self.assertEqual(url.hostname, f'{"document" if name == "documents" else name}-postgres')
        for name in ['homework','documents']:
            for field in ['MINIO_ACCESS_KEY','MINIO_SECRET_KEY','MINIO_BUCKET']:
                self.assertEqual(s[f'{name}.env'][field], s[f'{name}.minio.env'][field])
            endpoints = [s[key]['MINIO_ENDPOINT'].removeprefix('http://') for key in (f'{name}.env', f'{name}.minio.env')]
            self.assertEqual(len(set(endpoints)), 1)
            self.assertNotEqual(s[f'{name}.env']['MINIO_SECRET_KEY'], s[f'{name}.minio.env']['MINIO_ROOT_PASSWORD'])

    def test_private_secret_directory_no_overwrite(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / 'private'
            bootstrap.write_settings(path, self.settings)
            bootstrap.check_directory(path)
            with self.assertRaises(FileExistsError):
                bootstrap.write_settings(path, self.settings)
            (path / 'billing.env').chmod(0o644)
            with self.assertRaises(ValueError):
                bootstrap.check_directory(path)

    def test_local_billing_requires_the_v2_database_and_no_external_keys(self):
        def check(**overrides):
            with tempfile.TemporaryDirectory() as root:
                path = Path(root) / 'private'
                settings = deepcopy(self.settings)
                password = settings['postgres.env']['OGV2_PG_billing']
                settings['billing.env'].update(
                    BILLING_LOCAL_PREVIEW='true',
                    DATABASE_URL=f'postgresql+asyncpg://billing:{password}@postgres:5432/billing',
                )
                settings['billing.env'].update(overrides)
                bootstrap.write_settings(path, settings)
                bootstrap.check_directory(path)

        check()
        for overrides in (
            {'BILLING_LOCAL_PREVIEW': 'yes'},
            {'YOOKASSA_SHOP_ID': 'external'},
            {'YOOKASSA_SECRET_KEY': 'external'},
            {'PUBLIC_ORIGIN': 'https://example.test'},
            {'DATABASE_URL': f'postgresql+asyncpg://billing:{self.settings["postgres.env"]["OGV2_PG_billing"]}@billing-postgres:5432/billing'},
            {'DATABASE_URL': 'postgresql+asyncpg://billing:wrong@postgres:5432/billing'},
        ):
            with self.subTest(setting=next(iter(overrides))), self.assertRaises(ValueError):
                check(**overrides)

    def test_compose_manifest_lifecycle(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / 'private'
            bootstrap.write_settings(path, self.settings)
            bootstrap.write_compose(path, bootstrap.ROOT)
            bootstrap.check_directory(path)
            bootstrap.check_compose(path, bootstrap.ROOT)
            # Simulate a hand-edited or drifted manifest: check must fail closed.
            document = path / bootstrap.COMPOSE_NAME
            drifted = json.loads(document.read_text())
            drifted['services']['web']['ports'] = ['0.0.0.0:80:80']
            document.write_text(json.dumps(drifted, indent=2) + '\n')
            document.chmod(0o600)
            with self.assertRaises(ValueError):
                bootstrap.check_compose(path, bootstrap.ROOT)
            # sync rebuilds only the manifest: secrets stay untouched.
            before = (path / 'gateway.env').read_text()
            bootstrap.write_compose(path, bootstrap.ROOT)
            self.assertEqual(before, (path / 'gateway.env').read_text())
            bootstrap.check_compose(path, bootstrap.ROOT)
            (document).chmod(0o644)
            with self.assertRaises(ValueError):
                bootstrap.write_compose(path, bootstrap.ROOT)

    @unittest.skipUnless(shutil.which('docker'), 'Compose CLI is not installed')
    def test_compose_cli_accepts_manifest_without_starting_anything(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / 'private'
            bootstrap.write_settings(path, self.settings)
            contents = json.dumps(self.topology).replace(manifest.ENV_DIR, str(path))
            location = Path(root) / 'compose.json'
            location.write_text(contents)
            p = sp.run(['docker','compose','--project-directory',str(manifest.ROOT),'-f',str(location),'config','--quiet'],
                       capture_output=True,text=True,timeout=30)
            self.assertEqual(p.returncode,0,'Compose rejected the preview specification')

    @unittest.skipUnless(shutil.which('docker'), 'Compose CLI is not installed')
    def test_rendered_compose_config_keeps_isolation(self):
        """Compose must not reinterpret the document into a public or shared stack."""
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / 'private'
            bootstrap.write_settings(path, self.settings)
            contents = json.dumps(self.topology).replace(manifest.ENV_DIR, str(path))
            location = Path(root) / 'compose.json'
            location.write_text(contents)
            p = sp.run(['docker','compose','--project-name',manifest.PROJECT,
                        '--project-directory',str(manifest.ROOT),'-f',str(location),'config'],
                       capture_output=True,text=True,timeout=60)
            self.assertEqual(p.returncode,0,p.stderr[:500])
            rendered = yaml.safe_load(p.stdout)
            self.assertEqual(rendered['name'], manifest.PROJECT)
            networks = rendered['networks']
            self.assertEqual(set(networks), {'core', 'edge'})
            self.assertEqual(networks['core']['name'], f'{manifest.PROJECT}_core')
            self.assertTrue(networks['core']['internal'])
            self.assertEqual(networks['edge']['name'], f'{manifest.PROJECT}_edge')
            volume_names = {spec.get('name', key) for key, spec in rendered['volumes'].items()}
            self.assertIn(f'{manifest.PROJECT}_db', volume_names)
            for volume in volume_names:
                self.assertTrue(volume.startswith(manifest.PROJECT + '_'),
                                f'implicit volume {volume} escapes the project scope')
            for name, service in rendered['services'].items():
                joined = set(service.get('networks', {}))
                self.assertEqual(joined, {'core', 'edge'} if name == 'web' else {'core'},
                                 f'{name} joined unexpected networks')
                ports = service.get('ports') or []
                if name == 'web':
                    self.assertEqual([(b.get('host_ip'), str(b.get('published'))) for b in ports],
                                     [('127.0.0.1', str(manifest.PORT))])
                else:
                    self.assertEqual(ports, [], f'{name} unexpectedly publishes ports')
                for volume in service.get('volumes', []):
                    if isinstance(volume, str):
                        source = volume.split(':')[0]
                        self.assertTrue(source.startswith('.') or source.startswith('/'),
                                        f'{name} has implicit volume {source}')
    def test_demo_tool_compose_calls_are_scoped(self):
        seed = importlib.import_module('seed-preview')
        captured = []

        def fake_run(args, *rest, **kwargs):
            captured.append(list(args))
            return types.SimpleNamespace(returncode=0, stdout='', stderr='')

        holder = types.SimpleNamespace(
            subprocess=types.SimpleNamespace(run=fake_run))
        seed.patched_compose_run(holder)
        # The demo tool calls bare `docker compose exec ...` with cwd=ROOT:
        # the patch must scope it to the V2 project before it runs.
        holder.subprocess.run(['docker', 'compose', 'exec', '-T',
                               'schedule-api', '/app/.venv/bin/python', '-m',
                               'schedule_service.set_subject_names'])
        expected_prefix = ['docker', 'compose', '--project-name', seed.PROJECT,
                           '--project-directory', str(seed.ROOT),
                           '-f', str(seed.CONFIG / 'compose.json')]
        self.assertEqual(captured[0][:len(expected_prefix)], expected_prefix)
        self.assertEqual(captured[0][len(expected_prefix):],
                         ['exec', '-T', 'schedule-api',
                          '/app/.venv/bin/python', '-m',
                          'schedule_service.set_subject_names'])
        # Driver-shaped calls that already carry scoping flags pass through.
        already = ['docker', 'compose', '--project-name', seed.PROJECT,
                   '--project-directory', str(seed.ROOT), '-f', 'x', 'ps', '-q']
        holder.subprocess.run(list(already))
        self.assertEqual(captured[1], already)
        # Non-compose commands are untouched.
        holder.subprocess.run(['curl', '-fsS', 'http://127.0.0.1/'])
        self.assertEqual(captured[2], ['curl', '-fsS', 'http://127.0.0.1/'])

    def test_seed_driver_credentials_and_api_patch(self):
        seed = importlib.import_module('seed-preview')
        with tempfile.TemporaryDirectory() as root:
            private = Path(root) / 'private'
            private.mkdir()
            (private / 'gateway.env').write_text(
                '# comment\nBACKOFFICE_SERVICE_TOKEN=gtok\n'
                f'PUBLIC_ORIGIN=http://127.0.0.1:{seed.PORT}\n'
                'SCHEDULE_SERVICE_TOKEN=stok\n')
            (private / 'journal.env').write_text('BACKOFFICE_SERVICE_TOKEN=jtok\n')
            values = seed.env_values(private / 'gateway.env')
            self.assertEqual(values['SCHEDULE_SERVICE_TOKEN'], 'stok')
            admin = private / 'preview-admin.env'
            seed.ADMIN_FILE = admin
            seed.store_admin_password('pw-one')
            seed.store_admin_password  # second call must fail on O_EXCL
            with self.assertRaises(OSError):
                seed.store_admin_password('pw-two')
            self.assertEqual(admin.stat().st_mode & 0o777, 0o600)
            self.assertEqual(seed.env_values(admin)['DJANGO_SUPERUSER_PASSWORD'], 'pw-one')
            # API patch wires the loopback origin and internal tokens.
            seed.CONFIG = private
            holder = types.SimpleNamespace(
                Api=lambda base, headers: (base, headers),
                ips={'gateway-api': '10.9.0.11', 'journal-api': '10.9.0.12', 'schedule-api': '10.9.0.13'})
            original_ip = seed.container_ip
            seed.container_ip = lambda service: holder.ips[service]
            try:
                gateway, journal, schedule, public = seed.patched_load_apis(holder)()
            finally:
                seed.container_ip = original_ip
            self.assertEqual(gateway, ('http://10.9.0.11:8000', {'X-Backoffice-Service-Token': 'gtok'}))
            self.assertEqual(journal, ('http://10.9.0.12:8000',
                                       {'Authorization': 'Bearer jtok', 'X-Actor-ID': '1'}))
            self.assertEqual(schedule, ('http://10.9.0.13:8000', {'Authorization': 'Bearer stok'}))
            self.assertEqual(public, (f'http://127.0.0.1:{seed.PORT}',
                                      {'Origin': f'http://127.0.0.1:{seed.PORT}'}))
            # A non-loopback gateway origin must be refused, not silently used.
            (private / 'gateway.env').write_text('BACKOFFICE_SERVICE_TOKEN=gtok\n'
                                                 'PUBLIC_ORIGIN=https://online-education.fun\n')
            with self.assertRaises(RuntimeError):
                seed.patched_load_apis(holder)()


if __name__ == '__main__':
    unittest.main()
