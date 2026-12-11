# Real-time upload hook (desktop Upload Data File(s))

The QA owner's rule (2026-11-24) for real-time upload tests:
1. Automate the module's policy with **No**.
2. Re-upload an existing wafer under a **new wafer id** into the same facility, work center, device, test program and lot.
3. Check the module output for that wafer.

| File | Purpose |
| --- | --- |
| `stdf-rewafer.mjs <src.std> <newId> <outDir>` | copies an STDF and changes only the WIR/WRR WAFER_ID (tested) |
| `stdf-info.mjs <file>` | read-only MIR / WIR / WRR summary |
| `select-file-type.ps1 -item STDF` | selects the "Select Data File Type" combo (CB_SETCURSEL + CBN_SELCHANGE) |
| `upload.mjs --tp prebake --lot 73631 --src-wafer 1 --new-wafer 51` | stages the copy and uploads it through the desktop, then polls the DB; prints the Wafer_Sequence |
| `db-wafer.ps1` | read-only lookup used by `upload.mjs` |

## Route
Proven on 2026-11-24; the screenshots are in `evidence/01`–`09`.
1. Toolbar **Upload** (window 34,80) opens **Upload Data File(s)**.
2. **Select Data File Type = STDF**. The original lot was loaded by the Upload Service Manager process "Customer X" with loader STDF / DASReader.exe.
3. **Browse ...** opens **Multiple File Upload**, the Windows Open dialog. Click the File name box, then type the staged path and press Enter. The file is listed as "Not started yet". The path box itself is read-only.
4. **Upload File(s)** opens **View and Update Data File Key Attributes**, pre-filled from the file:
   - Facility = MIR facility "NG-900I_TEST"
   - Work Center = empty
   - Device = 4670, Test Program = prebake, Lot = 73631 (MIR), Wafer = the new id (WIR)

   Set Facility **CUSTOMER X** and Work Center **WAFER SORT**, then OK.
5. The file is loaded by DASReader. Its log is `D:\D Drive Data\Application\4.2.27.22023\DesktopApp\Admin\Logs\Loaders\DASReader.log`.

Data Files Settings (Application Preferences) has no facility or lot mapping. The mapping happens only in the Key Attributes prompt.

## Blocker (environment)
The load fails at BulkInsert:

> Cannot bulk load because the file `\\ywsrv\dump\<n>_w_4670_prebake_73631_51_150037.std.tpm.txt` could not be opened. Operating system error code 5 (Access is denied.)

The load is rolled back, so no wafer is created. FilesHistory row 244 shows UNABLE_UPDATE_DATABASE.

The SQL Server service account cannot read the dump share set in Application Preferences → Data Files Settings → Dump Folder Settings ("Use Dump Folder from Server Machine": `\\ywsrv\dump`). Until that share is readable, `upload.mjs` exits 3. This is a machine-wide setting, so it was not changed.

The original data was uploaded by "Service", which suggests the Upload Service runs where the dump folder is reachable.

## Cleanup of test-uploaded wafers
Use the suite method: mark `Wafer_ID='delete'` on exactly the uploaded Wafer_Sequence, then run desktop Admin Utilities → Delete Data (`../clear-web-wafers.mjs` sequence). Not exercised, because no wafer was created.
