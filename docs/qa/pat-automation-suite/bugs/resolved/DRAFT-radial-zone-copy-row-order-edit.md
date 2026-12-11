# DRAFT — Copied PAT Radial Zone stores its distance rows out of order; editing it to fewer zones keeps the wrong zones

- **Status:** filed as Jira **YWPD-27033** (Highest) — "Zone order is changing into wrong order and when user makes changes it saves wrong zone numbers" (2026-11-17)
- **Module / screen:** yW Web PAT › PAT Radial Zones (Copy, then Edit)
- **Build:** 4.2.27.22021 (2026-11-16) and 4.2.27.22022 (2026-11-17 repros); DB `yW_idrees_19_license2`
- **Related case:** TC-PAT-REG-014 (@YWPD-TC-11041), via TC-PAT-REG-013 (@YWPD-TC-11040)
- **Proposed severity:** high — the stored zone configuration is wrong (zone numbers and their distances no
  longer correspond to what the user typed in row order), and zonal PAT limits are computed per zone.
- **Frequency:** 3 / 3 (2026-11-16 recon; 2026-11-17 repro 1 and repro 2)
- **RCA status:** not started (symptom located: Copy inserts the added zone row first in
  `PAT_Radial_Zones_Distance`; Edit lists rows in stored order; Apply with fewer zones keeps the first N rows)

## Steps to reproduce

1. Quality & PAT › PAT › PAT Radial Zones › **New PAT Radial Zone**: Zone Name `PAT-REG-ZONE-R1`, Wafer Size
   `8 inch(200mm)`, UOM `millimeter`, # of Zones `3`, **Apply**, Distance from Center `30`, `60`, `90`, **Save**, **Ok**.
2. On `PAT-REG-ZONE-R1` click **Copy**. Change Zone Name to `PAT-REG-ZONE-R2`, # of Zones to `4`, **Apply**,
   enter `25`, `50`, `75`, `100` in rows 1–4, **Save** ("PAT Radial Zone Copied."), **Ok**.
3. On `PAT-REG-ZONE-R2` click **Edit**. Note the Zone# column order shown.
4. Change Wafer Size to `12 inch(300mm)`, # of Zones to `2`, **Apply**, enter `70` and `140` in the two rows shown, **Update**, **Ok**.
5. Query `PAT_Radial_Zones_Distance` for the zone.

## Expected

- After step 2 the copy is stored as zones 1–4 = 25, 50, 75, 100 (in zone order).
- Step 3 lists zones 1, 2, 3, 4. After step 4 the zone holds Zone 1 = 70 and Zone 2 = 140.

## Actual

- After step 2 the distance rows are stored with the added zone first: row IDs in insertion order hold
  ZoneNumber 4 (100), 1 (25), 2 (50), 3 (75). The zone-to-distance pairs are correct, the order is not.
- Step 3 lists the rows in that stored order: Zone# **4, 1, 2, 3**.
- After Apply with `2` the dialog keeps the first two rows shown — Zone# **4** and **1** — so the saved zone is
  **ZoneNumber 4 = 70, ZoneNumber 1 = 140**; zone 2 does not exist.

| Run | Zone ID | Stored after Edit (row ID: ZoneNumber = distance) |
|---|---|---|
| 2026-11-16 recon | 11 | 34: 4 = 70, 35: 1 = 140 |
| 2026-11-17 repro 1 | 18 | 58: 4 = 70, 59: 1 = 140 |
| 2026-11-17 repro 2 | 20 | 65: 4 = 70, 66: 1 = 140 |

A zone created directly (not via Copy) edits correctly — that is why a manual check on a new zone passes.

## Evidence (`evidence/`)

- `2026-11-16-zones-recon-2026-11-16.log`, `zones-repro-1.log`, `zones-repro-2.log` — dialog rows before
  Update (`zn=4 … val=70`, `zn=1 … val=140`) and the DB rows.
- `2026-11-16-r16-edit-before-update.png`, `zones-repro-1-edit-before-update.png`,
  `zones-repro-2-edit-before-update.png` — Edit dialog showing Zone# 4 and 1 after Apply.
