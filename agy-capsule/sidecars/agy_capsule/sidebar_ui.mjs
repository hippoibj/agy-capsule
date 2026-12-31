import { DEFAULT_SETTINGS } from './settings.mjs';
import { getPresentationScript } from './ui.mjs';
import { resetHeader } from './gemini_resets.mjs';

export const PANEL_VERSION = 221;

export function createSidebarHtml() {
  const presentationBootstrap = getPresentationScript();
  const resetHeaderFn = resetHeader.toString();

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>agy-capsule</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: var(--background, #141519);
    --panel: var(--card, #1c1d23);
    --fg: var(--foreground, #eceef2);
    --muted: var(--muted-foreground, #8e929c);
    --line: var(--border, rgba(142, 142, 147, 0.22));
    --accent: #60a5fa;
  }
  @media (prefers-color-scheme: light) {
    :root {
      --bg: var(--background, #f6f7f9);
      --panel: var(--card, #ffffff);
      --fg: var(--foreground, #18181b);
      --muted: var(--muted-foreground, #6b7280);
      --line: var(--border, rgba(15, 23, 42, 0.12));
    }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 10px 12px 18px;
    background: var(--bg);
    color: var(--fg);
    font-family: var(--agy-font-family, system-ui, -apple-system, sans-serif);
    font-size: 12.5px;
    line-height: 1.45;
  }
  [hidden] { display: none !important; }
  .tabs {
    display: flex;
    gap: 6px;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--line);
    margin-bottom: 10px;
  }
  .tab {
    flex: 1;
    height: 30px;
    border-radius: 7px;
    border: 1px solid var(--line);
    background: transparent;
    color: var(--muted);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }
  .tab.active {
    background: var(--panel);
    color: var(--fg);
    border-color: rgba(96, 165, 250, 0.45);
  }
  .cdp-card {
    padding: 10px;
    margin-bottom: 10px;
    border-radius: 9px;
    border: 1px solid rgba(245, 158, 11, 0.4);
    background: rgba(245, 158, 11, 0.10);
    font-size: 12px;
  }
  .cdp-title { font-weight: 600; margin-bottom: 4px; }
  .cdp-desc { color: var(--muted); margin-bottom: 8px; }
  .cdp-actions { display: flex; gap: 6px; flex-wrap: wrap; }
  .btn {
    height: 27px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: var(--panel);
    color: var(--fg);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .btn:hover { border-color: var(--accent); }
  .btn-primary {
    background: rgba(96, 165, 250, 0.16);
    border-color: rgba(96, 165, 250, 0.45);
  }
  .toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
  }
  .stale-note { font-size: 11.5px; color: var(--muted); }
  .icon-btn {
    width: 28px;
    height: 28px;
    padding: 0;
    justify-content: center;
  }
  .icon-btn svg { width: 14px; height: 14px; }
  .spinning svg { animation: spin 700ms linear infinite; }
  @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .dk-reset-news {
    margin-bottom: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    background: rgba(96, 165, 250, 0.10);
    border: 1px solid rgba(96, 165, 250, 0.24);
    font-size: 12px;
  }
  .dk-reset-news a { color: #60a5fa; text-decoration: none; }
  .dk-reset-news a:hover { text-decoration: underline; }
  .dk-reset-source { font-size: 11px; opacity: 0.8; }
  .pool-list { display: flex; flex-direction: column; gap: 8px; }
  .pool-card {
    padding: 10px 12px;
    border-radius: 9px;
    border: 1px solid var(--agy-panel-border, var(--line));
    background: var(--agy-panel-bg, var(--panel));
    -webkit-backdrop-filter: var(--agy-panel-blur, none);
    backdrop-filter: var(--agy-panel-blur, none);
  }
  .pool-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 600;
    margin-bottom: 8px;
  }
  .pool-row {
    display: grid;
    grid-template-columns: 52px 1fr auto;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
    font-size: 12px;
  }
  .pool-label { color: var(--muted); }
  .pool-mid { display: flex; align-items: center; gap: 8px; }
  .pool-pct { min-width: 34px; font-variant-numeric: tabular-nums; font-weight: 600; color: var(--agy-q-normal, #18181b); }
  .pool-pct[data-tone="normal"] { color: var(--agy-q-normal, #18181b); }
  .pool-pct[data-tone="warning"] { color: var(--agy-q-warning, #eab308); }
  .pool-pct[data-tone="critical"] { color: var(--agy-q-critical, #e51919); }
  .pool-daily {
    font-size: 11px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    color: var(--muted);
    padding: 1px 7px;
    border-radius: 999px;
    background: rgba(142, 142, 147, 0.12);
    white-space: nowrap;
  }
  .pool-daily[data-critical="true"] {
    color: var(--agy-q-critical, #e51919);
    font-weight: 600;
    background: rgba(229, 25, 25, 0.12);
  }
  .threshold-group { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--muted); }
  .threshold-group input[type="number"] { width: 52px; }
  #input-refresh-fg, #input-refresh-bg { width: 58px; }
  .color-pickers { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
  .color-chip { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--muted); cursor: pointer; }
  .color-chip input[type="color"] {
    width: 24px;
    height: 22px;
    padding: 1px;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: transparent;
    cursor: pointer;
  }
  .btn-mini { height: 22px; padding: 0 7px; font-size: 11px; }
  .pool-bar {
    flex: 1;
    height: 6px;
    border-radius: 999px;
    background: rgba(142, 142, 147, 0.24);
    overflow: hidden;
  }
  .pool-bar > span { display: block; height: 100%; border-radius: inherit; }
  .pool-cd {
    min-width: 52px;
    text-align: right;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .empty-box {
    padding: 18px 12px;
    text-align: center;
    color: var(--muted);
    border: 1px dashed var(--line);
    border-radius: 9px;
  }
  .settings { display: flex; flex-direction: column; gap: 12px; }
  .scope-title {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--muted);
    margin: 4px 2px -4px;
  }
  .card {
    padding: 9px 11px;
    border-radius: 9px;
    border: 1px solid var(--agy-panel-border, var(--line));
    background: var(--agy-panel-bg, var(--panel));
    -webkit-backdrop-filter: var(--agy-panel-blur, none);
    backdrop-filter: var(--agy-panel-blur, none);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .row-label { font-size: 12.5px; }
  .row-tip { font-size: 11px; color: var(--muted); margin-top: 2px; }
  .seg {
    display: inline-flex;
    border: 1px solid var(--line);
    border-radius: 6px;
    overflow: hidden;
  }
  .seg button {
    border: none;
    background: transparent;
    color: var(--muted);
    padding: 4px 8px;
    font: inherit;
    font-size: 11.5px;
    cursor: pointer;
  }
  .seg button.active {
    background: rgba(96, 165, 250, 0.20);
    color: var(--fg);
  }
  input[type="checkbox"] { width: 15px; height: 15px; accent-color: #60a5fa; cursor: pointer; }
  input[type="number"] {
    width: 78px;
    height: 26px;
    padding: 0 7px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: var(--bg);
    color: var(--fg);
    font: inherit;
    font-variant-numeric: tabular-nums;
  }
  input[type="range"] { width: 110px; accent-color: #60a5fa; }
  .divider { height: 1px; background: var(--line); margin: 2px 0; }
</style>
</head>
<body>
  <div class="tabs">
    <button type="button" class="tab active" data-tab="quota" data-i18n="quotaTab">额度</button>
    <button type="button" class="tab" data-tab="settings" data-i18n="settingsTab">设置</button>
  </div>

  <section id="view-quota">
    <div id="cdp-card" class="cdp-card" hidden>
      <div class="cdp-title" data-i18n="cdpMissingTitle"></div>
      <div class="cdp-desc" id="cdp-desc"></div>
      <div class="cdp-actions">
        <button type="button" class="btn btn-primary" id="btn-fix-cdp" data-i18n="cdpFixBtn" hidden></button>
        <button type="button" class="btn" id="btn-dismiss-cdp" data-i18n="cdpDismiss"></button>
      </div>
      <div class="row-tip" id="cdp-fix-msg" hidden></div>
    </div>

    <div class="toolbar">
      <span class="stale-note" id="stale-note"></span>
      <button type="button" class="btn icon-btn" id="btn-refresh" aria-label="Refresh">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
      </button>
    </div>

    <div id="reset-feed"></div>
    <div id="pool-list" class="pool-list"></div>
  </section>

  <section id="view-settings" class="settings" hidden>
    <div class="scope-title" data-i18n="scopeQuota"></div>
    <div class="card">
      <label class="row"><span class="row-label" data-i18n="showQuotaCapsule"></span><input type="checkbox" data-check="showQuotaCapsule" /></label>
      <label class="row">
        <div><div class="row-label" data-i18n="showContextInFooter"></div><div class="row-tip" data-i18n="showContextInFooterTip"></div></div>
        <input type="checkbox" data-check="showContextInFooter" />
      </label>
      <label class="row">
        <div><div class="row-label" data-i18n="showGitRemoteInFooter"></div><div class="row-tip" data-i18n="showGitRemoteInFooterTip"></div></div>
        <input type="checkbox" data-check="showGitRemoteInFooter" />
      </label>
      <label class="row">
        <div><div class="row-label" data-i18n="showUsageActivity"></div><div class="row-tip" data-i18n="showUsageActivityTip"></div></div>
        <input type="checkbox" data-check="showUsageActivity" />
      </label>
      <label class="row">
        <div><div class="row-label" data-i18n="showModelUsage"></div><div class="row-tip" data-i18n="showModelUsageTip"></div></div>
        <input type="checkbox" data-check="showModelUsage" />
      </label>
      <label class="row">
        <div><div class="row-label" data-i18n="showQuotaTrend"></div><div class="row-tip" data-i18n="showQuotaTrendTip"></div></div>
        <input type="checkbox" data-check="showQuotaTrend" />
      </label>
      <label class="row"><span class="row-label" data-i18n="showQuotaSidebar"></span><input type="checkbox" data-check="showQuotaSidebar" /></label>
      <div class="row">
        <div><div class="row-label" data-i18n="quotaRefreshInterval"></div><div class="row-tip" data-i18n="quotaRefreshIntervalTip"></div></div>
        <div class="threshold-group">
          <span data-i18n="quotaRefreshFgLabel"></span><input type="number" id="input-refresh-fg" min="10" max="3600" step="5" />s
          <span data-i18n="quotaRefreshBgLabel"></span><input type="number" id="input-refresh-bg" min="0" max="3600" step="5" />s
        </div>
      </div>
      <div class="divider"></div>
      <div class="row">
        <span class="row-label" data-i18n="footerGeminiStyle"></span>
        <div class="seg">
          <button type="button" data-pick="footerGeminiStyle" data-val="fill" data-i18n="footerStyleFill"></button>
          <button type="button" data-pick="footerGeminiStyle" data-val="bar" data-i18n="footerStyleBar"></button>
          <button type="button" data-pick="footerGeminiStyle" data-val="percent" data-i18n="footerStylePercent"></button>
        </div>
      </div>
      <label class="row">
        <div><div class="row-label" data-i18n="showCountdownInFooter"></div><div class="row-tip" data-i18n="showCountdownInFooterTip"></div></div>
        <input type="checkbox" data-check="showCountdownInFooter" />
      </label>
      <label class="row">
        <div><div class="row-label" data-i18n="showClaudeQuotaInFooter"></div><div class="row-tip" data-i18n="showClaudeQuotaInFooterTip"></div></div>
        <input type="checkbox" data-check="showClaudeQuotaInFooter" />
      </label>
      <div class="row" id="row-claude-style">
        <span class="row-label" data-i18n="footerClaudeStyle"></span>
        <div class="seg">
          <button type="button" data-pick="footerClaudeStyle" data-val="fill" data-i18n="footerStyleFill"></button>
          <button type="button" data-pick="footerClaudeStyle" data-val="bar" data-i18n="footerStyleBar"></button>
          <button type="button" data-pick="footerClaudeStyle" data-val="percent" data-i18n="footerStylePercent"></button>
        </div>
      </div>
      <label class="row"><span class="row-label" data-i18n="hideUnavailableQuota"></span><input type="checkbox" data-check="hideUnavailableQuota" /></label>
      <label class="row"><span class="row-label" data-i18n="highlightActiveModel"></span><input type="checkbox" data-check="highlightActiveModel" /></label>
      <div class="row">
        <span class="row-label" data-i18n="resetFormat"></span>
        <div class="seg">
          <button type="button" data-pick="resetFormat" data-val="clock24" data-i18n="clock24Time"></button>
          <button type="button" data-pick="resetFormat" data-val="compact" data-i18n="compactTime"></button>
          <button type="button" data-pick="resetFormat" data-val="localized" data-i18n="localizedTime"></button>
        </div>
      </div>
      <div class="row">
        <div><div class="row-label" data-i18n="quotaThresholds"></div><div class="row-tip" data-i18n="quotaThresholdsTip"></div></div>
        <div class="threshold-group">
          <span data-i18n="quotaCriticalLabel"></span><input type="number" id="input-quota-crit" min="1" max="98" step="1" />%
          <span data-i18n="quotaWarnLabel"></span><input type="number" id="input-quota-warn" min="2" max="99" step="1" />%
        </div>
      </div>
      <div class="row">
        <div><div class="row-label" data-i18n="weeklyDailyBurnCriticalPct"></div><div class="row-tip" data-i18n="weeklyDailyBurnCriticalTip"></div></div>
        <div class="threshold-group">
          <input type="number" id="input-weekly-daily-burn" min="0" max="100" step="1" />%
        </div>
      </div>
      <div class="row">
        <div><div class="row-label" data-i18n="quotaColors"></div><div class="row-tip" data-i18n="quotaColorsTip"></div></div>
        <div class="color-pickers">
          <label class="color-chip"><span data-i18n="colorCritical"></span><input type="color" id="input-color-critical" /></label>
          <label class="color-chip"><span data-i18n="colorWarn"></span><input type="color" id="input-color-warn" /></label>
          <label class="color-chip"><span data-i18n="colorNormal"></span><input type="color" id="input-color-normal" /></label>
          <button type="button" class="btn btn-mini" id="btn-reset-colors" data-i18n="resetColors"></button>
        </div>
      </div>
      <div class="row">
        <span class="row-label" data-i18n="quotaIndicator"></span>
        <div class="seg">
          <button type="button" data-pick="quotaIndicator" data-val="bar" data-i18n="bar"></button>
          <button type="button" data-pick="quotaIndicator" data-val="ring" data-i18n="ring"></button>
        </div>
      </div>
      <div class="divider"></div>
      <label class="row">
        <div><div class="row-label" data-i18n="showGeminiResets"></div><div class="row-tip" data-i18n="showGeminiResetsTip"></div></div>
        <input type="checkbox" data-check="showGeminiResets" />
      </label>
      <label class="row" id="row-reset-source"><span class="row-label" data-i18n="showGeminiResetsSource"></span><input type="checkbox" data-check="showGeminiResetsSource" /></label>
      <div class="row" id="row-reset-interval">
        <div><div class="row-label" data-i18n="geminiResetsIntervalMin"></div><div class="row-tip" data-i18n="geminiResetsIntervalTip"></div></div>
        <input type="number" id="input-reset-interval" min="0" max="1440" step="1" />
      </div>
    </div>

    <div class="scope-title" data-i18n="scopeAppearance"></div>
    <div class="card">
      <div class="row">
        <span class="row-label" data-i18n="fontFamily"></span>
        <div class="seg">
          <button type="button" data-pick="fontFamily" data-val="sourceHan" data-i18n="fontSourceHan"></button>
          <button type="button" data-pick="fontFamily" data-val="googleSans" data-i18n="fontGoogleSans"></button>
          <button type="button" data-pick="fontFamily" data-val="system" data-i18n="fontSystem"></button>
        </div>
      </div>
      <div class="row">
        <span class="row-label" data-i18n="footerFontSize"></span>
        <div class="seg">
          <button type="button" data-pick="footerFontSize" data-val="auto" data-i18n="autoOpt"></button>
          <button type="button" data-pick="footerFontSize" data-val="12">12</button>
          <button type="button" data-pick="footerFontSize" data-val="13">13</button>
          <button type="button" data-pick="footerFontSize" data-val="14">14</button>
        </div>
      </div>
      <div class="row">
        <span class="row-label" data-i18n="footerFontWeight"></span>
        <div class="seg">
          <button type="button" data-pick="footerFontWeight" data-val="auto" data-i18n="autoOpt"></button>
          <button type="button" data-pick="footerFontWeight" data-val="400">400</button>
          <button type="button" data-pick="footerFontWeight" data-val="500">500</button>
          <button type="button" data-pick="footerFontWeight" data-val="600">600</button>
        </div>
      </div>
      <div class="row">
        <span class="row-label" data-i18n="density"></span>
        <div class="seg">
          <button type="button" data-pick="density" data-val="compact" data-i18n="compact"></button>
          <button type="button" data-pick="density" data-val="standard" data-i18n="standard"></button>
          <button type="button" data-pick="density" data-val="spacious" data-i18n="spacious"></button>
        </div>
      </div>
      <div class="row">
        <span class="row-label" data-i18n="panelAnimation"></span>
        <div class="seg">
          <button type="button" data-pick="panelAnimation" data-val="none" data-i18n="animNone"></button>
          <button type="button" data-pick="panelAnimation" data-val="slow" data-i18n="animSlow"></button>
          <button type="button" data-pick="panelAnimation" data-val="fast" data-i18n="animFast"></button>
        </div>
      </div>
      <div class="row">
        <span class="row-label" data-i18n="panelShadow"></span>
        <div class="seg">
          <button type="button" data-pick="panelShadow" data-val="none" data-i18n="shadowNone"></button>
          <button type="button" data-pick="panelShadow" data-val="subtle" data-i18n="shadowSubtle"></button>
          <button type="button" data-pick="panelShadow" data-val="rich" data-i18n="shadowRich"></button>
        </div>
      </div>
      <div class="row">
        <span class="row-label" data-i18n="panelTransparency"></span>
        <div style="display:flex;align-items:center;gap:6px">
          <input type="range" id="input-transparency" min="0" max="100" step="5" />
          <span id="val-transparency" style="min-width:30px;text-align:right;font-variant-numeric:tabular-nums">0%</span>
        </div>
      </div>
    </div>

    <div class="scope-title" data-i18n="scopeGeneral"></div>
    <div class="card">
      <div class="row">
        <span class="row-label" data-i18n="language"></span>
        <div class="seg">
          <button type="button" data-pick="language" data-val="zh-CN">简中</button>
          <button type="button" data-pick="language" data-val="zh-TW">繁中</button>
          <button type="button" data-pick="language" data-val="en">EN</button>
        </div>
      </div>
      <div class="row">
        <span class="row-label" data-i18n="detailLanguage"></span>
        <div class="seg">
          <button type="button" data-pick="detailLanguage" data-val="zh-CN">简中</button>
          <button type="button" data-pick="detailLanguage" data-val="zh-TW">繁中</button>
          <button type="button" data-pick="detailLanguage" data-val="en">EN</button>
        </div>
      </div>
      <div class="row">
        <span class="row-label" data-i18n="settingsLanguage"></span>
        <div class="seg">
          <button type="button" data-pick="settingsLanguage" data-val="zh-CN">简中</button>
          <button type="button" data-pick="settingsLanguage" data-val="zh-TW">繁中</button>
          <button type="button" data-pick="settingsLanguage" data-val="en">EN</button>
        </div>
      </div>
      <label class="row">
        <div><div class="row-label" data-i18n="notifyCdpRestart"></div><div class="row-tip" data-i18n="notifyCdpRestartTip"></div></div>
        <input type="checkbox" data-check="notifyCdpRestart" />
      </label>
    </div>
  </section>

<script>
(() => {
  ${presentationBootstrap}
  const resetHeader = ${resetHeaderFn};
  const P = globalThis.__agyCapsulePresentation;
  const DEFAULT_PREFS = ${JSON.stringify(DEFAULT_SETTINGS)};
  const EXPECTED_VERSION = ${PANEL_VERSION};

  let prefs = { ...DEFAULT_PREFS };
  let latest = null;
  let pollTimer = null;
  let fastRetryTimer = null;
  let fastRetryCount = 0;

  const isVisible = () => !document.hidden && window.innerWidth > 0 && window.innerHeight > 0;

  async function postJson(url, body = {}) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  function syncSettingsUi() {
    P.apply(document.body, prefs, { language: P.detailLocale(prefs) });
    const dict = P.dictionaries[P.detailLocale(prefs)] || P.dictionaries['zh-CN'];
    const btnRefresh = document.getElementById('btn-refresh');
    if (btnRefresh) btnRefresh.title = dict.refreshNow || 'Refresh';

    for (const el of document.querySelectorAll('[data-check]')) {
      el.checked = prefs[el.dataset.check] === true;
    }
    for (const el of document.querySelectorAll('[data-pick]')) {
      el.classList.toggle('active', String(prefs[el.dataset.pick]) === el.dataset.val);
    }
    const intervalInput = document.getElementById('input-reset-interval');
    if (intervalInput && document.activeElement !== intervalInput) {
      intervalInput.value = String(prefs.geminiResetsIntervalMin ?? 15);
    }
    const refreshFgInput = document.getElementById('input-refresh-fg');
    if (refreshFgInput && document.activeElement !== refreshFgInput) {
      refreshFgInput.value = String(prefs.quotaRefreshForegroundSec ?? 30);
    }
    const refreshBgInput = document.getElementById('input-refresh-bg');
    if (refreshBgInput && document.activeElement !== refreshBgInput) {
      refreshBgInput.value = String(prefs.quotaRefreshBackgroundSec ?? 60);
    }
    const critInput = document.getElementById('input-quota-crit');
    if (critInput && document.activeElement !== critInput) {
      critInput.value = String(prefs.quotaCriticalPct ?? 20);
    }
    const warnInput = document.getElementById('input-quota-warn');
    if (warnInput && document.activeElement !== warnInput) {
      warnInput.value = String(prefs.quotaWarnPct ?? 60);
    }
    const burnInput = document.getElementById('input-weekly-daily-burn');
    if (burnInput && document.activeElement !== burnInput) {
      burnInput.value = String(prefs.weeklyDailyBurnCriticalPct ?? 20);
    }
    const colors = P.quotaColors(prefs);
    const critColorInput = document.getElementById('input-color-critical');
    const warnColorInput = document.getElementById('input-color-warn');
    const normalColorInput = document.getElementById('input-color-normal');
    if (critColorInput && document.activeElement !== critColorInput) critColorInput.value = colors.critical;
    if (warnColorInput && document.activeElement !== warnColorInput) warnColorInput.value = colors.warning;
    if (normalColorInput && document.activeElement !== normalColorInput) normalColorInput.value = colors.normal;
    const showResets = prefs.showGeminiResets === true;
    document.getElementById('row-reset-source').hidden = !showResets;
    document.getElementById('row-reset-interval').hidden = !showResets;
    document.getElementById('row-claude-style').hidden = prefs.showClaudeQuotaInFooter === false;

    const trInput = document.getElementById('input-transparency');
    const trVal = document.getElementById('val-transparency');
    if (trInput) trInput.value = String(prefs.panelTransparency ?? 0);
    if (trVal) trVal.textContent = (prefs.panelTransparency ?? 0) + '%';
  }

  function renderQuota() {
    if (!latest) return;
    const lang = P.detailLocale(prefs);
    const dict = P.dictionaries[lang] || P.dictionaries['zh-CN'];

    // CDP 状态卡片
    const cdpCard = document.getElementById('cdp-card');
    const cdpState = latest.deckCdp;
    const showCdp = prefs.dismissCdpNotice !== true && ['missing', 'unreachable', 'inject-failed'].includes(cdpState);
    cdpCard.hidden = !showCdp;
    if (showCdp) {
      const desc = document.getElementById('cdp-desc');
      desc.textContent = cdpState === 'missing' ? dict.cdpMissingDesc : dict.cdpUnreachableDesc;
      const fixBtn = document.getElementById('btn-fix-cdp');
      fixBtn.hidden = !(latest.deckCdpInfo?.canFixShortcut || latest.deckCdpInfo?.shortcutState === 'missing');
    }

    // 上次更新时间 / 暂停状态
    const staleEl = document.getElementById('stale-note');
    staleEl.textContent = P.quotaStaleNote(latest.quotaUpdatedAt || latest.quotaStaleAt, prefs, latest.quotaPaused === true);

    // Gemini Resets 动态区
    const feedEl = document.getElementById('reset-feed');
    feedEl.innerHTML = prefs.showGeminiResets && latest.geminiResets
      ? resetHeader(latest.geminiResets, lang, P.escapeHtml, Date.now(), prefs.showGeminiResetsSource !== false)
      : '';

    // 额度池列表
    const listEl = document.getElementById('pool-list');
    if (latest.cloudPaygo) {
      listEl.innerHTML = '<div class="empty-box"><strong>' + P.escapeHtml(dict.cloudPaygoTitle) + '</strong><div style="margin-top:4px">' + P.escapeHtml(dict.cloudPaygoDesc) + '</div></div>';
      return;
    }
    const groups = P.quotaView(latest.quotaGroups, prefs, dict, Date.now(), latest.dailyWeeklyBurn || {}, lang);
    if (!groups.length) {
      listEl.innerHTML = '<div class="empty-box">' + P.escapeHtml(dict.noQuota) + '</div>';
      return;
    }
    const useBar = P.appearance(prefs).quotaIndicator !== 'ring';
    listEl.innerHTML = groups.map(g => {
      const rows = g.buckets.map(b => {
        const ind = useBar
          ? '<span class="pool-bar"><span style="width:' + b.barWidth + '%;background:' + b.color + '"></span></span>'
          : P.makeRingSvg(b.remainingFraction, 18, prefs, b.tone);
        return '<div class="pool-row" data-quota-tooltip="' + P.escapeHtml(JSON.stringify(b.tooltip)) + '">'
          + '<span class="pool-label">' + P.escapeHtml(b.label) + '</span>'
          + '<span class="pool-mid"><span class="pool-pct" data-tone="' + b.tone + '">' + b.pctLeft + '%</span>' + ind + '</span>'
          + '<span class="pool-cd" data-reset-time="' + P.escapeHtml(b.resetTime || '') + '">' + P.escapeHtml(b.resetShort) + '</span>'
          + '</div>';
      }).join('');
      const dailyBadge = g.hasWeekly
        ? '<span class="pool-daily" data-critical="' + (g.dailyBurnCriticalWk ? 'true' : 'false') + '">' + P.escapeHtml(g.dailyWeeklyLabel) + '</span>'
        : '';
      return '<div class="pool-card"><div class="pool-head"><span>' + P.escapeHtml(g.title) + '</span>' + dailyBadge + '</div>' + rows + '</div>';
    }).join('');
    P.applyQuotaTooltips(listEl, dict);
  }

  function refreshCountdowns() {
    const now = Date.now();
    const lang = P.detailLocale(prefs);
    for (const el of document.querySelectorAll('#pool-list [data-reset-time]')) {
      const iso = el.dataset.resetTime;
      if (!iso) continue;
      const next = P.formatReset(iso, prefs, now, lang);
      if (el.textContent !== next) el.textContent = next;
    }
  }

  async function savePatch(patch) {
    try {
      prefs = await postJson('/api/settings', patch);
      syncSettingsUi();
      renderQuota();
    } catch {}
  }

  function clearFastRetry() {
    if (fastRetryTimer) {
      clearTimeout(fastRetryTimer);
      fastRetryTimer = null;
    }
  }

  async function poll() {
    if (!isVisible()) return;
    try {
      const data = await postJson('/api/context', {});
      if (data.uiVersion && data.uiVersion !== EXPECTED_VERSION) {
        location.reload();
        return;
      }
      latest = data;
      if (data.prefs) prefs = { ...DEFAULT_PREFS, ...data.prefs };
      syncSettingsUi();
      renderQuota();
      const waitingQuota = !data.cloudPaygo && !data.quotaPaused && (!data.quotaGroups || data.quotaGroups.length === 0);
      if (waitingQuota && fastRetryCount < 5) {
        if (!fastRetryTimer) {
          fastRetryCount += 1;
          fastRetryTimer = setTimeout(() => {
            fastRetryTimer = null;
            void poll();
          }, 800);
        }
      } else {
        clearFastRetry();
        if (!waitingQuota) fastRetryCount = 0;
      }
    } catch {}
  }

  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(poll, 5000);
    void poll();
  }

  // 标签切换
  for (const btn of document.querySelectorAll('.tab')) {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      for (const b of document.querySelectorAll('.tab')) b.classList.toggle('active', b.dataset.tab === target);
      document.getElementById('view-quota').hidden = target !== 'quota';
      document.getElementById('view-settings').hidden = target !== 'settings';
    });
  }

  // 手动刷新
  const btnRefresh = document.getElementById('btn-refresh');
  btnRefresh.addEventListener('click', async () => {
    btnRefresh.classList.add('spinning');
    try { await postJson('/api/quota/refresh', {}); } catch {}
    setTimeout(() => { btnRefresh.classList.remove('spinning'); void poll(); }, 900);
  });

  // CDP 修复与关闭
  document.getElementById('btn-fix-cdp').addEventListener('click', async () => {
    const dict = P.dictionaries[P.detailLocale(prefs)] || P.dictionaries['zh-CN'];
    const msg = document.getElementById('cdp-fix-msg');
    try {
      const res = await postJson('/api/fix-cdp-shortcut', {});
      msg.textContent = res?.ok || res?.shortcutState === 'ok' ? dict.cdpFixDone : dict.cdpFixFailed;
    } catch {
      msg.textContent = dict.cdpFixFailed;
    }
    msg.hidden = false;
  });
  document.getElementById('btn-dismiss-cdp').addEventListener('click', () => savePatch({ dismissCdpNotice: true }));

  // 设置项事件绑定
  for (const el of document.querySelectorAll('[data-check]')) {
    el.addEventListener('change', () => savePatch({ [el.dataset.check]: el.checked }));
  }
  for (const el of document.querySelectorAll('[data-pick]')) {
    el.addEventListener('click', () => savePatch({ [el.dataset.pick]: el.dataset.val }));
  }
  const intervalInput = document.getElementById('input-reset-interval');
  const commitInterval = () => {
    const raw = parseInt(intervalInput.value, 10);
    const val = Number.isInteger(raw) ? Math.max(0, Math.min(1440, raw)) : 15;
    intervalInput.value = String(val);
    void savePatch({ geminiResetsIntervalMin: val });
  };
  intervalInput.addEventListener('change', commitInterval);
  intervalInput.addEventListener('keydown', e => { if (e.key === 'Enter') commitInterval(); });

  const refreshFgInput = document.getElementById('input-refresh-fg');
  const refreshBgInput = document.getElementById('input-refresh-bg');
  const commitRefreshFg = () => {
    const raw = parseInt(refreshFgInput.value, 10);
    const val = Number.isInteger(raw) ? Math.max(10, Math.min(3600, raw)) : 30;
    refreshFgInput.value = String(val);
    void savePatch({ quotaRefreshForegroundSec: val });
  };
  const commitRefreshBg = () => {
    const raw = parseInt(refreshBgInput.value, 10);
    const val = !Number.isInteger(raw) ? 60 : raw <= 0 ? 0 : Math.max(10, Math.min(3600, raw));
    refreshBgInput.value = String(val);
    void savePatch({ quotaRefreshBackgroundSec: val });
  };
  refreshFgInput.addEventListener('change', commitRefreshFg);
  refreshFgInput.addEventListener('keydown', e => { if (e.key === 'Enter') commitRefreshFg(); });
  refreshBgInput.addEventListener('change', commitRefreshBg);
  refreshBgInput.addEventListener('keydown', e => { if (e.key === 'Enter') commitRefreshBg(); });

  const critInput = document.getElementById('input-quota-crit');
  const warnInput = document.getElementById('input-quota-warn');
  const burnInput = document.getElementById('input-weekly-daily-burn');
  const commitCrit = () => {
    const raw = parseInt(critInput.value, 10);
    const val = Number.isInteger(raw) ? Math.max(1, Math.min(98, raw)) : 20;
    critInput.value = String(val);
    void savePatch({ quotaCriticalPct: val });
  };
  const commitWarn = () => {
    const raw = parseInt(warnInput.value, 10);
    const val = Number.isInteger(raw) ? Math.max(2, Math.min(99, raw)) : 60;
    warnInput.value = String(val);
    void savePatch({ quotaWarnPct: val });
  };
  const commitBurn = () => {
    const raw = parseInt(burnInput.value, 10);
    const val = Number.isInteger(raw) ? Math.max(0, Math.min(100, raw)) : 20;
    burnInput.value = String(val);
    void savePatch({ weeklyDailyBurnCriticalPct: val });
  };
  critInput.addEventListener('change', commitCrit);
  critInput.addEventListener('keydown', e => { if (e.key === 'Enter') commitCrit(); });
  warnInput.addEventListener('change', commitWarn);
  warnInput.addEventListener('keydown', e => { if (e.key === 'Enter') commitWarn(); });
  burnInput.addEventListener('change', commitBurn);
  burnInput.addEventListener('keydown', e => { if (e.key === 'Enter') commitBurn(); });

  for (const [id, key] of [
    ['input-color-critical', 'quotaCriticalColor'],
    ['input-color-warn', 'quotaWarnColor'],
    ['input-color-normal', 'quotaNormalColor'],
  ]) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.addEventListener('input', () => {
      prefs = { ...prefs, [key]: el.value };
      P.apply(document.body, prefs);
      renderQuota();
    });
    el.addEventListener('change', () => void savePatch({ [key]: el.value }));
  }
  document.getElementById('btn-reset-colors')?.addEventListener('click', () => {
    void savePatch({
      quotaCriticalColor: '#e51919',
      quotaWarnColor: '#eab308',
      quotaNormalColor: '#18181b',
    });
  });

  const trInput = document.getElementById('input-transparency');
  trInput.addEventListener('input', () => {
    const val = parseInt(trInput.value, 10) || 0;
    document.getElementById('val-transparency').textContent = val + '%';
    P.apply(document.body, { ...prefs, panelTransparency: val });
  });
  trInput.addEventListener('change', () => savePatch({ panelTransparency: parseInt(trInput.value, 10) || 0 }));

  document.addEventListener('visibilitychange', () => { if (isVisible()) void poll(); });
  window.addEventListener('resize', () => { if (isVisible() && !latest) void poll(); });
  setInterval(() => { if (isVisible()) refreshCountdowns(); }, 15000);

  syncSettingsUi();
  startPolling();
})();
</script>
</body>
</html>`;
}
