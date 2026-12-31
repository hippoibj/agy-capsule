import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const DEFAULT_SETTINGS = Object.freeze({
  language: 'zh-CN',
  detailLanguage: 'zh-CN',
  settingsLanguage: 'zh-CN',
  showQuotaCapsule: true,
  showContextInFooter: true,
  showGitRemoteInFooter: true,
  showUsageActivity: true,
  showModelUsage: true,
  showQuotaTrend: true,
  showQuotaSidebar: true,
  quotaRefreshForegroundSec: 30,
  quotaRefreshBackgroundSec: 60,
  showCountdownInFooter: true,
  showClaudeQuotaInFooter: true,
  footerGeminiStyle: 'fill',
  footerClaudeStyle: 'percent',
  hideUnavailableQuota: true,
  highlightActiveModel: true,
  resetFormat: 'clock24',
  quotaCriticalPct: 20,
  quotaWarnPct: 60,
  weeklyDailyBurnCriticalPct: 20,
  quotaCriticalColor: '#e51919',
  quotaWarnColor: '#eab308',
  quotaNormalColor: '#18181b',
  quotaIndicator: 'bar',
  showGeminiResets: false,
  showGeminiResetsSource: true,
  geminiResetsIntervalMin: 15,
  fontFamily: 'sourceHan',
  footerFontSize: 'auto',
  footerFontWeight: 'auto',
  density: 'compact',
  panelAnimation: 'fast',
  panelShadow: 'rich',
  panelTransparency: 0,
  notifyCdpRestart: true,
  dismissCdpNotice: false,
});

const choices = {
  language: ['en', 'zh-CN', 'zh-TW'],
  detailLanguage: ['en', 'zh-CN', 'zh-TW'],
  settingsLanguage: ['en', 'zh-CN', 'zh-TW'],
  showQuotaCapsule: [true, false],
  showContextInFooter: [true, false],
  showGitRemoteInFooter: [true, false],
  showUsageActivity: [true, false],
  showModelUsage: [true, false],
  showQuotaTrend: [true, false],
  showQuotaSidebar: [true, false],
  showCountdownInFooter: [true, false],
  showClaudeQuotaInFooter: [true, false],
  footerGeminiStyle: ['fill', 'bar', 'percent'],
  footerClaudeStyle: ['fill', 'bar', 'percent'],
  hideUnavailableQuota: [true, false],
  highlightActiveModel: [true, false],
  resetFormat: ['clock24', 'compact', 'localized'],
  quotaIndicator: ['bar', 'ring'],
  showGeminiResets: [true, false],
  showGeminiResetsSource: [true, false],
  fontFamily: ['sourceHan', 'googleSans', 'system'],
  footerFontSize: ['auto', '12', '13', '14'],
  footerFontWeight: ['auto', '400', '500', '600'],
  density: ['compact', 'standard', 'spacious'],
  panelAnimation: ['none', 'slow', 'fast'],
  panelShadow: ['none', 'subtle', 'rich'],
  notifyCdpRestart: [true, false],
  dismissCdpNotice: [true, false],
};

const numericRanges = {
  quotaRefreshForegroundSec: [10, 3600],
  quotaRefreshBackgroundSec: [0, 3600],
  quotaCriticalPct: [1, 98],
  quotaWarnPct: [2, 99],
  weeklyDailyBurnCriticalPct: [0, 100],
  geminiResetsIntervalMin: [0, 1440],
  panelTransparency: [0, 100],
};

const colorKeys = ['quotaCriticalColor', 'quotaWarnColor', 'quotaNormalColor'];

export function validateSettings(raw) {
  const validChoices = Object.entries(choices)
    .filter(([key, values]) => values.includes(raw?.[key]))
    .map(([key]) => [key, raw[key]]);
  const validNumbers = Object.entries(numericRanges)
    .filter(([key, [min, max]]) => typeof raw?.[key] === 'number' && Number.isInteger(raw[key]) && raw[key] >= min && raw[key] <= max)
    .map(([key]) => [key, raw[key]]);
  const validColors = colorKeys
    .filter(key => typeof raw?.[key] === 'string' && /^#[0-9a-f]{6}$/i.test(raw[key].trim()))
    .map(key => [key, raw[key].trim().toLowerCase()]);
  return Object.fromEntries([...validChoices, ...validNumbers, ...validColors]);
}

export function normalizeSettings(raw = {}) {
  const valid = validateSettings(raw);
  if (!('footerGeminiStyle' in valid) && ['fill', 'bar', 'percent'].includes(raw?.footerQuotaStyle)) {
    valid.footerGeminiStyle = raw.footerQuotaStyle;
  }
  const next = { ...DEFAULT_SETTINGS, ...valid };
  if (next.quotaRefreshBackgroundSec > 0 && next.quotaRefreshBackgroundSec < 10) {
    next.quotaRefreshBackgroundSec = 10;
  }
  if (next.quotaWarnPct <= next.quotaCriticalPct) {
    if (next.quotaCriticalPct < 99) next.quotaWarnPct = next.quotaCriticalPct + 1;
    else next.quotaCriticalPct = next.quotaWarnPct - 1;
  }
  return next;
}

export function createSettingsStore(filePath = join(homedir(), '.gemini', 'config', 'agy-capsule', 'settings.json')) {
  let cached = { ...DEFAULT_SETTINGS };
  let lastStat = '';

  function read() {
    try {
      const stat = statSync(filePath, { bigint: true });
      const key = `${stat.ino}:${stat.size}:${stat.mtimeNs}`;
      if (key !== lastStat) {
        const raw = JSON.parse(readFileSync(filePath, 'utf8'));
        cached = normalizeSettings(raw);
        lastStat = key;
      }
    } catch (error) {
      if (error?.code === 'ENOENT' || error instanceof SyntaxError) {
        cached = { ...DEFAULT_SETTINGS };
        lastStat = '';
      }
    }
    return { ...cached };
  }

  function update(patch) {
    const current = read();
    const valid = validateSettings(patch);
    if ('quotaWarnPct' in valid && !('quotaCriticalPct' in valid) && valid.quotaWarnPct <= current.quotaCriticalPct) {
      valid.quotaCriticalPct = Math.max(1, valid.quotaWarnPct - 1);
    } else if ('quotaCriticalPct' in valid && !('quotaWarnPct' in valid) && valid.quotaCriticalPct >= current.quotaWarnPct) {
      valid.quotaWarnPct = Math.min(99, valid.quotaCriticalPct + 1);
    }
    const next = normalizeSettings({ ...current, ...valid });
    mkdirSync(dirname(filePath), { recursive: true });
    const tmp = `${filePath}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(next, null, 2) + '\n', 'utf8');
    renameSync(tmp, filePath);
    lastStat = '';
    return read();
  }

  return { read, update };
}
