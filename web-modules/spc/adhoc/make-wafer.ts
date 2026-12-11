import { clickName, closeReports, createTemplate, rect, runReport } from '../src/core/spcDesktop';
if (rect('SPC Settings')) clickName('Close', 'SPC Settings', 2000);
closeReports();
runReport('Yield By Wafer/Screen');
const a = createTemplate('Yield By Wafer/Screen', { chartTitle: 'SPC-REG-FILTER', years: 5, alertsOnHistorical: false, email: 'muhammad.idrees@yieldwerx.com' });
closeReports();
console.log(`TEMPLATE=${a.id}`);
