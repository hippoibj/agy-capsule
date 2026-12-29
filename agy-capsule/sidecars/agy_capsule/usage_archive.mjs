// 本地历史 Token 汇总持久化：保留已删除对话的按日按模型汇总，并在对话文件恢复时自动去重避免重复计算。
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const COUNTERS = ['requests', 'uncached', 'cacheRead', 'cacheWrite', 'output'];
const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const byKey = ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0);

const emptyBucket = () => ({ requests: 0, uncached: 0, cacheRead: 0, cacheWrite: 0, output: 0 });

function cleanBucket(raw) {
  if (!raw || typeof raw !== 'object') return emptyBucket();
  const out = emptyBucket();
  for (const key of COUNTERS) {
    const n = Number(raw[key]);
    out[key] = Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
  }
  return out;
}

function addInto(target, source) {
  for (const key of COUNTERS) target[key] += source[key] || 0;
}

function cleanFileEntry(raw) {
  const days = {};
  if (raw?.days && typeof raw.days === 'object') {
    for (const date of Object.keys(raw.days).filter(k => DAY_KEY_RE.test(k)).sort()) {
      const modelsRaw = raw.days[date];
      if (!modelsRaw || typeof modelsRaw !== 'object') continue;
      const models = {};
      for (const name of Object.keys(modelsRaw).sort()) {
        const b = cleanBucket(modelsRaw[name]);
        if (b.requests > 0) models[name] = b;
      }
      if (Object.keys(models).length > 0) days[date] = models;
    }
  }
  const undated = cleanBucket(raw?.undated);
  return { days, undated };
}

function hasAnyRequests(entry) {
  if (!entry) return false;
  return Object.keys(entry.days || {}).length > 0 || (entry.undated?.requests || 0) > 0;
}

function cleanFileMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const name of Object.keys(raw).sort()) {
    const entry = cleanFileEntry(raw[name]);
    if (hasAnyRequests(entry)) out[name] = entry;
  }
  return out;
}

export function createUsageArchive(
  filePath = join(homedir(), '.gemini', 'config', 'agy-capsule', 'usage_archive.json'),
) {
  let state = null;
  const seenJsonCache = new Map();

  function load() {
    if (state) return state;
    try {
      const raw = JSON.parse(readFileSync(filePath, 'utf8'));
      if (raw && typeof raw === 'object') {
        state = {
          version: 1,
          seenFiles: cleanFileMap(raw.seenFiles),
          archivedFiles: cleanFileMap(raw.archivedFiles),
        };
        seenJsonCache.clear();
        for (const [name, entry] of Object.entries(state.seenFiles)) {
          seenJsonCache.set(name, JSON.stringify(entry));
        }
        return state;
      }
    } catch {}
    state = { version: 1, seenFiles: {}, archivedFiles: {} };
    seenJsonCache.clear();
    return state;
  }

  function save() {
    try {
      mkdirSync(dirname(filePath), { recursive: true });
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(state) + '\n', 'utf8');
      renameSync(tmp, filePath);
    } catch {}
  }

  function sync(presentByName = {}, { canArchive = false } = {}) {
    const cur = load();
    let dirty = false;
    const present = new Set(Object.keys(presentByName || {}));

    for (const name of present) {
      if (name in cur.archivedFiles) {
        delete cur.archivedFiles[name];
        dirty = true;
      }
      const normalized = cleanFileEntry(presentByName[name]);
      if (!hasAnyRequests(normalized)) {
        if (name in cur.seenFiles) {
          delete cur.seenFiles[name];
          seenJsonCache.delete(name);
          dirty = true;
        }
        continue;
      }
      let prevJson = seenJsonCache.get(name);
      if (prevJson === undefined && name in cur.seenFiles) {
        prevJson = JSON.stringify(cur.seenFiles[name]);
        seenJsonCache.set(name, prevJson);
      }
      const nextJson = JSON.stringify(normalized);
      if (prevJson !== nextJson) {
        cur.seenFiles[name] = normalized;
        seenJsonCache.set(name, nextJson);
        dirty = true;
      }
    }

    if (canArchive) {
      for (const name of Object.keys(cur.seenFiles)) {
        if (present.has(name)) continue;
        const entry = cleanFileEntry(cur.seenFiles[name]);
        if (hasAnyRequests(entry)) cur.archivedFiles[name] = entry;
        delete cur.seenFiles[name];
        seenJsonCache.delete(name);
        dirty = true;
      }
    }

    if (dirty) save();
  }

  function mergeEntries(baseTotals, entries) {
    const days = new Map();
    const undated = cleanBucket(baseTotals?.undated);

    const ensureModel = (date, name) => {
      let day = days.get(date);
      if (!day) days.set(date, day = { total: emptyBucket(), models: new Map() });
      let model = day.models.get(name);
      if (!model) day.models.set(name, model = emptyBucket());
      return { day, model };
    };

    for (const d of baseTotals?.days || []) {
      if (!d?.date) continue;
      for (const m of d.models || []) {
        const b = cleanBucket(m);
        if (b.requests <= 0) continue;
        const { day, model } = ensureModel(d.date, m.name || '');
        addInto(day.total, b);
        addInto(model, b);
      }
    }

    for (const entry of entries) {
      addInto(undated, entry.undated);
      for (const [date, models] of Object.entries(entry.days || {})) {
        for (const [name, rawBucket] of Object.entries(models || {})) {
          const b = cleanBucket(rawBucket);
          if (b.requests <= 0) continue;
          const { day, model } = ensureModel(date, name);
          addInto(day.total, b);
          addInto(model, b);
        }
      }
    }

    return {
      days: [...days].sort(byKey).map(([date, day]) => ({
        date,
        ...day.total,
        models: [...day.models].sort(byKey).map(([name, bucket]) => ({ name, ...bucket })),
      })),
      undated,
    };
  }

  function merge(liveTotals) {
    const cur = load();
    const archivedEntries = Object.values(cur.archivedFiles);
    if (archivedEntries.length === 0) return liveTotals;
    return mergeEntries(liveTotals, archivedEntries);
  }

  function snapshot() {
    const cur = load();
    const allEntries = [...Object.values(cur.seenFiles), ...Object.values(cur.archivedFiles)];
    if (allEntries.length === 0) return null;
    const merged = mergeEntries(null, allEntries);
    if (merged.days.length === 0 && merged.undated.requests === 0) return null;
    return { ...merged, unread: 0 };
  }

  return { load, sync, merge, snapshot };
}
