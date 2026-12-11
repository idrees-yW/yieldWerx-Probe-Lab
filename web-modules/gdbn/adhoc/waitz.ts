import { num, query } from '@core/db';

// Wait (max 15 min) for a GDBN-Z wafer built from the recreated G 7014 of 73631/52 (re-probe, TC-GDBN-REG-065).
const end = Date.now() + 15 * 60_000;
const state = () => ({
  dash: query(`select ID, Wafer_Sequence, Status, New_Wafer_Sequence from GDBN_Dashboard where RecordType='GDBNZ' and Wafer_ID in ('52','5') and Lot_ID='73631' and ID > 2329 order by ID`),
  z52: query(`select w.Wafer_Sequence s, cast(w.IsActive as int) a from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Program_Name='PREBAKE' and l.Lot_ID='73631' and w.Wafer_ID='52' and w.Probing_Sequence=-4`),
});
void (async () => {
while (Date.now() < end) {
  const s = state();
  if (s.dash.some((d) => d.Wafer_Sequence !== null && num(d.Wafer_Sequence) === 7014 && d.New_Wafer_Sequence !== null)) {
    console.log('Z from 7014 created', JSON.stringify(s));
    process.exit(0);
  }
  await new Promise((r) => setTimeout(r, 20_000));
}
console.log('no Z from 7014 after 15 min', JSON.stringify(state()));
})();
