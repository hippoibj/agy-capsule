import { realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSidebarHtml, PANEL_VERSION } from './sidebar_ui.mjs';
import { createSettingsStore } from './settings.mjs';
import { createPresentation } from './ui.mjs';
import { startDeckInjector } from './deck_injector.mjs';
import { createQuotaScheduler, classifyQuotaFailure } from './quota_scheduler.mjs';
import { createDailyWeeklyTracker } from './daily_weekly_usage.mjs';
import { createResetFeed } from './gemini_resets.mjs';
import { createCdpNoticeManager } from './cdp_notice.mjs';
import { installAsyncHostRoutes, installEpipeGuard } from './host_bridge.mjs';
import { loopbackFetch } from './loopback_fetch.mjs';
import { startLsWatchdog } from './ls_watchdog.mjs';
import { startSelfReloadWatcher } from './reload.mjs';

const settingsStore = createSettingsStore();
const presentation = createPresentation();
const dailyWeeklyTracker = createDailyWeeklyTracker();

export function getNotifyText(shortcutState, prefs) {
  const t = presentation.dictionaries[prefs?.settingsLanguage] || presentation.dictionaries['zh-CN'];
  if (shortcutState === 'S5') return { title: t.healthSidebarTitle, body: t.healthS5 };
  return { title: t.cdpNotifyTitle, body: shortcutState === 'missing' ? t.cdpNotifyBodyMissing : t.cdpNotifyBodyOk };
}

const cdpNotice = createCdpNoticeManager({
  getPrefs: () => settingsStore.read(),
  getNotifyText,
});

function resolveProductRoots(dataDir) {
  if (dataDir) {
    const root = resolve(dataDir);
    for (let dir = root; dir !== dirname(dir); dir = dirname(dir)) {
      if (basename(dir) === 'sidecar_data') return [dirname(dir)];
    }
    return [root];
  }
  return [join(homedir(), '.gemini', 'antigravity')];
}

const productRoots = resolveProductRoots(process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR);

const NO_QUOTA = { quotaGroups: [], dailyWeeklyBurn: {}, cloudPaygo: false, hideQuota: false, quotaPaused: false, quotaStale: false, quotaStaleAt: null, quotaUpdatedAt: null, geminiResets: null };
let cachedQuota = null;
let cachedQuotaSig = '';
let lastQuotaSuccessAt = 0;
let quotaManaged = false;
let deckPageActive = false;
let deckInjector = null;

const resetFeed = createResetFeed(fetch, Date.now, {
  getIntervalMin: () => settingsStore.read().geminiResetsIntervalMin,
});

function resetFeedEnabled(prefs = settingsStore.read()) {
  return prefs.showGeminiResets === true;
}

let sidebarLastSeenAt = 0;
let sidebarIdleTimer = null;
const SIDEBAR_ACTIVE_TTL_MS = 8000;

function isSidebarActive() {
  return sidebarLastSeenAt > 0 && Date.now() - sidebarLastSeenAt < SIDEBAR_ACTIVE_TTL_MS;
}

function touchSidebarActivity() {
  sidebarLastSeenAt = Date.now();
  if (sidebarIdleTimer) clearTimeout(sidebarIdleTimer);
  sidebarIdleTimer = setTimeout(() => {
    sidebarIdleTimer = null;
    syncQuotaActivity();
  }, SIDEBAR_ACTIVE_TTL_MS + 100);
  sidebarIdleTimer.unref?.();
}

