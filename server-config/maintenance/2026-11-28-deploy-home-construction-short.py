"""Feature the approved 42-second construction film without changing the journal."""
import argparse
from pathlib import Path
import runpy
import subprocess

HERE = Path(__file__).resolve().parent
P = runpy.run_path(str(HERE / '2026-11-28-deploy-home-construction.py'))
ROOT, H, MODULE, MEDIA = (P[k] for k in ('ROOT', 'H', 'MODULE', 'MEDIA'))
require, sha, norm = (P[k] for k in ('require', 'sha', 'norm'))
BASE = '2026-11-27-harmat-home-42s-hu'
PREFIX = H.BACKUPS + '/home-construction-short-20261128-'
LOCAL = ROOT / 'outputs/2026-11-27-hu-video/ad-42s-final'
FILES = {
    BASE + '.mp4': ('Harmat-Lakopark-42mp-HU-4K-final-preview.mp4', 200822430,
                   'ecf65f021aba346e0edd4e0f6db318b99f4e47646b202b64ef839b51d3dd8338'),
    BASE + '.jpg': ('opening-final.jpg', 190706,
                   '7ed3c7d8c4db7bdd37f48142741741064099b178831a8f575605b49a692479fa'),
}


def bundle():
    previous = subprocess.check_output(['git', 'show', '7ec1599:' + MODULE], cwd=ROOT)
    candidate = norm((ROOT / MODULE).read_bytes())
    require(sha(candidate) == '53263b28299844f9d446d9bddfa2ceee60a0ee3ef10409be47fabdb76cd8c079',
            'Candidate differs from the reviewed source')
    subprocess.run(['php', '-l', MODULE], cwd=ROOT, check=True)
    for test in ('2026-11-27-test-narrated-journal.php', '2026-11-28-test-home-construction-short.php'):
        subprocess.run(['php', str(HERE / test), MODULE], cwd=ROOT, check=True)
    return previous, candidate


def teaser(doc, active):
    if not active:
        return P['home_teaser'](doc, True)
    section = P['single'](doc, 'hhf-epitesi-naplo')
    require(section.xpath('.//time/@datetime') == ['2026-11-27']
            and section.xpath('.//*[@data-hcu-player]/@data-hcu-video') == [MEDIA + BASE + '.mp4']
            and section.xpath('.//*[@data-hcu-player]/@data-hcu-poster') == [MEDIA + BASE + '.jpg']
            and section.xpath('.//a[contains(@href,"/epitesi-naplo/#")]/@href') == [
                'https://harmat22.hu/epitesi-naplo/#construction-2026-11-27']
            and not section.xpath('.//video|.//source|.//iframe'), 'Homepage short or long-version link is incorrect')
    return section


def stage_media(remote):
    prior = runpy.run_path(str(HERE / '2026-10-20-deploy-daily-construction.py'))
    C = prior['C']
    C.NAMES = tuple(FILES)
    remote.directory(C.MEDIA)
    stages = {}
    try:
        for name, (local_name, size, digest) in FILES.items():
            entry = {'bytes': size, 'sha256': digest}
            target = C.MEDIA + '/' + name
            if C.D.absent(remote, target):
                print('STAGING ' + name, flush=True)
                C.upload_media(remote, LOCAL / local_name, name, entry, stages)
            else:
                C.remote_media(remote, target, entry)
            C.media_http(name, entry)
            print('PUBLIC_MEDIA_VERIFIED ' + name, flush=True)
    except BaseException:
        retained = C.cleanup_media(remote, {}, stages)
        if retained:
            print('Private partial stages retained for inspection: ' + ', '.join(retained), flush=True)
        raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--deploy', action='store_true')
    mode.add_argument('--rollback')
    args = parser.parse_args()
    source = bundle()
    if args.deploy or args.rollback:
        P['operate'](*source, args.rollback, prefix=PREFIX, teaser=teaser, stage_media=stage_media)
    else:
        print('OFFLINE_PASS')
