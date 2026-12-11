import { query } from '@core/db';
console.log(JSON.stringify({
 web: query(`select count(*) n from WAFER where Probing_Sequence <= -2`)[0],
 uploads: query(`select count(*) n from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Lot_ID in ('73631','73632') and try_cast(w.Wafer_ID as int) between 51 and 99`)[0],
 deleteMarked: query(`select count(*) n from WAFER where Wafer_ID like 'd_lete'`)[0],
 patAuto: query(`select count(*) n from PAT_AutomateBusinessRules where IsActive=1`)[0],
 gdbnAuto: query(`select count(*) n from GDBN_AutomateBusinessRules where IsActive=1`)[0],
 perLot: query(`select l.Program_Name tp, l.Lot_ID lot, count(*) n from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Part_Type='4670' and l.Lot_ID in ('73631','73632') and w.Probing_Sequence=1 group by l.Program_Name,l.Lot_ID`),
}));
