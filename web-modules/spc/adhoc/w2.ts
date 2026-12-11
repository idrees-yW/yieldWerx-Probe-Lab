import { currentUser } from '../src/core/currentUser';
import { closeReports, createTemplate, runReport } from '../src/core/spcDesktop';
const t0 = Date.now();
runReport('Yield By Wafer/Screen', 'POSTBAKE');
const t1 = Date.now();
const r = createTemplate('Yield By Wafer/Screen', { chartTitle: 'SPC-REG-SPEED', years: 30, alertsOnHistorical: false, email: currentUser().email });
const t2 = Date.now();
closeReports();
console.log(`template ${r.id}: report ${Math.round((t1 - t0) / 1000)} s, create ${Math.round((t2 - t1) / 1000)} s, total ${Math.round((Date.now() - t0) / 1000)} s`);
