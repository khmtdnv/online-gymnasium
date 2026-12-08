"""Local boundary tests; never require a server, credentials or Docker mutation."""
from copy import deepcopy
from pathlib import Path
import shutil
import subprocess as sp
import tempfile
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
        self.assertLessEqual(budget, 6200)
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


if __name__ == '__main__':
    unittest.main()
