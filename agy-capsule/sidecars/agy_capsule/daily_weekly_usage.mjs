// 本地按日追踪各额度池的周额度累计消耗（%），用于“单日周额度消耗达阈值标红”预警及日统计历史展示。
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_HISTORY_DAYS = 90;

export function localDayKey(ts = Date.now()) {
  const d = new Date(ts);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function pruneHistory(history = {}) {
  const keys = Object.keys(history).filter(k => DAY_KEY_RE.test(k)).sort();
  const kept = keys.slice(-MAX_HISTORY_DAYS);
  const out = {};
  for (const k of kept) {
    const pools = history[k];
    if (!pools || typeof pools !== 'object') continue;
    const clean = {};
    for (const [pool, pct] of Object.entries(pools)) {
      const n = Number(pct);
      if (!Number.isFinite(n)) continue;
      clean[pool] = Math.max(0, Math.min(200, Math.round(n)));
    }
    if (Object.keys(clean).length > 0) out[k] = clean;
  }
  return out;
}

export function createDailyWeeklyTracker(
  filePath = join(homedir(), '.gemini', 'config', 'agy-capsule', 'daily_weekly_usage.json'),
  now = Date.now,
) {
  let state = null;
  let cachedSnapshot = null;
  let cachedHistorySnapshot = null;

  function invalidateSnapshots() {
    cachedSnapshot = null;
    cachedHistorySnapshot = null;
  }

  function makeEmpty(day, history = {}) {
    return { day, pools: {}, history: pruneHistory(history) };
  }

  function load() {
    const today = localDayKey(now());
    invalidateSnapshots();
    try {
      const raw = JSON.parse(readFileSync(filePath, 'utf8'));
      if (raw && typeof raw === 'object') {
        const history = pruneHistory(raw.history && typeof raw.history === 'object' ? raw.history : {});
        const rawPools = raw.pools && typeof raw.pools === 'object' ? raw.pools : {};
        const pools = {};
        if (raw.day && DAY_KEY_RE.test(raw.day)) {
          const migrated = history[raw.day] ? { ...history[raw.day] } : {};
          for (const [k, v] of Object.entries(rawPools)) {
            if (!v || typeof v !== 'object') continue;
            const lastPct = Number(v.lastPct);
            const burnedPct = Number(v.burnedPct);
            if (!Number.isFinite(lastPct) || !Number.isFinite(burnedPct)) continue;
            const cleanBurn = Math.max(0, Math.min(200, Math.round(burnedPct)));
            migrated[k] = cleanBurn;
            if (raw.day === today) {
              pools[k] = {
                lastPct: Math.max(0, Math.min(100, Math.round(lastPct))),
                burnedPct: cleanBurn,
                resetTime: typeof v.resetTime === 'string' ? v.resetTime : '',
              };
            }
          }
          if (Object.keys(migrated).length > 0) history[raw.day] = migrated;
        }
        state = { day: today, pools, history: pruneHistory(history) };
        return;
      }
    } catch {}
    state = makeEmpty(today);
  }

  function save() {
    try {
      mkdirSync(dirname(filePath), { recursive: true });
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', 'utf8');
      renameSync(tmp, filePath);
    } catch {}
  }

  function ensureToday() {
    const today = localDayKey(now());
    if (!state) {
      load();
    } else if (state.day !== today) {
      state = makeEmpty(today, state.history);
      invalidateSnapshots();
      save();
    }
  }

  function snapshot() {
    ensureToday();
    if (cachedSnapshot) return cachedSnapshot;
    const out = {};
    for (const [key, rec] of Object.entries(state.pools)) {
      out[key] = Math.max(0, Math.round(Number(rec.burnedPct) || 0));
    }
    cachedSnapshot = Object.freeze(out);
    return cachedSnapshot;
  }

  function historySnapshot() {
    ensureToday();
    if (cachedHistorySnapshot) return cachedHistorySnapshot;
    const merged = pruneHistory(state.history);
    const todayEntry = merged[state.day] ? { ...merged[state.day] } : {};
    for (const [key, rec] of Object.entries(state.pools)) {
      todayEntry[key] = Math.max(0, Math.round(Number(rec.burnedPct) || 0));
    }
    if (Object.keys(todayEntry).length > 0) merged[state.day] = todayEntry;
    cachedHistorySnapshot = Object.freeze(merged);
    return cachedHistorySnapshot;
  }

  function observe(quotaGroups = []) {
    ensureToday();
    if (!Array.isArray(quotaGroups) || quotaGroups.length === 0) return snapshot();
    let dirty = false;
    for (const g of quotaGroups) {
      const rawName = String(g?.displayName || '').trim().toLowerCase();
      if (!rawName) continue;
      const weekly = (g?.buckets || []).find(b => b?.window === 'weekly' && Number.isFinite(Number(b?.remainingFraction)));
      if (!weekly) continue;
      const currentPct = Math.round(Math.max(0, Math.min(1, Number(weekly.remainingFraction))) * 100);
      const resetTime = typeof weekly.resetTime === 'string' ? weekly.resetTime : '';
      const rec = state.pools[rawName];
      if (!rec) {
        state.pools[rawName] = { lastPct: currentPct, burnedPct: 0, resetTime };
        dirty = true;
      } else if (currentPct < rec.lastPct) {
        rec.burnedPct = Math.min(200, rec.burnedPct + (rec.lastPct - currentPct));
        rec.lastPct = currentPct;
        rec.resetTime = resetTime;
        dirty = true;
      } else if (currentPct > rec.lastPct) {
        // 当天发生周额度重置或数值回升：保留已累计的 burnedPct，仅抬升基准 lastPct
        rec.lastPct = currentPct;
        rec.resetTime = resetTime;
        dirty = true;
      } else if (resetTime !== rec.resetTime) {
        rec.resetTime = resetTime;
        dirty = true;
      }
      if (!state.history[state.day]) state.history[state.day] = {};
      if (state.history[state.day][rawName] !== state.pools[rawName].burnedPct) {
        state.history[state.day][rawName] = state.pools[rawName].burnedPct;
        dirty = true;
      }
    }
    if (dirty) {
      state.history = pruneHistory(state.history);
      invalidateSnapshots();
      save();
    }
    return snapshot();
  }

  return { observe, snapshot, historySnapshot };
}
