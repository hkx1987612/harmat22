# Hungarian public wording and Chinese parity

Approved presentation-only update for apartment details, search and the
construction journal. In an eligible Christmas detail's overview, remove the
matching regular price sentence only when both prices are shown in the offer
panel. Leave non-offer and reserved details unchanged by that rule. The
verified A1-1-L2 and A1-2-L2 balconies are named directly. The search and
detail labels distinguish `Belső alapterület` from `Értékesítési terület`.
Retain the existing numeric areas, filters, prices, quote and booking forms.

The journal uses `A munkagödör megtámasztása` for the supported excavation
and describes the materials and bathroom samples on display. The camera
dates, media references, construction percentages and payment milestones are
unchanged. The Chinese copy preserves the updated terminology in both views.

The release command verifies the live baseline and saves a private byte-exact
backup before changing any source. It checks all 124 search-card filter data
records and both language views at 1440 and 390 px, across 12 public routes.
All 24 live viewport/route checks passed; the native blank quote was opened
and closed but never submitted. The published layout keeps original payment,
form, PDF, sale data and media contracts.

For source-only rollback, use the exact verified backup from the ignored
local receipt:

```text
python server-config/maintenance/2026-12-10-deploy-hungarian-copy.py --rollback <verified-private-backup>
```
