# DRAFT: SPC | Failure Summary – "LOT Yield" does not match the lot yield of the SPC chart

Status: draft for the QA owner's decision (2026-12-09). Not filed in Jira.

Build 4.2.27.22023 (web). Database yW_idrees_19_license2. Found while automating TC-SPC-REG-014.

## Problem in one sentence

The "LOT Yield" column of the Failure Summary report shows a different yield for a lot than the SPC chart, the desktop Yield By Lot report and the die table show for the same lot.

## Terms

- **Lot yield (SPC)**: passed dies ÷ total dies of the lot, counting only dies with IncludeInYield = 1 (PF_Flag 'P' = passed). This is what the SPC chart, the MR2 report and the desktop "Yield By Lot" report show.
- **Failure Summary**: Closed Loop Monitoring > SPC > Failure Summary. One row per failed SPC point, with a "LOT Yield" column.

## Steps to reproduce

1. Create the SPC templates "Yield By Wafer/Screen" and "Yield By Lot" from the desktop for CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lots 73631 and 73632, and open both charts once (View Chart).
2. Open yieldWerx Web > Closed Loop Monitoring > SPC > Failure Summary.
3. Select Devices "4670", a From Date before the templates were created and To Date tomorrow, and click Search.
4. Compare the "LOT Yield" of each lot with the lot's yield on the "Yield By Lot" SPC chart (or the MR2 report, or the desktop Yield By Lot report).

## Expected result

"LOT Yield" equals the lot yield shown everywhere else for that lot, or its header says which yield it is.

## Actual result

| Lot | Failure Summary "LOT Yield" | SPC Yield By Lot chart / MR2 | Desktop Yield By Lot report | Die table (IncludeInYield dies) |
| --- | --- | --- | --- | --- |
| 73631 | 93.292% | 91.893 | 91.863 | 91.863 |
| 73632 | 93.31% | 91.849 | 91.849 | 91.849 |

The SPC value for 73631 (91.893) differs from the desktop and the die table only because three wafers uploaded in real time never reached that template (YWPD-38827).

The Failure Summary value is close to the WAFER table's Good_Count ÷ Part_Count summed over the lot (about 93.25–93.30%, depending on which probes are counted). That count includes dies that are not in yield, so it is a different definition.

## Evidence from the code that is readable

- WebApp/Views/Reports/Partials/_SpcFailureSummaryReportResultPartial.cshtml prints `@lotFailure.Yield.ToFixed(3)%` under the header "LOT Yield" (line 209).
- The value is computed in the compiled service (Trisoft.yieldWerx.Core.dll / Web.dll). No stored procedure or view in the database computes it, so its exact formula could not be confirmed without decompiling the DLL.

## Question for the decision

Is "LOT Yield" meant to be the SPC lot yield (in-yield dies only)? If yes, this is a wrong-data bug (it overstates the lot yield by about 1.4 percentage points). If it is meant to be the lot's overall Good_Count / Part_Count, the header should say so.

Severity if confirmed: High (wrong business data shown next to an SPC failure).

Related: YWPD-38843 (Failure Summary shows every failed point twice), YWPD-38827 (real-time points dropped with two Live templates).
