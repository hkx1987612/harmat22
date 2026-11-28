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
