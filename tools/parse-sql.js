// Парсер дампа MySQL (формат phpMyAdmin: заголовок + по одной строке на запись).
// Возвращает { таблица: [ { колонка: значение } ] }.

const fs = require('fs');

const WANTED = [
  'wp_posts',
  'wp_postmeta',
  'wp_terms',
  'wp_term_taxonomy',
  'wp_term_relationships',
  'wp_options',
];

function readString(s, i) {
  i++; // открывающая кавычка
  let out = '';
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') {
      const e = s[i + 1];
      if (e === 'n') out += '\n';
      else if (e === 'r') out += '\r';
      else if (e === 't') out += '\t';
      else if (e === '0') out += '\0';
      else if (e === 'b') out += '\b';
      else if (e === 'Z') out += '\x1a';
      else out += e; // \' \\ \" и прочее
      i += 2;
      continue;
    }
    if (c === "'") {
      if (s[i + 1] === "'") { out += "'"; i += 2; continue; }
      return { value: out, pos: i + 1 };
    }
    out += c;
    i++;
  }
  return { value: out, pos: i };
}

function parseRow(s, start) {
  let i = start + 1; // пропустить '('
  const values = [];
  let cur = null;
  let started = false;
  const push = () => { values.push(cur); cur = null; started = false; };

  while (i < s.length) {
    const c = s[i];
    if (c === ')') { if (started) push(); return { values, pos: i + 1 }; }
    if (c === ',') { push(); i++; continue; }
    if (c === "'") { const r = readString(s, i); cur = r.value; started = true; i = r.pos; continue; }
    if (c === ' ' || c === '\n' || c === '\r' || c === '\t') { i++; continue; }

    let j = i;
    while (j < s.length && !/[(),]/.test(s[j])) j++;
    const raw = s.slice(i, j).trim();
    if (raw.toUpperCase() === 'NULL' || raw === '') cur = null;
    else cur = /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw;
    started = true;
    i = j;
  }
  return { values, pos: i };
}

function parseValues(body) {
  const rows = [];
  let i = 0;
  while (i < body.length) {
    if (body[i] === '(') {
      const r = parseRow(body, i);
      rows.push(r.values);
      i = r.pos;
    } else {
      i++;
    }
  }
  return rows;
}

function parseDump(file) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  const result = {};

  for (let i = 0; i < lines.length; i++) {
    const m = /^INSERT INTO `([^`]+)` \(([^)]*)\) VALUES\s*$/.exec(lines[i]);
    if (!m) continue;

    const table = m[1];
    const cols = m[2].split(',').map((c) => c.trim().replace(/`/g, ''));

    let j = i + 1;
    const body = [];
    for (; j < lines.length; j++) {
      body.push(lines[j]);
      if (/;\s*$/.test(lines[j])) break;
    }
    i = j;

    if (!WANTED.includes(table)) continue;

    const rows = parseValues(body.join('\n'));
    if (!result[table]) result[table] = [];
    for (const vals of rows) {
      const obj = {};
      cols.forEach((c, k) => { obj[c] = vals[k] === undefined ? null : vals[k]; });
      result[table].push(obj);
    }
  }

  return result;
}

module.exports = { parseDump, WANTED };
