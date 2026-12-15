import { readdirSync, readFileSync, openSync, writeSync, closeSync } from 'node:fs';

const seen = Object.create(null);
const cols: string[] = [];
const rows: any[] = [];
let leaves = 0;

function esc(s: string): string {
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function walk(obj: any, prefix: string, map: any): void {
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = obj[k];
    const key = prefix ? prefix + '.' + k : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      walk(v, key, map);
    } else {
      leaves++;
      if (!(key in seen)) { seen[key] = 1; cols.push(key); }
      map[key] = v === null ? '' : typeof v === 'string' ? esc(v)
        : Array.isArray(v) ? esc(JSON.stringify(v)) : String(v);
    }
  }
}

function convert(text: string): string {
  const data = JSON.parse(text);
  for (let i = 0; i < data.length; i++) {
    const map = Object.create(null);
    walk(data[i], '', map);
    rows.push(map);
  }
  cols.sort();
  const n = cols.length;
  const head = new Array(n);
  for (let i = 0; i < n; i++) head[i] = esc(cols[i]);
  const parts = [head.join(',')];
  if (rows.length && n > (leaves / rows.length) * 4) {
    // Sparse wide table: place each row's few cells by column index.
    const index = Object.create(null);
    for (let i = 0; i < n; i++) index[cols[i]] = i;
    for (let r = 0; r < rows.length; r++) {
      const map = rows[r];
      const keys = Object.keys(map);
      const cells: any[] = new Array(keys.length);
      for (let i = 0; i < keys.length; i++) cells[i] = [index[keys[i]], map[keys[i]]];
      cells.sort((a, b) => a[0] - b[0]);
      let s = '';
      let prev = -1;
      for (let i = 0; i < cells.length; i++) {
        s += ','.repeat(prev < 0 ? cells[i][0] : cells[i][0] - prev) + cells[i][1];
        prev = cells[i][0];
      }
      parts.push(s + ','.repeat(prev < 0 ? n - 1 : n - 1 - prev));
    }
  } else {
    const line = new Array(n);
    for (let r = 0; r < rows.length; r++) {
      const map = rows[r];
      for (let i = 0; i < n; i++) {
        const v = map[cols[i]];
        line[i] = v === undefined ? '' : v;
      }
      parts.push(line.join(','));
    }
  }
  return parts.join('\n') + '\n';
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
let done = false;
try {
  const files = readdirSync(inDir);
  for (const f of files) {
    if (f.endsWith('.in')) {
      const text = readFileSync(inDir + '/' + f, 'utf8');
      const fd = openSync(outDir + '/' + f.slice(0, -3) + '.out', 'w');
      writeSync(fd, convert(text));
      closeSync(fd);
      done = true;
      break;
    }
  }
} catch { /* fall through to stdin */ }
if (!done) {
  process.stdout.write(convert(readFileSync(0, 'utf8')));
}
