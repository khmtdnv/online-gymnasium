#!/usr/bin/env python3
"""Start the bounded V2 preview in phases. Never changes the public route."""
import argparse
import fcntl
import json
from pathlib import Path
import shutil
import subprocess as sp
import sys
import time
from urllib.error import HTTPError
from urllib.request import build_opener, ProxyHandler

from bootstrap import check_compose, check_directory
from manifest import APIS, ENV_DIR, JOBS, KAFKA_READY, PORT, PROJECT, ROOT, STORES, VOL_NAMES, WORKERS, verify_manifest

CONFIG = Path(ENV_DIR)
MANIFEST = CONFIG / 'compose.json'
VPS_ROOT = Path('/opt/online-gymnasium-v2')
COMPOSE = ['docker', 'compose', '--project-name', PROJECT, '--project-directory', str(ROOT), '-f', str(MANIFEST)]


def command(*args, capture=True, timeout=30):
    p = sp.run(args, text=True, capture_output=capture, timeout=timeout, check=False)
    if p.returncode:
        # Never print config/inspect logs on failure: they can contain credentials.
        raise RuntimeError(f'{args[0]} returned {p.returncode}; inspect private logs on the host')
    return p.stdout.strip() if capture else ''


def compose(*args, timeout=30, capture=True):
    return command(*COMPOSE, *args, timeout=timeout, capture=capture)


def ids(*args):
    return command('docker','ps','-aq',*args).splitlines()


def resources(min_ram=0, min_disk=15):
    for line in Path('/proc/meminfo').read_text().splitlines():
        if line.startswith('MemAvailable:'):
            available = int(line.split()[1]) * 1024
            break
    else:
        raise RuntimeError('No available-memory evidence')
    disk = shutil.disk_usage('/var/lib/docker').free
    if available < min_ram * 1024**2 or disk < min_disk * 1024**3:
        raise RuntimeError(f'Headroom too low: {available//1024**2} MiB, {disk//1024**3} GiB')
    print(f'V2_HEADROOM available_mib={available//1024**2} disk_gib={disk//1024**3}', flush=True)


def checked_manifest(mode):
    if ROOT != VPS_ROOT or ROOT.resolve(strict=True) != ROOT:
        raise ValueError(f'Preview runner confined to {VPS_ROOT}')
    if command('git','-C',str(ROOT),'branch','--show-current') != 'redesign/integration' or command('git','-C',str(ROOT),'status','--porcelain'):
        raise ValueError('Require a clean dedicated integration checkout')
    check_directory(CONFIG)
    check_compose(CONFIG, ROOT)
    manifest = json.loads(MANIFEST.read_text())
    budget = verify_manifest(manifest)
    compose('config', '--quiet')
    if ids('--filter','label=com.docker.compose.project=online-gymnasium'):
        raise RuntimeError('Legacy project still exists')
    existing = ids('--filter', f'label=com.docker.compose.project={PROJECT}')
    if mode == 'prepare' and existing:
        raise RuntimeError('Build preparation is for the initial empty project only')
    for interface, port in [(line.split()[3].rsplit(':',1)) for line in command('ss','-ltnH').splitlines()]:
        if port in ('80','443') or (port == str(PORT) and (interface != '127.0.0.1' or not existing)):
            raise RuntimeError(f'Unexpected HTTP listener on port {port}')
    volumes = command('docker','volume','ls','--format','{{.Name}}').splitlines()
    v2_volumes = [name for name in volumes if name.startswith(PROJECT + '_')]
    if mode == 'prepare' and v2_volumes:
        raise RuntimeError('Refusing to provision over existing volumes')
    for name in v2_volumes:
        project = command('docker','volume','inspect','--format','{{index .Labels "com.docker.compose.project"}}',name)
        if project != PROJECT or name.removeprefix(PROJECT + '_') not in VOL_NAMES:
            raise RuntimeError('Volume ownership drift')
    print(f'V2_SCOPE_OK cap={budget}MiB', flush=True)
    return manifest


