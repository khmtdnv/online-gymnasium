#!/usr/bin/env python3
"""Seed the running V2 preview with a synthetic demo school.

Runs on the VPS host as root against the loopback preview. It reuses the
tracked ``tools/create_demo_data.py`` verbatim (no edits): only its
``load_apis`` discovery is replaced so the demo APIs point at the preview's
internal container addresses instead of local dev ports.

Steps:
  1. ensure a Django preview superuser exists (the journal internal API uses
     actor id 1), with a generated password stored next to the other preview
     credentials (mode 600, never printed);
  2. run the standard demo-school seeding (synthetic accounts, classes,
     lessons, homework) through the gateway/journal/schedule internal APIs.

Everything stays inside the VPS: the tool only contacts container addresses
on the internal core network and the loopback web endpoint.
"""
import importlib.util
import os
import secrets
import subprocess as sp
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bootstrap import check_compose, check_directory  # noqa: E402
from manifest import ENV_DIR, PORT, PROJECT, ROOT  # noqa: E402

CONFIG = Path(ENV_DIR)
TOOL = ROOT / 'tools' / 'create_demo_data.py'
ADMIN_USER = 'preview-admin'
ADMIN_EMAIL = 'preview-admin@example.com'
ADMIN_FILE = CONFIG / 'preview-admin.env'


def command(*args, timeout=120, env=None):
    p = sp.run(args, text=True, capture_output=True, timeout=timeout, env=env, check=False)
    if p.returncode:
        raise RuntimeError(f'{args[0]} failed with {p.returncode}; details withheld')
    return p.stdout.strip()


def compose(*args, timeout=120, env=None):
    return command('docker', 'compose', '--project-name', PROJECT,
                   '--project-directory', str(ROOT), '-f', str(CONFIG / 'compose.json'), *args,
                   timeout=timeout, env=env)


def env_values(path):
    values = {}
    for line in path.read_text().splitlines():
        if line and not line.startswith('#') and '=' in line:
            key, value = line.split('=', 1)
            values[key.strip()] = value.strip()
    return values


def read_admin_password():
    if ADMIN_FILE.exists():
        return env_values(ADMIN_FILE).get('DJANGO_SUPERUSER_PASSWORD')
    return None


