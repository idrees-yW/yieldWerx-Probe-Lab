import { clickName, closeReports, rect } from '../src/core/spcDesktop';
if (rect('OK', 'yieldWerx Ver 4.2.27.22023')) clickName('OK', 'yieldWerx Ver 4.2.27.22023', 3000);
if (rect('Close', 'SPC-REG-RECON')) clickName('Close', 'SPC-REG-RECON', 1500);
console.log('renamed dialog open:', !!rect('SPC-REG-RECON'), 'settings open:', !!rect('SPC Settings'));
closeReports();
