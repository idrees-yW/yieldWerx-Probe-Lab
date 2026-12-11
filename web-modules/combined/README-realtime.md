# Real-time upload wiring (combined PAT + GDBN regression)

QA owner rules (2026-11-24):
- Real-time data is an existing CUSTOMER X wafer re-uploaded under a **new wafer id**.
- Facility, work center, device, test program and lot id stay the same as the source.
- The module policy is automated with **No** first, then the upload happens.

| Suite | Hook | Command |
| --- | --- | --- |
| GDBN | `GDBN_UPLOAD_CMD` | `node web-modules/shared/realtime/upload.mjs`. The steps pass `--tp prebake --lot 73631 --src-wafer 1 --new-wafer 51` (TC-GDBN-REG-042). |
| PAT | `PAT_UPLOAD_CMD` | `node web-modules/combined/pat-upload-adapter.mjs` (kinds `new-lot`, `same-parameters`, `reprobe`, `large`; see the file header) |

GDBN records every uploaded wafer in `web-modules/gdbn/reports/realtime-uploads.json`, so the final cleanup can find it.

## Open points
- **PAT real-time cases TC-PAT-REG-043 to 047 assume a separate new lot.** They check things like "exactly W new P wafers … all in the new lot". Under the owner's same-lot rule, the adapter uploads into lot 73631 and prints `73631`. These cases need an amendment before they run (for example "exactly one new P wafer for lot 73631 wafer 61"); otherwise their lot-wide counts include the historical wafers.
- **`additional-parameters` can't be mapped.** No STDF file with extra parameters exists, and making one up would not be real data. The adapter exits 3, so the case fails visibly.
- **`PAT_HARD_DELETE_CMD` is not provided** (TC-PAT-REG-046).
