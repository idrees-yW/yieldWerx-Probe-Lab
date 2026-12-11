# DRAFT — Desktop: Lot Summary and Wafer Summary fail with "Specified cast is not valid" for any facility

- **Status:** already logged by the QA owner (2026-11-19); not filed by us.
- **Module / screen:** yieldWerx desktop › Reports › Lot Summary, and Reports › Wafer Summary
- **Build:** 4.2.27.22023 (desktop, title "yieldWerx Ver 4.2.27.22023")
- **Database:** yW_idrees_19_license2
- **Found during:** desktop verification of the PAT regression MP wafers (TC-PAT-REG-026/028), 2026-11-19
- **Proposed severity:** medium. Neither summary screen can be used: no lot or wafer can be selected, so their details, attachments and folder paths cannot be viewed. No data is changed.
- **Frequency:** 4 / 4. Wafer Summary failed for CUSTOMER X, CUSTOMER X NDM and NAVITAS; Lot Summary failed for CUSTOMER X.
- **RCA status:** not started.

## Steps to reproduce
1. Open the desktop app 4.2.27.22023 on database yW_idrees_19_license2.
2. Open Reports › **Wafer Summary**, or Reports › **Lot Summary**.
3. In **Facility**, choose `CUSTOMER X`, `CUSTOMER X NDM` or `NAVITAS`.

## Expected
**Work Center**, **Device Name** and **Test Program** fill with the facility's values, and the list on the left shows the facility's lots or wafers.

## Actual
- A message box shows **"Warning Message: Specified cast is not valid."**
- After OK, Work Center, Device Name and Test Program stay empty, and the lot/wafer list stays empty.
- The screen cannot be used further.

## Is it caused by the web-generated (MP/P) wafers? No.

| Facility | Generated wafers (Probing_Sequence < 0) | Active wafers | Result |
|---|---|---|---|
| NAVITAS | 0 | 2 | **same warning** |
| CUSTOMER X | 9 | 93 | same warning |
| CUSTOMER X NDM | 6 | 90 | same warning |
| SITE-P30 | 1 | 3 | not tried |

Because NAVITAS has no generated wafers and still fails, the MP/P wafers do not trigger it. The DB counts come from a read-only query on WAFER joined to LOT, active wafers only.

## Evidence (`../evidence/`)
- `2026-11-19-desktop-wafer-summary-cast-cx.png`: Wafer Summary, CUSTOMER X
- `2026-11-19-desktop-wafer-summary-cast-ndm.png`: Wafer Summary, CUSTOMER X NDM
- `2026-11-19-desktop-lot-summary-cast-cx.png`: Lot Summary, CUSTOMER X
- `2026-11-19-desktop-wafer-summary-cast-navitas.png`: Wafer Summary, NAVITAS (no generated wafers)
