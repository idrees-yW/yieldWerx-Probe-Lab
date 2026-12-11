import { act, closeReports, runReport } from '../src/core/spcDesktop';
runReport('Yield By Lot');
act('wait:1000', 'ybl-report');
