// 本地按日追踪各额度池的周额度累计消耗（%），用于“单日周额度消耗达阈值标红”预警。
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export function localDayKey(ts = Date.now()) {
  const d = new Date(ts);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function createDailyWeeklyTracker(
  filePath = join(homedir(), '.gemini', 'config', 'agy-capsule', 'daily_weekly_usage.json'),
  now = Date.now,
) {
  let state = null;

  function makeEmpty(day) {
    return { day, pools: {} };
  }

  function load() {
    const today = localDayKey(now());
    try {
      const raw = JSON.parse(readFileSync(filePath, 'utf8'));
      if (raw && typeof raw === 'object' && raw.day === today && raw.pools && typeof raw.pools === 'object') {
        const pools = {};
        for (const [k, v] of Object.entries(raw.pools)) {
          if (!v || typeof v !== 'object') continue;
          const lastPct = Number(v.lastPct);
          const burnedPct = Number(v.burnedPct);
          if (!Number.isFinite(lastPct) || !Number.isFinite(burnedPct)) continue;
          pools[k] = {
            lastPct: Math.max(0, Math.min(100, Math.round(lastPct))),
            burnedPct: Math.max(0, Math.min(200, Math.round(burnedPct))),
            resetTime: typeof v.resetTime === 'string' ? v.resetTime : '',
          };
        }
        state = { day: today, pools };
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
      state = makeEmpty(today);
      save();
    }
  }

  function snapshot() {
    ensureToday();
    const out = {};
    for (const [key, rec] of Object.entries(state.pools)) {
      out[key] = Math.max(0, Math.round(Number(rec.burnedPct) || 0));
    }
    return out;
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
    }
    if (dirty) save();
    return snapshot();
  }

  return { observe, snapshot };
}
