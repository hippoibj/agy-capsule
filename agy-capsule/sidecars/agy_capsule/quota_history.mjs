// 本地时序记录各额度池的 5 小时与每周剩余百分比及重置时间，用于「剩余用量走势」折线图。
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const MAX_AGE_SEC = 90 * 86_400;
const MAX_POINTS_PER_POOL = 50_000;
const MIN_HEARTBEAT_SEC = 60;
const OFFLINE_GAP_SEC = 20 * 60;
const RESET_DIFF_SEC = 90;
const HEARTBEAT_FLUSH_MS = 5 * 60_000;

function formatPoolTitle(raw) {
  const s = String(raw || '').trim();
  if (s === 'Gemini Models') return 'Gemini';
  if (s.toLowerCase().startsWith('claude')) return 'Claude';
  return s;
}

function toResetSec(iso) {
  if (typeof iso !== 'string' || !iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
}

function toPct(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return Math.round(Math.max(0, Math.min(1, n)) * 100);
}

function sameValue(a, b) {
  if (!a || !b) return false;
  if (a[1] !== b[1] || a[2] !== b[2]) return false;
  if (a[1] !== 100 && Math.abs((a[3] || 0) - (b[3] || 0)) > RESET_DIFF_SEC) return false;
  if (a[2] !== 100 && Math.abs((a[4] || 0) - (b[4] || 0)) > RESET_DIFF_SEC) return false;
  return true;
}

function normalizePoint(raw) {
  if (!Array.isArray(raw) || raw.length < 3) return null;
  const ts = Math.floor(Number(raw[0]));
  if (!Number.isFinite(ts) || ts <= 0) return null;
  const p5h = raw[1] === null || raw[1] === undefined ? null : Math.max(0, Math.min(100, Math.round(Number(raw[1]))));
  const pWk = raw[2] === null || raw[2] === undefined ? null : Math.max(0, Math.min(100, Math.round(Number(raw[2]))));
  if (p5h !== null && !Number.isFinite(p5h)) return null;
  if (pWk !== null && !Number.isFinite(pWk)) return null;
  if (p5h === null && pWk === null) return null;
  const r5h = Math.max(0, Math.floor(Number(raw[3]) || 0));
  const rWk = Math.max(0, Math.floor(Number(raw[4]) || 0));
  return [ts, p5h, pWk, r5h, rWk];
}

function prunePoints(points, nowSec) {
  const minSec = nowSec - MAX_AGE_SEC;
  let kept = points.filter(p => p[0] >= minSec);
  if (kept.length > MAX_POINTS_PER_POOL) {
    kept = kept.slice(-MAX_POINTS_PER_POOL);
  }
  return kept;
}

export function createQuotaHistoryStore(
  filePath = join(homedir(), '.gemini', 'config', 'agy-capsule', 'quota_history.json'),
  now = Date.now,
) {
  let state = null;
  let cachedSnapshot = null;
  let lastFlushMs = 0;

  function invalidateSnapshot() {
    cachedSnapshot = null;
  }

  function makeEmpty() {
    return { version: 1, pools: {} };
  }

  function load() {
    invalidateSnapshot();
    const nowSec = Math.floor(now() / 1000);
    try {
      const raw = JSON.parse(readFileSync(filePath, 'utf8'));
      if (raw && typeof raw === 'object' && raw.pools && typeof raw.pools === 'object') {
        const pools = {};
        for (const [key, entry] of Object.entries(raw.pools)) {
          const rawName = String(key || '').trim().toLowerCase();
          if (!rawName || !entry || typeof entry !== 'object') continue;
          const title = typeof entry.title === 'string' && entry.title.trim() ? entry.title.trim() : formatPoolTitle(rawName);
          const rawPts = Array.isArray(entry.points) ? entry.points : [];
          const clean = [];
          for (const item of rawPts) {
            const pt = normalizePoint(item);
            if (!pt) continue;
            if (clean.length > 0 && pt[0] < clean[clean.length - 1][0]) continue;
            clean.push(pt);
          }
          const pruned = prunePoints(clean, nowSec);
          if (pruned.length > 0) {
            pools[rawName] = { title, points: pruned };
          }
        }
        state = { version: 1, pools };
        return;
      }
    } catch {}
    state = makeEmpty();
  }

  function ensureLoaded() {
    if (!state) load();
  }

  function save() {
    try {
      mkdirSync(dirname(filePath), { recursive: true });
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(state) + '\n', 'utf8');
      renameSync(tmp, filePath);
      lastFlushMs = now();
    } catch {}
  }

  function snapshot() {
    ensureLoaded();
    if (cachedSnapshot) return cachedSnapshot;
    const pools = {};
    for (const [rawName, entry] of Object.entries(state.pools)) {
      if (!entry.points || entry.points.length === 0) continue;
      pools[rawName] = Object.freeze({
        title: entry.title,
        points: Object.freeze(entry.points.map(p => Object.freeze([...p]))),
      });
    }
    cachedSnapshot = Object.freeze({ version: 1, pools: Object.freeze(pools) });
    return cachedSnapshot;
  }

  function observe(quotaGroups = []) {
    ensureLoaded();
    if (!Array.isArray(quotaGroups) || quotaGroups.length === 0) return snapshot();
    const nowMs = now();
    const nowSec = Math.floor(nowMs / 1000);
    let memDirty = false;
    let forceFlush = false;

    for (const g of quotaGroups) {
      const displayName = String(g?.displayName || '').trim();
      const rawName = displayName.toLowerCase();
      if (!rawName) continue;
      const buckets = Array.isArray(g?.buckets) ? g.buckets : [];
      const b5h = buckets.find(b => b?.window === '5h' && Number.isFinite(Number(b?.remainingFraction)));
      const bWk = buckets.find(b => b?.window === 'weekly' && Number.isFinite(Number(b?.remainingFraction)));
      const p5h = b5h ? toPct(b5h.remainingFraction) : null;
      const pWk = bWk ? toPct(bWk.remainingFraction) : null;
      if (p5h === null && pWk === null) continue;
      const r5h = b5h && p5h !== null && p5h < 100 ? toResetSec(b5h.resetTime) : 0;
      const rWk = bWk ? toResetSec(bWk.resetTime) : 0;
      const pt = [nowSec, p5h, pWk, r5h, rWk];
      const title = formatPoolTitle(displayName);

      if (!state.pools[rawName]) {
        state.pools[rawName] = { title, points: [pt] };
        memDirty = true;
        forceFlush = true;
        continue;
      }

      const entry = state.pools[rawName];
      if (title && entry.title !== title) {
        entry.title = title;
        memDirty = true;
      }
      const pts = entry.points;
      const beforeLen = pts.length;
      const pruned = prunePoints(pts, nowSec);
      if (pruned.length !== beforeLen) {
        entry.points = pruned;
        memDirty = true;
        forceFlush = true;
      }

      const list = entry.points;
      const last = list.length > 0 ? list[list.length - 1] : null;
      if (!last) {
        list.push(pt);
        memDirty = true;
        forceFlush = true;
        continue;
      }

      // 时钟回拨保护：仅接收不早于最后一点的观测。
      if (nowSec < last[0]) continue;

      if (!sameValue(last, pt)) {
        list.push(pt);
        if (list.length > MAX_POINTS_PER_POOL) list.splice(0, list.length - MAX_POINTS_PER_POOL);
        memDirty = true;
        forceFlush = true;
        continue;
      }

      const gap = nowSec - last[0];
      if (gap < MIN_HEARTBEAT_SEC) continue;

      if (gap >= OFFLINE_GAP_SEC) {
        list.push(pt);
        if (list.length > MAX_POINTS_PER_POOL) list.splice(0, list.length - MAX_POINTS_PER_POOL);
        memDirty = true;
        forceFlush = true;
        continue;
      }

      const prev = list.length >= 2 ? list[list.length - 2] : null;
      if (prev && sameValue(prev, last)) {
        // 原地延长平直段右端。
        last[0] = nowSec;
        last[3] = r5h;
        last[4] = rWk;
      } else {
        list.push(pt);
        if (list.length > MAX_POINTS_PER_POOL) list.splice(0, list.length - MAX_POINTS_PER_POOL);
      }
      memDirty = true;
    }

    if (memDirty) {
      invalidateSnapshot();
      if (forceFlush || lastFlushMs === 0 || nowMs - lastFlushMs >= HEARTBEAT_FLUSH_MS) {
        save();
      }
    }
    return snapshot();
  }

  return { observe, snapshot };
}