async function loadQuotaOnce() {
  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!lsAddr || !csrf) return { ok: false, kind: 'transient' };
  const request = method => loopbackFetch(`http://${lsAddr}/exa.language_server_pb.LanguageServerService/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-codeium-csrf-token': csrf },
    body: '{}',
    signal: AbortSignal.timeout(3000),
  });
  try {
    const res = await request('RetrieveUserQuotaSummary');
    if (!res.ok) {
      let body = null;
      try { body = await res.json(); } catch {}
      return { ok: false, kind: classifyQuotaFailure({ status: res.status, body }), status: res.status, body };
    }
    const data = await res.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, kind: 'transient' };
    }
    const groups = data?.response?.groups ?? data?.groups;
    const quotaGroups = Array.isArray(groups) ? groups : [];
    let cloudPaygo = false;
    if (quotaGroups.length === 0) {
      cloudPaygo = cachedQuota?.cloudPaygo ?? false;
      try {
        const status = await request('GetUserStatus');
        if (status.ok) {
          const statusJson = await status.json();
          cloudPaygo = statusJson?.userStatus?.userTier?.id === 'agy-business-paygo-tier';
        }
      } catch {}
    }
    const dailyWeeklyBurn = dailyWeeklyTracker.observe(quotaGroups);
    const nextQuota = { quotaGroups, dailyWeeklyBurn, cloudPaygo, hideQuota: quotaGroups.length === 0 };
    const nextSig = JSON.stringify(nextQuota);
    const changed = cachedQuota === null || nextSig !== cachedQuotaSig;
    cachedQuota = nextQuota;
    cachedQuotaSig = nextSig;
    lastQuotaSuccessAt = Date.now();
    if (changed) void deckInjector?.tick?.();
    return { ok: true, quota: cachedQuota };
  } catch (error) {
    return { ok: false, kind: classifyQuotaFailure({ error }), error };
  }
}

const initialPrefs = settingsStore.read();
const quotaScheduler = createQuotaScheduler({
  fetcher: loadQuotaOnce,
  initialEnabled: false,
  initialActive: false,
  foregroundIntervalMs: initialPrefs.quotaRefreshForegroundSec * 1000,
  backgroundIntervalMs: initialPrefs.quotaRefreshBackgroundSec * 1000,
  onUpdate: () => { void deckInjector?.tick?.(); },
});

function syncQuotaActivity(prefs = settingsStore.read()) {
  if (!quotaManaged) return;
  const enabled = prefs.showQuotaCapsule !== false || prefs.showQuotaSidebar !== false;
  const foreground = (deckPageActive && prefs.showQuotaCapsule !== false)
    || (isSidebarActive() && prefs.showQuotaSidebar !== false);
  quotaScheduler.updateIntervals({
    foregroundIntervalMs: prefs.quotaRefreshForegroundSec * 1000,
    backgroundIntervalMs: prefs.quotaRefreshBackgroundSec * 1000,
  });
  quotaScheduler.setMode({ enabled, foreground });
}

function buildQuotaPayload(prefs = settingsStore.read(), surface = 'deck') {
  const showQuota = surface === 'sidebar'
    ? prefs.showQuotaSidebar !== false
    : prefs.showQuotaCapsule !== false;
  if (!showQuota) return { prefs, ...NO_QUOTA };
  const state = quotaScheduler.getState();
  const staleThresholdMs = Math.max(
    10 * 60_000,
    Math.max(prefs.quotaRefreshForegroundSec || 30, prefs.quotaRefreshBackgroundSec || 60) * 2_000,
  );
  const stale = state.paused || state.consecutiveErrors > 0 || (lastQuotaSuccessAt > 0 && Date.now() - lastQuotaSuccessAt >= staleThresholdMs);
  const geminiResets = resetFeedEnabled(prefs) ? (resetFeed.read() ?? null) : null;
  const dailyWeeklyBurn = dailyWeeklyTracker.snapshot();
  if (!cachedQuota) {
    return {
      prefs,
      quotaGroups: [],
      dailyWeeklyBurn,
      cloudPaygo: false,
      hideQuota: false,
      quotaPaused: state.paused,
      quotaStale: Boolean(stale),
      quotaStaleAt: stale && lastQuotaSuccessAt > 0 ? lastQuotaSuccessAt : null,
      quotaUpdatedAt: lastQuotaSuccessAt > 0 ? lastQuotaSuccessAt : null,
      geminiResets,
    };
  }
  return {
    prefs,
    quotaGroups: cachedQuota.quotaGroups,
    dailyWeeklyBurn,
    cloudPaygo: cachedQuota.cloudPaygo,
    hideQuota: cachedQuota.hideQuota,
    quotaPaused: state.paused,
    quotaStale: Boolean(stale),
    quotaStaleAt: stale && lastQuotaSuccessAt > 0 ? lastQuotaSuccessAt : null,
    quotaUpdatedAt: lastQuotaSuccessAt > 0 ? lastQuotaSuccessAt : null,
    geminiResets,
  };
}

function triggerManualRefresh() {
  quotaScheduler.requestManualRefresh();
  const prefs = settingsStore.read();
  if (resetFeedEnabled(prefs)) {
    void resetFeed.refresh({ force: true }).then(updated => {
      if (updated) void deckInjector?.tick?.();
    });
  }
}

const UI_HTML = createSidebarHtml();

export { UI_HTML, buildQuotaPayload, triggerManualRefresh };

const isMain = (() => {
  try {
    return Boolean(process.argv[1]) && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) installEpipeGuard();

export async function startPanel(loadSdk = () => import('sidecar_sdk'), env = process.env, notices = cdpNotice) {
  if (!env.ANTIGRAVITY_SIDECAR_UI_TOKEN?.trim()) {
    console.error('[agy-capsule] sidebar disabled: host did not supply a UI token');
    await notices.notifyPanelUnavailable();
    return;
  }
  const { SidecarApp } = await loadSdk();
  const app = new SidecarApp();
  app.page('/', () => UI_HTML);
  app.page('/ui.html', () => UI_HTML);
  app.api('/api/context', () => ({
    status: 405,
    headers: { Allow: 'POST' },
    contentType: 'application/json',
    body: JSON.stringify({ uiVersion: PANEL_VERSION }),
  }), 'GET');
  app.api('/api/context', () => {
    touchSidebarActivity();
    syncQuotaActivity();
    const prefs = settingsStore.read();
    if (resetFeedEnabled(prefs)) {
      void resetFeed.refresh().then(updated => { if (updated) void deckInjector?.tick?.(); });
    }
    const deckCdp = deckInjector?.status?.() ?? 'unknown';
    return {
      uiVersion: PANEL_VERSION,
      ...buildQuotaPayload(prefs, 'sidebar'),
      deckCdp,
      deckCdpInfo: cdpNotice.info(deckCdp),
    };
  }, 'POST');
  app.api('/api/quota/refresh', () => {
    triggerManualRefresh();
    return { ok: true };
  }, 'POST');
  app.api('/api/settings', (data) => {
    const prev = settingsStore.read();
    const prefs = settingsStore.update(data);
    syncQuotaActivity(prefs);
    if (resetFeedEnabled(prefs) && (!prev.showGeminiResets || prev.geminiResetsIntervalMin !== prefs.geminiResetsIntervalMin)) {
      void resetFeed.refresh().then(updated => { if (updated) void deckInjector?.tick?.(); });
    }
    void deckInjector?.tick?.();
    return prefs;
  }, 'POST');
  app.api('/api/fix-cdp-shortcut', () => cdpNotice.fixShortcuts(), 'POST');
  const ready = app.run();
  installAsyncHostRoutes(app);
  await ready;
  return app;
}

if (isMain && (process.env.ANTIGRAVITY_LS_ADDRESS || process.env.ANTIGRAVITY_SIDECAR_WEB_PORT)) {
  quotaManaged = true;
  syncQuotaActivity();
  const injector = deckInjector = startDeckInjector(() => buildQuotaPayload(settingsStore.read(), 'deck'), {
    productRoots,
    onStatus: state => cdpNotice.observe(state),
    onActivityState: active => { deckPageActive = active === true; syncQuotaActivity(); },
    onResetActivity: () => {
      if (resetFeedEnabled()) {
        void resetFeed.refresh().then(updated => { if (updated) void deckInjector?.tick?.(); });
      }
    },
    onManualQuotaRefresh: triggerManualRefresh,
  });
  void injector.tick();

  let stopping = false;
  const shutdown = async (reason) => {
    if (stopping) return;
    stopping = true;
    stopLsWatchdog();
    stopWatching();
    if (sidebarIdleTimer) { clearTimeout(sidebarIdleTimer); sidebarIdleTimer = null; }
    quotaScheduler.dispose();
    console.log('[agy-capsule] restarting/stopping:', reason);
    try { await injector.stop(); }
    finally { process.exit(0); }
  };
  const stopWatching = startSelfReloadWatcher(dirname(fileURLToPath(import.meta.url)), () => void shutdown('plugin files changed'));
  const stopLsWatchdog = startLsWatchdog(process.env.ANTIGRAVITY_LS_ADDRESS, shutdown);
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void shutdown(signal));
  if (process.env.ANTIGRAVITY_SIDECAR_WEB_PORT) await startPanel();
}
