// 精简只读对话用量解析器：从本机 Antigravity SQLite 对话库提取请求时间、模型与 token 消耗。
import { DatabaseSync } from 'node:sqlite';
import { statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const MIN_USAGE_EPOCH_S = 1577836800; // 2020-01-01T00:00:00Z
const isValidEpochSec = value => Number.isSafeInteger(value) && value >= MIN_USAGE_EPOCH_S && value < 4e9;

function readVarint(buf, offset) {
  let i = offset;
  let fast = 0;
  let shiftNum = 0;
  const fastLimit = Math.min(buf.length, offset + 4);
  while (i < fastLimit) {
    const b = buf[i++];
    fast |= (b & 0x7f) << shiftNum;
    if ((b & 0x80) === 0) return [fast, i];
    shiftNum += 7;
  }
  let val = BigInt(fast);
  let shift = BigInt(shiftNum);
  while (i < buf.length && i - offset < 10) {
    const b = buf[i++];
    if (i - offset === 10 && b > 1) throw new RangeError('Invalid 64-bit protobuf varint');
    val |= BigInt(b & 0x7f) << shift;
    if ((b & 0x80) === 0) {
      return [Number(val), i];
    }
    shift += 7n;
  }
  throw new RangeError('Truncated protobuf varint');
}

export function parsePbMap(buf) {
  const fields = new Map();
  let i = 0;
  while (i < buf.length) {
    try {
      const [tag, nextI] = readVarint(buf, i);
      i = nextI;
      const fn = tag >>> 3;
      const wt = tag & 7;
      if (fn === 0) break;
      if (!fields.has(fn)) fields.set(fn, []);
      if (wt === 0) {
        const [val, nI] = readVarint(buf, i);
        i = nI;
        fields.get(fn).push(val);
      } else if (wt === 2) {
        const [len, nI] = readVarint(buf, i);
        i = nI;
        if (len < 0 || i + len > buf.length) break;
        fields.get(fn).push(buf.subarray(i, i + len));
        i += len;
      } else if (wt === 5) {
        fields.get(fn).push(buf.subarray(i, i + 4));
        i += 4;
      } else if (wt === 1) {
        fields.get(fn).push(buf.subarray(i, i + 8));
        i += 8;
      } else {
        break;
      }
    } catch {
      break;
    }
  }
  return fields;
}

export function parseUsageRow(data, stepMetadata) {
  const bytes = value => (value instanceof Uint8Array ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.alloc(0));
  const top = parsePbMap(bytes(data));
  const chat = parsePbMap(bytes(top.get(1)?.[0]));
  const usage = parsePbMap(bytes(chat.get(4)?.[0]));
  const count = field => (Number.isSafeInteger(usage.get(field)?.[0]) ? usage.get(field)[0] : 0);
  const text = field => bytes(usage.get(field)?.[0]).toString('utf8');
  const tokens = { uncached: count(2), cacheRead: count(5), cacheWrite: count(4), output: count(3) };
  if (!Object.values(tokens).some(Boolean)) return null;
  const seconds = stamp => parsePbMap(bytes(stamp)).get(1)?.[0];
  let startedAt = seconds(parsePbMap(bytes(chat.get(9)?.[0])).get(4)?.[0]);
  if (!isValidEpochSec(startedAt)) {
    startedAt = null;
    for (const entry of top.get(2) || []) {
      if (typeof entry === 'number') {
        const candidate = seconds(parsePbMap(bytes(stepMetadata(entry))).get(1)?.[0]);
        if (isValidEpochSec(candidate)) { startedAt = candidate; break; }
      } else if (entry?.length) {
        let offset = 0;
        while (offset < entry.length) {
          let stepIndex;
          try {
            [stepIndex, offset] = readVarint(entry, offset);
          } catch { break; }
          const candidate = seconds(parsePbMap(bytes(stepMetadata(stepIndex))).get(1)?.[0]);
          if (isValidEpochSec(candidate)) { startedAt = candidate; break; }
        }
        if (startedAt !== null) break;
      }
    }
  }
  const responseId = text(11);
  const messageId = text(7);
  const name = field => bytes(chat.get(field)?.[0]).toString('utf8').trim().slice(0, 80);
  return {
    at: isValidEpochSec(startedAt) ? startedAt * 1000 : null,
    id: responseId ? `r${count(6)}:${responseId}` : messageId ? `m${count(6)}:${messageId}` : '',
    model: name(21) || name(19),
    ...tokens,
  };
}

export function readConversationUsage(dbPath, { immutable = true } = {}) {
  const hasActiveWal = (statSync(dbPath + '-wal', { throwIfNoEntry: false })?.size || 0) > 0;
  const useImmutable = immutable && !hasActiveWal;
  let location = dbPath;
  if (useImmutable) {
    location = pathToFileURL(dbPath);
    location.searchParams.set('immutable', '1');
  }
  const db = new DatabaseSync(location, { readOnly: true, timeout: 150 });
  try {
    if (!useImmutable) db.exec('PRAGMA busy_timeout = 150');
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='gen_metadata'").get()) return [];
    let stepsChecked = false;
    let stepRow = null;
    const stepMetadata = index => {
      if (!stepsChecked) {
        stepsChecked = true;
        if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='steps'").get()) {
          stepRow = db.prepare('SELECT metadata FROM steps WHERE idx = ?');
        }
      }
      return stepRow ? stepRow.get(index)?.metadata : undefined;
    };
    return db.prepare('SELECT data FROM gen_metadata ORDER BY idx ASC').all()
      .map(row => parseUsageRow(row.data, stepMetadata))
      .filter(Boolean);
  } finally {
    db.close();
  }
}
