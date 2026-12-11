# DB verification queries — PAT and GDBN / GDBN-Z regression

This page lists the SQL the PAT and GDBN / GDBN-Z regression suites run when they check generated wafers.
You can paste each block into SSMS and run it by hand.

- **Database:** `yW_idrees_19_license2` on `192.168.0.4\ywsrv2019` (Windows authentication).
- **Die tables:** one per test program, named `<test program>_001`, for example `prebake_001` and `postbake_001`.
- **Probing_Sequence codes:** `1`, `2` = source probes; `-1` = merged source; `-2` = P (PAT automation);
  `-3` = G (GDBN automation); `-4` = Z (GDBN-Z automation); `-5` = MP (Manual PAT); `-6` = MG (Manual GDBN);
  `-7` = MZ (Manual GDBN-Z). Anything at `-1` or above is a source wafer.
- **Suite data:** facility `CUSTOMER X` (and `CUSTOMER X NDM` for PAT), device `4670`, test programs `PREBAKE` /
  `POSTBAKE`, lots `73631` / `73632`. PAT suite items are named `PAT-REG-*`, GDBN suite items `GDBN-REG-*`.

How to use the blocks:

- Change the values in the `DECLARE` lines at the top of each block. Nothing else needs editing, with one exception.
- **Table and column names cannot be T-SQL variables.** Where the code builds a die-table name
  (`prebake_001` / `postbake_001`) or a parameter column (for example `T1`), the block uses the literal name.
  Change it by hand if your wafer is on the other test program.
- Lists (lot sequences, wafer sequences) are table variables. Add one `insert` row per value.
- Every query is read-only except the last `Cleanup` block, which is wrapped in a transaction.
- Below each query, **Source** names the file and function. **PASS** says what the suite compares the result with.
- Several comparisons are calculated in TypeScript, not in SQL. For those, the page gives the SQL that fetches the
  inputs and says where the calculation lives. It does not re-implement the calculation in SQL.

Paths are relative to `web-modules/`.

---

## 1. Common lookups

### C1. Lot sequence of a lot

Purpose: turn a Lot_ID into the `Lot_Sequence` that every other query uses. Table: `LOT`.

```sql
DECLARE @Facility    varchar(50) = 'CUSTOMER X';
DECLARE @Device      varchar(50) = '4670';
DECLARE @TestProgram varchar(50) = 'PREBAKE';
DECLARE @Lot         varchar(20) = '73631';

select Lot_Sequence s from LOT
 where Facility_ID=@Facility and Part_Type=@Device and Program_Name in (@TestProgram) and Lot_ID in (@Lot);
```

Source: `pat/steps/realtime.steps.ts` `lotSeqs`; same filter in `gdbn/src/core/oracle.ts` `lotSequence`
(`select Lot_Sequence s from LOT where Lot_ID = … and Program_Name = … and Facility_ID = … and Part_Type = …`).
PASS: GDBN expects exactly one row per lot and test program.

### C2. One wafer by sequence (PAT and GDBN shape)

Purpose: read a wafer's identity, counts and yield. Tables: `WAFER`, `LOT`.

```sql
DECLARE @Wafer int = 5879;

-- PAT shape
select w.Wafer_Sequence, w.Wafer_ID, w.Lot_Sequence, l.Lot_ID, l.Program_Name, w.Probing_Sequence,
  w.Total_Unique_Dies, w.Good_Count, cast(w.Yield as float) Yield
  from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where w.Wafer_Sequence=@Wafer;

-- GDBN shape
select w.Wafer_Sequence seq, w.Lot_Sequence lotSeq, l.Lot_ID lotId, w.Wafer_ID waferId, w.Probing_Sequence ps,
  cast(w.IsActive as int) active, w.Total_Unique_Dies total, w.Good_Count good, w.Yield yield, w.Policy_Name policy,
  l.Program_Name program, w.SourceWaferSequence source from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
 where w.Wafer_Sequence = @Wafer;
```

Source: `pat/src/core/oracle.ts` `waferBySeq`; `gdbn/src/core/oracle.ts` `wafer`.
PASS: a lookup only. The row must exist.

### C3. Final source wafers (PAT)

Purpose: list the candidate source wafers of the selected lots. Generated wafers are excluded. Tables: `WAFER`, `LOT`.

```sql
DECLARE @Facility varchar(50) = 'CUSTOMER X';
DECLARE @Device   varchar(50) = '4670';
DECLARE @Programs TABLE (p varchar(50)); insert @Programs values ('PREBAKE'), ('POSTBAKE');
DECLARE @Lots     TABLE (l varchar(20)); insert @Lots values ('73631'), ('73632');

select w.Wafer_Sequence, w.Wafer_ID, w.Lot_Sequence, l.Lot_ID, l.Program_Name, w.Probing_Sequence,
  w.Total_Unique_Dies, w.Good_Count, cast(w.Yield as float) Yield
  from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence
 where l.Facility_ID=@Facility and l.Part_Type=@Device and l.Program_Name in (select p from @Programs)
   and l.Lot_ID in (select l from @Lots) and isnull(w.Probing_Sequence,1) not in (-2,-3,-4,-5,-6,-7,-8,-9,-10,-11,-12,-13)
   and isnull(w.IsActive,1)=1;
```

Source: `pat/src/core/oracle.ts` `finalSourceWafers`.
PASS: a lookup only. **TypeScript then keeps one wafer per Lot_Sequence + Wafer_ID:** the merged `-1` wafer when there
is one, otherwise the highest positive Probing_Sequence. Do the same by eye.

### C4. Original (source) wafers of a lot (GDBN)

Purpose: the source wafers GDBN runs on. Tables: `WAFER`, `LOT`.

```sql
DECLARE @LotSeq int = 1001;   -- from C1

select w.Wafer_Sequence seq, w.Lot_Sequence lotSeq, l.Lot_ID lotId, w.Wafer_ID waferId, w.Probing_Sequence ps,
  cast(w.IsActive as int) active, w.Total_Unique_Dies total, w.Good_Count good, w.Yield yield, w.Policy_Name policy,
  l.Program_Name program, w.SourceWaferSequence source from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
 where w.Lot_Sequence = @LotSeq and (w.Probing_Sequence >= 1 or w.Probing_Sequence = -1) and w.IsActive = 1;
```

Source: `gdbn/src/core/oracle.ts` `originalWafers`.
PASS: a lookup only. TypeScript keeps one wafer per Wafer_ID: the merged `-1` wafer first, otherwise the highest probe.

### C5. Lots of the suite device (GDBN)

Purpose: every lot the Manual GDBN selection offers. Table: `LOT`.

```sql
DECLARE @Facility    varchar(50) = 'CUSTOMER X';
DECLARE @Device      varchar(50) = '4670';
DECLARE @TestProgram varchar(50) = 'PREBAKE';

select distinct Lot_ID l from LOT where Facility_ID = @Facility and Part_Type = @Device and Program_Name = @TestProgram order by Lot_ID;
```

Source: `gdbn/src/core/oracle.ts` `sourceWafersOf`. PASS: a lookup only.

### C6. Source wafers per lot (GDBN-Z minimum)

Purpose: count source wafers in each lot. This number becomes "Minimum Wafer to Run GDBN-Z". Tables: `WAFER`, `LOT`.

