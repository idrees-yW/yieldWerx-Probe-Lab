import { currentUser } from '../src/core/currentUser';
import { query } from '../src/core/db';
import { clickName, createTemplate, rect } from '../src/core/spcDesktop';
if (rect('SPC Settings')) clickName('Close', 'SPC Settings', 1500);
const before = Number(query(`select isnull(max(Id),0) m from SpcTemplate`)[0]?.m);
const t0 = Date.now();
const r = createTemplate('Parametric Trend', { chartTitle: 'SPC-REG-CX-PT-WAFER', years: 30, alertsOnHistorical: true, email: currentUser().email });
console.log('created', JSON.stringify(r), 'in', Math.round((Date.now() - t0) / 1000), 's');
console.log(JSON.stringify(query(`select Id, Name, Type, GroupBy, Devices, TestPrograms, RequestStatus, MonitoringOn from SpcTemplate where Id > ${before}`)));
