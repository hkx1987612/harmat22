"""Install or remove the exact optional inquiry-notice MU plugin."""
import argparse
from http.client import HTTPSConnection
import json
from pathlib import Path
import runpy
import shlex
import subprocess
import uuid
from urllib.parse import urlsplit


HERE = Path(__file__).resolve().parent
H = runpy.run_path(str(HERE.parent / 'maintenance/2026-10-14-deploy-appointment-source.py'))
TARGET_DIR = H['LIVE'] + '/wp-content/mu-plugins'
TARGET = TARGET_DIR + '/zz-harmat-mobile-inquiry-notices.php'
LOCK = H['BACKUPS'] + '/.mobile-inquiry-notices.lock'
PREFIX = H['BACKUPS'] + '/mobile-inquiry-notices-'
SALES = 'https://harmat22.hu/sales/'
NOTICE = SALES + '?harmat_mobile_notice=1'
SOURCE = HERE / 'harmat-mobile-inquiry-notices.php'
require = H['require']


def absent(remote, path):
    try:
        remote.info(path)
    except FileNotFoundError:
        return True
    return False


def fetch(endpoint, headers=None):
    uri = urlsplit(endpoint)
    require(uri.scheme == 'https' and uri.netloc == 'harmat22.hu', 'Unexpected probe origin')
    query = uri.path + ('?' + uri.query if uri.query else '')
    connection = HTTPSConnection(uri.hostname, timeout=20)
    try:
        connection.request('GET', query, headers={'User-Agent': 'HarmatCRM/1.0 Android ReadOnly', **(headers or {})})
        response = connection.getresponse()
        return response.status, response.getheader('Cache-Control', ''), response.read(524288)
    finally:
        connection.close()


def login_page(endpoint):
    status, _, body = fetch(endpoint)
    require(status == 200 and b'harmat-portal-login-sales' in body
            and b'name="harmat_portal_action" value="login"' in body,
            'Existing logged-out sales form did not load')


def denied():
    for headers, status, code in (
        ({}, 403, 'not_allowed'),
        ({'X-Harmat-App-Notice': 'v1'}, 401, 'unpaired'),
        ({'X-Harmat-App-Notice': 'v1', 'Origin': 'https://example.invalid'}, 403, 'not_allowed'),
    ):
        actual, cache, body = fetch(NOTICE, headers)
        require(actual == status and json.loads(body) == {'error': code},
                'Unexpected unauthenticated notice response')
        require('no-store' in cache, 'Notice responses must not be cached')


def preflight(remote, candidate):
    remote.lint(candidate)
    php = 'require ' + json.dumps(candidate) + ';' + r'''
global $wpdb;
if ($wpdb->query('START TRANSACTION READ ONLY') === false) throw new RuntimeException('Read-only transaction required');
try {
    $latest = $wpdb->get_var("SELECT MAX(p.ID) FROM {$wpdb->posts} p INNER JOIN {$wpdb->postmeta} m ON m.post_id=p.ID
        WHERE p.post_type='harmat_offer_lead' AND p.post_status IN ('private','publish')
        AND m.meta_key='_harmat_offer_crm_code' AND m.meta_value LIKE '%WEB-%'");
    if (get_class(WP_Session_Tokens::get_instance(1)) !== WP_User_Meta_Session_Tokens::class
        || harmat_notice_read('', time()) !== array(401, array('error' => 'unpaired'))
        || harmat_notice_cursor() !== (int) $latest) throw new RuntimeException('Notice preflight failed');
    echo 'NOTICE_PREFLIGHT_OK';
} finally { $wpdb->query('ROLLBACK'); }
'''
    cmd = H['WP'] + ' eval ' + shlex.quote(php)
    require(remote.run(cmd) == 'NOTICE_PREFLIGHT_OK', 'Runtime preflight not confirmed')


def deploy(remote, data):
    remote.directory(H['BACKUPS'])
    remote.directory(TARGET_DIR)
    require(absent(remote, TARGET), 'Target already exists; no files replaced')
    remote.mkdir(LOCK)
    live = False
    try:
        login_page(SALES)
        login_page(NOTICE)
        backup = PREFIX + uuid.uuid4().hex
        remote.mkdir(backup)
        proof = {'file': TARGET, 'absent_before': True, 'sha256': H['sha'](data)}
        remote.write_new(backup + '/before.json', json.dumps(proof).encode())
        remote.write_new(backup + '/candidate.php', data)
        preflight(remote, backup + '/candidate.php')
        stage = backup + '/release.php'
        remote.write_new(stage, data)
        remote.sftp.chmod(stage, 0o644)
        remote.sftp.rename(stage, TARGET)  # SFTP rename refuses an existing target.
        live = True
        require(remote.read(TARGET) == data, 'Release bytes differ')
        denied()
        login_page(SALES)
        print(json.dumps({'status': 'RELEASED', 'backup': backup,
                          'anonymous_denied': True, 'no_cache': True, 'real_inquiries_created': 0}))
    except BaseException:
        if live:
            remote.remove_owned(TARGET, data)
        raise
    finally:
        remote.sftp.rmdir(LOCK)


def rollback(remote, backup, data):
    require(backup.startswith(PREFIX) and len(backup.removeprefix(PREFIX)) == 32
            and all(c in '0123456789abcdef' for c in backup.removeprefix(PREFIX)), 'Invalid backup path')
    remote.directory(backup, private=True)
    proof = json.loads(remote.read(backup + '/before.json', private=True))
    require(proof == {'file': TARGET, 'absent_before': True, 'sha256': H['sha'](data)}, 'Backup manifest differs')
    remote.mkdir(LOCK)
    try:
        remote.remove_owned(TARGET, data)
        login_page(SALES)
        login_page(NOTICE)
        print(json.dumps({'status': 'RESTORED', 'backup': backup}))
    finally:
        remote.sftp.rmdir(LOCK)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--deploy', action='store_true')
    mode.add_argument('--rollback')
    args = parser.parse_args()
    subprocess.run(['php', '-l', str(SOURCE)], check=True)
    subprocess.run(['php', str(HERE / 'test-inquiry-notices.php')], check=True)
    candidate = SOURCE.read_bytes().replace(b'\r\n', b'\n')
    client = H['Remote']()
    try:
        deploy(client, candidate) if args.deploy else rollback(client, args.rollback, candidate)
    finally:
        client.close()
