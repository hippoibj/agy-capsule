// Sidebar usage history: token activity summary and heatmap.
// Kept self-contained so the sidebar script can embed it directly beside presentation helpers.
export function createUsagePresentation(formatTokens, escapeHtml) {
  const dictionaries = {
    en: {
      usageActivity: 'Token activity',
      usageScopeTip: 'Local conversations in this product folder: uncached input, cache reads, cache writes and output. Totals include cache reads (no direct conversion to quota), archive deleted chats locally and are not a bill. Days follow local time; weeks start Monday.',
      usageDaily: 'Daily', usageWeekly: 'Weekly',
      usageToday: 'Today', usageThisWeek: 'This week', usageThisMonth: 'This month', usageAllTime: 'All time',
      usageAllTimeNote: 'Includes archived local history (kept even after old chats are deleted).',
      usageUncached: 'Uncached', usageCacheRead: 'Cache read', usageCacheWrite: 'Cache write', usageOutput: 'Output',
      usageLess: 'Less', usageMore: 'More', usageRequests: '{n} request(s)', usageSince: 'Since {date}',
      usageLoading: 'Reading local conversations…', usageEmpty: 'No usage recorded yet.', usageUnread: '{n} conversation file(s) could not be read.',
      usageByModel: 'Usage by model', usageDay: 'Day', usageWeek: 'Week', usageMonth: 'Month', usageOlder: 'Older', usageNewer: 'Newer',
      usageUnknownModel: 'Unknown model', usageOtherModels: 'Other models', usageDefaultTier: 'Default', usageNoneInRange: 'No usage in this period.',
      usageNoneInDay: 'No usage on this day.', usageNoneInWeek: 'No usage in this week.', usageNoneInMonth: 'No usage in this month.',
      usagePickDate: 'Pick date', usagePrevMonth: 'Previous month', usageNextMonth: 'Next month',
      usagePrevYear: 'Previous year', usageNextYear: 'Next year', usageJumpLatest: 'Latest', usageHasData: 'Has usage',
      usageWeekdays: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
      usageWeekShare: '{pct}% of week',
      usageDailyWeeklyBurn: '{pool} weekly quota',
    },
    'zh-CN': {
      usageActivity: 'Token 活动',
      usageScopeTip: '汇总当前产品目录的本机对话：非缓存输入、缓存读取、缓存写入和输出。合计包含缓存读取（与额度消耗无直接换算），已启用删除对话后保留历史统计，不等于账单。按本机时区划分日期，每周从周一开始。',
      usageDaily: '每日', usageWeekly: '每周',
      usageToday: '今日', usageThisWeek: '本周', usageThisMonth: '本月', usageAllTime: '累计',
      usageAllTimeNote: '已启用本地历史持久化（删除旧对话后历史统计仍保留）。',
      usageUncached: '非缓存输入', usageCacheRead: '缓存读取', usageCacheWrite: '缓存写入', usageOutput: '输出',
      usageLess: '少', usageMore: '多', usageRequests: '{n} 次请求', usageSince: '始于 {date}',
      usageLoading: '正在读取本机对话…', usageEmpty: '暂无用量记录。', usageUnread: '{n} 个对话文件未能读取。',
      usageByModel: '按模型统计', usageDay: '日', usageWeek: '周', usageMonth: '月', usageOlder: '更早', usageNewer: '更晚',
      usageUnknownModel: '未知模型', usageOtherModels: '其他模型', usageDefaultTier: '默认', usageNoneInRange: '这段时间没有用量。',
      usageNoneInDay: '当日没有用量。', usageNoneInWeek: '当周没有用量。', usageNoneInMonth: '当月没有用量。',
      usagePickDate: '选择日期', usagePrevMonth: '上个月', usageNextMonth: '下个月',
      usagePrevYear: '上一年', usageNextYear: '下一年', usageJumpLatest: '回到最新', usageHasData: '有用量',
      usageWeekdays: ['一', '二', '三', '四', '五', '六', '日'],
      usageWeekShare: '占当周 {pct}%',
      usageDailyWeeklyBurn: '{pool} 日内周占比',
    },
    'zh-TW': {
      usageActivity: 'Token 活動',
      usageScopeTip: '彙總目前產品目錄的本機對話：非快取輸入、快取讀取、快取寫入和輸出。合計包含快取讀取（與額度消耗無直接換算），已啟用刪除對話後保留歷史統計，不等於帳單。依本機時區劃分日期，每週從週一開始。',
      usageDaily: '每日', usageWeekly: '每週',
      usageToday: '今日', usageThisWeek: '本週', usageThisMonth: '本月', usageAllTime: '累計',
      usageAllTimeNote: '已啟用本機歷史持久化（刪除舊對話後歷史統計仍保留）。',
      usageUncached: '非快取輸入', usageCacheRead: '快取讀取', usageCacheWrite: '快取寫入', usageOutput: '輸出',
      usageLess: '少', usageMore: '多', usageRequests: '{n} 次請求', usageSince: '始於 {date}',
      usageLoading: '正在讀取本機對話…', usageEmpty: '尚無用量記錄。', usageUnread: '{n} 個對話檔案未能讀取。',
      usageByModel: '按模型統計', usageDay: '日', usageWeek: '週', usageMonth: '月', usageOlder: '更早', usageNewer: '更晚',
      usageUnknownModel: '未知模型', usageOtherModels: '其他模型', usageDefaultTier: '預設', usageNoneInRange: '這段時間沒有用量。',
      usageNoneInDay: '當日沒有用量。', usageNoneInWeek: '當週沒有用量。', usageNoneInMonth: '當月沒有用量。',
      usagePickDate: '選擇日期', usagePrevMonth: '上個月', usageNextMonth: '下個月',
      usagePrevYear: '上一年', usageNextYear: '下一年', usageJumpLatest: '回到最新', usageHasData: '有用量',
      usageWeekdays: ['一', '二', '三', '四', '五', '六', '日'],
      usageWeekShare: '佔當週 {pct}%',
      usageDailyWeeklyBurn: '{pool} 日內週佔比',
    },
  };
  const WEEKS = 53;
  const COUNTERS = ['uncached', 'cacheRead', 'cacheWrite', 'output'];
  const pad = value => String(value).padStart(2, '0');
  // Calendar days are moved around as UTC dates, so a daylight-saving change never shifts one.
  const toDate = day => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
  const toDay = date => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  const addDays = (day, count) => {
    const date = toDate(day);
    date.setUTCDate(date.getUTCDate() + count);
    return toDay(date);
  };
  const weekStart = day => addDays(day, -((toDate(day).getUTCDay() + 6) % 7)); // weeks start on Monday
  function localDay(epochMs = Date.now()) {
    const date = new Date(epochMs);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
  const emptyParts = () => ({ requests: 0, uncached: 0, cacheRead: 0, cacheWrite: 0, output: 0 });
  const addParts = (target, source = {}) => {
    target.requests += source.requests || 0;
    for (const key of COUNTERS) target[key] += source[key] || 0;
  };
  const tokensOf = (bucket = {}) => (bucket.uncached || 0) + (bucket.cacheRead || 0) + (bucket.cacheWrite || 0) + (bucket.output || 0);
  const exact = value => Number(value || 0).toLocaleString('en-US');
  const requestsText = (count, t) => t.usageRequests.replace('{n}', exact(count));
  const breakdownRows = (bucket, t, lang) => [
    { label: t.usageUncached, value: formatTokens(bucket.uncached, lang) },
    { label: t.usageCacheRead, value: formatTokens(bucket.cacheRead, lang) },
    ...(bucket.cacheWrite > 0 ? [{ label: t.usageCacheWrite, value: formatTokens(bucket.cacheWrite, lang) }] : []),
    { label: t.usageOutput, value: formatTokens(bucket.output, lang) },
  ];
  const tipAttr = spec => ` data-usage-tip="${escapeHtml(JSON.stringify(spec))}"`;

  function usageTotals(data = {}, today = localDay()) {
    const week = weekStart(today);
    const month = today.slice(0, 7);
    const parts = { today: emptyParts(), week: emptyParts(), month: emptyParts(), all: emptyParts() };
    if (data.undated) addParts(parts.all, data.undated);
    let since = '';
    for (const day of data.days || []) {
      addParts(parts.all, day);
      since ||= day.date;
      if (day.date > today) continue;
      if (day.date === today) addParts(parts.today, day);
      if (day.date >= week) addParts(parts.week, day);
      if (day.date.slice(0, 7) === month) addParts(parts.month, day);
    }
    return {
      today: tokensOf(parts.today),
      week: tokensOf(parts.week),
      month: tokensOf(parts.month),
      all: tokensOf(parts.all),
      requests: parts.all.requests,
      since,
      parts,
    };
  }
  // Four steps on a square-root scale, so that one heavy day does not flatten all the others.
  const heatLevel = (tokens, max) => (tokens > 0 && max > 0 ? Math.max(1, Math.ceil(Math.sqrt(tokens / max) * 4)) : 0);
  // Returns the 1st day of the month (maxMonths - 1) months before `day`.
  function twoMonthStart(day, maxMonths = 3) {
    const offset = Math.max(0, Number(maxMonths || 3) - 1);
    const date = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 - offset, 1));
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-01`;
  }
  // Show at most the last 3 calendar months (default), aligned Monday–Sunday.
  function activityView(data = {}, { today = localDay(), scale = 'day', maxMonths = 3 } = {}) {
    const byDate = new Map((data.days || []).map(day => [day.date, day]));
    const minDate = twoMonthStart(today, maxMonths);
    const first = weekStart(minDate);
    const last = weekStart(today);
    const weeks = Math.max(1, Math.round((toDate(last) - toDate(first)) / (7 * 86_400_000)) + 1);
    const columns = [];
    let max = 0;
    for (let week = 0; week < weeks; week++) {
      const from = addDays(first, week * 7);
      const days = Array.from({ length: 7 }, (_, offset) => {
        const date = addDays(from, offset);
        const day = byDate.get(date);
        const isFuture = date > today;
        return {
          from: date, to: date,
          tokens: isFuture ? 0 : tokensOf(day),
          requests: isFuture ? 0 : (day?.requests || 0),
          uncached: isFuture ? 0 : (day?.uncached || 0),
          cacheRead: isFuture ? 0 : (day?.cacheRead || 0),
          cacheWrite: isFuture ? 0 : (day?.cacheWrite || 0),
          output: isFuture ? 0 : (day?.output || 0),
          future: isFuture,
          monthStart: !isFuture && date.endsWith('-01'),
        };
      });
      const sum = key => days.reduce((total, day) => total + day[key], 0);
      const cells = scale === 'week'
        ? [{
          from,
          to: addDays(from, 6) > today ? today : addDays(from, 6),
          tokens: sum('tokens'), requests: sum('requests'),
          uncached: sum('uncached'), cacheRead: sum('cacheRead'), cacheWrite: sum('cacheWrite'), output: sum('output'),
          future: false,
          monthStart: false,
        }]
        : days;
      for (const cell of cells) max = Math.max(max, cell.tokens);
      const firstOfMonth = days.find(d => d.monthStart);
      const firstVisible = days.find(d => d.from >= minDate && !d.future);
      const month = firstOfMonth ? firstOfMonth.from.slice(0, 7) : (week === 0 && firstVisible ? firstVisible.from.slice(0, 7) : '');
      columns.push({ month, cells });
    }
    for (const column of columns) for (const cell of column.cells) cell.level = heatLevel(cell.tokens, max);
    return { scale: scale === 'week' ? 'week' : 'day', columns };
  }
  function activityHtml(data, { today = localDay(), scale = 'day', language = 'en', titleControl = '' } = {}) {
    const t = dictionaries[language] || dictionaries.en;
    const title = `<span class="usage-title"${tipAttr({ prose: t.usageScopeTip })}>${escapeHtml(t.usageActivity)}</span>`;
    const head = `<div class="usage-head">${titleControl || title}<span class="usage-seg" role="group">`
      + [['day', t.usageDaily], ['week', t.usageWeekly]].map(([value, label]) => `<button type="button" data-usage-scale="${value}" aria-pressed="${value === scale}">${escapeHtml(label)}</button>`).join('')
      + '</span></div>';
    if (!data) return head + `<div class="usage-note">${escapeHtml(t.usageLoading)}</div>`;
    // Totals are incomplete while a conversation could not be read; say so instead of hiding it.
    const unread = data.unread > 0 ? `<div class="usage-note">${escapeHtml(t.usageUnread.replace('{n}', exact(data.unread)))}</div>` : '';
    const totals = usageTotals(data, today);
    if (!totals.requests) return head + `<div class="usage-note">${escapeHtml(t.usageEmpty)}</div>` + unread;
    const view = activityView(data, { today, scale });
    const monthName = new Intl.DateTimeFormat(language, { month: 'short', timeZone: 'UTC' });
    const totalTip = (value, part, extra = '') => {
      if (value > 0) {
        return {
          title: `${formatTokens(value, language)} tokens`,
          meta: requestsText(part.requests, t),
          groups: [breakdownRows(part, t, language)],
          ...(extra ? { notes: [extra] } : {}),
        };
      }
      return extra ? { title: '0 tokens', notes: [extra] } : { prose: '0 tokens' };
    };
    const total = (key, value, part, extra = '') => `<div class="usage-total"${tipAttr(totalTip(value, part, extra))}><span>${escapeHtml(t[key])}</span><b>${formatTokens(value, language)}</b></div>`;
    const span = item => (item.from === item.to ? item.from : `${item.from} – ${item.to}`);
    const cellTip = item => (item.tokens
      ? { title: span(item), meta: requestsText(item.requests, t), total: `${formatTokens(item.tokens, language)} tokens`, groups: [breakdownRows(item, t, language)] }
      : { prose: span(item) });
    const cell = item => (item.future
      ? `<i class="usage-cell" data-level="0" data-future="true"${tipAttr({ prose: item.from })}></i>`
      : `<i class="usage-cell" data-level="${item.level}"${item.monthStart ? ' data-month-start="true"' : ''}${tipAttr(cellTip(item))}></i>`);
    const since = [totals.since && t.usageSince.replace('{date}', totals.since), requestsText(totals.requests, t)].filter(Boolean).join(' · ');
    return head
      + `<div class="usage-totals">${total('usageToday', totals.today, totals.parts.today)}${total('usageThisWeek', totals.week, totals.parts.week)}${total('usageThisMonth', totals.month, totals.parts.month)}${total('usageAllTime', totals.all, totals.parts.all, t.usageAllTimeNote)}</div>`
      + `<div class="usage-heat" data-scale="${view.scale}" role="img" aria-label="${escapeHtml(t.usageActivity)}">`
      + view.columns.map(column => `<div class="usage-heat-col">${column.month ? `<span class="usage-heat-month">${escapeHtml(monthName.format(toDate(column.month + '-01')))}</span>` : ''}${column.cells.map(cell).join('')}</div>`).join('')
      + '</div>'
      + `<div class="usage-foot"><span>${escapeHtml(since)}</span><span class="usage-legend">${escapeHtml(t.usageLess)}${[0, 1, 2, 3, 4].map(level => `<i class="usage-cell" data-level="${level}"></i>`).join('')}${escapeHtml(t.usageMore)}</span></div>`
      + unread;
  }

  const PALETTE = ['#388bfd', '#e86a24', '#00b386', '#d4940a', '#a371f7', '#e06c75', '#06b6d4', '#ec4899', '#84cc16', '#f97316'];
  const OTHER_COLOR = 'rgba(142, 142, 147, 0.55)';
  const SPANS = { day: 8, week: 12, month: 12 };
  const TIER_LABEL = { off: 'Off', minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'XHigh', extra: 'Extra', max: 'Max', thinking: 'Thinking' };
  const PAREN_TIER_RE = /^(.*?)\s*\((?:thinking[\s,/-]+)?(off|minimal|low|medium|high|xhigh|extra|max)(?:\s+thinking)?\)$/i;
  const PAREN_THINK_RE = /^(.*?)\s*\((thinking)\)$/i;
  const SLUG_TIER_RE = /^([^\s()]+?)(?:-thinking)?-(off|minimal|low|medium|high|xhigh|extra|max)(?:-thinking)?$/i;
  const SLUG_THINK_RE = /^([^\s()]+)-(thinking)$/i;

  const GEMINI_ELEMENT_VERSION_RE = /^(gemini)([\s._-]+)4([\s._-]+)(neon|carbon|hydrogen|helium|argon)(?=$|[\s._(-])/i;
  const canonicalizeGeminiElementName = raw => String(raw || '').replace(GEMINI_ELEMENT_VERSION_RE, '$1$2$4');

  // Groups effort variants under their model family key while giving each model + effort tier
  // its own variant key so different thinking modes are tracked separately. Also aligns fallback
  // response_model slugs with display names when both appear in the history.
  function splitModelName(raw) {
    const trimmed = canonicalizeGeminiElementName(String(raw || '').trim().replace(/^models\//i, '').trim());
    if (!trimmed) return { key: '', familyKey: '', family: '', tier: '', isDisplay: false };
    let family = trimmed;
    let tier = '';
    let match = PAREN_TIER_RE.exec(trimmed) || PAREN_THINK_RE.exec(trimmed);
    if (match && match[1].trim()) {
      family = match[1].trim();
      tier = TIER_LABEL[match[2].toLowerCase()] || match[2];
    } else if (!/\s/.test(trimmed)) {
      match = SLUG_TIER_RE.exec(trimmed) || SLUG_THINK_RE.exec(trimmed);
      if (match && match[1].length >= 2) {
        family = match[1];
        tier = TIER_LABEL[match[2].toLowerCase()] || match[2];
      }
    }
    const familyKey = family.toLowerCase().replace(/[\s._-]+/g, '-');
    const tierKey = tier ? tier.toLowerCase() : '';
    const key = familyKey ? (tierKey ? `${familyKey}::${tierKey}` : familyKey) : '';
    const isDisplay = /\s|[A-Z]/.test(family);
    return { key, familyKey, family, tier, isDisplay };
  }

  const MIN_DAY = '2000-01-01';
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const MONTH_RE = /^\d{4}-\d{2}$/;
  const addMonths = (month, count) => {
    const date = toDate(month + '-01');
    date.setUTCMonth(date.getUTCMonth() + count);
    return toDay(date).slice(0, 7);
  };
  const monthEnd = month => addDays(addMonths(month, 1) + '-01', -1);
  function clampAnchor(anchor, today = localDay()) {
    if (!DAY_RE.test(String(anchor || ''))) return today;
    if (anchor > today) return today;
    if (anchor < MIN_DAY) return MIN_DAY;
    return anchor;
  }
  function stepAnchor(anchor, period, delta, today = localDay()) {
    const unit = SPANS[period] ? period : 'day';
    const count = SPANS[unit];
    const base = clampAnchor(anchor, today);
    const dir = Number(delta) || 0;
    if (!dir) return base;
    if (unit === 'month') {
      const target = addMonths(base.slice(0, 7), count * dir);
      if (target >= today.slice(0, 7)) return today;
      const end = monthEnd(target);
      return end < MIN_DAY ? MIN_DAY : end;
    }
    const step = unit === 'week' ? 7 : 1;
    const next = addDays(base, step * count * dir);
    if (unit === 'week' && weekStart(next) >= weekStart(today)) return today;
    return clampAnchor(next, today);
  }
  // One page of bars, oldest first: 14 days, 12 weeks or 12 months, ending at `anchor` (or `shift` pages before it).
  function usagePeriods(today, period, shift = 0, anchor = null) {
    const unit = SPANS[period] ? period : 'day';
    const count = SPANS[unit];
    const effective = clampAnchor(anchor, today);
    const pageShift = Math.min(0, shift || 0);
    if (unit === 'month') {
      const last = addMonths(effective.slice(0, 7), count * pageShift);
      return Array.from({ length: count }, (_, index) => {
        const month = addMonths(last, index - count + 1);
        return { from: month + '-01', to: monthEnd(month), name: month, label: String(Number(month.slice(5))) };
      });
    }
    const step = unit === 'week' ? 7 : 1;
    const last = addDays(unit === 'week' ? weekStart(effective) : effective, step * count * pageShift);
    return Array.from({ length: count }, (_, index) => {
      const from = addDays(last, step * (index - count + 1));
      const to = addDays(from, step - 1);
      return { from, to, name: from === to ? from : `${from} – ${to}`, label: unit === 'week' ? `${Number(from.slice(5, 7))}/${Number(from.slice(8))}` : String(Number(from.slice(8))) };
    });
  }
  const barKeyOf = (span, unit) => (unit === 'month' ? span.name : span.from);
  const formatBarLabel = (span, unit) => {
    if (unit === 'day') return span.from;
    if (unit === 'month') return span.name;
    return `${span.from} – ${span.to.slice(0, 4) === span.from.slice(0, 4) ? span.to.slice(5) : span.to}`;
  };
  // Stacked bars for one page and the model + effort tier entries behind the selected bar
  // (defaulting to the latest bar on the page). A variant's colour follows its all-time rank so
  // it stays the same across bars and pages; stacked segments beyond the palette share the last
  // slot, while every bar's list and hover details retain all variants individually.
  function modelView(data = {}, { today = localDay(), period = 'day', shift = 0, anchor = null, selected = null } = {}) {
    const unit = SPANS[period] ? period : 'day';
    const days = (data.days || []).filter(day => !(day.date > today));
    const allTime = new Map();
    const familyLabel = new Map();
    const variantMeta = new Map();
    for (const day of days) {
      for (const model of day.models || []) {
        const parsed = splitModelName(model.name);
        allTime.set(parsed.key, (allTime.get(parsed.key) || 0) + tokensOf(model));
        const existing = familyLabel.get(parsed.familyKey);
        if (!existing || (parsed.isDisplay && !existing.isDisplay) || (parsed.isDisplay === existing.isDisplay && parsed.family < existing.family)) {
          familyLabel.set(parsed.familyKey, { name: parsed.family, isDisplay: parsed.isDisplay });
        }
        if (!variantMeta.has(parsed.key)) {
          variantMeta.set(parsed.key, { key: parsed.key, familyKey: parsed.familyKey, tier: parsed.tier });
        }
      }
    }
    const variantDisplayName = meta => {
      const family = familyLabel.get(meta.familyKey)?.name ?? '';
      return {
        family,
        tier: meta.tier,
        displayName: family ? (meta.tier ? `${family} (${meta.tier})` : family) : '',
      };
    };
    const ranked = [...allTime].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1)).map(([key]) => key);
    const slotOf = new Map(ranked.map((key, index) => [key, Math.min(index, PALETTE.length)]));
    const colorOf = key => {
      const slot = slotOf.get(key);
      return slot !== undefined && slot < PALETTE.length ? PALETTE[slot] : OTHER_COLOR;
    };
    const paletteMeta = [...PALETTE, OTHER_COLOR].map((color, index) => {
      const key = index < PALETTE.length ? ranked[index] : null;
      if (key === null) return { key: null, familyKey: '', name: null, family: '', tier: '', color };
      if (key === undefined) return { key: undefined, familyKey: '', name: undefined, family: '', tier: '', color };
      const meta = variantMeta.get(key);
      const { family, tier, displayName } = variantDisplayName(meta);
      return { key, familyKey: meta.familyKey, name: displayName, family, tier, color };
    });
    const rawBars = usagePeriods(today, unit, Math.min(0, shift), anchor).map(span => ({
      ...span,
      key: barKeyOf(span, unit),
      tokens: 0,
      requests: 0,
      parts: paletteMeta.map(() => 0),
      bucket: emptyParts(),
      entries: new Map(),
    }));
    const pageParts = emptyParts();
    for (const day of days) {
      const bar = rawBars.find(span => span.from <= day.date && day.date <= span.to);
      if (!bar) continue;
      for (const model of day.models || []) {
        const parsed = splitModelName(model.name);
        const slot = slotOf.get(parsed.key);
        const tokens = tokensOf(model);
        bar.parts[slot] += tokens;
        bar.tokens += tokens;
        bar.requests += model.requests || 0;
        addParts(bar.bucket, model);
        addParts(pageParts, model);
        const entry = bar.entries.get(parsed.key)
          ?? bar.entries.set(parsed.key, { key: parsed.key, familyKey: parsed.familyKey, tier: parsed.tier, ...emptyParts() }).get(parsed.key);
        addParts(entry, model);
      }
    }
    const finalizeBarModels = bar => {
      const items = [...bar.entries.values()]
        .map(entry => {
          const { family, tier, displayName } = variantDisplayName(entry);
          return {
            key: entry.key,
            familyKey: entry.familyKey,
            family,
            tier,
            name: displayName,
            color: colorOf(entry.key),
            requests: entry.requests,
            uncached: entry.uncached,
            cacheRead: entry.cacheRead,
            cacheWrite: entry.cacheWrite,
            output: entry.output,
            tokens: tokensOf(entry),
            showDefaultTier: false,
          };
        })
        .filter(item => item.tokens > 0)
        .sort((a, b) => b.tokens - a.tokens || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      const familiesWithTier = new Set(items.filter(item => item.tier).map(item => item.familyKey));
      for (const item of items) {
        if (!item.tier && familiesWithTier.has(item.familyKey)) item.showDefaultTier = true;
      }
      return items;
    };
    const [first, last] = [rawBars[0], rawBars.at(-1)];
    const selectedKey = typeof selected === 'string' && selected ? selected : null;
    const selectedBar = (selectedKey && rawBars.find(bar => bar.key === selectedKey)) || last;
    const bars = rawBars.map(raw => {
      const { bucket: _bucket, entries: _entries, ...rest } = raw;
      return {
        ...rest,
        selected: rest.key === selectedBar.key,
        models: finalizeBarModels(raw),
      };
    });
    const selectedModels = bars.find(bar => bar.key === selectedBar.key)?.models || [];
    const [start, end] = unit === 'month' ? [first.name, last.name] : [first.from, last.to];
    const range = unit === 'month' && start.slice(0, 4) === end.slice(0, 4) && start.endsWith('-01') && end.endsWith('-12')
      ? start.slice(0, 4)
      : `${start} – ${end.slice(0, 4) === start.slice(0, 4) ? end.slice(5) : end}`;
    const newer = unit === 'month'
      ? last.name < today.slice(0, 7)
      : unit === 'week'
        ? last.from < weekStart(today)
        : last.to < today;
    const selectedTokens = tokensOf(selectedBar.bucket);
    return {
      bars,
      series: paletteMeta,
      selected: {
        key: selectedBar.key,
        name: selectedBar.name,
        label: formatBarLabel(selectedBar, unit),
        from: selectedBar.from,
        to: selectedBar.to,
        tokens: selectedTokens,
        requests: selectedBar.bucket.requests,
        parts: selectedBar.bucket,
      },
      max: Math.max(...bars.map(bar => bar.tokens)),
      tokens: selectedTokens,
      requests: selectedBar.bucket.requests,
      parts: selectedBar.bucket,
      pageTokens: tokensOf(pageParts),
      pageRequests: pageParts.requests,
      isLatestSelected: !newer && selectedBar === last,
      models: selectedModels,
      range,
      startDate: first.from,
      endDate: last.to,
      anchor: newer ? clampAnchor(last.to, today) : today,
      older: days.length > 0 && first.from > days[0].date,
      newer,
    };
  }
  function modelsHtml(data, { today = localDay(), period = 'day', shift = 0, anchor = null, selected = null, calendarOpen = false, language = 'en', showUnread = true, dailyWeeklyHistory = null } = {}) {
    const unit = SPANS[period] ? period : 'day';
    const t = dictionaries[language] || dictionaries.en;
    const head = `<div class="usage-head"><span class="usage-title"${tipAttr({ prose: t.usageScopeTip })}>${escapeHtml(t.usageByModel)}</span><span class="usage-seg" role="group">`
      + [['day', t.usageDay], ['week', t.usageWeek], ['month', t.usageMonth]].map(([value, label]) => `<button type="button" data-usage-period="${value}" aria-pressed="${value === unit}">${escapeHtml(label)}</button>`).join('')
      + '</span></div>';
    const note = text => `<div class="usage-note">${escapeHtml(text)}</div>`;
    if (!data) return head + note(t.usageLoading);
    const unread = showUnread && data.unread > 0 ? note(t.usageUnread.replace('{n}', exact(data.unread))) : '';
    if (!(data.days || []).length) return head + note(t.usageEmpty) + unread;
    const view = modelView(data, { today, period: unit, shift, anchor, selected });
    const familyNameOf = entry => entry.family || t.usageUnknownModel;
    const tierBadgeOf = entry => entry.tier || (entry.showDefaultTier ? t.usageDefaultTier : '');
    const fullNameOf = entry => {
      if (entry.name === null) return t.usageOtherModels;
      const fam = familyNameOf(entry);
      const tier = tierBadgeOf(entry);
      return tier ? `${fam} (${tier})` : fam;
    };
    const step = (delta, label, enabled) => `<button type="button" data-usage-shift="${delta}" aria-label="${escapeHtml(label)}"${enabled ? '' : ' disabled'}>${delta < 0 ? '‹' : '›'}</button>`;
    const weekTotals = new Map();
    if (unit === 'day') {
      for (const day of data.days || []) {
        if (!day?.date || day.date > today) continue;
        const wk = weekStart(day.date);
        weekTotals.set(wk, (weekTotals.get(wk) || 0) + tokensOf(day));
      }
    }
    const formatPoolLabel = raw => {
      const s = String(raw || '').trim();
      const lower = s.toLowerCase();
      if (lower.includes('gemini')) return 'Gemini';
      if (lower.startsWith('claude')) return 'Claude';
      return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Pool';
    };
    const buildBurnRows = date => {
      if (unit !== 'day' || !dailyWeeklyHistory || typeof dailyWeeklyHistory !== 'object') return [];
      const rec = dailyWeeklyHistory[date];
      if (!rec || typeof rec !== 'object') return [];
      const entries = Object.entries(rec).filter(([, pct]) => Number.isFinite(Number(pct)));
      const filtered = entries.filter(([pool, pct]) => Number(pct) > 0 || pool.toLowerCase().includes('gemini'));
      const list = filtered.length > 0 ? filtered : entries;
      return list.map(([pool, pct]) => ({
        label: t.usageDailyWeeklyBurn.replace('{pool}', formatPoolLabel(pool)),
        value: `${Math.round(Number(pct))}%`,
      }));
    };
    // Week labels are wider than a bar, so every other one is left out.
    const stride = unit === 'week' ? 2 : 1;
    const bar = (item, index) => {
      const weight = view.max > 0 ? Math.round(item.tokens / view.max * 1000) : 0;
      const burnRows = buildBurnRows(item.from);
      let barTip;
      if (item.tokens) {
        const wkTotal = unit === 'day' ? (weekTotals.get(weekStart(item.from)) || 0) : 0;
        const wkShare = wkTotal > 0 ? ` · ${t.usageWeekShare.replace('{pct}', String(Math.round((item.tokens / wkTotal) * 100)))}` : '';
        const modelRows = item.models.map(entry => ({
          label: fullNameOf(entry),
          value: formatTokens(entry.tokens, language),
          color: entry.color,
        }));
        const groups = [modelRows];
        if (burnRows.length > 0) groups.push(burnRows);
        barTip = {
          title: item.name,
          meta: requestsText(item.requests, t),
          total: `${formatTokens(item.tokens, language)} tokens${wkShare}`,
          groups,
        };
      } else if (burnRows.length > 0) {
        barTip = {
          title: item.name,
          groups: [burnRows],
        };
      } else {
        barTip = { prose: item.name };
      }
      return `<button type="button" class="usage-bar" data-usage-bar="${escapeHtml(item.key)}" aria-pressed="${item.selected ? 'true' : 'false'}"${item.selected ? ' data-selected="true"' : ''}${tipAttr(barTip)}><span style="flex:${1000 - weight} 0 0"></span>`
        + (item.tokens ? `<span class="usage-bar-stack" style="flex:${weight} 0 0">${item.parts.map((tokens, slot) => (tokens ? `<i style="flex:${Math.max(1, Math.round(tokens / item.tokens * 1000))} 0 0;background:${view.series[slot].color}"></i>` : '')).join('')}</span>` : '')
        + ((view.bars.length - 1 - index) % stride === 0 ? `<span class="usage-bar-x">${escapeHtml(item.label)}</span>` : '')
        + '</button>';
    };
    const rowTip = entry => ({
      title: fullNameOf(entry),
      meta: requestsText(entry.requests, t),
      groups: [breakdownRows(entry, t, language)],
    });
    const row = entry => {
      const tierText = tierBadgeOf(entry);
      const share = view.tokens > 0 ? Math.round(entry.tokens / view.tokens * 100) : 0;
      return `<div class="usage-model"${tipAttr(rowTip(entry))}>`
        + `<span class="usage-dot" style="background:${entry.color}"></span>`
        + `<span class="usage-model-name"><span class="usage-model-family">${escapeHtml(familyNameOf(entry))}</span>${tierText ? `<span class="usage-model-tier">${escapeHtml(tierText)}</span>` : ''}</span>`
        + `<span class="usage-model-share">${share}%</span><span class="usage-model-tokens">${formatTokens(entry.tokens, language)}</span></div>`;
    };
    const totalTip = view.tokens > 0
      ? { title: `${view.selected.label} · ${formatTokens(view.tokens, language)} tokens`, meta: requestsText(view.requests, t), groups: [breakdownRows(view.parts, t, language)] }
      : { title: view.selected.label, prose: '0 tokens' };
    const rangeControl = unit === 'month'
      ? `<span class="usage-range" title="${escapeHtml(view.range)}">${escapeHtml(view.range)}</span>`
      : `<button type="button" class="usage-range" data-usage-calendar-toggle aria-haspopup="dialog" aria-expanded="${calendarOpen ? 'true' : 'false'}" title="${escapeHtml(`${t.usagePickDate} · ${view.range}`)}"><span class="usage-range-text">${escapeHtml(view.range)}</span><span class="usage-range-caret" aria-hidden="true">▾</span></button>`;
    const latestBtn = view.isLatestSelected
      ? ''
      : `<button type="button" class="usage-nav-latest" data-usage-latest>${escapeHtml(t.usageJumpLatest)}</button>`;
    const emptyText = unit === 'day' ? (t.usageNoneInDay || t.usageNoneInRange)
      : unit === 'week' ? (t.usageNoneInWeek || t.usageNoneInRange)
        : (t.usageNoneInMonth || t.usageNoneInRange);
    return head
      + `<div class="usage-nav">${step(-1, t.usageOlder, view.older)}${rangeControl}${step(1, t.usageNewer, view.newer)}${latestBtn}</div>`
      + `<div class="usage-bars" data-has-selection="true" role="group" aria-label="${escapeHtml(t.usageByModel)}">${view.bars.map(bar).join('')}</div>`
      + `<div class="usage-selected-head"><span class="usage-selected-label">${escapeHtml(view.selected.label)}</span><span class="usage-nav-total"${tipAttr(totalTip)}>${formatTokens(view.tokens, language)} · ${escapeHtml(requestsText(view.requests, t))}</span></div>`
      + (view.models.length ? `<div class="usage-models">${view.models.map(row).join('')}</div>` : note(emptyText))
      + unread;
  }
  function calendarHtml(data, { today = localDay(), period = 'day', anchor = null, cursor = null, language = 'en' } = {}) {
    const unit = SPANS[period] ? period : 'day';
    if (unit === 'month') return '';
    const t = dictionaries[language] || dictionaries.en;
    const effective = clampAnchor(anchor, today);
    const bars = usagePeriods(today, unit, 0, effective);
    const [first, last] = [bars[0], bars.at(-1)];
    const isLatest = unit === 'week' ? last.from >= weekStart(today) : last.to >= today;
    const activeDays = new Set();
    const activeMonths = new Set();
    let earliestDay = '';
    for (const day of data?.days || []) {
      if (!day?.date || day.date > today) continue;
      if (!earliestDay || day.date < earliestDay) earliestDay = day.date;
      if (tokensOf(day) <= 0) continue;
      activeDays.add(day.date);
      activeMonths.add(day.date.slice(0, 7));
    }
    const footer = `<div class="usage-cal-foot"><span class="usage-cal-legend"><i class="usage-cal-dot" aria-hidden="true"></i>${escapeHtml(t.usageHasData)}</span>`
      + `<button type="button" class="usage-cal-today" data-usage-cal-today${isLatest ? ' disabled' : ''}>${escapeHtml(t.usageJumpLatest)}</button></div>`;
    if (unit === 'week') {
      const maxYear = Number(today.slice(0, 4));
      const minYear = Math.min(maxYear, Number((earliestDay || MIN_DAY).slice(0, 4)));
      const rawYear = Number(String(cursor || effective.slice(0, 4)).slice(0, 4));
      const year = Math.max(minYear, Math.min(maxYear, Number.isFinite(rawYear) ? rawYear : maxYear));
      const monthFmt = new Intl.DateTimeFormat(language, { month: 'short', timeZone: 'UTC' });
      const head = `<div class="usage-cal-head">`
        + `<button type="button" class="usage-cal-nav" data-usage-cal-nav="-1" aria-label="${escapeHtml(t.usagePrevYear)}"${year <= minYear ? ' disabled' : ''}>‹</button>`
        + `<span class="usage-cal-title">${year}</span>`
        + `<button type="button" class="usage-cal-nav" data-usage-cal-nav="1" aria-label="${escapeHtml(t.usageNextYear)}"${year >= maxYear ? ' disabled' : ''}>›</button>`
        + `</div>`;
      const rangeStartYm = first.from.slice(0, 7);
      const rangeEndYm = last.to.slice(0, 7);
      const selectedYm = effective.slice(0, 7);
      const cells = Array.from({ length: 12 }, (_, index) => {
        const ym = `${year}-${pad(index + 1)}`;
        const future = ym > today.slice(0, 7);
        const inRange = ym >= rangeStartYm && ym <= rangeEndYm;
        const selected = ym === selectedYm;
        const isCurrent = ym === today.slice(0, 7);
        const hasData = activeMonths.has(ym);
        const pick = isCurrent ? today : monthEnd(ym);
        const label = monthFmt.format(toDate(ym + '-01'));
        return `<button type="button" class="usage-cal-cell usage-cal-month" data-usage-cal-pick="${pick}"`
          + `${inRange ? ' data-in-range' : ''}${selected ? ' data-selected' : ''}${isCurrent ? ' data-today' : ''}${hasData ? ' data-has-data' : ''}${future ? ' disabled' : ''}>`
          + `<span>${escapeHtml(label)}</span>${hasData ? '<i class="usage-cal-dot" aria-hidden="true"></i>' : ''}</button>`;
      }).join('');
      return head + `<div class="usage-cal-months">${cells}</div>` + footer;
    }
    const maxYm = today.slice(0, 7);
    const minYm = earliestDay ? (earliestDay.slice(0, 7) < maxYm ? earliestDay.slice(0, 7) : maxYm) : MIN_DAY.slice(0, 7);
    let ym = MONTH_RE.test(String(cursor || '')) ? String(cursor) : effective.slice(0, 7);
    if (ym > maxYm) ym = maxYm;
    if (ym < minYm) ym = minYm;
    const titleFmt = new Intl.DateTimeFormat(language, { year: 'numeric', month: 'short', timeZone: 'UTC' });
    const head = `<div class="usage-cal-head">`
      + `<button type="button" class="usage-cal-nav" data-usage-cal-nav="-1" aria-label="${escapeHtml(t.usagePrevMonth)}"${ym <= minYm ? ' disabled' : ''}>‹</button>`
      + `<span class="usage-cal-title">${escapeHtml(titleFmt.format(toDate(ym + '-01')))}</span>`
      + `<button type="button" class="usage-cal-nav" data-usage-cal-nav="1" aria-label="${escapeHtml(t.usageNextMonth)}"${ym >= maxYm ? ' disabled' : ''}>›</button>`
      + `</div>`;
    const weekdays = `<div class="usage-cal-weekdays">${t.usageWeekdays.map(label => `<span>${escapeHtml(label)}</span>`).join('')}</div>`;
    const gridStart = weekStart(ym + '-01');
    const lastOfMonth = monthEnd(ym);
    const totalDays = Math.round((toDate(lastOfMonth) - toDate(gridStart)) / 86_400_000) + 1;
    const cellCount = Math.ceil(totalDays / 7) * 7;
    const cells = Array.from({ length: cellCount }, (_, index) => {
      const date = addDays(gridStart, index);
      const outside = date.slice(0, 7) !== ym;
      const future = date > today;
      const inRange = date >= first.from && date <= last.to;
      const selected = date === effective;
      const isToday = date === today;
      const hasData = activeDays.has(date);
      return `<button type="button" class="usage-cal-cell" data-usage-cal-pick="${date}"`
        + `${outside ? ' data-outside' : ''}${inRange ? ' data-in-range' : ''}${selected ? ' data-selected' : ''}${isToday ? ' data-today' : ''}${hasData ? ' data-has-data' : ''}${future ? ' disabled' : ''}>`
        + `<span>${Number(date.slice(8))}</span>${hasData ? '<i class="usage-cal-dot" aria-hidden="true"></i>' : ''}</button>`;
    }).join('');
    return head + weekdays + `<div class="usage-cal-days">${cells}</div>` + footer;
  }
  const SAFE_COLOR_RE = /^(?:#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\))$/i;
  function parseTooltipSpec(input) {
    if (!input) return null;
    if (typeof input === 'object') return input;
    const raw = String(input).trim();
    if (!raw) return null;
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return { prose: raw };
  }
  function tooltipHtml(input) {
    const spec = parseTooltipSpec(input);
    if (!spec) return '';
    const chunks = [];
    const renderRows = rows => `<div class="usage-tip-rows">${rows.map(row => {
      const color = row?.color && SAFE_COLOR_RE.test(String(row.color).trim()) ? String(row.color).trim() : '';
      return `<div class="usage-tip-row"><span class="usage-tip-k">${color ? `<i class="usage-tip-dot" style="background:${color}"></i>` : ''}${escapeHtml(row?.label ?? '')}</span><span class="usage-tip-v">${escapeHtml(row?.value ?? '')}</span></div>`;
    }).join('')}</div>`;
    const groups = Array.isArray(spec.groups) ? spec.groups.filter(g => Array.isArray(g) && g.length) : [];
    const notes = Array.isArray(spec.notes) ? spec.notes.filter(Boolean) : [];
    if (spec.prose && !spec.title && !spec.meta && !spec.total && !groups.length && !notes.length) {
      return `<div class="usage-tip-prose">${escapeHtml(spec.prose)}</div>`;
    }
    if (spec.title || spec.meta) {
      chunks.push(`<div class="usage-tip-head">${spec.title ? `<span class="usage-tip-title">${escapeHtml(spec.title)}</span>` : ''}${spec.meta ? `<span class="usage-tip-meta">${escapeHtml(spec.meta)}</span>` : ''}</div>`);
    }
    if (spec.total) chunks.push(`<div class="usage-tip-total">${escapeHtml(spec.total)}</div>`);
    if (spec.prose) chunks.push(`<div class="usage-tip-prose">${escapeHtml(spec.prose)}</div>`);
    for (const group of groups) chunks.push(renderRows(group));
    for (const note of notes) chunks.push(`<div class="usage-tip-foot">${escapeHtml(note)}</div>`);
    return chunks.join('');
  }
  return { dictionaries, localDay, addMonths, stepAnchor, usageTotals, activityView, activityHtml, splitModelName, modelView, modelsHtml, calendarHtml, tooltipHtml };
}
