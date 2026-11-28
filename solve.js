// solve.js — complete file
function tokenize(text) {
  const lines = [];
  let start = 0;
  let end;
  while ((end = text.indexOf('\n', start)) !== -1) {
    lines.push(text.slice(start, end + 1));
    start = end + 1;
  }
  if (start < text.length) lines.push(text.slice(start));
  return lines;
}

function editRuns(a, b, start, n, m) {
  if (n === 0) return m === 0 ? [] : [2, m];
  if (m === 0) return [1, n];

  let x = 0;
  while (x < n && x < m && a[start + x] === b[start + x]) x++;
  if (x === n && x === m) return [0, x];

  const history = [Int32Array.of(x)];
  let distance = 0;

  search:
  for (let d = 1; d <= n + m; d++) {
    const previous = history[d - 1];
    const current = new Int32Array(d + 1);
    for (let j = 0, k = -d; j <= d; j++, k += 2) {
      const remove = j > 0 ? previous[j - 1] : -1;
      const add = j < d ? previous[j] : -1;
      const deletion = remove >= 0 && remove < n ? remove + 1 : -1;
      const insertion = add >= 0 && add - k - 1 < m ? add : -1;
      x = deletion >= insertion ? deletion : insertion;
      if (x < 0) {
        current[j] = -1;
        continue;
      }
      let y = x - k;
      while (x < n && y < m && a[start + x] === b[start + y]) {
        x++;
        y++;
      }
      current[j] = x;
      if (x === n && y === m) {
        distance = d;
        break search;
      }
    }
    history.push(current);
  }

  // Recompute each forward decision from its unmodified preceding frontier.
  const reverse = [];
  x = n;
  let y = m;
  for (let d = distance; d > 0; d--) {
    const k = x - y;
    const j = (k + d) / 2;
    const previous = history[d - 1];
    const remove = j > 0 ? previous[j - 1] : -1;
    const add = j < d ? previous[j] : -1;
    const deletion = remove >= 0 && remove < n ? remove + 1 : -1;
    const insertion = add >= 0 && add - k - 1 < m ? add : -1;
    const isDeletion = deletion >= insertion;
    const snakeStart = isDeletion ? deletion : insertion;
    const common = x - snakeStart;
    if (common) reverse.push(0, common);
    reverse.push(isDeletion ? 1 : 2, 1);
    x = isDeletion ? remove : add;
    y = isDeletion ? x - k + 1 : x - k - 1;
  }
  if (x) reverse.push(0, x);

  const runs = [];
  for (let i = reverse.length - 2; i >= 0; i -= 2) {
    const kind = reverse[i];
    const count = reverse[i + 1];
    if (runs.length && runs[runs.length - 2] === kind) {
      runs[runs.length - 1] += count;
    } else {
      runs.push(kind, count);
    }
  }
  return runs;
}

function written(op, line) {
  return line.charCodeAt(line.length - 1) === 10
    ? op + line
    : op + line + '\n%\n';
}

export function run(input) {
  if (
    input === null ||
    typeof input !== 'object' ||
    typeof input.old !== 'string' ||
    typeof input.new !== 'string'
  ) {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }

  const a = tokenize(input.old);
  const b = tokenize(input.new);
  const n = a.length;
  const m = b.length;

  let prefix = 0;
  while (prefix < n && prefix < m && a[prefix] === b[prefix]) prefix++;
  if (prefix === n && prefix === m) {
    return `makefun-diff/1 old=${n} new=${m} hunks=0 deleted=0 inserted=0\n`;
  }

  let suffix = 0;
  while (
    suffix < n - prefix &&
    suffix < m - prefix &&
    a[n - suffix - 1] === b[m - suffix - 1]
  ) suffix++;

  const ids = new Map();
  let nextId = 1;
  const ai = new Int32Array(n);
  const bi = new Int32Array(m);
  for (let i = prefix; i < n - suffix; i++) {
    let id = ids.get(a[i]);
    if (id === undefined) {
      id = nextId++;
      ids.set(a[i], id);
    }
    ai[i] = id;
  }
  for (let i = prefix; i < m - suffix; i++) {
    let id = ids.get(b[i]);
    if (id === undefined) {
      id = nextId++;
      ids.set(b[i], id);
    }
    bi[i] = id;
  }

  const runs = editRuns(ai, bi, prefix, n - prefix - suffix, m - prefix - suffix);
  const changes = [];
  let o = prefix;
  let p = prefix;
  let deleted = 0;
  let inserted = 0;

  for (let i = 0; i < runs.length; i += 2) {
    const kind = runs[i];
    const count = runs[i + 1];
    if (kind === 0) {
      o += count;
      p += count;
      continue;
    }
    let c = changes[changes.length - 1];
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (kind === 1) {
      c.dels += count;
      o += count;
      deleted += count;
    } else {
      c.ins += count;
      p += count;
      inserted += count;
    }
  }

  const boundaries = [0];
  for (let i = 1; i < changes.length; i++) {
    const previous = changes[i - 1];
    if (changes[i].o - previous.o - previous.dels > 6) boundaries.push(i);
  }
  boundaries.push(changes.length);

  const hunkCount = changes.length ? boundaries.length - 1 : 0;
  const out = [
    `makefun-diff/1 old=${n} new=${m} hunks=${hunkCount} deleted=${deleted} inserted=${inserted}\n`
  ];

  for (let h = 0; h < hunkCount; h++) {
    const begin = boundaries[h];
    const end = boundaries[h + 1];
    const first = changes[begin];
    const last = changes[end - 1];
    const oldStart = Math.max(0, first.o - 3);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(3, n - last.o - last.dels);
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;

    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (let j = begin; j < end; j++) {
      const c = changes[j];
      for (; at < c.o; at++) out.push(written('=', a[at]));
      for (let i = 0; i < c.dels; i++) out.push(written('-', a[c.o + i]));
      for (let i = 0; i < c.ins; i++) out.push(written('+', b[c.p + i]));
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) out.push(written('=', a[at]));
  }
  return out.join('');
}
