import { dbTarget, query } from '@core/db';
console.log('sbl-syl', JSON.stringify(dbTarget()), JSON.stringify(query(`select db_name() d, @@servername s, (select count(*) from SBYL_Rules) rules`)));