```sql
DECLARE @Facility    varchar(50) = 'CUSTOMER X';
DECLARE @Device      varchar(50) = '4670';
DECLARE @TestProgram varchar(50) = 'PREBAKE';   -- leave out the Program_Name line for a Device level rule

select x.Lot_Sequence ls, count(*) n from (select distinct w.Lot_Sequence, w.Wafer_ID from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
  where l.Facility_ID = @Facility and l.Part_Type = @Device and l.Program_Name = @TestProgram
    and w.IsActive = 1 and (w.Probing_Sequence >= 1 or w.Probing_Sequence = -1)) x group by x.Lot_Sequence;
```

Source: `gdbn/src/core/oracle.ts` `sourceWaferCount`.
PASS: every lot must return the same `n`. If the counts differ, the suite stops.

### C7. Generated wafers of a lot by Probing_Sequence

Purpose: find the P / G / Z / MP / MG / MZ wafers of one or more lots. Tables: `WAFER`, `LOT`.

```sql
DECLARE @LotSeqs TABLE (s int); insert @LotSeqs values (1001), (1002);   -- from C1
DECLARE @PS int = -2;   -- -2 P, -3 G, -4 Z, -5 MP, -6 MG, -7 MZ

-- PAT: generatedWafers
select w.Wafer_Sequence, w.Wafer_ID, w.Lot_Sequence, l.Lot_ID, l.Program_Name, w.Probing_Sequence,
  w.Total_Unique_Dies, w.Good_Count, cast(w.Yield as float) Yield
  from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence
 where w.Lot_Sequence in (select s from @LotSeqs) and w.Probing_Sequence=@PS and isnull(w.IsActive,1)=1;
```

```sql
DECLARE @LotSeq  int = 1001;
DECLARE @WaferId varchar(20) = '5';   -- remove the Wafer_ID line for every wafer of the lot
DECLARE @PS      int = -3;

-- GDBN: wafersOf (newest first)
select w.Wafer_Sequence seq, w.Lot_Sequence lotSeq, l.Lot_ID lotId, w.Wafer_ID waferId, w.Probing_Sequence ps,
  cast(w.IsActive as int) active, w.Total_Unique_Dies total, w.Good_Count good, w.Yield yield, w.Policy_Name policy,
  l.Program_Name program, w.SourceWaferSequence source from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
 where w.Lot_Sequence = @LotSeq and w.Probing_Sequence = @PS and w.Wafer_ID = @WaferId order by w.Wafer_Sequence desc;
```

