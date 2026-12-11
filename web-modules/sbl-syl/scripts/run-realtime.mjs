// Runs only the @realtime-upload feature (SBLSYL_REALTIME=1) on the rules the historical pass kept (SBLSYL_KEEP=1).
import { spawnSync } from 'node:child_process';
const r = spawnSync('npx', ['playwright', 'test', '--project=chromium', ...process.argv.slice(2)], { stdio: 'inherit', shell: true, env: { ...process.env, SBLSYL_REALTIME: '1' } });
process.exit(r.status ?? 1);
