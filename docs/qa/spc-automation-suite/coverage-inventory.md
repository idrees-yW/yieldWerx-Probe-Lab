# SPC — full functional coverage inventory (draft for QA owner review, 2026-12-03)

Trigger: QA owner review of the 2026-12-03 run. The suite covered only the positive path: it created 2 templates, clicked Search and waited. It did not exercise Reject, the state change after View Chart, Update Settings, the negative and edge inputs, or most of the SPC Settings options.

Legend: **[have]** an existing case covers it (TC-SPC-REG-0NN) · **[new]** to be written · **[recon]** behaviour must be observed in the app before the expected result is written (never guessed) · **[defect]** known defect.

Rule for every area: the positive path, the negative path (invalid, empty or contradictory input, an action not allowed in this state), and the edge cases (boundaries, empty results, many rows, repeated actions).

---

## A. Template creation — desktop "SPC Settings" (sources: Yield By Wafer/Screen, Yield By Lot, Parametric Trend)

### A1. Sources
| # | Case | Status |
|---|---|---|
| A1.1 | Create from Yield By Wafer/Screen with defaults | [have] 001 |
| A1.2 | Create from Yield By Lot (Group By Lot) | [have] 002 |
| A1.3 | Parametric Trend: one parameter; and "Select All" requests one template per parameter | [have] 003 (pending automation) |
| A1.4 | Create/Request with no data in the chosen time period (empty report) | [new][recon] |
| A1.5 | Two templates with identical settings: is it allowed, and what is shown? | [new][recon] |

### A2. General Settings tab
| # | Case | Status |
|---|---|---|
| A2.1 | Chart Title: a custom title is saved and shown in the grid. Today it is not saved; see note 1 | [new][recon] |
| A2.2 | Chart Title empty, very long (255+), special characters / quotes | [new][recon] |
| A2.3 | Grayed-out fields for a Yield template cannot be changed (Group By, Limit On, Monitoring On, BinType, Bin) | [new] |
| A2.4 | Test Programs to Exclude: one pattern, several patterns with `\|`, wildcard `*ab*`; the excluded program's wafers are not plotted | [new] |
| A2.5 | Historical Data Time Frame: each unit (Hours, Days, Weeks, Months, Years) × Interval recomputes Start Date and Wafer Count | [new] |
| A2.6 | Interval 0, negative, non-numeric, very large | [new][recon] |
| A2.7 | Info. opens "Historical Data Info" with Data Min/Max Time and Wafer Count matching the DB | [new] |
| A2.8 | Generate SPC alerts on historical chart data: on → historical failures alert; off → none | [new] |
| A2.9 | Alert on Lot Completion | [new][recon] |
| A2.10 | Process multiple test programs: on → wafers of the other test programs of the device are included | [new] |
| A2.11 | PAT Only / GDBN Only / GDBN-Z Only / AMG Only: only web wafers of that kind are plotted (needs P / G / Z / AMG wafers) | [new] |
| A2.12 | Update MES on WIP, Enable MES Integration | [new][recon] |
| A2.13 | Grayed-out multi-device options stay disabled for a single-device report | [new] |

### A3. SPC Alarm Settings tab
| # | Case | Status |
|---|---|---|
| A3.1 | Sending Alert Email Address default and a custom value are saved (AlarmEmailFrom) | [new] |
| A3.2 | Alert Recipient Email ID's: one address, several addresses, an invalid address, empty | [new][recon] |
| A3.3 | Send Email Alerts Real Time vs Collective Dashboard (Once A Day / Twice A Day / After N Hours; N = 0, negative, non-numeric) | [new][recon] |
| A3.4 | Email Alert for New Devices | [new][recon] |

### A4. SPC Rules tab
| # | Case | Status |
|---|---|---|
| A4.1 | Rule9 "Yield drops from": default 98.5; boundaries 0, 100, decimals; values > 100, negative, empty, text | [new][recon] |
| A4.2 | A point exactly at the limit is or is not a failure (boundary) | [new] |
| A4.3 | Yield Calculation On: each option (All Passed Bins, …) changes the yield to the oracle's value for that option | [new][recon] |
| A4.4 | Parametric rules (Western Electric / Nelson) for a Parametric Trend template: each rule fires on a constructed point pattern | [new][recon] |

### A5. Dialog actions
| # | Case | Status |
|---|---|---|
| A5.1 | Save Changes → success message → web opens; the template is "Ready For Approval" | [have] 001 |
| A5.2 | Cancel / close (X) saves nothing (no SpcTemplate row) | [new] |
| A5.3 | Save with a validation error keeps the dialog open with a message | [new][recon] |

---

## B. Web "Realtime SPC Templates" (grid, search, filters)
| # | Case | Status |
|---|---|---|
| B1 | Search with templates present: the grid lists them and the actions are clickable | [defect] YWPD-38352 (404 /GenerateSPCTempateGridReport, cover never clears) |
| B2 | Devices is mandatory: Search with no device shows a validation message | [new][recon] |
| B3 | Devices: one device, several devices, a device with no templates (empty grid, "No records") | [new] |
| B4 | Test Parameters filter: Yield templates (N/A) vs Parametric templates | [have] 004 (part) + [new] |
| B5 | From/To Date: inside, outside, From = To, From > To (validation), future dates | [new][recon] |
| B6 | Reset clears every filter and the grid | [have] 004 |
| B7 | Column filter boxes (Name, Facility, …, Failed): a match, no match, partial text | [new] |
| B8 | Column sort ascending/descending on each sortable column | [new] |
| B9 | Paging: 10 / 20 / 50 / 100 rows, next/previous/first/last, Page box (0, past the end, text) | [new] |
| B10 | Columns chooser: hide/show a column | [new] |
| B11 | Partial Fail / Failed counts equal the failure occurrences of the template (oracle) | [new] |
| B12 | Last Updated On changes after Update Settings | [new] |

