"""Release or restore only the new Meta report channel and the landing inventory link."""
import argparse
import json
from pathlib import Path
import re
import runpy
import shlex
import subprocess
import uuid

from lxml import html

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
C = runpy.run_path(str(HERE / '2026-11-23-deploy-crm-attribution.py'))
H, Q, N, B = (C[key] for key in ('H', 'Q', 'N', 'B'))
require, sha, norm = (C[key] for key in ('require', 'sha', 'norm'))
ASSET = 'wp-mu-plugins/harmat-v4-landing/'
FILES = {'report': C['REPORT'], 'body': ASSET + 'body.html', 'manifest': ASSET + 'manifest.json'}
TARGETS = {key: H.LIVE + '/wp-content/' + path.replace('wp-plugins/', 'plugins/', 1).replace('wp-mu-plugins/', 'mu-plugins/', 1)
           for key, path in FILES.items()}
PREFIX = H.BACKUPS + '/meta42-attribution-'
LOCK = H.BACKUPS + '/.meta42-attribution.lock'
ROUTE = 'https://harmat22.hu/uj-otthonok/'
CATALOG = 'https://harmat22.hu/lakaskereso/'


def backup_and_candidates(remote, backup):
    remote.directory(backup, private=True)
    receipt = json.loads(remote.read(backup + '/manifest.json', private=True))
    require(receipt['baseline'] == '49bd409' and receipt['backup'] == backup, 'Unexpected backup identity')
    old = {key: remote.read(backup + '/' + key + '.before', private=True) for key in FILES}
    local = {key: (ROOT / source).read_bytes() for key, source in FILES.items()}
    require({key: sha(blob) for key, blob in old.items()} == receipt['sha256'], 'Backup hash mismatch')
    require(old['body'].count(b'href="https://harmat22.hu/lakaskereso/" target="_blank" rel="noopener"') == 1, 'Unexpected original inventory link')
    link = old['body'].replace(b'href="https://harmat22.hu/lakaskereso/" target="_blank" rel="noopener"',
                               b'href="https://harmat22.hu/lakaskereso/"').splitlines(keepends=True)
    new_body = b''.join(line.replace(b'arrow-up-right', b'arrow-right') if b'href="https://harmat22.hu/lakaskereso/"' in line else line for line in link)
    require(local['body'] == new_body, 'Landing diff is not limited to the inventory link')
    pins = json.loads(old['manifest'])
    require(pins['body.html'] == sha(old['body']), 'Original integrity pin mismatch')
    pins['body.html'] = sha(new_body)
    prefix = TARGETS['body'].rsplit('/', 1)[0] + '/'
    require(json.loads(local['manifest']) == pins and all(sha(remote.read(prefix + name)) == digest for name, digest in pins.items() if name != 'body.html'),
            'Landing manifest or another asset differs')
    before = norm(old['report'])
    expected = before.replace(b"'facebook', 'unknown'", b"'facebook', 'facebook42', 'unknown'")
    expected = expected.replace(b"'harmat_v4_fb_202611' => array('facebook', 'facebook', 'paid_social'),\n",
                                b"'harmat_v4_fb_202611' => array('facebook', 'facebook', 'paid_social'),\n"
                                b"        'harmat_meta_42s_20261130' => array('facebook42', 'facebook', 'paid_social'),\n")
    for label in ('Meta 42 mp', 'Meta 42 秒新版'):
        expected = expected.replace(b"'facebook'=>'Facebook',", f"'facebook'=>'Facebook V4','facebook42'=>'{label}',".encode(), 1)
    require(expected == norm(local['report']), 'Report diff is not limited to the new source')
    new = local | {'report': B['raw_patch'](old['report'], before, expected)}
    return old, new


def landing_snapshot(same_tab):
    blob, mime = Q.get(ROUTE)
    page = html.fromstring(blob)
    links = page.xpath('//div[@class="hvl-page"]//a[@href=$href]', href=CATALOG)
    require('text/html' in mime and len(links) == 1 and len(page.xpath('//*[@id="h22-offer-modal"]')) == 1,
            'Landing or native inquiry modal is missing')
    require(links[0].get('target') == (None if same_tab else '_blank'), 'Wrong inventory navigation target')
    links[0].attrib.pop('target', None)
    links[0].attrib.pop('rel', None)
    for icon in links[0].xpath('.//*[@data-lucide]'):
        icon.set('data-lucide', 'arrow-right')
    for nonce in page.xpath('//*[@name="_harmat_offer_nonce"]'):
        nonce.attrib.pop('value', None)
    return (html.tostring(page.xpath('//*[@class="hvl-page"]')[0]),
            html.tostring(page.xpath('//*[@id="h22-offer-modal"]')[0]),
            tuple(page.xpath('//link[@rel="canonical"]/@href')), tuple(page.xpath('//meta[@name="robots"]/@content')))


def guarded_swap(remote, before, after):
    changed = [key for key in FILES if before[key] != after[key]]
    staged = {}
    try:
        for key in changed:
            path = TARGETS[key]
            metadata = Q.metadata(remote, path, before[key])
            stage = path.rsplit('/', 1)[0] + '/.meta42-' + uuid.uuid4().hex + '.tmp'
            remote.write_new(stage, after[key])
            staged[key] = stage
            remote.stage_metadata(stage, metadata)
            if key == 'report': remote.lint(stage)
            require(Q.metadata(remote, path, before[key]) == metadata, 'Target metadata changed')
        if changed:
            # Validate every staged/original hash before any rename. Switch the two landing assets in one process.
            changes = [[TARGETS[key], sha(before[key]), staged[key], sha(after[key])] for key in changed]
            code = '''$files=json_decode($argv[1],true,512,JSON_THROW_ON_ERROR);
foreach($files as [$p,$old,$s,$new]) if(is_link($p)||is_link($s)||hash_file('sha256',$p)!==$old||hash_file('sha256',$s)!==$new) exit(1);
foreach($files as [$p,$old,$s,$new]) if(!rename($s,$p)) exit(2);
echo 'META42_SWITCHED';'''
            require(remote.run(H.PHP + ' -r ' + shlex.quote(code) + ' -- ' + shlex.quote(json.dumps(changes))) == 'META42_SWITCHED', 'Activation not confirmed')
        require(all(remote.read(TARGETS[key]) == after[key] for key in FILES), 'Source readback failed')
        remote.lint(TARGETS['report'])
    finally:
        for key, stage in staged.items():
            if not N.absent(remote, stage): remote.remove_owned(stage, after[key])


