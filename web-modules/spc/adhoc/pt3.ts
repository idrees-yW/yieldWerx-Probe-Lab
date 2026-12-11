import { act, dialogShot, waitRect } from '../src/core/spcDesktop';
const d = waitRect('SPC Settings');
for (const [n, x] of [['ctl', 343], ['params', 434], ['alarm', 184]] as const) {
  act(`click:${d.x + x - d.mx},${d.y + 114 - d.my};wait:1200`, `pt-tab-${n}`);
  dialogShot(`pt-settings-${n}`, 'SPC Settings');
}
