// close the "SPC Template already Exists!" message (OK), then the SPC Settings dialog and the report windows
import { clickName, closeReports, rect } from '../src/core/spcDesktop';
clickName('OK', 'yieldWerx Ver 4.2.27.22023', 1500);
if (rect('SPC Settings')) clickName('Close', 'SPC Settings', 2000);
closeReports();
