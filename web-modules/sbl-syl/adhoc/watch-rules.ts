// read-only: every 5 s, SBYL_Rules count and names (to find what adds / removes rows during a run)
import fs from 'node:fs';
import { query } from '@core/db';
async function main(): Promise<void> {
  const out = 'reports/watch-rules.log';
  for (let i = 0; i < 400; i++) {
    const rows = query(`select Rule_Name n, cast(IsActive as int) a, Status s, count(*) c from SBYL_Rules group by Rule_Name, IsActive, Status`);
    fs.appendFileSync(out, `${new Date().toISOString().slice(11, 19)} total ${rows.reduce((a, r) => a + Number(r.c), 0)} ${JSON.stringify(rows.map((r) => `${String(r.n)}/${String(r.a)}/${String(r.s)}x${String(r.c)}`))}\n`);
    await new Promise((r) => setTimeout(r, 5_000));
  }
}
void main();
