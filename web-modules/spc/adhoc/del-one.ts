// delete ONE suite template (must be listed in reports/spc-templates.json) and drop it from the list
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { dbTarget } from '../src/core/db';
import { PROJECT_ROOT } from '../src/core/paths';
import { suiteTemplateIds } from '../src/core/suite';
const id = Number(process.argv[2]);
if (!suiteTemplateIds().includes(id)) throw new Error(`refused: ${id} is not a suite template`);
const { server, database } = dbTarget();
console.log(execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(PROJECT_ROOT, 'scripts', 'spc-reset.ps1'), '-server', server, '-database', database, '-ids', String(id)], { encoding: 'utf8' }).trim());
const f = path.join(PROJECT_ROOT, 'reports', 'spc-templates.json');
fs.writeFileSync(f, JSON.stringify((JSON.parse(fs.readFileSync(f, 'utf8')) as { id: number }[]).filter((t) => t.id !== id), null, 1));