def verify_runtime(manifest):
    active = ids('--filter', f'label=com.docker.compose.project={PROJECT}', '--filter','status=running')
    if not active:
        raise RuntimeError('The V2 project is not running')
    # inspect secrets only inside the local subprocess capture; print none of its payload.
    objects = json.loads(command('docker','inspect',*active))
    seen = set()
    for item in objects:
        name = item['Config']['Labels']['com.docker.compose.service']
        if name in seen or name not in manifest['services']:
            raise RuntimeError('Duplicate or foreign runtime service')
        seen.add(name)
        spec = manifest['services'][name]
        state = item['State']
        if state.get('OOMKilled') or state.get('Health', {}).get('Status', 'healthy') != 'healthy' or item['RestartCount']:
            raise RuntimeError(f'Health/restarts not clean: {name}')
        if (item['HostConfig']['Memory'] != int(spec['mem_limit'][:-1])*1024**2
                or item['HostConfig']['MemorySwap'] != item['HostConfig']['Memory']
                or (item['HostConfig'].get('PortBindings') or {}) != ({'80/tcp': [{'HostIp':'127.0.0.1','HostPort':str(PORT)}]} if name == 'web' else {})):
            raise RuntimeError(f'Runtime limits mismatch: {name}')
        if name == 'schedule-kafka':
            source, target, _mode = KAFKA_READY.split(':')
            if item['Config'].get('Healthcheck', {}).get('Test') != spec['healthcheck']['test'] or not any(
                mount['Type'] == 'bind' and mount['Source'] == str(ROOT / source)
                and mount['Destination'] == target and not mount['RW'] for mount in item['Mounts']
            ):
                raise RuntimeError('Kafka probe not applied to runtime')
        if set(item['NetworkSettings']['Networks']) != {f'{PROJECT}_{key}' for key in spec['networks']}:
            raise RuntimeError(f'Runtime network mismatch: {name}')
        for mount in item['Mounts']:
            if mount['Type'] == 'volume':
                if mount['Name'] not in {f'{PROJECT}_{volume}' for volume in VOL_NAMES}:
                    raise RuntimeError(f'Foreign or anonymous storage: {name} {mount["Destination"]}')
            elif mount['Type'] != 'bind' or not Path(mount['Source']).is_relative_to(ROOT) or mount['RW']:
                raise RuntimeError(f'Unsafe runtime mount: {name}')
    expected = set(STORES) | APIS | WORKERS | {'web','frontend'}
    if seen != expected:
        raise RuntimeError(f'Incomplete runtime: {sorted(seen ^ expected)}')
    if command('docker','network','inspect','--format','{{.Internal}}',f'{PROJECT}_core') != 'true':
        raise RuntimeError('Core network unexpectedly allows egress')
    resources(min_ram=1080)
    opener = build_opener(ProxyHandler({}))
    for path, want in (('/login', 200), ('/admin/login/', 200), ('/api/v1/auth/me',401), ('/internal/',404)):
        try:
            with opener.open(f'http://127.0.0.1:{PORT}{path}',timeout=8) as response:
                status = response.status
        except HTTPError as error:
            status = error.code
            error.close()
        if status != want:
            raise RuntimeError(f'{path} returned {status} instead of {want}')
    print(f'V2_RUNTIME_BOUNDARY_OK services={len(seen)} port={PORT}')


def start(manifest):
    # A fully provisioned stack is verified, not migrated again. An incomplete
    # bootstrap can resume on the same V2 volumes; completed jobs are not rerun.
    if compose('ps','-q','--status','running','web'):
        verify_runtime(manifest)
        return
    resources(min_ram=1550)
    # Allow for cold stores and Kafka's startup grace period. A health check
    # does not launch a second JVM inside Kafka's memory cgroup.
    compose('up','-d','--no-deps','--no-build','--wait','--wait-timeout','300',*sorted(STORES),timeout=380)
    for job in JOBS:
        resources(min_ram=1400)
        previous = compose('ps','-aq',job)
        if previous:
            state = command('docker','inspect','--format','{{.State.Status}}:{{.State.ExitCode}}',previous)
            if state == 'exited:0':
                print(f'V2_JOB_RETAINED {job}',flush=True)
                continue
            if not state.startswith(('exited:','created:','running:')):
                raise RuntimeError(f'Unexpected job state: {job} {state}')
        compose('up','-d','--no-deps','--no-build',job,timeout=90)
        container = compose('ps','-aq',job)
        if not container or command('docker','wait',container,timeout=240) != '0':
            raise RuntimeError(f'Bootstrap job failed: {job}')
        print(f'V2_JOB_OK {job}', flush=True)
    for group in (APIS | {'frontend'}, WORKERS, {'web'}):
        resources(min_ram=1250)
        # The subprocess cap must cover container creation for the whole group
        # (a 15-worker group took >190 s on the loaded VPS), not just the
        # --wait health window; compose still returns as soon as it can.
        compose('up','-d','--no-deps','--no-build','--wait','--wait-timeout','140',*sorted(group),timeout=600)
    time.sleep(2)
    verify_runtime(manifest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['prepare','start','verify'])
    args = parser.parse_args()
    with (CONFIG / '.preview-only-v1').open() as marker:
        fcntl.flock(marker, fcntl.LOCK_EX | fcntl.LOCK_NB)
        manifest = checked_manifest(args.mode)
        if args.mode == 'prepare':
            resources(min_ram=5000, min_disk=25)
            images = sorted({service['image'] for service in manifest['services'].values() if service.get('pull_policy') != 'never'})
            for image in images:
                command('docker','pull',image,capture=False,timeout=600)
            # Build one image at a time: parallel poetry/pnpm builds could exhaust
            # VPS memory. Compose v2 has no --parallel flag to force this.
            for name in sorted(APIS | {'frontend','web'}):
                compose('build',name,timeout=2400,capture=False)
                print(f'V2_IMAGE_BUILT {name}', flush=True)
            print('V2_IMAGES_READY')
        elif args.mode == 'start':
            start(manifest)
        else:
            verify_runtime(manifest)


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, RuntimeError, sp.TimeoutExpired) as error:
        # A timeout can include process arguments; never print them here.
        print(f'V2_PREVIEW_FAILED: {"command timed out" if isinstance(error, sp.TimeoutExpired) else error}',file=sys.stderr)
        sys.exit(1)
