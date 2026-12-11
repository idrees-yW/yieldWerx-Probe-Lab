# DRAFT (environment, not an app defect): real-time upload fails, SQL Server cannot read the dump folder `\ywsrv\dump`

- **Found:** 2026-11-24, while building the real-time upload hook for the combined PAT + GDBN/Z regression.
- **Build:** 4.2.27.22023. **Database:** 192.168.0.4\ywsrv2019 / yW_idrees_19_license2.

## Steps
1. Desktop → **Upload** → Select Data File Type **STDF**.
2. Browse to `D:\D Drive Data\Data to load\REG-RT-Staging\w_4670_prebake_73631_51_150037.std`. This is lot 73631 wafer 1, re-IDed as wafer 51 with only WIR/WRR WAFER_ID changed.
3. **Upload File(s)** → Key Attributes: Facility **CUSTOMER X**, Work Center **WAFER SORT**, Device 4670, Test Program prebake, Lot 73631, Wafer 51.

## Actual
DASReader BulkInsert fails:
> Cannot bulk load because the file "\ywsrv\dump\…tpm.txt" could not be opened. Operating system error code 5 (Access is denied.)

- The load is rolled back.
- FilesHistory row 244 records UNABLE_UPDATE_DATABASE.
- No WAFER row is created.

## Cause (inferred)
The SQL Server service account has no read access to the dump share `\ywsrv\dump`. The share is set under Application Preferences → Data Files Settings → Dump Folder Settings, a machine-wide preference that was not changed.

## Needed
One of:
- grant the SQL Server service account on 192.168.0.4 read access to `\ywsrv\dump`, or
- name the correct dump folder / machine.

## Impact
Every `@realtime-upload` case (PAT TC-PAT-REG-043..047, GDBN TC-GDBN-REG-042..046) is blocked. The hook `web-modules/shared/realtime/upload.mjs` is ready and exits 3 while this blocker remains.

## Evidence
`web-modules/shared/realtime/evidence/01–09`
