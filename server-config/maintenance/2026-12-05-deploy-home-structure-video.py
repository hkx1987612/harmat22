"""Release the approved 51-second structure film on the homepage only."""
import argparse
from pathlib import Path
import re
import runpy
import subprocess

HERE = Path(__file__).resolve().parent
OLD = runpy.run_path(str(HERE / '2026-11-28-deploy-home-construction-short.py'))
P = OLD['P']
ROOT, H, MODULE, MEDIA = (P[k] for k in ('ROOT', 'H', 'MODULE', 'MEDIA'))
require, sha, norm = (P[k] for k in ('require', 'sha', 'norm'))
BASE = '2026-12-05-harmat-home-structure-51s-hu'
PREFIX = H.BACKUPS + '/home-structure-video-20261205-'
LOCAL = Path.home() / 'Downloads/Harmat-technical-4K/v2-action-matched'
FILES = {
    BASE + '.mp4': ('Harmat-Lakopark-szerkezetepites-HU-4K-v2.mp4', 249034424,
                   '0876da0bab36da7954474ac00edf300a2172605d15418fc603dd7e2936b5e57a'),
    BASE + '.jpg': ('Harmat-Lakopark-szerkezetepites-home.jpg', 568552,
                   'eec5422928e9682511f3a23be70368cf24cb43374be98b6630304e48dba030a0'),
}


def bundle():
    previous = norm(subprocess.check_output(['git', 'show', '49bd409:' + MODULE], cwd=ROOT))
    candidate = norm((ROOT / MODULE).read_bytes())
    old_remainder = re.sub(rb"    \$short = [\s\S]+?    \$replacement = ", b"    $replacement = ", previous, count=1)
    new_remainder = re.sub(rb"    \$short = [\s\S]+?    \$replacement = ", b"    $replacement = ", candidate, count=1)
    require(len(old_remainder) < len(previous) and len(new_remainder) < len(candidate)
            and old_remainder.replace(b'Version: 1.0.6', b'Version: 1.0.7') == new_remainder,
            'Change must be limited to the homepage short-video block')
    subprocess.run(['php', '-l', MODULE], cwd=ROOT, check=True)
    for test in ('2026-11-27-test-narrated-journal.php', '2026-11-28-test-home-construction-short.php'):
        subprocess.run(['php', str(HERE / test), MODULE, BASE], cwd=ROOT, check=True)
    return previous, candidate


def teaser(doc, active):
    if not active:
        return OLD['teaser'](doc, True)
    section = P['single'](doc, 'hhf-epitesi-naplo')
    require(section.xpath('.//time/@datetime') == ['2026-11-27']
            and section.xpath('.//*[@data-hcu-player]/@data-hcu-video') == [MEDIA + BASE + '.mp4']
            and section.xpath('.//*[@data-hcu-player]/@data-hcu-poster') == [MEDIA + BASE + '.jpg']
            and section.xpath('.//a[contains(@href,"/epitesi-naplo/#")]/@href') == [
                'https://harmat22.hu/epitesi-naplo/#construction-2026-11-27']
            and not section.xpath('.//video|.//source|.//iframe'), 'Unexpected homepage teaser')
    return section


def stage_media(remote):
    media_globals = OLD['stage_media'].__globals__
    media_globals.update(LOCAL=LOCAL, FILES=FILES)
    OLD['stage_media'](remote)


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