Source: `pat/src/core/oracle.ts` `generatedWafers`; `gdbn/src/core/oracle.ts` `wafersOf`.
PASS: realtime and automation cases expect **exactly one active** generated wafer per source wafer and kind
(`realtime.steps.ts` "every other final source wafer still gets one P wafer"; GDBN "exactly one active Probing_Sequence
-3 wafer", "every superseded Probing_Sequence -4 wafer … has IsActive = 0" = one active Z of all Z wafers).

### C8. Watermark: highest wafer sequence

Purpose: record the last wafer before an action, so a new wafer can be found afterwards. Table: `WAFER`.

```sql
select max(Wafer_Sequence) m from WAFER;
```

Source: `pat/src/core/oracle.ts` `recordSeedWatermark`; `pat/steps/manual-pat.steps.ts` (SAVE TO YIELDWERX);
`gdbn/src/core/oracle.ts` `maxWaferSequence`; `gdbn/steps/automate.steps.ts` (negative window).
PASS: a lookup only.

### C9. Database clock

Purpose: the automation timestamp GDBN compares `Date_Modified` with.

```sql
select convert(varchar(23), getdate(), 126) t;
```

Source: `gdbn/src/core/oracle.ts` `sqlNow`. PASS: a lookup only.

### C10. Die-table column of a test parameter

Purpose: find which die-table column holds a parameter for a lot. Table: `TEST_PARAM_MAP`.

```sql
DECLARE @LotSeq     int = 1001;
DECLARE @TestNumber float = 800.1;
DECLARE @TestName   varchar(200) = 'Contact_Test tdat_clk 49';

select top 1 Column_Name from TEST_PARAM_MAP where Lot_Sequence=@LotSeq
   and abs(Test_Number - @TestNumber) < 1e-9 and ltrim(rtrim(Test_Name))=ltrim(rtrim(@TestName));
```

Source: `pat/src/core/oracle.ts` `columnFor`.
PASS: one column name. For the suite parameter on PREBAKE it is `T1`.

### C11. Every wafer-keyed table

Purpose: list the tables that hold rows per wafer, so each can be counted for a generated wafer.
Tables: `INFORMATION_SCHEMA.COLUMNS`, `INFORMATION_SCHEMA.TABLES`.

```sql
-- PAT: keyedTables
select c.TABLE_NAME t, c.COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS c
   join INFORMATION_SCHEMA.TABLES tb on tb.TABLE_NAME=c.TABLE_NAME and tb.TABLE_TYPE='BASE TABLE'
  where c.COLUMN_NAME in ('Wafer_Sequence','PAT_Wafer_Sequence','WaferSequence','DynamicWaferSequence') order by c.TABLE_NAME, c.COLUMN_NAME;

-- GDBN: waferKeyedTables
select c.TABLE_NAME t, c.COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS c join INFORMATION_SCHEMA.TABLES tb on tb.TABLE_NAME = c.TABLE_NAME and tb.TABLE_TYPE = 'BASE TABLE'
  where c.COLUMN_NAME in ('Wafer_Sequence', 'New_Wafer_Sequence', 'SourceWaferSequence', 'WaferSequence', 'Source_Wafer_Sequence') order by 1;
```

Source: `pat/verification/generated-wafers.spec.ts` `keyedTables`; `gdbn/src/core/oracle.ts` `waferKeyedTables`.
PASS: a lookup only. The result feeds P15 and G9.

---

## 2. PAT

PAT expected values come from the **independent oracle** in `pat/src/core/oracle.ts` `waferOracle`. It is computed in
TypeScript: robust limits = median ± K × (IQR / 1.35), quartiles at position (n+1)p, over the wafer's pass dies
(dynamic rule) or the stored seed (static rule). A pass die outside the limits becomes a PAT fail: lower side → the
rule's lower bins (61 in the suite rules), upper side → the upper bins (62). Good = pass dies − fail-flagged PAT fails.
Yield = Good / Total_Unique_Dies × 100 over dies with `IsIncludeInYield = 1`. P1–P4 fetch its inputs.

### P1. Active rules of a policy (oracle input)

Purpose: the policy's rules in order. Tables: `PAT_PolicyWithRules`, `PAT_Policies`, `PAT_RulesDetails`.

```sql
DECLARE @Policy varchar(100) = 'PAT-REG-CX-DYNAMIC-TP';

select pr.RuleID, pr.OrderSequence, r.Rule_Name from PAT_PolicyWithRules pr
   join PAT_Policies p on p.ID = pr.PolicyID join PAT_RulesDetails r on r.ID = pr.RuleID
  where p.PolicyName=@Policy and p.IsActive=1 and isnull(pr.IsActive,1)=1
  order by isnull(pr.OrderSequence,0), pr.ID;
```

Source: `pat/src/core/oracle.ts` `policyRules`. PASS: at least one row; otherwise the suite stops.

### P2. Active rule definition (oracle input)

Purpose: K, static seed limits, fail bins, pass/fail flags and limit side of one rule. Table: `PAT_RulesDetails`.

```sql
DECLARE @RuleName varchar(100) = 'PAT-REG-CX-DYNAMIC-TP';
DECLARE @RuleId   int = 73;

select * from PAT_RulesDetails where Rule_Name=@RuleName and IsActive=1;   -- activeRule
select * from PAT_RulesDetails where ID=@RuleId;                         -- by ID (P13)
select Rule_Name n from PAT_RulesDetails where ID=@RuleId;               -- name of a limit row's rule (P10)
```

Source: `pat/src/core/oracle.ts` `activeRule`; `pat/verification/generated-wafers.spec.ts` (suite rule rows, stored limits).
PASS: one active row. Columns the oracle reads: `Is_Dynamic_Pat_Limit_Applied`, `Dynamic_val_K` / `Static_Val_K`,
`Static_PAT_Lo_Limit` / `Static_PAT_Hi_Limit`, `*_Failed_Bin_Number_Lower/Upper`, `*_Failed_Soft_Bin_Number_Lower/Upper`,
`PassFailFlagLower/Upper` (75 Fail, 76 Pass), `LimitToApplyId` (79 Both, 80 Lower, 81 Upper), `Test_Number`, `Test_Name`.

### P3. Die readings of a wafer (oracle input)

Purpose: every die of the source wafer with the rule's parameter value. Table: die table.

```sql
DECLARE @SrcWafer int = 1075;
-- Die table and parameter column are literal: change prebake_001 / T1 if needed (column from C10).

select X, Y, PF_Flag pf, HBin_Number hb, SBin_Number sb, cast(IsIncludeInYield as int) iy, cast(T1 as float) v
  from prebake_001 where Wafer_Sequence=@SrcWafer;
```

Source: `pat/src/core/oracle.ts` `waferDies`.
PASS: the TypeScript oracle uses the unique X/Y dies with `iy = 1`. It derives limits, PAT fails, Good and Yield.

### P4. Seed readings over the lots (static-seed oracle input)

Purpose: every pass reading of the parameter in a lot, generated wafers included. Tables: die table, `WAFER`.

```sql
DECLARE @LotSeq       int = 1001;     -- run once per lot of the seed (C1)
DECLARE @MaxWaferSeq  int = 999999;   -- the watermark from C8 when the seed was calculated; a big number = no pin
-- Die table and parameter column are literal.

select cast(d.T1 as float) x from prebake_001 d join WAFER w on w.Wafer_Sequence=d.Wafer_Sequence
 where w.Lot_Sequence=@LotSeq and d.PF_Flag='P' and d.T1 is not null and w.Wafer_Sequence <= @MaxWaferSeq;

-- lots of the seed (input to the query above)
DECLARE @Facility varchar(50) = 'CUSTOMER X', @Device varchar(50) = '4670', @TestProgram varchar(50) = 'PREBAKE';
select Lot_Sequence, Lot_ID from LOT where Facility_ID=@Facility and Part_Type=@Device
   and Program_Name=@TestProgram and Lot_ID in ('73631','73632');
```

Source: `pat/src/core/oracle.ts` `seedOracle`.
PASS: the seed limits shown on screen must equal the TypeScript robust limits over these readings.
The `<= @MaxWaferSeq` line exists only when the scenario pins the data set (TC-PAT-REG-029).

### P5. Generated PAT-REG wafers to verify

Purpose: every active P and MP wafer made by a suite policy. Table: `WAFER`.

```sql
select Wafer_Sequence s from WAFER where Probing_Sequence in (-2,-5) and isnull(IsActive,1)=1 and Policy_Name like 'PAT-REG-%' order by Wafer_Sequence;
```

Source: `pat/verification/generated-wafers.spec.ts` (generated PAT-REG wafers). PASS: a lookup only. P6–P15 run per wafer.

### P6. WAFER row of the generated wafer

Purpose: the counts, yield and policy fields of the generated wafer. Table: `WAFER`.

```sql
DECLARE @NewWafer int = 5879;

select Wafer_Sequence, Lot_Sequence, Wafer_ID, Probing_Sequence, Good_Count, Part_Count, Total_Unique_Dies,
       Total_Unique_Dies_WithoutFilter, cast(Yield as float) Yield, IsActive, IncludeInYield, Policy_ID, Policy_Name,
       Policy_Type, SourceWaferSequence, FirstProbed_Wafer_Sequence
  from WAFER where Wafer_Sequence=@NewWafer;
```

Source: `pat/verification/generated-wafers.spec.ts` (WAFER row checks).
PASS, all blockers:

- `Probing_Sequence` = -2 (P) or -5 (MP).
- `Wafer_ID` and `Lot_Sequence` = the source wafer's (C3).
- `Policy_Type` = `'PAT'`; `Policy_ID` = P7.
- `Total_Unique_Dies` = oracle total (dies with IsIncludeInYield = 1, from P3).
- `Good_Count` = oracle good, minus the dies downgraded to bin 65 on an MP wafer (TC-PAT-REG-028).
- `Part_Count` = source `Part_Count` (P8); `Part_Count − Good_Count` = source `Part_Count` − oracle good.
- `Yield` = round(100 × good / total, 2); `IsActive` = 1.

### P7. Active policy ID

Purpose: the expected `WAFER.Policy_ID`. Table: `PAT_Policies`.

```sql
DECLARE @Policy varchar(100) = 'PAT-REG-CX-DYNAMIC-TP';

select ID id from PAT_Policies where PolicyName=@Policy and IsActive=1;
```

Source: `pat/verification/generated-wafers.spec.ts`. PASS: equals `WAFER.Policy_ID` from P6.

### P8. Source wafer counts

Purpose: the source `Part_Count` and `Good_Count` the generated wafer is compared with. Table: `WAFER`.

```sql
DECLARE @SrcWafer int = 1075;

select Part_Count, Good_Count from WAFER where Wafer_Sequence=@SrcWafer;
```

Source: `pat/verification/generated-wafers.spec.ts`. PASS: see P6.

### P9. Lot of the generated wafer (report only)

```sql
DECLARE @LotSeq int = 1001;

select Facility_ID f, Program_Name tp, Lot_ID lot from LOT where Lot_Sequence=@LotSeq;
```

Source: `pat/verification/generated-wafers.spec.ts`. PASS: not compared; written to the report.

### P10. Die rows: generated wafer vs source

Purpose: compare every die of the generated wafer with the same die on the source. Table: die table.

```sql
DECLARE @NewWafer int = 5879;
DECLARE @SrcWafer int = 1075;
-- Die table is literal: prebake_001 or postbake_001.

select X, Y, HBin_Number hb, SBin_Number sb, PF_Flag pf, cast(IsIncludeInYield as int) iy from prebake_001 where Wafer_Sequence=@NewWafer;
select X, Y, HBin_Number hb, SBin_Number sb, PF_Flag pf, cast(IsIncludeInYield as int) iy from prebake_001 where Wafer_Sequence=@SrcWafer;
```

Source: `pat/verification/generated-wafers.spec.ts` `dieRows`; same shape without PF/IY in `pat/steps/verify-generated.ts` `expectDieBins`.
PASS (blocker): same number of dies and the same X/Y set. Every die is identical to the source **except** the dies the
oracle flags as PAT fails. Those carry the rule's lower bin (61/61) or upper bin (62/62), and `PF_Flag = 'F'` when the
rule's flag is Fail. On an MP wafer, a die moved to HB 65 / SB 65 by Down Grade / Scrap Die is also allowed.

### P11. BIN_SUMMARY vs the wafer's own die rows

Purpose: hard and soft bin totals in BIN_SUMMARY must match the die table. Tables: die table, `BIN_SUMMARY`.

```sql
DECLARE @NewWafer int = 5879;
-- Die table is literal.

-- hard bins
select HBin_Number b, count(*) n from prebake_001 where Wafer_Sequence=@NewWafer and HBin_Number is not null group by HBin_Number;
select BinNumber b, sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence=@NewWafer and upper(left(BinRecordType,1))='H' and HeadNumber=255 group by BinNumber;

-- soft bins
select SBin_Number b, count(*) n from prebake_001 where Wafer_Sequence=@NewWafer and SBin_Number is not null group by SBin_Number;
select BinNumber b, sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence=@NewWafer and upper(left(BinRecordType,1))='S' and HeadNumber=255 group by BinNumber;
```

Source: `pat/verification/generated-wafers.spec.ts` (BIN_SUMMARY check); the hard-bin BIN_SUMMARY query is also
`pat/src/core/oracle.ts` `binSummaryHard`.
PASS (blocker): for every bin, the die count equals the BIN_SUMMARY count (all-sites rows, HeadNumber 255).
`pat/steps/verify-generated.ts` `expectBinSummary` also checks: generated hard bins = source hard bins (run the same
query with `@SrcWafer`), with each oracle PAT fail moved from its source bin to bin 61 or 62.

### P12. PAT_Dashboard row of a P wafer

Purpose: the automation's processing record for a P wafer. Table: `PAT_Dashboard`.

```sql
DECLARE @NewWafer int = 5879;   -- a P (-2) wafer

select * from PAT_Dashboard where PAT_Wafer_Sequence=@NewWafer and isnull(IsActive,1)=1;
```

Source: `pat/verification/generated-wafers.spec.ts` (PAT dashboard).
PASS (blocker): exactly one row. `Wafer_Sequence` = the source wafer. `Bin_Yield` = source `WAFER.Yield` (2 dp).
`DPAT_Yield` = oracle yield (2 dp). `Status` = `'WAFER_CREATED'`.

### P13. Stored PAT limits of the generated and source wafer

Purpose: the dynamic limits the app stored per wafer. Table: `PAT_RulesWithLimits`.

```sql
DECLARE @NewWafer int = 5879;
DECLARE @SrcWafer int = 1075;

select RuleId, cast(LowerPatLimit as float) lo, cast(UpperPatLimit as float) hi, DynamicWaferSequence
  from PAT_RulesWithLimits where DynamicWaferSequence in (@NewWafer, @SrcWafer);
```

Source: `pat/verification/generated-wafers.spec.ts` (stored PAT limits).
PASS: **informational, not a blocker.** `lo` and `hi` should be within 1e-4 relative of the TypeScript oracle limits.

### P14. Suite rule limit rows on source wafers

Purpose: rows a dynamic PAT-REG rule wrote for a source wafer. They are checked, not counted as a source change.
Tables: `PAT_RulesWithLimits`, `PAT_RulesDetails`.

```sql
DECLARE @Sources TABLE (s int); insert @Sources values (1075), (1077);   -- final source wafers (C3)

select l.ID, l.RuleId, r.Rule_Name, l.DynamicWaferSequence w, cast(l.LowerPatLimit as float) lo, cast(l.UpperPatLimit as float) hi
  from PAT_RulesWithLimits l join PAT_RulesDetails r on r.ID=l.RuleId
 where r.ID in (select ID from PAT_RulesDetails where Rule_Name like 'PAT-REG-%' and IsActive=1)
   and l.DynamicWaferSequence in (select s from @Sources)
 order by l.DynamicWaferSequence, l.ID;
```

Source: `pat/verification/generated-wafers.spec.ts` (suiteRuleRowsOnSources). Rule by ID: P2.
PASS (blocker): `lo` / `hi` = the TypeScript dynamic oracle limits for that rule on that wafer, relative 1e-9.
A row that instead matches **nearest-rank** quartiles (recomputed in TypeScript over the same pass dies) is reported as
known defect **YWPD-28472**, not a blocker.

### P15. Suite dashboard rows on source wafers

Purpose: PAT_Dashboard rows of PAT-REG automations for source wafers.
Tables: `PAT_Dashboard`, `PAT_AutomateBusinessRules`, `PAT_Policies`, `WAFER`.

```sql
DECLARE @Sources TABLE (s int); insert @Sources values (1075), (1077);
DECLARE @PWafer int = 5879;   -- PAT_Wafer_Sequence of one row

select d.ID, d.Automated_Policy_ID a, p.PolicyName p, d.Wafer_Sequence w, d.PAT_Wafer_Sequence pw, d.Status st, cast(d.DPAT_Yield as float) dy
  from PAT_Dashboard d join PAT_AutomateBusinessRules a on a.ID=d.Automated_Policy_ID join PAT_Policies p on p.ID=a.PolicyID
 where p.PolicyName like 'PAT-REG-%' and isnull(d.IsActive,1)=1 and d.Wafer_Sequence in (select s from @Sources);

-- the P wafer of a row must exist and be active
select count(*) n from WAFER where Wafer_Sequence=@PWafer and isnull(IsActive,1)=1 and Probing_Sequence=-2;
```

Source: `pat/verification/generated-wafers.spec.ts` (suiteDashboardRowsOnSources).
PASS (blocker): `Status` = `'WAFER_CREATED'`, the P-wafer count = 1, and `DPAT_Yield` = oracle yield of the source
under that policy (2 dp).

### P16. Source wafers unchanged (snapshot before, compare after)

Purpose: fingerprint every source wafer before a phase and again after. Tables: `WAFER`, die tables, `BIN_SUMMARY`,
`PAT_RulesWithLimits`.

```sql
DECLARE @Sources TABLE (s int); insert @Sources values (1075), (1077);   -- all final sources of lots 73631/73632, both facilities
-- Die table is literal: run the die query once for prebake_001 and once for postbake_001.

select Wafer_Sequence, Lot_Sequence, Wafer_ID, Probing_Sequence, Good_Count, Part_Count, Total_Unique_Dies,
       Total_Unique_Dies_WithoutFilter, cast(Yield as float) Yield, IsActive, IncludeInYield, Policy_ID, Policy_Name,
       Policy_Type, SourceWaferSequence, FirstProbed_Wafer_Sequence
  from WAFER where Wafer_Sequence in (select s from @Sources);

select Wafer_Sequence w, count(*) n, sum(cast(isnull(HBin_Number,-1) as bigint)) hb, sum(cast(isnull(SBin_Number,-1) as bigint)) sb,
       sum(case when PF_Flag='P' then 1 else 0 end) pf, checksum_agg(checksum(X, Y, HBin_Number, SBin_Number, PF_Flag, IsIncludeInYield)) c
  from prebake_001 where Wafer_Sequence in (select s from @Sources) group by Wafer_Sequence;

select Wafer_Sequence w, count(*) n, sum(cast(NumberOfParts as bigint)) s, checksum_agg(checksum(BinRecordType, BinNumber, HeadNumber, SiteNumber, NumberOfParts)) c
  from BIN_SUMMARY where Wafer_Sequence in (select s from @Sources) group by Wafer_Sequence;

select max(ID) m from PAT_RulesWithLimits;   -- stored with the snapshot
```

Source: `pat/verification/generated-wafers.spec.ts` `sourceFingerprint` and the snapshot step.
PASS (blocker): every value after the phase equals the value saved before it.

### P17. Row counts per wafer in every wafer-keyed table

Purpose: count rows of a wafer in each table from C11. The source-wafer version leaves out suite rule and suite
automation rows. Tables: every table from C11.

```sql
DECLARE @Wafers TABLE (s int); insert @Wafers values (1075), (1077);
-- Table and column names are literal: repeat for each table.column from C11.

-- any table
select Wafer_Sequence w, count(*) n from [BIN_SUMMARY] where Wafer_Sequence in (select s from @Wafers) group by Wafer_Sequence;

-- PAT_RulesWithLimits, suite rules left out (source-wafer diff)
select DynamicWaferSequence w, count(*) n from [PAT_RulesWithLimits]
 where DynamicWaferSequence in (select s from @Wafers)
   and isnull(RuleId,-1) not in (select ID from PAT_RulesDetails where Rule_Name like 'PAT-REG-%')
 group by DynamicWaferSequence;

-- PAT_Dashboard, suite automations left out (source-wafer diff)
select Wafer_Sequence w, count(*) n from [PAT_Dashboard]
 where Wafer_Sequence in (select s from @Wafers)
   and isnull(Automated_Policy_ID,-1) not in (select a.ID from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID where p.PolicyName like 'PAT-REG-%')
 group by Wafer_Sequence;

-- the same table for the source wafer of a generated wafer
DECLARE @SrcWafer int = 1075;
select count(*) n from [BIN_SUMMARY] where Wafer_Sequence=@SrcWafer;
```

Source: `pat/verification/generated-wafers.spec.ts` `rowCounts` and the per-table loop.
PASS: for source wafers, every count equals the snapshot (blocker). In the combined PAT + GDBN run, GDBN/AMG/SWM/…
tables are left out of this diff. For a generated wafer, tables with no dedicated check are reported as
"row count equals source" or "row count vs source" — **not** a blocker.

### P18. Automation exists and stays Active (realtime)

Purpose: is the policy automated, and is its Status still `Active` after a failing wafer.
Tables: `PAT_AutomateBusinessRules`, `PAT_Policies`.

```sql
DECLARE @Policy varchar(100) = 'PAT-REG-CX-STATIC-TP';

select a.ID from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID where p.PolicyName=@Policy and a.IsActive=1;
select a.Status from PAT_AutomateBusinessRules a join PAT_Policies p on p.ID=a.PolicyID where p.PolicyName=@Policy and a.IsActive=1;
```

Source: `pat/steps/realtime.steps.ts` `ensureAutomated` and "PAT_AutomateBusinessRules … keeps an automated Status".
PASS: the first query is a lookup. The second must return `Status = 'Active'`.

### P19. PAT and GDBN dashboard rows for a new lot (realtime)

Purpose: one `WAFER_CREATED` dashboard row per generated wafer of an uploaded lot.
Tables: `PAT_Dashboard`, `GDBN_Dashboard`, `WAFER`.

```sql
DECLARE @LotSeqs TABLE (s int); insert @LotSeqs values (1001), (1002);   -- PREBAKE and POSTBAKE lot sequences of the new lot

select count(*) n from PAT_Dashboard d join WAFER w on w.Wafer_Sequence=d.PAT_Wafer_Sequence where w.Lot_Sequence in (select s from @LotSeqs) and d.Status='WAFER_CREATED';
select count(*) n from GDBN_Dashboard d join WAFER w on w.Wafer_Sequence=d.PAT_Wafer_Sequence where w.Lot_Sequence in (select s from @LotSeqs) and d.Status='WAFER_CREATED';
```

Source: `pat/steps/realtime.steps.ts` "PAT_Dashboard and GDBN_Dashboard hold one WAFER_CREATED row per generated wafer".
PASS: PAT count = number of active `-2` wafers of those lots (C7). GDBN count = number of active `-3` plus `-4` wafers.
The same step also expects one `-2`, one `-3` and one `-4` wafer per final source wafer.

### P20. New MP wafer after SAVE TO YIELDWERX (Manual PAT)

Purpose: find the MP wafer the save created. Tables: `WAFER`, `LOT`.

```sql
DECLARE @After   int = 5870;          -- watermark from C8, read just before the save
DECLARE @Lot     varchar(20) = '73631';
DECLARE @WaferId varchar(20) = '5';

select w.Wafer_Sequence s from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence
 where w.Wafer_Sequence > @After and l.Lot_ID=@Lot and w.Wafer_ID=@WaferId and w.Probing_Sequence=-5 and isnull(w.IsActive,1)=1;
```

Source: `pat/steps/manual-pat.steps.ts` `newMpWafers`.
PASS: exactly one row. After a Down Grade of N dies, its `Good_Count` (C2) = oracle good − N.

### P21. Down Grade / Scrap Die (TC-PAT-REG-028)

Purpose: candidate good dies, then the bins of the downgraded dies and the BIN_SUMMARY total of the new bin.
Tables: die table, `BIN_SUMMARY`.

```sql
DECLARE @SrcWafer int = 1075;
DECLARE @MpWafer  int = 5880;
DECLARE @X int = 10, @Y int = 12;   -- one downgraded die
DECLARE @Bin int = 65;
-- Die table and parameter column are literal.

-- candidates (the step drops the oracle's PAT fails and keeps two)
select top 50 X, Y from prebake_001 where Wafer_Sequence=@SrcWafer and PF_Flag='P' and IsIncludeInYield=1 and T1 is not null order by X, Y;

-- bins of a downgraded die on the MP wafer
select HBin_Number hb, SBin_Number sb from prebake_001 where Wafer_Sequence=@MpWafer and X=@X and Y=@Y;

-- BIN_SUMMARY of the downgrade bin
select sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence=@MpWafer and upper(left(BinRecordType,1))='H' and HeadNumber=255 and BinNumber=@Bin;
```

Source: `pat/steps/manual-pat.steps.ts` ("selects 2 dies that the oracle rates good", "the 2 selected dies carry …",
"BIN_SUMMARY for that MP wafer holds bin …").
PASS: each downgraded die has HB 65 / SB 65; BIN_SUMMARY bin 65 = 2.

---

## 3. GDBN / GDBN-Z

GDBN expected values come from two places:

- **Invariants** (`gdbn/src/core/oracle.ts` `gdbnInvariants`): counts, die diff, BIN_SUMMARY and yield, all checked
  against the source wafer. G1–G6 are its queries.
- **Which dies** (`gdbn/src/core/sfmOracle.ts` via `gdbnPrediction.ts` `predictGdbnDies`): the SFM filter
  (binary map, weighted kernel, threshold iterations, MR / GDBN % selection) is computed in TypeScript. G7 fetches its
  inputs. It is applied to G and MG wafers. GDBN-Z stacking is not wired into the check.

`verifyGeneratedWafer` (`gdbn/src/core/generatedWafers.ts`) runs both, plus the source snapshot (G8) and the table
footprint (G9). Suite bins: GDBN 111 / 112 (hard / soft), GDBN-Z 113 / 114, unless the rule stores others.

### G1. Policy_ID and Part_Count of the generated wafer

Purpose: the two WAFER fields not in C2. Table: `WAFER`.

```sql
DECLARE @NewWafer int = 5879;

select Policy_ID p from WAFER where Wafer_Sequence = @NewWafer;
select Part_Count pc from WAFER where Wafer_Sequence = @NewWafer;
```

Source: `gdbn/src/core/oracle.ts` `gdbnInvariants`.
PASS: `Policy_ID` = `GDBN_Policies.ID` from G2. `Part_Count` = P + F dies with IsIncludeInYield = 1 in G3.
`Part_Count − Good_Count` = F dies in G3.

### G2. Rule bins of the policy

Purpose: the GDBN and GDBN-Z bins and Pass Bins of the rule linked to the policy.
Tables: `GDBN_Policies`, `GDBN_PolicyWithRules`, `GDBN_Rules`.

```sql
DECLARE @Policy varchar(100) = 'GDBN-REG-Policy-TP';

select p.ID pid, r.GdbnFailedBinNumber ghb, r.GdbnSoftFailedBinNumber gsb, r.GdbnzFailedBinNumber zhb, r.GdbnzSoftFailedBinNumber zsb, r.PassBins pb
  from GDBN_Policies p join GDBN_PolicyWithRules pr on pr.PolicyID = p.ID join GDBN_Rules r on r.ID = pr.RuleID
 where p.PolicyName = @Policy and p.IsActive = 1;
```

Source: `gdbn/src/core/oracle.ts` `ruleBinsForPolicy`.
PASS: one row (otherwise a violation). `pid` must equal `WAFER.Policy_ID`; the bins are what changed dies must carry.

### G3. Die rows: generated wafer vs source

Purpose: every die of the new wafer against its source. Table: die table.

```sql
DECLARE @NewWafer int = 5879;
DECLARE @SrcWafer int = 1075;   -- G/MG: the original wafer; Z: its G wafer; MZ: its MG wafer
-- Die table is literal.

select X x, Y y, PF_Flag pf, HBin_Number hb, SBin_Number sb, cast(IsIncludeInYield as int) iy from prebake_001 where Wafer_Sequence = @NewWafer;
select X x, Y y, PF_Flag pf, HBin_Number hb, SBin_Number sb, cast(IsIncludeInYield as int) iy from prebake_001 where Wafer_Sequence = @SrcWafer;
```

Source: `gdbn/src/core/oracle.ts` `dies` (used by `gdbnInvariants` and `passDies`).
PASS (blocker): same X/Y set. Every die is unchanged, **or** a source pass die became `PF_Flag = 'F'` with exactly the
rule's GDBN bin (111/112) on G/MG or GDBN-Z bin (113/114) on Z/MZ, IY unchanged. A fail die may also be re-binned when
its bin is in the rule's "Specific Bin/s" Pass Bins, or when a Down Grade with APPLY OTHER LOTS/WAFERS chose it.
For G/MG, the set of re-binned dies must equal the SFM prediction (G7) — no extra, none missing.
`Good_Count` (C2) = source `Good_Count` − re-binned pass dies = pass dies with IY = 1. `Total_Unique_Dies` = source
`Total_Unique_Dies` = dies with IY = 1. `Yield` = Good_Count / Total_Unique_Dies × 100 (relative 1e-6).
`Probing_Sequence` = -3 G, -4 Z, -6 MG, -7 MZ; `Policy_Name` = the policy.

### G4. BIN_SUMMARY hard and soft bins

Purpose: BIN_SUMMARY totals against the die table. Table: `BIN_SUMMARY`.

```sql
DECLARE @NewWafer int = 5879;

select BinNumber b, sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence = @NewWafer and BinRecordType = 'h' and HeadNumber = 255 group by BinNumber;
select BinNumber b, sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence = @NewWafer and BinRecordType = 's' and HeadNumber = 255 group by BinNumber;
```

Source: `gdbn/src/core/oracle.ts` `binSummaryOf` (hard only: `binSummary`).
PASS (blocker): for each bin, the count equals the dies in G3 with IY = 1, PF 'P' or 'F', and that hard / soft bin.

### G5. GDBN_Dashboard rows

Purpose: the automation's record per source wafer, with the new wafer, status and yields.
Tables: `GDBN_Dashboard`, `GDBN_AutomateBusinessRules`, `GDBN_Policies`.

```sql
DECLARE @Policy varchar(100) = 'GDBN-REG-Policy-TP';
DECLARE @LotSeqs TABLE (s int); insert @LotSeqs values (1001), (1002);

-- automation IDs of the policy (any state; add "and a.IsActive = 1" for active only)
select a.ID id from GDBN_AutomateBusinessRules a join GDBN_Policies p on p.ID = a.PolicyID where p.PolicyName = @Policy order by a.ID;

-- dashboard rows of those automations for the lots
select ID id, Automated_Policy_ID ap, Lot_Sequence ls, Wafer_ID w, Wafer_Sequence src, New_Wafer_Sequence nw, RecordType rt, Status st,
  Bin_Yield by_, GdbnYield gy, GdbnzYield zy, convert(varchar(23), Date_Modified, 126) dm from GDBN_Dashboard
 where Automated_Policy_ID in (select a.ID from GDBN_AutomateBusinessRules a join GDBN_Policies p on p.ID = a.PolicyID where p.PolicyName = @Policy)
   and Lot_Sequence in (select s from @LotSeqs)
 order by ID;
```

Source: `gdbn/src/core/oracle.ts` `automationIds`, `dashboardRows`, `dashboardRowsForPolicy`, `automationOutputViolations`.
Other `where` filters the steps add to the same query: `New_Wafer_Sequence is not null`; `RecordType = 'GDBN'` or
`'GDBNZ'`; `Date_Modified >= @Timestamp` (C9); `New_Wafer_Sequence = @GWafer`; `Lot_Sequence = @LotSeq and Wafer_ID = @WaferId`;
`RecordType = @RT and Status = @Status` (`gdbn/steps/automate.steps.ts`, `dashboards.steps.ts`, `pat-source.steps.ts`).
PASS (blocker), per source wafer:

- exactly one active G wafer: `RecordType = 'GDBN'`, `Status = 'WAFER_CREATED'`, `Bin_Yield` = source `WAFER.Yield`,
  `GdbnYield` = G `WAFER.Yield`; the G wafer passes G3/G4 against the source (Probing_Sequence -3);
- exactly one active Z wafer: `RecordType = 'GDBNZ'`, `Status = 'GDBNZ_WAFER_CREATED'`, `Bin_Yield` = source Yield,
  `GdbnzYield` = Z `WAFER.Yield`; the Z wafer passes G3/G4 against **its G wafer** (Probing_Sequence -4).
- Post-PAT case: the number of G rows since the timestamp = the number of active `-2` wafers (G10), and every row's
  source wafer has Probing_Sequence -2.
- Negative cases: zero rows for the policy (un-automated), or zero `GDBNZ` / `GDBNZ_WAFER_CREATED` rows (lot not complete).
- Dashboard screens: one screen row per dashboard row, and the screen yields equal `Bin_Yield` / `GdbnYield` / `GdbnzYield`.
- Yields compared with relative tolerance 1e-6.

Note: the code never queries `GDBN_Dashboard.WaferSequences`. It is not part of any check.

### G6. Which new wafers are active (progress)

Purpose: the active subset of the dashboard's new wafers. Table: `WAFER`.

```sql
DECLARE @NewWafers TABLE (s int); insert @NewWafers values (5879), (5880);   -- New_Wafer_Sequence values from G5

select Wafer_Sequence s from WAFER where IsActive = 1 and Wafer_Sequence in (select s from @NewWafers);
```

Source: `gdbn/src/core/oracle.ts` `automationProgress`.
PASS: the automation is done when every source wafer (C4) has an active G and an active Z.

### G7. SFM prediction inputs (which dies)

Purpose: the rule, its filter kernels and the source wafer the SFM oracle needs.
Tables: `GDBN_Policies`, `GDBN_PolicyWithRules`, `GDBN_Rules`, `GDBN_Filters`, `WAFER`, `LOT`.

```sql
DECLARE @Policy   varchar(100) = 'GDBN-REG-Policy-TP';
DECLARE @FilterId int = 12;     -- Gross_Filter_ID or Repeat_Filter_ID from the rule
DECLARE @SrcWafer int = 1075;

select r.* from GDBN_Policies p join GDBN_PolicyWithRules pr on pr.PolicyID = p.ID join GDBN_Rules r on r.ID = pr.RuleID
 where p.PolicyName = @Policy and p.IsActive = 1;

select Data d from GDBN_Filters where ID = @FilterId;

select l.Program_Name tp, w.Total_Unique_Dies t from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where w.Wafer_Sequence = @SrcWafer;
-- plus the source die rows from G3
```

Source: `gdbn/src/core/gdbnPrediction.ts` `predictGdbnDies`, `kernelOf`.
PASS: the SFM run is **computed in TypeScript** (`sfmOracle.ts` `runSfm`) from `TypeID`, the filter `Data` kernels,
`Gross_Threshold` / `Repeat_Threshold`, `BinSelectionGDBN`, `GDBNBinsOptions`, `PassBins` / `FailBins` and the IY = 1 dies.
The dies it flags must be exactly the re-binned dies in G3.

### G8. Source wafers unchanged (snapshot before, compare after)

Purpose: fingerprint source wafers before a scenario (or the whole run) and again after. Tables: `WAFER`, die table,
`BIN_SUMMARY`, `LOT`.

```sql
DECLARE @Lots TABLE (l varchar(20)); insert @Lots values ('73631'), ('73632');
DECLARE @Facility varchar(50) = 'CUSTOMER X', @Device varchar(50) = '4670', @TestProgram varchar(50) = 'PREBAKE';
-- Die table is literal: run once with prebake_001 / PREBAKE and once with postbake_001 / POSTBAKE.

select w.Wafer_Sequence seq,
  (select x.* from WAFER x where x.Wafer_Sequence = w.Wafer_Sequence for json path, without_array_wrapper) waferRow,
  (select count(*) from [prebake_001] d where d.Wafer_Sequence = w.Wafer_Sequence) n,
  (select checksum_agg(binary_checksum(*)) from [prebake_001] d where d.Wafer_Sequence = w.Wafer_Sequence) dc,
  (select checksum_agg(binary_checksum(*)) from BIN_SUMMARY b where b.Wafer_Sequence = w.Wafer_Sequence) bc
from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
where l.Lot_ID in (select l from @Lots) and l.Program_Name = @TestProgram and l.Facility_ID = @Facility and l.Part_Type = @Device
  and (w.Probing_Sequence >= 1 or w.Probing_Sequence = -1) and w.IsActive = 1
order by w.Wafer_Sequence;
```

Source: `gdbn/src/core/sourceBaseline.ts` `fingerprints` (whole run). The per-scenario version
`gdbn/src/core/oracle.ts` `snapshotWafers` is the same select with `where w.Wafer_Sequence in (…) and l.Program_Name = …`;
it first runs `select distinct l.Program_Name p from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where w.Wafer_Sequence in (…)`.
PASS (blocker): `waferRow`, `n`, `dc` and `bc` are identical before and after.

### G9. Table footprint of a generated wafer

Purpose: rows of the new wafer and of its source in every wafer-keyed table (C11, GDBN list).
Tables: every table from C11.

```sql
DECLARE @NewWafer int = 5879;
DECLARE @SrcWafer int = 1075;
-- Table and column names are literal. The code builds one line per table from C11 and joins them with "union all".

select 'BIN_SUMMARY' t, 'Wafer_Sequence' c, (select count(*) from [BIN_SUMMARY] where [Wafer_Sequence] = @NewWafer) n, (select count(*) from [BIN_SUMMARY] where [Wafer_Sequence] = @SrcWafer) s
union all
select 'GDBN_Dashboard' t, 'New_Wafer_Sequence' c, (select count(*) from [GDBN_Dashboard] where [New_Wafer_Sequence] = @NewWafer) n, (select count(*) from [GDBN_Dashboard] where [New_Wafer_Sequence] = @SrcWafer) s;
```

Source: `gdbn/src/core/oracle.ts` `waferFootprint`.
PASS: **report only, not a blocker.** WAFER, the die table, BIN_SUMMARY and GDBN_Dashboard are covered by G1–G5.
Another table counts as a "copy" when `n = s`. Otherwise it is listed as "NOT VERIFIED".

### G10. Automation and wafer counts (automate steps)

Purpose: automation rows, generated wafer counts and lot WIP the automate cases read.
Tables: `GDBN_Policies`, `GDBN_AutomateBusinessRules`, `WAFER`, `LOT`.

```sql
DECLARE @Policy  varchar(100) = 'GDBN-REG-Policy-TP';
DECLARE @LotSeqs TABLE (s int); insert @LotSeqs values (1001), (1002);
DECLARE @Before  int = 5870;   -- watermark (C8)
DECLARE @LotSeq  int = 1001;

select ID from GDBN_Policies where PolicyName = @Policy and IsActive = 1;                                         -- activePolicyId
select * from GDBN_AutomateBusinessRules where PolicyID = (select ID from GDBN_Policies where PolicyName = @Policy and IsActive = 1) order by ID;   -- abrRows
select count(*) n from GDBN_AutomateBusinessRules;                                                                -- before / after a cancelled dialog
select count(*) n from WAFER where IsActive = 1 and Probing_Sequence in (-3, -4) and Lot_Sequence in (select s from @LotSeqs);   -- activeGzCount
select count(*) n from WAFER where IsActive = 1 and Probing_Sequence = -2 and Lot_Sequence in (select s from @LotSeqs);          -- N P wafers (post PAT)
select count(*) n from WAFER where Probing_Sequence = -3 and Wafer_Sequence > @Before and Lot_Sequence in (select s from @LotSeqs); -- negative window, G
select count(*) n from WAFER where Probing_Sequence = -4 and Lot_Sequence in (select s from @LotSeqs) and Wafer_Sequence > @Before; -- negative window, Z
select WIP w from LOT where Lot_Sequence = @LotSeq;                                                               -- lot completion
```

Source: `gdbn/steps/automate.steps.ts`.
PASS: the `GDBN_AutomateBusinessRules` total is unchanged after a cancelled dialog. After automating, the policy has one
row with `IsActive = 1` (and `IsPatRequired` = 0, or 1 for the post-PAT policy); after un-automating it still has exactly
one `IsActive = 1` row, and after deleting it has none. The active G/Z count is read as a baseline before un-automating.
The P count must be > 0 before the post-PAT case. The negative-window counts must stay 0 for the whole
window. `WIP` = 0 for each lot before lot completion.

### G11. Rule, policy and filter configuration

Purpose: the stored rule / policy / filter rows the configuration cases check.
Tables: `GDBN_Rules`, `GDBN_Policies`, `GDBN_PolicyWithRules`, `GDBN_Filters`.

```sql
DECLARE @Rule     varchar(100) = 'GDBN-REG-Rule-TP';
DECLARE @Policy   varchar(100) = 'GDBN-REG-Policy-TP';
DECLARE @PolicyId int = 20;
DECLARE @Filter   varchar(100) = 'GDBN-REG-Filter';   -- the stored name

select * from GDBN_Rules where Rule_Name = @Rule and IsActive = 1;                                          -- rules / manual-gdbn steps
select ID from GDBN_Rules where Rule_Name = @Rule and IsActive = 1;
select IsGDBNZAfterLotComplete l, Test_Program tp from GDBN_Rules where Rule_Name = @Rule and IsActive = 1;
select PassBins p, BinSelectionGDBN b, GDBNBinsOptions o from GDBN_Rules where Rule_Name = @Rule and IsActive = 1;
select MatchRatio_OptimizationSection s, MatchRatio_Target t from GDBN_Rules where Rule_Name = @Rule and IsActive = 1;

select * from GDBN_Policies where PolicyName = @Policy and IsActive = 1 order by ID;
select r.Rule_Name n from GDBN_PolicyWithRules pr join GDBN_Rules r on r.ID = pr.RuleID
 where pr.PolicyID = @PolicyId and (pr.IsActive = 1 or pr.IsActive is null) order by pr.ID;

select ID from GDBN_Filters where IsActive = 1 and Name = @Filter;
select count(*) n from GDBN_Rules r join GDBN_Filters f on (f.ID = r.Gross_Filter_ID or f.ID = r.Repeat_Filter_ID)
 where r.IsActive = 1 and f.IsActive = 1 and f.Name = @Filter;
```

Source: `gdbn/steps/rules.steps.ts`, `manual-gdbn.steps.ts`, `automate.steps.ts`, `build-22021.steps.ts`,
`policies.steps.ts` `linkedRules`, `filters.steps.ts`, `gdbn/src/core/gdbnFixtures.ts` `filterIdByName`.
PASS: one active rule / policy / filter row with the values the case entered. Examples: `IsGDBNZAfterLotComplete`
matches the trigger and `Test_Program` the program; `PassBins` = the entered bins, `BinSelectionGDBN = 140`,
`GDBNBinsOptions` contains `151`; the policy links exactly the named rules; the count of active rules using a filter equals the number the teardown case states.

### G12. Manual GDBN negative case and PAT on GDBN wafers

Purpose: no MG wafer after a cancelled run; find PAT wafers built on a G / Z / MG wafer.
Tables: `WAFER`, `LOT`, `PAT_Policies`.

```sql
DECLARE @Lot      varchar(20) = '73631';
DECLARE @MaxBefore int = 5870;
DECLARE @LotSeq   int = 1001;
DECLARE @WaferId  varchar(20) = '5';
DECLARE @After    int = 5870;
DECLARE @GdbnWafer int = 5879;
DECLARE @Device varchar(50) = '4670', @TestProgram varchar(50) = 'PREBAKE';

select count(*) n from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Lot_ID = @Lot and w.Probing_Sequence = -6 and w.Wafer_Sequence > @MaxBefore;

select top 1 PolicyName n from PAT_Policies where IsActive = 1 and PolicyName like 'PAT-REG-%' and Type = 'T.P' and Device = @Device and Test_Program = @TestProgram order by ID;

select Wafer_Sequence s from WAFER where Lot_Sequence = @LotSeq and Wafer_ID = @WaferId and Wafer_Sequence > @After and Probing_Sequence not in (-3, -4, -6, -7);
select Wafer_Sequence s from WAFER where SourceWaferSequence = @GdbnWafer and Probing_Sequence not in (-3, -4, -6, -7);
```

Source: `gdbn/steps/manual-gdbn.steps.ts` ("no new WAFER row with Probing_Sequence -6"); `gdbn/steps/pat-source.steps.ts`
`patPolicy`, `newPatWafers`, `patBuiltOn`.
PASS: the -6 count is 0. A PAT wafer built on a G / Z wafer keeps every bin-111 and bin-113 die as it was (compare with
G3), and the PAT population equals the pass dies of the G wafer. These PAT wafers are then verified by P6–P13 against the
GDBN source wafer.

---

## 4. Cleanup

The suites delete generated wafers by marking them in the database and then using desktop
**Admin Utilities > Delete Data** (Search By "Wafer" = `delete`). Only the mark step is SQL.

### K1. Count web wafers and foreign delete marks (read-only)

Purpose: how many generated wafers exist, and whether any source wafer already has `Wafer_ID = 'delete'`. Table: `WAFER`.

```sql
select (select count(*) from WAFER where Probing_Sequence in (-2, -3, -4, -5, -6, -7, -8, -10, -12, -13)),
       (select count(*) from WAFER where Wafer_ID = 'delete' and not (Probing_Sequence in (-2, -3, -4, -5, -6, -7, -8, -10, -12, -13)));

-- with test-uploaded real-time wafers (-uploads): replace both predicates with this one
DECLARE @Uploads TABLE (s int); insert @Uploads values (6001), (6002);
select (select count(*) from WAFER where (Probing_Sequence in (-2, -3, -4, -5, -6, -7, -8, -10, -12, -13) or (Wafer_Sequence in (select s from @Uploads) and Probing_Sequence >= -1 and TRY_CAST(Wafer_ID as int) between 51 and 99 and Lot_Sequence in (select Lot_Sequence from LOT where Facility_ID = 'CUSTOMER X' and Lot_ID in ('73631', '73632'))))),
       (select count(*) from WAFER where Wafer_ID = 'delete' and not ((Probing_Sequence in (-2, -3, -4, -5, -6, -7, -8, -10, -12, -13) or (Wafer_Sequence in (select s from @Uploads) and Probing_Sequence >= -1 and TRY_CAST(Wafer_ID as int) between 51 and 99 and Lot_Sequence in (select Lot_Sequence from LOT where Facility_ID = 'CUSTOMER X' and Lot_ID in ('73631', '73632'))))));
```

Source: `shared/web-wafers.ps1` `-mode count`; called by `shared/clear-web-wafers.mjs`.
PASS: the second number must be 0, otherwise cleanup refuses. After Delete Data the first number must reach 0
(polled for 10 minutes).

### K2. Mark web wafers for deletion (WRITES)

Purpose: set `Wafer_ID = 'delete'` on every generated wafer. Commit only when the row count equals K1's first number.
Table: `WAFER`.

```sql
DECLARE @Expect int = 40;   -- first number from K1
DECLARE @n int;

BEGIN TRAN;
update WAFER set Wafer_ID = 'delete' where Probing_Sequence in (-2, -3, -4, -5, -6, -7, -8, -10, -12, -13);
SET @n = @@ROWCOUNT;
IF @n = @Expect COMMIT; ELSE BEGIN ROLLBACK; RAISERROR('ROLLED BACK: %d rows, expected %d', 16, 1, @n, @Expect); END
```

Source: `shared/web-wafers.ps1` `-mode mark` (the transaction and count check are done there in PowerShell).
PASS: exactly `@Expect` rows updated and committed. Source wafers (Probing_Sequence -1 and above) are never touched,
except listed test uploads when the `-uploads` predicate from K1 is used.