---

## C. Template lifecycle (state machine)
States seen so far: Ready For Approval → (View Chart) → Live; Ready For Approval → (Reject) → Rejected.

| # | Case | Status |
|---|---|---|
| C1 | Ready For Approval shows exactly "Reject \| View Chart" | [new] |
| C2 | View Chart opens the chart in a NEW tab; the original tab stays on the templates page | [have] 005 |
| C3 | Back on the templates page after View Chart: "View Chart" stays, "Reject" is gone, "Update Settings" appears (status Live) | [new] (owner 2026-12-03) |
| C4 | View Chart a second time: still Live, no duplicate template or points | [new] |
| C5 | Reject asks for confirmation; Cancel/No keeps the template unchanged | [new][recon] |
| C6 | Reject → Yes: the template leaves the grid and RequestStatus is Rejected in the DB | [have] 006 (part) |
| C7 | A rejected template is not visible anywhere: Templates grid (every filter), Realtime SPC, SPC Dashboard, Failure Summary, MR2, other users | [new] (owner 2026-12-03) |
| C8 | A rejected template's direct chart URL (/Spc/Index?...&p2=<id>) does not open the chart | [new][recon] |
| C9 | Real-time upload after Reject adds NO point and raises NO alert for the rejected template | [new] |
| C10 | Reject is not offered for a Live template (only Update Settings / View Chart) | [new] |
| C11 | After Reject, a new template with the same settings can be created and goes through the whole lifecycle again | [new] (owner 2026-12-03) |
| C12 | Two templates for the same device: rejecting one leaves the other untouched | [new] |

---

## D. Update Settings (Live templates)
| # | Case | Status |
|---|---|---|
| D1 | Update Settings opens the settings with the stored values | [new][recon] |
| D2 | Each editable field saves (Chart Title, rule value, e-mails, time frame, check boxes); grayed fields stay read-only | [have] 008 (pending) + [new] |
| D3 | Changing the Rule9 value recomputes the failure occurrences and LCL on the chart (oracle) | [new] |
| D4 | Invalid values (as in A2/A3/A4) are refused | [new][recon] |
| D5 | Cancel saves nothing; Last Updated On is unchanged | [new] |
| D6 | SpcTemplate_Log records the change | [new][recon] |

---

## E. Realtime SPC chart window
| # | Case | Status |
|---|---|---|
| E1 | Header values (Lot Count, Dies Count P/F, Wafer Count, Average Yield, method, rule, Failure Occurrences, limits) equal the oracle | [have] 015/016 + [new] for each header field |
| E2 | Data Summary equals the oracle | [new] |
| E3 | Filter Options: Passing points, Failing points, All; date range; Sort Option; Show Inactive Wafers; Refresh; Reset Filter | [have] 009 (outline) + [new] edge: date range with no points, From > To |
| E4 | Refresh Charts / Setting > Refresh Chart | [have] 007 |
| E5 | Options > Test Chart > Plot on Chart | [have] 011 (pending) |
| E6 | Tooltip on a point shows wafer / lot / yield matching the DB | [new] |
| E7 | Several charts open in tabs; closing a tab; reopening | [new] |
| E8 | Add to favourites from the chart; remove | [have] 012 |
| E9 | A template with zero historical wafers (empty chart) | [new][recon] |

---

## F. SPC Dashboard, Failure Summary, MR2
| # | Case | Status |
|---|---|---|
| F1 | Dashboard shows only favourites; empty dashboard; several favourites; removal | [have] 012 + [new] |
| F2 | Failure Summary: rows equal the failures; filters (device, parameter, dates, Reset); no-result search; Export to Excel matches the grid | [have] 014 (pending) + [new] |
| F3 | MR2: mean and moving range equal the oracle; every filter (Limit Types, Chart Types, Bin Types, dates); Export to Excel | [have] 013 (pending) + [new] |

---

## G. Real-time behaviour
| # | Case | Status |
|---|---|---|
| G1 | Live template: an uploaded wafer adds one point without reload, with the oracle value | [have] 019 |
| G2 | Ready For Approval (never viewed) template during an upload: does it get the point? | [new][recon] |
| G3 | Rejected template during an upload: no point | [new] (= C9) |
| G4 | Uploaded wafer of an excluded test program / another device: no point | [new] |
| G5 | Uploaded wafer below the Rule9 limit: Failed count +1, failure row, alert (real time vs collective) | [new] |
| G6 | Re-probe of an uploaded wafer: the point is replaced by the final probe, not duplicated | [new] (owner rule: final probe wins) |

---

## H. Alerts
| # | Case | Status |
|---|---|---|
| H1 | Alert e-mail content (UCL value, wafer, rule) | [have] 020 (manual: SMTP down on this environment) |
| H2 | No alert when every point passes | [new] |

## Notes
1. The Chart Title typed through WM_SETTEXT was not saved (2026-11-28). It must be re-checked with real typing before deciding whether it is a product defect or an automation limitation.
2. Known defects that block or affect cases: YWPD-38352 (templates grid cover). Draft: `DRAFT-spc-realtime-skips-desktop-templates-facility-case.md`.
