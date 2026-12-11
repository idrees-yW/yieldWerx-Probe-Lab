import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { act } from '../src/core/spcDesktop';
const shot = (n: string) => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', `${process.env.TEMP}/screen.ps1`, '-out', path.join(process.env.TEMP ?? '.', n + '.png')], { encoding: 'utf8', windowsHide: true }).trim();
act('keys:{ESC};wait:300;keys:%r;wait:900;keys:{RIGHT};wait:800', 'pt-menu');
console.log(shot('pt-screen-parametric'));
act('keys:{ESC};keys:{ESC};keys:{ESC};wait:300', 'pt-menu3');
