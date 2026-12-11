// two suite templates with historical data for the web lifecycle recon (ids recorded in reports/spc-templates.json)
import { clickName, closeReports, createTemplate, rect, runReport } from '../src/core/spcDesktop';
if (rect('SPC Settings')) clickName('Close', 'SPC Settings', 2000);
closeReports();
runReport('Yield By Wafer/Screen');
const a = createTemplate('Yield By Wafer/Screen', { chartTitle: 'SPC-REG-LIVE', years: 5, alertsOnHistorical: false, email: 'muhammad.idrees@yieldwerx.com' });
closeReports();
runReport('Yield By Lot');
const b = createTemplate('Yield By Lot', { chartTitle: 'SPC-REG-REJECT', years: 5, alertsOnHistorical: false, email: 'muhammad.idrees@yieldwerx.com' });
closeReports();
console.log(`RECON_LIVE=${a.id} RECON_REJECT=${b.id}`);