def store_admin_password(password):
    payload = (f'DJANGO_SUPERUSER_USERNAME={ADMIN_USER}\n'
               f'DJANGO_SUPERUSER_EMAIL={ADMIN_EMAIL}\n'
               f'DJANGO_SUPERUSER_PASSWORD={password}\n')
    # O_EXCL: the credential file is created once, with tight permissions.
    handle = os.open(ADMIN_FILE, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(handle, 'w') as stream:
        stream.write(payload)
    os.chmod(ADMIN_FILE, 0o600)


def ensure_superuser():
    """Create the preview Django superuser once (journal actor id 1)."""
    exists = compose('exec', '-T', 'backoffice-api', 'poetry', 'run', 'python',
                     'manage.py', 'shell', '-c',
                     "from django.contrib.auth import get_user_model as u; "
                     f"print(u().objects.filter(username='{ADMIN_USER}').count())")
    # The plain Django shell prints an auto-import notice line before the
    # command's own output; the count is the last line.
    if int(exists.strip().splitlines()[-1]) > 0:
        print('V2_SUPERUSER_RETAINED')
        return
    password = read_admin_password() or secrets.token_urlsafe(24)
    # -e NAME forwards the variable from this process env into the container;
    # the password never appears in an argv visible to other processes.
    env = {**os.environ,
           'DJANGO_SUPERUSER_USERNAME': ADMIN_USER,
           'DJANGO_SUPERUSER_EMAIL': ADMIN_EMAIL,
           'DJANGO_SUPERUSER_PASSWORD': password,
           'PATH': os.environ.get('PATH', '/usr/bin:/bin'),
           'HOME': '/root'}
    compose('exec', '-T',
            '-e', 'DJANGO_SUPERUSER_USERNAME',
            '-e', 'DJANGO_SUPERUSER_EMAIL',
            '-e', 'DJANGO_SUPERUSER_PASSWORD',
            'backoffice-api', 'poetry', 'run', 'python', 'manage.py',
            'createsuperuser', '--noinput', env=env)
    if not read_admin_password():
        store_admin_password(password)
    print('V2_SUPERUSER_CREATED')


def container_ip(service):
    cid = compose('ps', '-q', service)
    if not cid:
        raise RuntimeError(f'{service} is not running')
    return command('docker', 'inspect', cid,
                   '--format', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}')


def load_demo_tool():
    # The tool imports its own siblings (demo_year_plan, demo_curriculum);
    # running it as a script would put tools/ on sys.path, so do the same.
    sys.path.insert(0, str(TOOL.parent))
    spec = importlib.util.spec_from_file_location('create_demo_data', TOOL)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def patched_compose_run(module):
    """Scope the demo tool's bare ``docker compose`` calls to the V2 project.

    ``create_demo_data.py`` shells out to ``docker compose exec schedule-api``
    without project flags — correct for the legacy/dev stack whose project the
    tool was written against, but on this host compose would then look for the
    default project (different name, different files) and fail. Calls that
    already carry explicit scoping flags (the seed driver's own) pass through.
    """
    real_run = module.subprocess.run

    def scoped_run(args, *rest, **kwargs):
        if (isinstance(args, list) and len(args) > 2
                and args[0] == 'docker' and args[1] == 'compose'
                and '--project-name' not in args[2:]):
            flags = ['--project-name', PROJECT, '--project-directory', str(ROOT),
                     '-f', str(CONFIG / 'compose.json')]
            args = ['docker', 'compose', *flags, *args[2:]]
        return real_run(args, *rest, **kwargs)

    module.subprocess.run = scoped_run
    return real_run


def patched_load_apis(module):
    def load_apis():
        gateway_env = env_values(CONFIG / 'gateway.env')
        journal_env = env_values(CONFIG / 'journal.env')
        public_origin = f'http://127.0.0.1:{PORT}'
        if gateway_env.get('PUBLIC_ORIGIN') != public_origin:
            raise RuntimeError('Gateway public origin does not match the loopback preview')
        return (
            module.Api(f'http://{container_ip("gateway-api")}:8000',
                       {'X-Backoffice-Service-Token': gateway_env['BACKOFFICE_SERVICE_TOKEN']}),
            module.Api(f'http://{container_ip("journal-api")}:8000',
                       {'Authorization': 'Bearer ' + journal_env['BACKOFFICE_SERVICE_TOKEN'],
                        'X-Actor-ID': '1'}),
            module.Api(f'http://{container_ip("schedule-api")}:8000',
                       {'Authorization': 'Bearer ' + gateway_env['SCHEDULE_SERVICE_TOKEN']}),
            module.Api(public_origin, {'Origin': public_origin}),
        )
    return load_apis


def main():
    if os.geteuid():
        raise SystemExit('Run as root on the VPS')
    check_directory(CONFIG)
    check_compose(CONFIG, ROOT)
    if not compose('ps', '-q', '--status', 'running', 'web'):
        raise SystemExit('The preview web service is not running; start it first')
    ensure_superuser()
    module = load_demo_tool()
    module.load_apis = patched_load_apis(module)
    real_run = patched_compose_run(module)
    try:
        sys.argv = [TOOL.name, '--apply']
        module.main()
    finally:
        module.subprocess.run = real_run
    print('V2_DEMO_SEEDED')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:  # demo tool raises its own DemoError subclass
        detail = str(error)
        cause = error.__cause__ or error.__context__
        if cause is not None:
            detail = f'{detail}; cause: {cause!r}'
        print(f'V2_SEED_FAILED: {"command timed out" if isinstance(error, sp.TimeoutExpired) else detail}',
              file=sys.stderr)
        sys.exit(1)
