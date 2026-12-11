import { closeReports, rect } from '@core/spcDesktop';
closeReports();
console.log('after', JSON.stringify({ msg: rect('OK', 'yieldWerx Ver 4.2.27.22023'), settings: rect('SPC Settings'), del: rect('Delete Data') }));
