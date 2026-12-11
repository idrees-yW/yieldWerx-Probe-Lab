import { dbTarget } from '@core/db';
import { execFileSync } from 'node:child_process';
const t = dbTarget();
process.env.S1 = t.server; process.env.D1 = t.database;
execFileSync('node', ['C:/Users/MUHAMM~1.IDR/AppData/Local/Temp/claude/150a935cbb5cc80f/443b6379-02ef-426b-965c-9416515403fb/scratchpad/cmp.cjs', 'C:/Users/MUHAMM~1.IDR/AppData/Local/Temp/claude/150a935cbb5cc80f/443b6379-02ef-426b-965c-9416515403fb/scratchpad'], { stdio: 'inherit', env: process.env });