def mutate(remote, backup, rollback):
    old, new = backup_and_candidates(remote, backup)
    before, after = (new, old) if rollback else (old, new)
    remote.mkdir(LOCK)
    started = False
    try:
        require(all(remote.read(TARGETS[key]) == before[key] for key in FILES), 'Site changed since backup; no writes')
        before_public = C['public_snapshot']()
        before_landing = landing_snapshot(same_tab=rollback)
        started = True
        guarded_swap(remote, before, after)
        remote.purge()
        require(landing_snapshot(same_tab=not rollback) == before_landing, 'Unrelated landing, SEO, or offer markup changed')
        require(C['public_snapshot']() == before_public, 'Unrelated public form or SEO contract changed')
        body, _ = Q.get('https://harmat22.hu/sales/?view=inquiries&report=attribution')
        require(b'ha-count-raw' not in body and b'ha-detail-rows' not in body, 'Anonymous report access detected')
        print(json.dumps({'status':'RESTORED' if rollback else 'RELEASED', 'backup':backup,
                          'verified_public_routes':len(before_public) + 1, 'anonymous_report_denied':True,
                          'native_offer_unchanged':True, 'rollback_is_source_only':True}), flush=True)
    except BaseException:
        if started:
            current = {key:remote.read(path) for key,path in TARGETS.items()}
            require(all(current[key] in (before[key], after[key]) for key in FILES), 'Foreign changes retained; automatic restore stopped')
            guarded_swap(remote, current, before)
            remote.purge()
            print(json.dumps({'status':'AUTOMATIC_SOURCE_RESTORE','backup':backup}), flush=True)
        raise
    finally:
        remote.rmdir(LOCK)


def audit(remote, day):
    code = '''global $wpdb;
if($wpdb->query('START TRANSACTION READ ONLY')===false) throw new RuntimeException('Read-only audit required');
try {
    require ABSPATH.'wp-content/plugins/harmat-sales-manager/attribution-report.php';
    $c='Harmat_CRM_Attribution_Report'; $day=$c::date($argv[1]);
    if(!$day) throw new RuntimeException('Invalid audit day');
    if($c::classify([['utm_campaign'=>'harmat_meta_42s_20261130','utm_source'=>'facebook','utm_medium'=>'paid_social']])[0]!=='facebook42')
        throw new RuntimeException('Production report does not recognize Meta 42s');
    $report=$c::load($day,$day,dirname(rtrim(ABSPATH,'/')).'/logs');
    $pending=0;
    foreach($report['rows'] as $row) if($row['channel']==='facebook42'&&$row['status']==='pending') $pending++;
    echo json_encode(['day'=>$day->format('Y-m-d'),'website_records'=>count(array_filter($report['rows'],static fn($r)=>$r['kind']==='website')),
        'meta42'=>$report['counts']['facebook42'],'meta42_pending'=>$pending,'unresolved'=>$report['counts']['unknown']['records']],JSON_THROW_ON_ERROR);
} finally {$wpdb->query('ROLLBACK');}'''
    require(bool(re.fullmatch(r'\d{4}-\d{2}-\d{2}', day)), 'Expected YYYY-MM-DD')
    # WP-CLI eval arguments vary by version; substitute only the checked ISO date literal.
    result = json.loads(remote.run(H.WP + ' eval ' + shlex.quote(code.replace('$argv[1]', "'" + day + "'")) + ' --skip-plugins --skip-themes'))
    print(json.dumps({'status':'READ_ONLY_AGGREGATE', **result}), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_mutually_exclusive_group(required=True)
    actions.add_argument('--deploy', action='store_true')
    actions.add_argument('--rollback', action='store_true')
    actions.add_argument('--audit-day')
    parser.add_argument('--backup')
    parser.add_argument('--php', default='php', help='Local PHP CLI for release tests')
    parser.add_argument('--sqlite-extension-dir', type=Path, help='PHP extension directory if pdo_sqlite is not loaded by default')
    args = parser.parse_args()
    if not args.audit_day:
        if not re.fullmatch(re.escape(PREFIX) + '[a-f0-9]{32}', args.backup or ''): parser.error('Exact verified backup required')
        if args.deploy:
            subprocess.run(['node', str(HERE / '2026-11-07-test-offer-attribution.mjs')], cwd=ROOT, check=True)
            subprocess.run([args.php, str(HERE / '2026-11-23-test-crm-attribution.php')], cwd=ROOT, check=True)
            sqlite_args = ['-d', f'extension_dir={args.sqlite_extension_dir}', '-d', 'extension=pdo_sqlite'] if args.sqlite_extension_dir else []
            subprocess.run([args.php, *sqlite_args, str(HERE / '2026-11-30-test-meta42-offer.php')], cwd=ROOT, check=True)
    remote = H.Remote()
    try:
        if args.audit_day: audit(remote, args.audit_day)
        else: mutate(remote, args.backup, args.rollback)
    finally:
        remote.close()
