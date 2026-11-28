# Homepage construction video (2026-11-28)

Only the [homepage construction section](https://harmat22.hu/#hhf-epitesi-naplo)
now features the existing [November 27 journal video](https://harmat22.hu/epitesi-naplo/#construction-2026-11-27)
and its matching poster. This is the 168.9-second 4K construction and showroom
video with Hungarian narration and captions. The date is publication, not
capture. The homepage player still loads only on click and starts muted, with
audio available in the native controls. No media was reuploaded or re-encoded.

PHP lint and 11 fixture assertions passed. Eight public routes matched before
and after outside the owned block, including native forms, price displays,
metadata, the journal and the original looping hero. Chrome at 1440px and 390px
decoded and advanced 3840x2160 video over HTTP ranges, with the correct poster,
no eager MP4 request and no horizontal overflow. No forms were submitted and
no prices, quotes, booking settings, ads or customer records were changed.

Backup: `/home/harmath2/codex-backups/home-construction-20261128-34aafa20a8324f06b138fbc25e9f283e`.
Use `2026-11-28-deploy-home-construction.py --rollback` with that exact backup
path. The source-only rollback refuses a changed live baseline and does not
restore the database or remove either video.

## Follow-up: short version on homepage

The user then requested the approved 42-second 4K edit on the homepage, with
the long version remaining in the journal. Source version 1.0.6 displays the
approved MP4 and matching opening still on the homepage only. Both origin files
were uploaded byte for byte and verified by hash, length and public HTTP checks.
The short version loads on click, starts muted as before and links directly to
the full journal entry. If either new file is unavailable, the existing long
teaser is the fallback. Journal entries and sharing metadata are unchanged.

PHP lint and 20 fixture assertions passed. Eight live route comparisons and
1440px/390px Chrome playback verified the protected pages, original top video,
42-second duration, 3840x2160 output, no eager media and no horizontal overflow.
No changes to quotes, booking, prices, ads, or the database.

The latest private source backup is
`/home/harmath2/codex-backups/home-construction-short-20261128-bd49528845a24034afc9a801ece72f2b`.
Restore it with `2026-11-28-deploy-home-construction-short.py --rollback` and
that exact path. The rollback preserves both media files and the journal.
