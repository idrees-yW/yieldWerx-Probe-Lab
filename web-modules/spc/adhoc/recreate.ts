// C11: after Reject (220, Yield By Lot), can a template with the same settings be created again?
import { clickName, closeReports, createTemplate, rect, runReport } from '../src/core/spcDesktop';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { PROJECT_ROOT } from '../src/core/paths';
closeReports();
runReport('Yield By Lot');
clickName('Create/Request SPC Template', '', 6000);
const txt = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(PROJECT_ROOT, '..', 'shared', 'desktop', 'dialog-text.ps1'), '-waitMs', '4000'], { encoding: 'utf8' });
console.log('after Create/Request:', txt.split(/\r?\n/).filter((l) => l.startsWith('dialog:')).map((l) => l.slice(0, 150)).join(' || '), '| settings open:', !!rect('SPC Settings'));
if (rect('SPC Settings')) {
  clickName('Close', 'SPC Settings', 2000);
  runReport('Yield By Lot');
  const t = createTemplate('Yield By Lot', { chartTitle: 'SPC-REG-RECREATE', years: 5, alertsOnHistorical: false, email: 'muhammad.idrees@yieldwerx.com' });
  console.log('recreated template', t.id);
}
closeReports();
