# Homepage structure video (2026-12-05)

The homepage construction teaser now uses the approved Hungarian action-matched
50.7-second 4K edit and its matching still. The title rounds the duration to 51
seconds. The date and link still point to the November 27 journal entry, not to
an inferred capture date. The existing journal content and long video, opening
hero, language switching, prices, inquiry forms, and booking are unchanged.

The old media stays available. Before replacing source, production backed up
the previous module and checked the uploaded media against local sizes and
SHA-256 digests. Twenty offline assertions and eight live page comparisons
passed. Chromium at 1440px and 390px confirmed that the poster loads without
requesting the video, that the video plays inline at 3840x2160 after a click,
and that no horizontal overflow is introduced.

Verified private source backup:
`/home/harmath2/codex-backups/home-structure-video-20261205-658d73b786b8412ea07255aa06ef1792`.
To restore the previous 42-second teaser, pass that exact directory to
`2026-12-05-deploy-home-structure-video.py --rollback`. This is a source-only
rollback; it leaves both versions of the media and the database untouched.
