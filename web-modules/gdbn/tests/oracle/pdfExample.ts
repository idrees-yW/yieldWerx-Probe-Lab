/**
 * Loads the PDF example wafer transcribed in docs/qa/gdbn-automation-suite/sfm-pdf-example-wafer.md
 * (bin map + expected gross / repeater SFM maps). Rows are centred in a 15-wide grid; row 1 is y = 0.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { MapDie } from '../../src/core/sfmOracle';

export const PDF_EXAMPLE_PATH = resolve(__dirname, '../../../../docs/qa/gdbn-automation-suite/sfm-pdf-example-wafer.md');
const WIDTH = 15;

function codeBlocks(md: string): string[][][] {
  const blocks: string[][][] = [];
  const re = /```\r?\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null)
    blocks.push(
      (m[1] ?? '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
        .map((l) => l.split(/\s+/)),
    );
  return blocks;
}

/** Centred layout: a row of n cells starts at column (WIDTH - n) / 2. Returns "x,y" -> value. */
function centred(rows: string[][]): Map<string, number> {
  const out = new Map<string, number>();
  rows.forEach((cells, y) => {
    const start = (WIDTH - cells.length) / 2;
    cells.forEach((v, i) => out.set(`${start + i},${y}`, Number(v)));
  });
  return out;
}

export interface PdfExample {
  dies: MapDie[];
  gross: Map<string, number>;
  repeater: Map<string, number>;
  /** Decimal places each expected cell was printed with ("x,y" -> places), for the comparison tolerance. */
  grossPlaces: Map<string, number>;
  repeaterPlaces: Map<string, number>;
}

function places(rows: string[][]): Map<string, number> {
  const out = new Map<string, number>();
  rows.forEach((cells, y) => {
    const start = (WIDTH - cells.length) / 2;
    cells.forEach((v, i) => out.set(`${start + i},${y}`, (v.split('.')[1] ?? '').length));
  });
  return out;
}

export function loadPdfExample(path = PDF_EXAMPLE_PATH): PdfExample {
  const [bins, gross, repeater] = codeBlocks(readFileSync(path, 'utf8'));
  if (!bins || !gross || !repeater) throw new Error(`expected 3 code blocks in ${path}`);
  const dies: MapDie[] = [...centred(bins)].map(([k, bin]) => {
    const [x, y] = k.split(',').map(Number) as [number, number];
    return { x, y, bin, pass: bin === 1 };
  });
  return { dies, gross: centred(gross), repeater: centred(repeater), grossPlaces: places(gross), repeaterPlaces: places(repeater) };
}
