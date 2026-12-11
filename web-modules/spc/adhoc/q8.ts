import { query } from '@core/db';
console.log(JSON.stringify(query(`select COLUMN_NAME c, DATA_TYPE t from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='LOT' and COLUMN_NAME like '%WIP%'`)));
console.log(JSON.stringify(query(`select Lot_Sequence, Lot_ID, Program_Name, Part_Type, WIP from LOT where Facility_ID='CUSTOMER X' and Lot_ID in ('73631','73632') order by Lot_Sequence`)));
