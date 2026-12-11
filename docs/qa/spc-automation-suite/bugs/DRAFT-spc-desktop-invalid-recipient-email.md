# DRAFT — SPC: the desktop "SPC Settings" accepts and saves an invalid "Alert Recipient Email ID's" value (for example "not-an-email"), which the web Settings dialog refuses

- **Status:** PARKED, not filed (QA owner 2026-12-03: "leave it"). Kept as a record; do not raise again unless the owner asks.
- **Build:** 4.2.27.22023 (desktop and web). **Database:** yW_idrees_19_license2.
- **Data:** Customer X / WAFER SORT / 4670 / PREBAKE.
- **Template:** 223 (created in the live reproduction; deleted afterwards as suite test data).
- **Proposed severity:** medium. SPC alarm e-mails for the template go to an address that cannot receive them, so the recipients are never told about an SPC failure. Nothing warns the user when the template is created. The web validation exists; the desktop path skips it.

## Steps to reproduce
1. Desktop: Reports > Yield Trend > Yield By Wafer/Screen. Select Customer X / PREBAKE, both lots and all wafers, then Execute and OK on Time Period.
2. Click "Create/Request SPC Template".
3. General Settings: Historical Data Time Frame = Years, Interval 5.
4. SPC Alarm Settings: Sending Alert Email Address = a valid address; **Alert Recipient Email ID's = `not-an-email`**.
5. SPC Rules: leave Rule9 at 98.5. Click **Save Changes**.
6. Web: SPC Template > "View Chart" on the new template > gear > Edit Settings > SPC Alarm Settings.

## Expected
Save Changes is refused with a validation message, as the desktop already does for an invalid **Sending** Alert Email Address ("Email Id is either not provided or not in a correct format."). Each comma-separated recipient is checked.

## Actual (2026-12-03 15:02, reproduced in front of the QA owner)
- Desktop: "SPC Template has been created successfully!". Template 223 was created.
- Database: `SpcTemplate.AlertEmailCC = 'not-an-email'`.
- Web Settings > SPC Alarm Settings shows Alert Recipient Email IDs = "not-an-email". The same web dialog refuses that value on its own Save: "Error! Alert Recipient Email IDs are not in valid format".

Other recipient inputs checked on 2026-12-03:

| Recipient value | Desktop | Web |
|---|---|---|
| `not-an-email` | accepted, stored as typed | refused |
| `muhammad.idrees@yieldwerx.com,bad` (one valid, one invalid) | accepted, stored as typed | not tried |
| empty | accepted (AlertEmailCC "") | — (field is marked required: *) |
| invalid **Sending** address | refused ("Email Id is either not provided or not in a correct format.") | — |

## Evidence
- `evidence/2026-12-03-recipient/1-recipient-not-an-email-entered.png`: desktop SPC Alarm Settings with "not-an-email".
- `evidence/2026-12-03-recipient/2-saved-message.png`: "SPC Template has been created successfully!".
- `evidence/2026-12-03-recipient/3-web-alarm-tab-shows-not-an-email.png`: the web Settings dialog showing the stored invalid recipient.

## RCA status
Not started. Inferred: the desktop dialog validates the Sending address but not the recipient list. The web validates both.

## If filed
Use the same Jira fields as YWPD-38486 (parent YWPD-26854, component SPC, Affected version Iteration 4.2.27.22023, Affects version 4.2.27.22, Client yieldWerx, Severity 2, Priority Medium).
