const minute = 60_000;
const endpoint = 'https://gemini-resets.com/api/v1/status?ref=gh-agy-capsule';

function post(url) {
  return typeof url === 'string' && /^https:\/\/x\.com\/\w+\/status\/\d+$/.test(url) ? url : '';
}

function normalizeIntervalMin(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 1440 ? n : 15;
}

export function resetSnapshot(data) {
  const last = data.latest_reset, plan = data.scheduled_reset, watch = data.active_watch;
  const at = Date.parse(last?.announced_at) || 0;
  const scheduled = Date.parse(plan?.scheduled_for) || 0;
  const observed = Date.parse(watch?.observed_at) || 0;
  return {
    at, url: post(last?.source?.url), all: last?.scope === 'all' && last?.reset_type === 'full',
    scheduled: scheduled > at ? scheduled : 0,
    waiting: plan?.status === 'awaiting_confirmation', planUrl: post(plan?.tweet_url),
    observed, until: observed > at ? Date.parse(watch?.expires_at) || 0 : 0,
    hint: String(watch?.text || '').replace(/^(@\w+\s+)+/, '').trim().slice(0, 48),
    hintUrl: post(watch?.tweet_url),
  };
}

// 共享缓存：支持按用户配置的分钟数自动刷新，intervalMin === 0 时仅手动刷新。
export function createResetFeed(get = fetch, clock = Date.now, { getIntervalMin = () => 15 } = {}) {
  let snapshot;
  let updated = 0;
  let retry = 0;
  let lastForceAt = 0;
  let busy = false;

  const readIntervalMin = () => {
    try { return normalizeIntervalMin(getIntervalMin()); } catch { return 15; }
  };

  return {
    read() {
      if (!snapshot || updated <= 0) return undefined;
      const intervalMin = readIntervalMin();
      if (intervalMin === 0) return snapshot;
      const ttlMs = Math.max(60, intervalMin * 2) * minute;
      return clock() - updated < ttlMs ? snapshot : undefined;
    },
    async refresh({ force = false } = {}) {
      const now = clock();
      const intervalMin = readIntervalMin();
      if (!force && intervalMin === 0) return false;
      if (busy) return false;
      if (force) {
        if (lastForceAt > 0 && now - lastForceAt < 1000) return false;
        lastForceAt = now;
      } else {
        if (now < retry || (snapshot && now - updated < intervalMin * minute)) return false;
      }
      busy = true;
      try {
        const res = await get(endpoint, { signal: AbortSignal.timeout(8000), redirect: 'error' });
        if (!res.ok) throw Error('reset feed unavailable');
        const { data } = await res.json();
        if (!data || !('latest_reset' in data)) throw Error('invalid reset feed');
        snapshot = resetSnapshot(data);
        updated = clock();
        retry = 0;
        return true;
      } catch {
        retry = clock() + 5 * minute;
        return false;
      } finally {
        busy = false;
      }
    },
  };
}

// 会被序列化注入到渲染器页面中，保持显式依赖。
export function resetHeader(s, language, escape, now = Date.now(), showSource = true) {
  if (!s) return '';
  const en = language === 'en', tw = language === 'zh-TW';
  const tr = (cn, traditional, english) => en ? english : tw ? traditional : cn;
  const link = (url, label, title = '') => url
    ? '<a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer" title="' + escape(title) + '">' + escape(label) + '</a>'
    : '<span title="' + escape(title) + '">' + escape(label) + '</span>';
  const locale = en ? 'en-US' : tw ? 'zh-TW' : 'zh-CN';
  const hintActive = !s.scheduled && s.until > now;
  const timestamp = hintActive ? s.observed : s.at;
  const stamp = new Date(timestamp).toLocaleString(locale);
  const mins = Math.max(1, Math.floor((now - timestamp) / 60000));
  const amount = mins >= 1440 ? Math.floor(mins / 1440) : mins >= 60 ? Math.floor(mins / 60) : mins;
  const unit = mins >= 1440 ? tr('天', '天', 'd') : mins >= 60 ? tr('小时', '小時', 'h') : tr('分钟', '分鐘', 'm');
  const age = en ? amount + unit + ' ago' : amount + ' ' + unit + '前';
  let text;
  if (s.scheduled) {
    const date = new Date(s.scheduled), tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const day = date.toDateString() === new Date(now).toDateString() ? tr('今天', '今天', 'today ')
      : date.toDateString() === tomorrow.toDateString() ? tr('明天', '明天', 'tomorrow ')
      : date.toLocaleDateString(locale, { month: 'short', day: 'numeric' }) + (en ? ' ' : '');
    const time = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const label = s.waiting || s.scheduled <= now ? tr('预告时间已到，暂无后续', '預告時間已到，暫無後續', 'Scheduled time reached · No update yet')
      : en ? 'Reset expected ' + day + time : tr('预计', '預計', '') + day + ' ' + time + tr(' 重置', ' 重設', '');
    text = link(s.planUrl, label, date.toLocaleString(locale));
  } else if (hintActive) {
    text = link(s.hintUrl, tr('社区推测', '社群推測', 'Community speculation') + ' · ' + age,
      s.hint ? '“' + s.hint + '” · ' + stamp : stamp);
  } else if (!s.at) return '';
  else if (mins < 1440) {
    const label = s.all ? tr('全员重置', '全員重設', 'Reset for everyone') : tr('已宣布重置', '已宣布重設', 'Reset announced');
    text = link(s.url, label, stamp);
  } else {
    text = link(s.url, en ? 'Reset ' + age : age + tr('重置', '重設', ''), stamp);
  }
  const source = showSource ? '<br><a class="dk-reset-source" href="https://gemini-resets.com/' +
    (en ? '' : locale) + '?ref=gh-agy-capsule" target="_blank" rel="noopener noreferrer">Gemini Resets ↗</a>' : '';
  return '<div class="dk-reset-news">' + text + source + '</div>';
}
