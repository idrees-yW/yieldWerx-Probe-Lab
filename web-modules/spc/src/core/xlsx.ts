/**
 * Minimal .xlsx reader for the "Export to Excel" files (MR2, Failure Summary). No package is added: PowerShell's
 * System.IO.Compression opens the zip and prints the shared strings and the first sheet; the XML is read here.
 * Returns the sheet as rows of cell texts (empty cells as '').
 */
import { execFileSync } from 'node:child_process';

const PS = `
param([string]$file)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$z = [System.IO.Compression.ZipFile]::OpenRead($file)
function Read-Entry($name) { $e = $z.Entries | Where-Object { $_.FullName -eq $name }; if (-not $e) { return '' }; $r = New-Object System.IO.StreamReader($e.Open()); $t = $r.ReadToEnd(); $r.Close(); return $t }
$sheet = ($z.Entries | Where-Object { $_.FullName -like 'xl/worksheets/sheet*.xml' } | Sort-Object FullName | Select-Object -First 1).FullName
[Console]::Out.Write((Read-Entry 'xl/sharedStrings.xml') + [char]0 + (Read-Entry $sheet))
$z.Dispose()
`;

const decode = (s: string): string => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const colIndex = (ref: string): number => [...(ref.match(/^[A-Z]+/)?.[0] ?? 'A')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export function readXlsx(file: string): string[][] {
  const out = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `& { ${PS} } -file '${file.replace(/'/g, "''")}'`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  const [shared = '', sheet = ''] = out.split('\0');
  const strings = [...shared.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => decode([...m[1]!.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')));
  const rows: string[][] = [];
  for (const r of sheet.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const c of r[1]!.matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1]!;
      const ref = attrs.match(/r="([A-Z]+)\d+"/)?.[1] ?? '';
      const type = attrs.match(/t="([^"]+)"/)?.[1];
      const body = c[2] ?? '';
      const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      const inline = body.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1];
      const text = type === 's' ? (strings[Number(v)] ?? '') : type === 'inlineStr' ? decode(inline ?? '') : decode(v ?? '');
      row[ref ? colIndex(ref) : row.length] = text.trim();
    }
    rows.push(Array.from(row, (x) => x ?? ''));
  }
  return rows;
}
