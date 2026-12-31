// 底栏浮层第 4 列「剩余用量走势」纯前端渲染模块。
// 必须保持完全自包含，以便 buildRuntimeBundle 可直接序列化注入渲染进程。
export function createQuotaTrendPresentation(escapeHtml) {
  const dictionaries = {
    en: {
      trendTitle: 'Quota trend',
      trendTip: 'Remaining quota % over a scrollable timeline. Active changes are bucketed per 5m unit; idle or offline gaps of 30m+ compress to 1 unit with dashed connectors. Lines break only when quota resets upward. Scroll vertically to zoom the time axis; drag horizontally to pan.',
      trendZoomTip: 'Scroll on chart to zoom · click to reset 48h',
      trend5h: '5h',
      trendWeekly: 'Weekly',
      trendIdle: 'Idle ≥30m',
      trendIdleGap: 'Idle / offline',
      trendEmpty: 'Collecting quota samples…',
      trendNoPool: 'No quota pool data yet.',
      trendLatest: 'Latest',
      trendResetBreak: 'Reset',
      trendNoValue: '—',
      trendNoSample: 'No sample',
      trendCollectingHint: 'History starts at install · updates live',
      trendDurationMin: '{n}m',
      trendDurationHour: '{h}h {m}m',
      trendDurationHourOnly: '{h}h',
    },
    'zh-CN': {
      trendTitle: '剩余用量走势',
      trendTip: '展示剩余额度百分比走势。活跃变化按 5 分钟 1 单位规整，连续 30 分钟以上无变化或离线压缩为 1 单位并以淡虚线平连，仅在额度重置回升时断开起新段。画布上滚轮上下缩放横轴跨度，拖拽或横向滚轮左右平移。',
      trendZoomTip: '画布上滚轮缩放横轴 · 点击恢复 48h',
      trend5h: '5 小时',
      trendWeekly: '每周',
      trendIdle: '空闲折叠',
      trendIdleGap: '无变化 / 离线',
      trendEmpty: '正在积累走势采样…',
      trendNoPool: '暂无额度池数据。',
      trendLatest: '回到最新',
      trendResetBreak: '已重置',
      trendNoValue: '—',
      trendNoSample: '暂无采样',
      trendCollectingHint: '此前尚未开始记录 · 随使用向右延伸',
      trendDurationMin: '{n} 分钟',
      trendDurationHour: '{h} 小时 {m} 分',
      trendDurationHourOnly: '{h} 小时',
    },
    'zh-TW': {
      trendTitle: '剩餘用量走勢',
      trendTip: '顯示剩餘額度百分比走勢。活躍變化按 5 分鐘 1 單位規整，連續 30 分鐘以上無變化或離線壓縮為 1 單位並以淡虛線平連，僅在額度重設回升時斷開起新段。畫布上滾輪上下縮放橫軸跨度，拖曳或橫向滾輪左右平移。',
      trendZoomTip: '畫布上滾輪縮放橫軸 · 點擊恢復 48h',
      trend5h: '5 小時',
      trendWeekly: '每週',
      trendIdle: '閒置摺疊',
      trendIdleGap: '無變化 / 離線',
      trendEmpty: '正在累積走勢取樣…',
      trendNoPool: '暫無額度池資料。',
      trendLatest: '回到最新',
      trendResetBreak: '已重設',
      trendNoValue: '—',
      trendNoSample: '暫無取樣',
      trendCollectingHint: '此前尚未開始記錄 · 隨使用向右延伸',
      trendDurationMin: '{n} 分鐘',
      trendDurationHour: '{h} 小時 {m} 分',
      trendDurationHourOnly: '{h} 小時',
    },
  };

  const COLOR_5H = '#388bfd';
  const COLOR_WK = '#e86a24';
  const UNIT_SEC = 5 * 60;
  const IDLE_THRESHOLD_SEC = 30 * 60;
  const IDLE_VIRTUAL_SEC = UNIT_SEC;
  const RESET_JUMP_SEC = 120;
  const LIVE_SNAP_SEC = 10 * 60;
  const SVG_W = 300;
  const SVG_H = 180;
  const PAD_L = 30;
  const PAD_R = 12;
  const PAD_T = 10;
  const PAD_B = 22;
  const PLOT_W = SVG_W - PAD_L - PAD_R;
  const PLOT_H = SVG_H - PAD_T - PAD_B;

  const pad2 = n => String(n).padStart(2, '0');
  const formatTimeHm = sec => {
    const d = new Date(sec * 1000);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };
  const formatTimeMdHm = sec => {
    const d = new Date(sec * 1000);
    return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };
  const formatPoolTitle = raw => {
    const s = String(raw || '').trim();
    if (s === 'Gemini Models') return 'Gemini';
    if (s.toLowerCase().startsWith('claude')) return 'Claude';
    return s;
  };
  const poolSortRank = (rawName, title) => {
    const k = String(rawName || '').toLowerCase();
    const t = String(title || '').toLowerCase();
    if (t === 'gemini' || k === 'gemini models') return 0;
    if (k.includes('gemini') || t.includes('gemini')) return 1;
    if (k.includes('claude') || t.includes('claude')) return 2;
    return 3;
  };
  const toResetSec = iso => {
    if (typeof iso !== 'string' || !iso) return 0;
    const ms = Date.parse(iso);
    return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  };
  const toPct = val => {
    const n = Number(val);
    if (!Number.isFinite(n)) return null;
    return Math.round(Math.max(0, Math.min(1, n)) * 100);
  };
  const sameState = (a, b) => {
    if (!a || !b) return false;
    if (a[1] !== b[1] || a[2] !== b[2]) return false;
    if (a[1] !== 100 && Math.abs((a[3] || 0) - (b[3] || 0)) > RESET_JUMP_SEC) return false;
    if (a[2] !== 100 && Math.abs((a[4] || 0) - (b[4] || 0)) > RESET_JUMP_SEC) return false;
    return true;
  };
  const isResetJump = (prevVal, nextVal, prevReset, nextReset) => {
    if (prevVal === null || nextVal === null) return false;
    if (nextVal > prevVal) return true;
    if (prevVal >= 100 && nextVal >= 100) return false;
    if (prevReset > 0 && nextReset > 0 && nextReset - prevReset > RESET_JUMP_SEC) return true;
    return false;
  };
  const formatDuration = (sec, t) => {
    const totalMin = Math.max(1, Math.round(sec / 60));
    if (totalMin < 60) return t.trendDurationMin.replace('{n}', String(totalMin));
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return m > 0
      ? t.trendDurationHour.replace('{h}', String(h)).replace('{m}', String(m))
      : t.trendDurationHourOnly.replace('{h}', String(h));
  };
  const formatSpanLabel = hours => {
    const h = Number(hours) || 48;
    if (h < 1) return `${Math.round(h * 60)}m`;
    if (h >= 72 && h % 24 === 0) return `${h / 24}d`;
    return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
  };
  // 按 5 分钟 1 个单位归并高频采样，消除 30 秒级锯齿；桶内发生重置回升时保留前后两点确保断开不丢失。
  function bucketPoints(rawPts, winStartSec, winEndSec) {
    if (!Array.isArray(rawPts) || rawPts.length <= 1) return rawPts;
    const out = [];
    for (const pt of rawPts) {
      const ts = pt[0];
      if (ts === winStartSec && out.length === 0) {
        out.push([...pt]);
        continue;
      }
      const bucketId = Math.floor(ts / UNIT_SEC);
      const bucketTs = Math.max(winStartSec, Math.min(winEndSec, (bucketId + 1) * UNIT_SEC));
      if (out.length === 0) {
        out.push([bucketTs, pt[1], pt[2], pt[3], pt[4]]);
        continue;
      }
      const prev = out[out.length - 1];
      const prevBucketId = prev[0] === winStartSec ? -1 : Math.floor((prev[0] - 1) / UNIT_SEC);
      if (prevBucketId !== bucketId) {
        const nextTs = Math.max(prev[0] + 1, Math.min(winEndSec, bucketTs));
        if (nextTs > prev[0]) out.push([nextTs, pt[1], pt[2], pt[3], pt[4]]);
        else out[out.length - 1] = [prev[0], pt[1], pt[2], pt[3], pt[4]];
        continue;
      }
      const resetInBucket = isResetJump(prev[1], pt[1], prev[3], pt[3])
        || isResetJump(prev[2], pt[2], prev[4], pt[4]);
      if (resetInBucket) {
        const nextTs = Math.min(winEndSec, Math.max(prev[0] + 1, ts));
        if (nextTs > prev[0]) {
          out.push([nextTs, pt[1], pt[2], pt[3], pt[4]]);
        } else {
          out[out.length - 1] = [prev[0], pt[1], pt[2], pt[3], pt[4]];
        }
      } else {
        prev[1] = pt[1];
        prev[2] = pt[2];
        prev[3] = pt[3];
        prev[4] = pt[4];
      }
    }
    return out;
  }

  function collectPools(history, quotaGroups) {
    const map = new Map();
    const rawPools = history && typeof history === 'object' && history.pools && typeof history.pools === 'object'
      ? history.pools
      : {};
    for (const [rawName, entry] of Object.entries(rawPools)) {
      const key = String(rawName || '').trim().toLowerCase();
      if (!key) continue;
      const title = typeof entry?.title === 'string' && entry.title.trim() ? entry.title.trim() : formatPoolTitle(rawName);
      const pts = Array.isArray(entry?.points) ? entry.points : [];
      map.set(key, { key, title, points: pts, livePoint: null });
    }
    if (Array.isArray(quotaGroups)) {
      for (const g of quotaGroups) {
        const displayName = String(g?.displayName || '').trim();
        const key = displayName.toLowerCase();
        if (!key) continue;
        const title = formatPoolTitle(displayName);
        const buckets = Array.isArray(g?.buckets) ? g.buckets : [];
        const b5h = buckets.find(b => b?.window === '5h' && Number.isFinite(Number(b?.remainingFraction)));
        const bWk = buckets.find(b => b?.window === 'weekly' && Number.isFinite(Number(b?.remainingFraction)));
        const p5h = b5h ? toPct(b5h.remainingFraction) : null;
        const pWk = bWk ? toPct(bWk.remainingFraction) : null;
        const livePoint = (p5h !== null || pWk !== null)
          ? [0, p5h, pWk, (b5h && p5h !== null && p5h < 100) ? toResetSec(b5h.resetTime) : 0, bWk ? toResetSec(bWk.resetTime) : 0]
          : null;
        if (map.has(key)) {
          const item = map.get(key);
          item.livePoint = livePoint;
        } else if (livePoint) {
          map.set(key, { key, title, points: [], livePoint });
        }
      }
    }
    return [...map.values()].sort((a, b) => {
      const ra = poolSortRank(a.key, a.title);
      const rb = poolSortRank(b.key, b.title);
      if (ra !== rb) return ra - rb;
      return a.title.localeCompare(b.title);
    });
  }

  function buildTrendView(history, { quotaGroups = [], pool = null, windowEndMs = null, now = Date.now(), windowHours = 48 } = {}) {
    const pools = collectPools(history, quotaGroups);
    const nowSec = Math.floor(now / 1000);
    const winSpanSec = Math.max(1800, Math.round((Number(windowHours) || 48) * 3600));
    const liveSnapSec = Math.min(LIVE_SNAP_SEC, Math.round(winSpanSec * 0.08));
    const isLive = windowEndMs === null || windowEndMs === undefined || Math.floor(windowEndMs / 1000) >= nowSec - liveSnapSec;
    const winEndSec = isLive ? nowSec : Math.floor(windowEndMs / 1000);
    const winStartSec = winEndSec - winSpanSec;

    if (!pools.length) {
      return {
        pools: [], activePool: null, activeTitle: '', isLive, winStartSec, winEndSec, earliestSec: winStartSec,
        nowSec, windowHours, hasData: false, segments: [], xTicks: [], idleBands: [],
        series5h: { solid: [], dashed: [], dots: [] }, seriesWk: { solid: [], dashed: [], dots: [] },
        svgW: SVG_W, svgH: SVG_H, padL: PAD_L, padR: PAD_R, padT: PAD_T, padB: PAD_B, plotW: PLOT_W, plotH: PLOT_H,
        rangeText: `${formatTimeMdHm(winStartSec)} – ${formatTimeMdHm(winEndSec)}`,
      };
    }

    const activeEntry = pools.find(p => p.key === pool) || pools[0];
    const allPts = [];
    for (const raw of activeEntry.points) {
      if (!Array.isArray(raw) || raw.length < 3) continue;
      const ts = Math.floor(Number(raw[0]));
      if (!Number.isFinite(ts) || ts <= 0) continue;
      allPts.push([ts, raw[1] ?? null, raw[2] ?? null, Number(raw[3]) || 0, Number(raw[4]) || 0]);
    }
    const earliestSec = allPts.length > 0 ? allPts[0][0] : nowSec;

    // 提取窗口内采样点 + 窗口左边界之前最后一个锚点
    let beforePt = null;
    const rawInWin = [];
    for (const pt of allPts) {
      if (pt[0] < winStartSec) {
        beforePt = pt;
      } else if (pt[0] <= winEndSec) {
        rawInWin.push(pt);
      }
    }

    const rawMergedPts = [];
    if (beforePt) {
      rawMergedPts.push([winStartSec, beforePt[1], beforePt[2], beforePt[3], beforePt[4]]);
    }
    for (const pt of rawInWin) {
      if (rawMergedPts.length > 0 && pt[0] === rawMergedPts[rawMergedPts.length - 1][0]) {
        rawMergedPts[rawMergedPts.length - 1] = pt;
      } else {
        rawMergedPts.push(pt);
      }
    }

    // 实时模式下补齐当前时刻快照，保证折线右端紧贴当下
    if (isLive && activeEntry.livePoint) {
      const lp = [nowSec, activeEntry.livePoint[1], activeEntry.livePoint[2], activeEntry.livePoint[3], activeEntry.livePoint[4]];
      if (rawMergedPts.length === 0) {
        rawMergedPts.push(lp);
      } else if (nowSec > rawMergedPts[rawMergedPts.length - 1][0]) {
        rawMergedPts.push(lp);
      } else if (nowSec === rawMergedPts[rawMergedPts.length - 1][0]) {
        rawMergedPts[rawMergedPts.length - 1] = lp;
      }
    }
    const pts = bucketPoints(rawMergedPts, winStartSec, winEndSec);

    const rangeText = `${formatTimeMdHm(winStartSec)} – ${formatTimeMdHm(winEndSec)}`;
    const base = {
      pools: pools.map(p => ({ key: p.key, title: p.title })),
      activePool: activeEntry.key,
      activeTitle: activeEntry.title,
      isLive,
      winStartSec,
      winEndSec,
      earliestSec,
      nowSec,
      windowHours,
      rangeText,
      svgW: SVG_W, svgH: SVG_H, padL: PAD_L, padR: PAD_R, padT: PAD_T, padB: PAD_B, plotW: PLOT_W, plotH: PLOT_H,
    };

    if (pts.length === 0) {
      return {
        ...base,
        hasData: false,
        segments: [], xTicks: [], idleBands: [],
        series5h: { solid: [], dashed: [], dots: [] },
        seriesWk: { solid: [], dashed: [], dots: [] },
      };
    }

    // 构造完整覆盖 [winStartSec, winEndSec]（默认 48 小时）的连续区间：
    // 1) 采样覆盖前/后的空白段按真实时长占宽，标 noData: true（不画线、不压缩）
    // 2) 连续完全无变化的点合并为一段；若时长 >= 30 分钟则压缩成等效 15 分钟窄单位并标 idle
    // 3) 相邻两点若因离线/未采集间隔 >= 30 分钟（即使两端数值变化），同样压缩并标 idle
    const rawSegs = [];
    if (pts[0][0] > winStartSec) {
      const dt = pts[0][0] - winStartSec;
      rawSegs.push({ t0: winStartSec, t1: pts[0][0], p0: null, p1: null, dt, dv: dt, idle: false, noData: true });
    }
    let i = 0;
    while (i < pts.length - 1) {
      const a = pts[i];
      let j = i + 1;
      if (sameState(a, pts[j])) {
        while (j + 1 < pts.length && sameState(a, pts[j + 1])) {
          j += 1;
        }
        const b = pts[j];
        const dt = b[0] - a[0];
        const idle = dt >= IDLE_THRESHOLD_SEC;
        rawSegs.push({
          t0: a[0], t1: b[0], p0: a, p1: b, dt,
          dv: idle ? IDLE_VIRTUAL_SEC : dt,
          idle,
          noData: false,
        });
        i = j;
      } else {
        const b = pts[j];
        const dt = b[0] - a[0];
        const idle = dt >= IDLE_THRESHOLD_SEC;
        rawSegs.push({
          t0: a[0], t1: b[0], p0: a, p1: b, dt,
          dv: idle ? IDLE_VIRTUAL_SEC : dt,
          idle,
          noData: false,
        });
        i = j;
      }
    }
    if (pts[pts.length - 1][0] < winEndSec) {
      const dt = winEndSec - pts[pts.length - 1][0];
      rawSegs.push({ t0: pts[pts.length - 1][0], t1: winEndSec, p0: null, p1: null, dt, dv: dt, idle: false, noData: true });
    }

    const yOf = pct => PAD_T + (1 - Math.max(0, Math.min(100, pct)) / 100) * PLOT_H;
    const totalDv = rawSegs.reduce((acc, s) => acc + Math.max(1, s.dv), 0);

    // 极端回退：如果窗口恰好退化为 0 长度（正常 48h 不会进入）
    if (rawSegs.length === 0) {
      const only = pts[0];
      const cx = PAD_L + PLOT_W;
      const dots5h = only[1] !== null ? [{ x: cx, y: yOf(only[1]) }] : [];
      const dotsWk = only[2] !== null ? [{ x: cx, y: yOf(only[2]) }] : [];
      return {
        ...base,
        hasData: true,
        segments: [{
          x0: PAD_L, x1: PAD_L + PLOT_W, t0: winStartSec, t1: winEndSec,
          idle: false, noData: false, dt: winEndSec - winStartSec, p0: only, p1: only, reset5h: false, resetWk: false,
        }],
        xTicks: [{ x: PAD_L, label: formatTimeMdHm(winStartSec) }, { x: PAD_L + PLOT_W, label: formatTimeMdHm(winEndSec) }],
        idleBands: [],
        series5h: { solid: [], dashed: [], dots: dots5h },
        seriesWk: { solid: [], dashed: [], dots: dotsWk },
      };
    }

    let cursorV = 0;
    const segments = rawSegs.map(seg => {
      const dv = Math.max(1, seg.dv);
      const x0 = PAD_L + (cursorV / totalDv) * PLOT_W;
      cursorV += dv;
      const x1 = PAD_L + (cursorV / totalDv) * PLOT_W;
      if (seg.noData) {
        return { ...seg, x0, x1, reset5h: false, resetWk: false };
      }
      const reset5h = isResetJump(seg.p0[1], seg.p1[1], seg.p0[3], seg.p1[3]);
      const resetWk = isResetJump(seg.p0[2], seg.p1[2], seg.p0[4], seg.p1[4]);
      return { ...seg, x0, x1, reset5h, resetWk };
    });

    const hasSampleSeg = segments.some(s => !s.noData);
    const xOfTimestamp = (tsSec) => {
      for (const s of segments) {
        if (tsSec >= s.t0 && tsSec <= s.t1) {
          const span = s.t1 - s.t0;
          return span > 0 ? s.x0 + ((tsSec - s.t0) / span) * (s.x1 - s.x0) : s.x1;
        }
      }
      return tsSec <= winStartSec ? PAD_L : PAD_L + PLOT_W;
    };

    const buildSeries = (valIdx, resetFlag) => {
      const solid = [];
      const dashed = [];
      const dots = [];
      let endDot = null;
      if (!hasSampleSeg && pts.length === 1 && pts[0][valIdx] !== null) {
        const onlyDot = { x: xOfTimestamp(pts[0][0]), y: yOf(pts[0][valIdx]), isEnd: true };
        dots.push(onlyDot);
        return { solid, dashed, dots, endDot: onlyDot };
      }
      let curPoly = [];
      let connectedCount = 0;
      const flushPoly = () => {
        if (curPoly.length >= 2) {
          solid.push(curPoly);
        } else if (curPoly.length === 1 && connectedCount === 0) {
          dots.push({ x: curPoly[0][0], y: curPoly[0][1] });
        }
        curPoly = [];
      };
      const pushPt = (arr, x, y) => {
        if (arr.length > 0 && Math.abs(arr[arr.length - 1][0] - x) < 0.05 && Math.abs(arr[arr.length - 1][1] - y) < 0.05) return;
        arr.push([x, y]);
      };

      for (const seg of segments) {
        if (seg.noData) {
          flushPoly();
          connectedCount = 0;
          continue;
        }
        const v0 = seg.p0[valIdx];
        const v1 = seg.p1[valIdx];
        const isBreak = Boolean(seg[resetFlag]);
        if (v0 === null && v1 === null) {
          flushPoly();
          connectedCount = 0;
          continue;
        }
        if (v0 === null) {
          flushPoly();
          connectedCount = 0;
          const d = { x: seg.x1, y: yOf(v1) };
          dots.push(d);
          endDot = d;
          continue;
        }
        if (v1 === null) {
          if (curPoly.length === 0) pushPt(curPoly, seg.x0, yOf(v0));
          endDot = { x: seg.x0, y: yOf(v0) };
          flushPoly();
          connectedCount = 0;
          continue;
        }
        const y0 = yOf(v0);
        const y1 = yOf(v1);
        endDot = { x: seg.x1, y: y1 };
        if (isBreak) {
          // 重置回升：断开旧段，不画虚线也不连接回升斜线；下一点作为新段起点。
          if (curPoly.length === 0 && connectedCount === 0) {
            dots.push({ x: seg.x0, y: y0 });
          }
          flushPoly();
          connectedCount = 0;
          pushPt(curPoly, seg.x1, y1);
          continue;
        }
        if (seg.idle) {
          // 连续空闲或离线 >= 30 分钟：统一用同色淡虚线平连保持连贯。
          const hadPrev = curPoly.length > 0;
          if (!hadPrev) connectedCount = Math.max(connectedCount, 1);
          flushPoly();
          dashed.push({ x1: seg.x0, y1: y0, x2: seg.x1, y2: y1 });
          connectedCount = 1;
          pushPt(curPoly, seg.x1, y1);
        } else {
          pushPt(curPoly, seg.x0, y0);
          pushPt(curPoly, seg.x1, y1);
          connectedCount += 1;
        }
      }
      flushPoly();
      if (endDot) {
        const dup = dots.some(d => Math.abs(d.x - endDot.x) < 0.2 && Math.abs(d.y - endDot.y) < 0.2);
        if (!dup) dots.push({ x: endDot.x, y: endDot.y, isEnd: true });
      }
      return { solid, dashed, dots, endDot };
    };

    const series5h = buildSeries(1, 'reset5h');
    const seriesWk = buildSeries(2, 'resetWk');
    const idleBands = segments.filter(s => s.idle).map(s => ({ x: s.x0, w: Math.max(1.5, s.x1 - s.x0) }));

    // X 轴始终锚定完整窗口左右两端，按真实估算文字宽度区间做防碰撞筛选，同日窗口省略冗余日期前缀
    const dayKeyOf = sec => {
      const d = new Date(sec * 1000);
      return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    };
    const sameWindowDay = dayKeyOf(winStartSec) === dayKeyOf(winEndSec);
    const estWidth = label => label.length * 5.4 + 4;
    const minClear = 10;
    const spanOf = (x, label, anchor) => {
      const w = estWidth(label);
      if (anchor === 'start') return [x, x + w];
      if (anchor === 'end') return [x - w, x];
      return [x - w / 2, x + w / 2];
    };
    const hasOverlap = (chosen, span) => chosen.some(item => !(span[1] + minClear <= item.span[0] || span[0] >= item.span[1] + minClear));

    const startLabel = sameWindowDay ? formatTimeHm(winStartSec) : `${dayKeyOf(winStartSec)} ${formatTimeHm(winStartSec)}`;
    const endLabel = formatTimeHm(winEndSec);
    const chosen = [
      { x: PAD_L, sec: winStartSec, day: dayKeyOf(winStartSec), label: startLabel, anchor: 'start', span: spanOf(PAD_L, startLabel, 'start') },
      { x: PAD_L + PLOT_W, sec: winEndSec, day: dayKeyOf(winEndSec), label: endLabel, anchor: 'end', span: spanOf(PAD_L + PLOT_W, endLabel, 'end') },
    ];

    const midCandidates = [];
    const pushFrac = (frac, prio) => {
      const tx = PAD_L + PLOT_W * frac;
      const hit = segments.find(s => tx >= s.x0 && tx <= s.x1);
      if (hit && hit.x1 > hit.x0) {
        const ratio = (tx - hit.x0) / (hit.x1 - hit.x0);
        midCandidates.push({ x: tx, sec: Math.round(hit.t0 + ratio * (hit.t1 - hit.t0)), prio });
      }
    };
    pushFrac(0.5, 1);
    pushFrac(0.25, 2);
    pushFrac(0.75, 2);
    for (const s of segments) {
      if (s.idle) {
        midCandidates.push({ x: s.x0, sec: s.t0, prio: 3 });
        midCandidates.push({ x: s.x1, sec: s.t1, prio: 3 });
      }
    }
    midCandidates.sort((a, b) => a.prio - b.prio || a.x - b.x);

    for (const c of midCandidates) {
      const day = dayKeyOf(c.sec);
      const prevLeft = chosen.filter(item => item.x < c.x).sort((a, b) => b.x - a.x)[0];
      const needDate = !sameWindowDay && (!prevLeft || prevLeft.day !== day);
      const label = needDate ? `${day} ${formatTimeHm(c.sec)}` : formatTimeHm(c.sec);
      const span = spanOf(c.x, label, 'middle');
      if (span[0] < PAD_L || span[1] > PAD_L + PLOT_W) continue;
      if (hasOverlap(chosen, span)) continue;
      chosen.push({ x: c.x, sec: c.sec, day, label, anchor: 'middle', span });
    }
    chosen.sort((a, b) => a.x - b.x);
    // 跨天窗口再校验一次相邻刻度日期前缀是否需要保留或避免重复
    if (!sameWindowDay) {
      let prevDay = chosen[0].day;
      for (let k = 1; k < chosen.length - 1; k++) {
        const item = chosen[k];
        if (item.day === prevDay && item.label.length > 5) {
          item.label = formatTimeHm(item.sec);
          item.span = spanOf(item.x, item.label, item.anchor);
        }
        prevDay = item.day;
      }
    }
    const xTicks = chosen.map(({ x, label, anchor }) => ({ x, label, anchor }));

    return {
      ...base,
      hasData: true,
      segments,
      xTicks,
      idleBands,
      series5h,
      seriesWk,
    };
  }

  function renderSeries(series, color) {
    const out = [];
    for (const poly of series.solid) {
      const pts = poly.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
      out.push(`<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
    for (const seg of series.dashed) {
      out.push(`<line x1="${seg.x1.toFixed(1)}" y1="${seg.y1.toFixed(1)}" x2="${seg.x2.toFixed(1)}" y2="${seg.y2.toFixed(1)}" stroke="${color}" stroke-width="1.5" stroke-dasharray="3 3" stroke-opacity="0.55" stroke-linecap="round"/>`);
    }
    for (const dot of series.dots) {
      if (dot.isEnd) {
        out.push(`<circle cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="2.6" fill="${color}" stroke="var(--card, #fff)" stroke-width="1.2"/>`);
      } else {
        out.push(`<circle cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="2.2" fill="${color}"/>`);
      }
    }
    return out.join('');
  }

  function trendHtml(view, { language = 'zh-CN' } = {}) {
    const t = dictionaries[language] || dictionaries['zh-CN'];
    const tipAttr = ` data-usage-tip="${escapeHtml(JSON.stringify({ prose: t.trendTip }))}"`;
    const poolSeg = view.pools && view.pools.length > 1
      ? `<span class="usage-seg" role="group">${view.pools.map(p => `<button type="button" data-trend-pool="${escapeHtml(p.key)}" aria-pressed="${p.key === view.activePool}">${escapeHtml(p.title)}</button>`).join('')}</span>`
      : '';
    const head = `<div class="usage-head"><span class="usage-title"${tipAttr}>${escapeHtml(t.trendTitle)}</span>${poolSeg}</div>`;
    const spanLabel = formatSpanLabel(view.windowHours);
    const zoomBtn = `<button type="button" class="trend-zoom-badge" data-trend-zoom-reset data-active="${Math.abs((Number(view.windowHours) || 48) - 48) > 0.01 ? 'true' : 'false'}" title="${escapeHtml(t.trendZoomTip)}">${escapeHtml(spanLabel)}</button>`;
    const latestBtn = view.isLive
      ? ''
      : `<button type="button" class="usage-nav-latest" data-trend-latest>${escapeHtml(t.trendLatest)}</button>`;
    const nav = `<div class="usage-nav"><span class="usage-range" title="${escapeHtml(view.rangeText || '')}"><span class="usage-range-text">${escapeHtml(view.rangeText || '')}</span></span>${zoomBtn}${latestBtn}</div>`;

    if (!view.pools || view.pools.length === 0) {
      return head + nav + `<div class="usage-note">${escapeHtml(t.trendNoPool)}</div>`;
    }
    if (!view.hasData) {
      return head + nav + `<div class="usage-note">${escapeHtml(t.trendEmpty)}</div>`;
    }

    const yLevels = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 0];
    const grid = yLevels.map(pct => {
      const y = (PAD_T + (1 - pct / 100) * PLOT_H).toFixed(1);
      const opacity = pct === 0 ? '0.18' : (pct === 50 || pct === 100) ? '0.10' : '0.05';
      return `<line x1="${PAD_L}" y1="${y}" x2="${SVG_W - PAD_R}" y2="${y}" stroke="currentColor" stroke-opacity="${opacity}" stroke-width="1"/>`
        + `<text x="${PAD_L - 4}" y="${(Number(y) + 2.8).toFixed(1)}" text-anchor="end" font-size="8.2" fill="currentColor" fill-opacity="0.52">${pct}%</text>`;
    }).join('');
    const idleBg = (view.idleBands || []).map(b =>
      `<rect x="${b.x.toFixed(1)}" y="${PAD_T}" width="${b.w.toFixed(1)}" height="${PLOT_H}" fill="currentColor" fill-opacity="0.04"/>`
    ).join('');
    const firstSeg = view.segments && view.segments[0];
    const leadingHint = firstSeg && firstSeg.noData && (firstSeg.x1 - firstSeg.x0) >= 150
      ? `<text x="${((firstSeg.x0 + firstSeg.x1) / 2).toFixed(1)}" y="${(PAD_T + PLOT_H * 0.28).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="currentColor" fill-opacity="0.38">${escapeHtml(t.trendCollectingHint)}</text>`
      : '';
    const xAxis = (view.xTicks || []).map((tick, idx) => {
      const anchor = tick.anchor || (idx === 0 ? 'start' : idx === view.xTicks.length - 1 ? 'end' : 'middle');
      return `<text x="${tick.x.toFixed(1)}" y="${SVG_H - 6}" text-anchor="${anchor}" font-size="8.8" fill="currentColor" fill-opacity="0.54">${escapeHtml(tick.label)}</text>`;
    }).join('');

    const svg = `<svg class="trend-svg" viewBox="0 0 ${SVG_W} ${SVG_H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHtml(t.trendTitle)}">`
      + idleBg
      + grid
      + leadingHint
      + renderSeries(view.seriesWk, COLOR_WK)
      + renderSeries(view.series5h, COLOR_5H)
      + xAxis
      + `<line data-trend-cursor x1="0" y1="${PAD_T}" x2="0" y2="${PAD_T + PLOT_H}" stroke="currentColor" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="2 2" style="display:none"/>`
      + `<circle data-trend-dot-wk cx="0" cy="0" r="3" fill="${COLOR_WK}" stroke="var(--card, #fff)" stroke-width="1.2" style="display:none"/>`
      + `<circle data-trend-dot-5h cx="0" cy="0" r="3" fill="${COLOR_5H}" stroke="var(--card, #fff)" stroke-width="1.2" style="display:none"/>`
      + `</svg>`;

    const legend = `<div class="usage-foot trend-legend">`
      + `<span class="trend-legend-items">`
      + `<span class="trend-legend-item"><i class="trend-swatch" style="background:${COLOR_5H}"></i>${escapeHtml(t.trend5h)}</span>`
      + `<span class="trend-legend-item"><i class="trend-swatch" style="background:${COLOR_WK}"></i>${escapeHtml(t.trendWeekly)}</span>`
      + `<span class="trend-legend-item"><i class="trend-swatch-dash"></i>${escapeHtml(t.trendIdle)}</span>`
      + `</span>`
      + `</div>`;

    return head + nav + `<div class="trend-svg-wrap" data-trend-canvas>${svg}</div>` + legend;
  }

  function hitTestTrend(view, ratioX, language = 'zh-CN') {
    if (!view || !view.hasData || !Array.isArray(view.segments) || view.segments.length === 0) return null;
    const t = dictionaries[language] || dictionaries['zh-CN'];
    const clampedRatio = Math.max(0, Math.min(1, Number(ratioX) || 0));
    const svgX = clampedRatio * SVG_W;
    const clampedX = Math.max(PAD_L, Math.min(PAD_L + PLOT_W, svgX));
    let seg = view.segments.find(s => clampedX >= s.x0 && clampedX <= s.x1);
    if (!seg) seg = clampedX < view.segments[0].x0 ? view.segments[0] : view.segments[view.segments.length - 1];
    const width = Math.max(0.001, seg.x1 - seg.x0);
    const frac = Math.max(0, Math.min(1, (clampedX - seg.x0) / width));
    if (seg.noData) {
      // 近邻吸附：刚起步采样区间很窄（如仅几像素）时，移到右侧落点附近 10px 内直接吸附显示数值
      let bestDist = 10.01;
      let snapSeg = null;
      let snapFrac = 1;
      for (const s of view.segments) {
        if (s.noData) continue;
        const d0 = Math.abs(clampedX - s.x0);
        const d1 = Math.abs(clampedX - s.x1);
        if (d1 < bestDist) { bestDist = d1; snapSeg = s; snapFrac = 1; }
        if (d0 < bestDist) { bestDist = d0; snapSeg = s; snapFrac = 0; }
      }
      if (!snapSeg) {
        const ts = Math.round(seg.t0 + frac * (seg.t1 - seg.t0));
        return {
          x: clampedX,
          y5h: null,
          yWk: null,
          p5h: null,
          pWk: null,
          tip: {
            title: formatTimeMdHm(ts),
            prose: t.trendNoSample,
          },
        };
      }
      seg = snapSeg;
      const snapX = snapFrac === 1 ? snapSeg.x1 : snapSeg.x0;
      const snapPt = snapFrac === 1 ? snapSeg.p1 : snapSeg.p0;
      const snapTs = snapFrac === 1 ? snapSeg.t1 : snapSeg.t0;
      const yOfSnap = pct => (pct === null || pct === undefined) ? null : PAD_T + (1 - Math.max(0, Math.min(100, pct)) / 100) * PLOT_H;
      const snap5h = snapPt ? snapPt[1] : null;
      const snapWk = snapPt ? snapPt[2] : null;
      return {
        x: snapX,
        y5h: yOfSnap(snap5h),
        yWk: yOfSnap(snapWk),
        p5h: snap5h,
        pWk: snapWk,
        tip: {
          title: formatTimeMdHm(snapTs),
          groups: [[
            { label: t.trend5h, value: snap5h === null || snap5h === undefined ? t.trendNoValue : `${snap5h}%`, color: COLOR_5H },
            { label: t.trendWeekly, value: snapWk === null || snapWk === undefined ? t.trendNoValue : `${snapWk}%`, color: COLOR_WK },
          ]],
        },
      };
    }
    const yOf = pct => (pct === null || pct === undefined) ? null : PAD_T + (1 - Math.max(0, Math.min(100, pct)) / 100) * PLOT_H;

    let p5h;
    let pWk;
    let title;
    let meta = '';
    if (seg.idle) {
      const same = seg.p0[1] === seg.p1[1] && seg.p0[2] === seg.p1[2] && !seg.reset5h && !seg.resetWk;
      p5h = same ? seg.p0[1] : (frac < 0.5 ? seg.p0[1] : seg.p1[1]);
      pWk = same ? seg.p0[2] : (frac < 0.5 ? seg.p0[2] : seg.p1[2]);
      title = `${formatTimeMdHm(seg.t0)} – ${formatTimeHm(seg.t1)}`;
      meta = `${t.trendIdleGap} · ${formatDuration(seg.dt, t)}`;
    } else if (seg.t1 <= seg.t0) {
      p5h = seg.p0[1];
      pWk = seg.p0[2];
      title = formatTimeMdHm(seg.t0);
    } else {
      const ts = Math.round(seg.t0 + frac * (seg.t1 - seg.t0));
      title = formatTimeMdHm(ts);
      const chooseEnd = frac >= 0.5;
      if (seg.reset5h) {
        p5h = chooseEnd ? seg.p1[1] : seg.p0[1];
        meta = t.trendResetBreak;
      } else if (seg.p0[1] !== null && seg.p1[1] !== null) {
        p5h = Math.round(seg.p0[1] + frac * (seg.p1[1] - seg.p0[1]));
      } else {
        p5h = seg.p0[1] ?? seg.p1[1];
      }
      if (seg.resetWk) {
        pWk = chooseEnd ? seg.p1[2] : seg.p0[2];
        meta = meta || t.trendResetBreak;
      } else if (seg.p0[2] !== null && seg.p1[2] !== null) {
        pWk = Math.round(seg.p0[2] + frac * (seg.p1[2] - seg.p0[2]));
      } else {
        pWk = seg.p0[2] ?? seg.p1[2];
      }
    }

    const fmtVal = (v, isReset) => {
      if (v === null || v === undefined) return t.trendNoValue;
      return `${v}%${isReset && seg.idle ? ` (${t.trendResetBreak})` : ''}`;
    };
    const rows = [
      { label: t.trend5h, value: fmtVal(p5h, seg.reset5h), color: COLOR_5H },
      { label: t.trendWeekly, value: fmtVal(pWk, seg.resetWk), color: COLOR_WK },
    ];
    return {
      x: clampedX,
      y5h: yOf(p5h),
      yWk: yOf(pWk),
      p5h,
      pWk,
      tip: {
        title,
        ...(meta ? { meta } : {}),
        groups: [rows],
      },
    };
  }

  return { dictionaries, buildTrendView, trendHtml, hitTestTrend };
}
