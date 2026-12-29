// 轻量底栏注入器：通过本地 Chrome DevTools Protocol (CDP) 在 Antigravity 输入框底栏
// 挂载 Gemini 额度与倒计时 + Claude/GPT 额度胶囊及一键手动刷新按钮。
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';
import { loopbackFetch } from './loopback_fetch.mjs';
import { resetHeader } from './gemini_resets.mjs';
import { createPresentation, getPresentationScript } from './ui.mjs';
import { createUsagePresentation } from './usage_ui.mjs';

const { dictionaries, systemLocale, detailLocale, escapeHtml, appearance, quotaView, quotaStaleNote, makeRingSvg } = createPresentation();

const INTERVAL_MS = 5000;
const INSTANCE_TS = Date.now();
const PORT_FILE =
  process.platform === 'darwin'
    ? join(homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort')
    : process.platform === 'win32'
      ? join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'Antigravity', 'DevToolsActivePort')
      : join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'Antigravity', 'DevToolsActivePort');

// 查找所有可见的主对话输入框底栏（兼容分屏，排除侧边/子 Agent/语音等非主输入框）。
function findMainFooters() {
  const items = [];
  const nonMain = '[data-side-panel-composer], [data-testid="side-question-tab-content"], [data-testid="subagent-tab-composer"], [data-testid="voice-dock-composer"]';
  for (const el of document.querySelectorAll('.agy-composer-footer > div:first-child')) {
    if (el.closest(nonMain)) continue;
    const view = el.closest('[data-testid="conversation-view"]');
    if (!view && !el.closest('[data-testid="agent-input-box"]')?.closest('[data-media-drop-scope]')) continue;
    if (!el.checkVisibility({ opacityProperty: !el.closest('.animate-fade-in'), visibilityProperty: true })) continue;
    const r = el.getBoundingClientRect();
    if (Math.min(r.bottom, innerHeight) <= Math.max(r.top, 0) ||
        Math.min(r.right, innerWidth) <= Math.max(r.left, 0)) continue;
    const pane = view?.closest('[data-pane-id]') || el.closest('[data-pane-id]') || null;
    items.push({ footer: el, view: view || null, pane, hasView: Boolean(view), focused: !(pane && pane.hasAttribute('data-pane-unfocused')) });
  }
  if (!items.length) return [];
  const hasExplicitFocus = items.some(item => item.pane && !item.pane.hasAttribute('data-pane-unfocused'));
  let primaryIdx = hasExplicitFocus
    ? items.findIndex(item => item.pane && !item.pane.hasAttribute('data-pane-unfocused'))
    : items.findIndex(item => item.hasView);
  if (primaryIdx < 0) primaryIdx = 0;
  return items.map((item, idx) => ({ ...item, primary: idx === primaryIdx }));
}

export function composerConversationId(value) {
  return typeof value === 'string' && /^(?:rc~[^~/?#\s]+~)?[0-9a-f-]{36}$/i.test(value) ? value : '';
}

export function conversationIdOf(el) {
  return composerConversationId(el?.getAttribute?.('data-cascade-id'));
}

export function conversationIdFromPath(path) {
  return composerConversationId(String(path || '').match(/\/c\/([^/]+)(?:\/|$)/i)?.[1]);
}

export function readConversationState(footer, conversationId) {
  if (!footer || !conversationId) return null;
  const key = Object.keys(footer).find(k => k.startsWith('__reactFiber$'));
  for (let fiber = key && footer[key], depth = 0; fiber && depth < 100; fiber = fiber.return, depth++) {
    const contexts = [fiber.memoizedProps?.value];
    for (let dep = fiber.dependencies?.firstContext; dep; dep = dep.next) contexts.push(dep.memoizedValue);
    for (const value of contexts) {
      const state = value?.getAgentStates?.()?.get?.(conversationId)?.provider?.getState?.();
      if (state?.conversationId === conversationId) return state;
    }
  }
  return null;
}

export function readConversationContext(footer, view = null, primary = false) {
  const conversationId = conversationIdOf(view) || (primary ? conversationIdFromPath(globalThis.location?.pathname) : '');
  if (!conversationId) return null;
  const state = readConversationState(footer, conversationId);
  if (!state) return null;
  const usage = state?.contextWindowUsage;
  if (usage) {
    const rawUsed = usage.estimatedTokensUsed ?? usage.usedTokens ?? usage.tokensUsed;
    const rawLimit = usage.maxContextTokens ?? usage.maxTokens;
    const used = rawUsed === null || rawUsed === undefined || rawUsed === '' ? NaN : Number(rawUsed);
    const limit = rawLimit === null || rawLimit === undefined || rawLimit === '' ? NaN : Number(rawLimit);
    if (Number.isFinite(used) && used >= 0 && Number.isFinite(limit) && limit > 0) {
      return { used: Math.round(used), limit: Math.round(limit) };
    }
  }
  const slice = state?.trajectorySlice;
  const steps = Array.isArray(slice?.stepsInSlice) ? slice.stepsInSlice : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const meta = steps[i]?.metadata;
    const u = meta?.modelUsage;
    if (!u) continue;
    const stepUsed = (Number(u.inputTokens) || 0) + (Number(u.cacheReadTokens) || 0);
    const stepLimit = Number(meta?.modelInfo?.maxTokens || usage?.maxContextTokens || usage?.maxTokens || 0);
    if (Number.isFinite(stepUsed) && stepUsed >= 0 && Number.isFinite(stepLimit) && stepLimit > 0) {
      return { used: Math.round(stepUsed), limit: Math.round(stepLimit) };
    }
  }
  const generators = Array.isArray(slice?.generatorMetadatasInSlice) ? slice.generatorMetadatasInSlice : [];
  for (let i = generators.length - 1; i >= 0; i--) {
    const rec = generators[i];
    if (rec?.metadata?.case !== 'chatModel') continue;
    const val = rec.metadata.value;
    const u = val?.usage;
    if (!u) continue;
    const genUsed = (Number(u.inputTokens) || 0) + (Number(u.cacheReadTokens) || 0);
    const genLimit = Number(val?.modelInfo?.maxTokens || usage?.maxContextTokens || usage?.maxTokens || 0);
    if (Number.isFinite(genUsed) && genUsed >= 0 && Number.isFinite(genLimit) && genLimit > 0) {
      return { used: Math.round(genUsed), limit: Math.round(genLimit) };
    }
  }
  return null;
}

export function formatCompactTokens(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return '0';
  if (num >= 1_000_000) {
    const v = num / 1_000_000;
    return (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(/\.0$/, '')) + 'M';
  }
  if (num >= 1_000) {
    const v = num / 1_000;
    return (v >= 100 || Number.isInteger(v) ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, '')) + 'K';
  }
  return String(Math.round(num));
}

export function findContextMountTarget(footerLeft) {
  const footer = footerLeft?.parentElement;
  if (!footer) return { container: footerLeft, placement: 'left', anchor: null };
  const isHorizontalFlex = el => {
    if (!el) return false;
    const st = getComputedStyle(el);
    return typeof st.display === 'string' && st.display.includes('flex') && !String(st.flexDirection || '').startsWith('column');
  };
  const isVisible = el => {
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const findOfficialRingTarget = root => {
    if (!root || typeof root.querySelectorAll !== 'function') return null;
    const isInsideRoot = el => Boolean(el && el !== root && (!root.contains || root.contains(el)));
    const normalizeAnchor = el => {
      let anchor = el?.closest?.('button, [role="button"]') || el?.parentElement;
      if (!isInsideRoot(anchor)) return null;
      let parent = anchor.parentElement;
      while (parent && parent !== root && (parent.children?.length === 1) && isHorizontalFlex(parent.parentElement)) {
        anchor = parent;
        parent = anchor.parentElement;
      }
      return anchor;
    };
    const isRingSvg = svg => {
      if (!svg || svg.closest?.('[data-agy-capsule-ctx]')) return false;
      const circles = Array.from(svg.querySelectorAll?.('circle') || []);
      if (circles.length >= 2) return true;
      return circles.some(c => Boolean(c.getAttribute?.('stroke-dasharray') || c.style?.strokeDasharray));
    };
    let fallbackAnchor = null;
    for (const svg of root.querySelectorAll('svg')) {
      if (!isRingSvg(svg)) continue;
      const btn = svg.closest?.('button, [role="button"]');
      if (isInsideRoot(btn)) return { container: btn, placement: 'inside-btn', anchor: btn };
      if (!fallbackAnchor) fallbackAnchor = normalizeAnchor(svg);
    }
    const hintRe = /(?:context|usage|quota|用量|上下文)/i;
    for (const btn of root.querySelectorAll('button, [role="button"]')) {
      if (btn.closest?.('[data-agy-capsule-ctx]')) continue;
      const label = [
        btn.getAttribute?.('aria-label'),
        btn.getAttribute?.('title'),
        btn.getAttribute?.('data-testid'),
      ].filter(Boolean).join(' ');
      if (hintRe.test(label) && isInsideRoot(btn)) {
        return { container: btn, placement: 'inside-btn', anchor: btn };
      }
    }
    if (fallbackAnchor && isHorizontalFlex(fallbackAnchor.parentElement)) {
      return { container: fallbackAnchor.parentElement, placement: 'after-anchor', anchor: fallbackAnchor };
    }
    return null;
  };

  const candidates = Array.from(footer.children || [])
    .filter(el => el !== footerLeft && !el.hasAttribute?.('data-agy-capsule-ctx') && isVisible(el))
    .map(el => ({ el, right: el.getBoundingClientRect().right }))
    .sort((a, b) => b.right - a.right);
  const rightmost = candidates[0]?.el;
  if (rightmost) {
    const ringTarget = findOfficialRingTarget(rightmost);
    if (ringTarget) return ringTarget;
    if (isHorizontalFlex(rightmost)) {
      return { container: rightmost, placement: 'right-start', anchor: null };
    }
  }
  if (isHorizontalFlex(footer)) {
    return { container: footer, placement: 'right', anchor: null };
  }
  return { container: footerLeft, placement: 'left', anchor: null };
}

export function mountContextBadge(footerLeft, view, primary, d, existingHost = null) {
  const clearMerged = node => {
    if (node?._mergedBtn) {
      node._mergedBtn.classList?.remove('dk-native-ctx-merged');
      node._mergedBtn = null;
    }
  };
  const prefs = d?.prefs || {};
  if (prefs.showContextInFooter === false) {
    if (existingHost) {
      clearMerged(existingHost);
      existingHost.remove();
    }
    return null;
  }
  const ctx = readConversationContext(footerLeft, view, primary);
  if (!ctx) {
    if (existingHost) {
      clearMerged(existingHost);
      existingHost.hidden = true;
    }
    return existingHost;
  }
  const presentation = globalThis.__agyCapsulePresentation;
  const cachedPlacement = existingHost?._ctxPlacement;
  const cachedContainer = existingHost?._ctxContainer;
  const cachedAnchor = existingHost?._ctxAnchor;
  const footer = footerLeft?.parentElement;
  const canReuseTarget = Boolean(
    existingHost
    && existingHost.dataset.instanceTs === String(d.instanceTs)
    && cachedPlacement
    && cachedContainer?.isConnected
    && (!footer || footer.contains(cachedContainer))
    && (cachedPlacement !== 'after-anchor' || (cachedAnchor?.isConnected && cachedAnchor.parentElement === cachedContainer))
  );
  const { container, placement, anchor } = canReuseTarget
    ? { container: cachedContainer, placement: cachedPlacement, anchor: cachedAnchor || null }
    : findContextMountTarget(footerLeft);
  if (!container) return existingHost;

  let ctxHost = existingHost;
  if (ctxHost && ctxHost.dataset.instanceTs !== String(d.instanceTs)) {
    clearMerged(ctxHost);
    ctxHost.remove();
    ctxHost = null;
  }
  let shadow;
  if (!ctxHost) {
    ctxHost = document.createElement('div');
    ctxHost.dataset.agyCapsuleCtx = 'true';
    ctxHost.dataset.instanceTs = String(d.instanceTs);
    shadow = ctxHost.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host {
          display: inline-flex;
          align-items: center;
          flex-shrink: 0;
        }
        :host([hidden]) {
          display: none !important;
        }
        .dk-ctx-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          height: 22px;
          padding: 0 4px;
          border-radius: 5px;
          flex-shrink: 0;
          font-family: var(--agy-font-family, system-ui, -apple-system, sans-serif);
          font-size: var(--agy-footer-font-size, 11.5px);
          font-weight: var(--agy-footer-font-weight, 500);
          font-variant-numeric: tabular-nums;
          line-height: 1;
          user-select: none;
          white-space: nowrap;
          color: var(--foreground, inherit);
        }
        .dk-ctx-badge[data-theme="dark"] {
          --ctx-ring-color: #a1a1aa;
          --ctx-track-color: rgba(255, 255, 255, 0.16);
        }
        .dk-ctx-badge[data-theme="light"] {
          --ctx-ring-color: #52525b;
          --ctx-track-color: rgba(0, 0, 0, 0.14);
        }
        .dk-ctx-badge[data-critical="true"] {
          color: var(--ctx-critical-color, #e51919);
        }
        .dk-ctx-badge[data-critical="true"] .dk-ctx-pct {
          font-weight: 600;
        }
        .dk-ctx-badge[data-ring="false"] {
          gap: 0;
          padding: 0 2px;
        }
        .dk-ctx-badge[data-inside="true"] {
          height: auto;
          padding: 0;
          gap: 0;
          color: inherit;
          cursor: inherit;
        }
        .dk-ctx-badge[data-inside="true"][data-critical="true"] {
          color: var(--ctx-critical-color, #e51919);
        }
        .dk-ctx-ring {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .dk-ctx-ring[hidden] {
          display: none !important;
        }
      </style>
      <span class="dk-ctx-badge" data-el="badge">
        <span class="dk-ctx-ring" data-el="ring"></span>
        <span class="dk-ctx-pct notranslate" translate="no" data-el="pct">0%</span>
      </span>
    `;
  } else {
    shadow = ctxHost.shadowRoot;
  }

  ctxHost._ctxContainer = container;
  ctxHost._ctxPlacement = placement;
  ctxHost._ctxAnchor = anchor || null;
  if (placement === 'inside-btn') {
    if (ctxHost._mergedBtn && ctxHost._mergedBtn !== container) {
      ctxHost._mergedBtn.classList?.remove('dk-native-ctx-merged');
    }
    container.classList?.add('dk-native-ctx-merged');
    ctxHost._mergedBtn = container;
    if (ctxHost.parentElement !== container || container.lastElementChild !== ctxHost) {
      container.appendChild(ctxHost);
    }
    if (ctxHost.style.marginLeft !== '0px') ctxHost.style.marginLeft = '0px';
    if (ctxHost.style.marginRight !== '0px') ctxHost.style.marginRight = '0px';
  } else {
    clearMerged(ctxHost);
    if (placement === 'after-anchor' && anchor) {
      if (ctxHost.parentElement !== container || anchor.nextElementSibling !== ctxHost) {
        container.insertBefore(ctxHost, anchor.nextSibling);
      }
      if (ctxHost.style.marginLeft !== '0px') ctxHost.style.marginLeft = '0px';
      if (ctxHost.style.marginRight !== '4px') ctxHost.style.marginRight = '4px';
    } else if (placement === 'right-start') {
      if (ctxHost.parentElement !== container || container.firstElementChild !== ctxHost) {
        container.prepend(ctxHost);
      }
      if (ctxHost.style.marginLeft !== '0px') ctxHost.style.marginLeft = '0px';
      if (ctxHost.style.marginRight !== '6px') ctxHost.style.marginRight = '6px';
    } else if (placement === 'right') {
      if (ctxHost.parentElement !== container || container.lastElementChild !== ctxHost) {
        container.appendChild(ctxHost);
      }
      if (ctxHost.style.marginLeft !== '4px') ctxHost.style.marginLeft = '4px';
      if (ctxHost.style.marginRight !== '0px') ctxHost.style.marginRight = '0px';
    } else {
      if (ctxHost.parentElement !== container || container.firstElementChild !== ctxHost) {
        container.prepend(ctxHost);
      }
      if (ctxHost.style.marginLeft !== '0px') ctxHost.style.marginLeft = '0px';
      if (ctxHost.style.marginRight !== '4px') ctxHost.style.marginRight = '4px';
    }
  }
  if (ctxHost.hidden) ctxHost.hidden = false;

  const badge = shadow?.querySelector('[data-el="badge"]');
  if (!badge) return ctxHost;

  const lang = presentation.detailLocale(prefs);
  const dict = presentation.dictionaries[lang] || presentation.dictionaries['zh-CN'];
  const surface = presentation.panelSurface(prefs, badge);
  const criticalColor = presentation.quotaColors(prefs).critical || '#e51919';
  const rawPct = Math.round((ctx.used / ctx.limit) * 100);
  const pct = Math.max(0, Math.min(999, rawPct));
  const frac = Math.max(0, Math.min(1, ctx.used / ctx.limit));
  const critical = pct > 70;
  const fs = prefs.footerFontSize && prefs.footerFontSize !== 'auto' ? prefs.footerFontSize + 'px' : '';
  const fw = prefs.footerFontWeight && prefs.footerFontWeight !== 'auto' ? String(prefs.footerFontWeight) : '';
  const fontStack = presentation.resolveFontStack(prefs);
  const sig = [ctx.used, ctx.limit, pct, critical ? 1 : 0, placement, surface.dark ? 'dark' : 'light', criticalColor, fs, fw, fontStack, lang].join('|');
  if (ctxHost._lastCtxSig === sig) return ctxHost;
  ctxHost._lastCtxSig = sig;

  const showRing = placement !== 'inside-btn' && placement !== 'after-anchor';
  badge.dataset.theme = surface.dark ? 'dark' : 'light';
  badge.dataset.critical = critical ? 'true' : 'false';
  badge.dataset.inside = placement === 'inside-btn' ? 'true' : 'false';
  badge.dataset.ring = showRing ? 'true' : 'false';
  badge.style.setProperty('--ctx-critical-color', criticalColor);
  badge.style.setProperty('--agy-font-family', fontStack);
  if (fs) badge.style.setProperty('--agy-footer-font-size', fs);
  else badge.style.removeProperty('--agy-footer-font-size');
  if (fw) badge.style.setProperty('--agy-footer-font-weight', fw);
  else badge.style.removeProperty('--agy-footer-font-weight');

  const pctEl = badge.querySelector('[data-el="pct"]');
  const pctText = pct + '%';
  if (pctEl && pctEl.textContent !== pctText) pctEl.textContent = pctText;

  const ringEl = badge.querySelector('[data-el="ring"]');
  if (ringEl) {
    ringEl.hidden = !showRing;
    if (showRing) {
      const r = 6.5;
      const c = 2 * Math.PI * r;
      const visualFrac = ctx.used > 0 ? Math.max(0.03, frac) : 0;
      const offset = c * (1 - visualFrac);
      const stroke = critical ? criticalColor : 'var(--ctx-ring-color, #52525b)';
      ringEl.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 18 18" style="transform: rotate(-90deg); flex-shrink: 0;" aria-hidden="true">' +
        '<circle cx="9" cy="9" r="' + r + '" fill="none" stroke="var(--ctx-track-color, rgba(142,142,147,0.28))" stroke-width="2.2"/>' +
        '<circle cx="9" cy="9" r="' + r + '" fill="none" stroke="' + stroke + '" stroke-width="2.2" stroke-linecap="round" ' +
        'stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '"/>' +
        '</svg>';
    } else if (ringEl.innerHTML !== '') {
      ringEl.innerHTML = '';
    }
  }

  const tipTpl = dict.contextUsedTip || 'Context used {pct}% ({used} / {limit} tokens)';
  let tip = tipTpl
    .replace('{pct}', String(pct))
    .replace('{used}', presentation.formatTokens(ctx.used, lang))
    .replace('{limit}', presentation.formatTokens(ctx.limit, lang));
  if (critical && dict.contextHighWarn) tip += ' · ' + dict.contextHighWarn;
  badge.title = tip;
  badge.setAttribute('aria-label', tip);

  return ctxHost;
}

// 解析底栏左右两组额度池：
// 左段始终锁定 Gemini 池（选细分 Gemini 模型时优先匹配，否则回退主 Gemini 池）；
// 右段仅在当前选中 Claude / GPT 模型时动态附加显示（切回非 Claude/GPT 时自动隐藏）。
export function resolveFooterPools(groups = [], modelText = '', prefs = {}) {
  const list = Array.isArray(groups) ? groups : [];
  const mt = String(modelText || '').toLowerCase();
  const geminiGroups = list.filter(g => g.poolKind === 'gemini');
  let gemini = null;

  if (geminiGroups.length > 0) {
    // 1. 尝试匹配非通用的细分 Gemini 池（如 Argon / Carbon / Hydrogen / Flash）
    for (const g of geminiGroups) {
      if (g.title === 'Gemini') continue;
      const tokens = String(g.rawName || '')
        .split(/[^a-z0-9]+/)
        .filter(t => t.length >= 3 && !['gemini', 'model', 'models', 'and', 'the', 'for'].includes(t));
      if (tokens.some(t => mt.includes(t))) {
        gemini = g;
        break;
      }
    }
    if (!gemini) {
      const modelKeys = ['carbon', 'argon', 'hydrogen', 'flash'];
      const activeKeys = modelKeys.filter(k => mt.includes(k));
      if (activeKeys.length > 0) {
        gemini = geminiGroups.find(g => activeKeys.some(k => (g.modelsInGroup || '').includes(k))) || null;
      }
    }
    // 2. 未命中细分池（含切到 Claude/GPT 或新对话）时回退主 Gemini 池
    if (!gemini) {
      gemini = geminiGroups.find(g => g.title === 'Gemini') || geminiGroups[0];
    }
  } else {
    gemini = list[0] || null;
  }

  let claude = null;
  const showClaude = prefs?.showClaudeQuotaInFooter !== false;
  if (showClaude && mt) {
    const claudePool = list.find(g => g.poolKind === 'claude') || null;
    if (claudePool) {
      const directMatch = /(?:claude|sonnet|opus|haiku|anthropic|gpt|openai|codex)/i.test(mt)
        || /\b(?:o1|o3|o4)(?:-[a-z0-9]+)?\b/i.test(mt);
      let groupMatch = false;
      if (!directMatch && claudePool.modelsInGroup && !/(?:gemini|neon|carbon|hydrogen|argon)/i.test(mt)) {
        const stopWords = new Set(['model', 'models', 'high', 'medium', 'low', 'thinking', 'fast', 'pro', 'flash', 'mini', 'max', 'preview', 'latest', 'auto', 'the', 'and', 'for', 'with']);
        const tokens = claudePool.modelsInGroup
          .split(/[^a-z0-9]+/)
          .filter(t => t.length >= 4 && !stopWords.has(t));
        groupMatch = tokens.some(t => mt.includes(t));
      }
      if (directMatch || groupMatch) claude = claudePool;
    }
  }
  return { gemini, claude };
}

export function toView(d) {
  const detailLang = detailLocale(d.prefs);
  const detailDict = dictionaries[detailLang] || dictionaries['zh-CN'];
  const quotaGroups = quotaView(d.quotaGroups, d.prefs, detailDict, Date.now(), d.dailyWeeklyBurn || {}, detailLang);
  const quotaSummaryGroups = quotaGroups.map(({ title, rawName, modelsInGroup, poolKind, q5h, qWk, frac5h, fracWk, reset5h, resetWk, tone5h, toneWk, dailyBurnWk, dailyBurnCriticalWk }) => ({
    title, rawName, modelsInGroup, poolKind, q5h, qWk, frac5h, fracWk, reset5h, resetWk, tone5h, toneWk, dailyBurnWk, dailyBurnCriticalWk,
  }));
  const useBar = appearance(d.prefs).quotaIndicator !== 'ring';
  const updatedAt = d.quotaUpdatedAt || d.quotaStaleAt || null;
  const staleNote = quotaStaleNote(updatedAt, d.prefs, d.quotaPaused === true);
  const isStale = d.quotaStale === true || d.quotaPaused === true || Boolean(d.quotaStaleAt);

  let quotaHtml = '<div class="dk-panel-content">';
  quotaHtml += '<div class="dk-pop-head">';
  quotaHtml += '<span class="dk-pop-stale">' + escapeHtml(staleNote) + '</span>';
  quotaHtml += '<button type="button" class="dk-pop-refresh" data-action="refresh" aria-label="Refresh"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg></button>';
  quotaHtml += '</div>';
  if (d.prefs?.showGeminiResets && quotaGroups.length) {
    quotaHtml += resetHeader(d.geminiResets, detailLang, escapeHtml, Date.now(), d.prefs.showGeminiResetsSource !== false);
  }
  for (const g of quotaGroups) {
    quotaHtml += '<div class="dk-q-group" data-pool="' + escapeHtml(g.rawName) + '">';
    quotaHtml += '<div class="dk-q-title"><span class="dk-q-title-main">' + escapeHtml(g.title) + '<span class="dk-q-active" style="color:' + g.activeColor + '" aria-hidden="true"></span></span>';
    if (g.hasWeekly) {
      quotaHtml += '<span class="dk-q-daily" data-critical="' + (g.dailyBurnCriticalWk ? 'true' : 'false') + '">' + escapeHtml(g.dailyWeeklyLabel) + '</span>';
    }
    quotaHtml += '</div>';
    for (const b of g.buckets) {
      quotaHtml += '<div class="dk-q-row" data-quota-tooltip="' + escapeHtml(JSON.stringify(b.tooltip)) + '">';
      const indicator = useBar
        ? '<span class="dk-q-meter"><span style="width:' + b.barWidth + '%;background:' + b.color + '"></span></span>'
        : makeRingSvg(b.remainingFraction, 16, d.prefs, b.tone);
      quotaHtml += '  <span class="dk-q-label"' + (b.labelKey ? ' data-i18n="' + b.labelKey + '"' : '') + '>' + escapeHtml(b.label) + '</span>';
      quotaHtml += '  <span class="dk-q-right"><span class="dk-q-pct notranslate" translate="no" data-tone="' + b.tone + '">' + b.pctLeft + '%</span>' + indicator + '</span>';
      quotaHtml += '  <span class="dk-q-mid notranslate" translate="no" data-reset-time="' + escapeHtml(b.resetTime || '') + '">' + escapeHtml(b.resetShort) + '</span>';
      quotaHtml += '</div>';
    }
    quotaHtml += '</div>';
  }
  quotaHtml += '</div>';

  return {
    prefs: d.prefs || { language: 'zh-CN' },
    cloudPaygo: d.cloudPaygo === true,
    hideQuota: d.hideQuota === true,
    quotaSummaryGroups,
    staleNote,
    isStale,
    quotaHtml,
    usageData: d.usageData ?? null,
    dailyWeeklyHistory: d.dailyWeeklyHistory || {},
    instanceTs: INSTANCE_TS,
  };
}

export function pageMount(d, options = null) {
  const presentation = globalThis.__agyCapsulePresentation;
  const footerLeft = options?.footer || findMainFooters()[0]?.footer;
  if (!footerLeft) return 'no-footer';

  const hostSelector = ':scope > [data-agy-capsule-main]';
  let host = footerLeft.querySelector(hostSelector);
  let shadow;
  if (host && host.dataset.instanceTs !== String(d.instanceTs)) {
    host._dispose?.();
    host = null;
  }

  if (!host) {
    host = document.createElement('div');
    host.dataset.agyCapsuleMain = 'true';
    host.dataset.instanceTs = String(d.instanceTs);
    if (options?.primary !== false) host.id = 'agy-capsule-host';
    host.style.cssText = 'display:contents';
    shadow = host.attachShadow({ mode: 'open' });

    const root = document.createElement('div');
    root.id = 'deck-metrics-strip';
    root.innerHTML = `
      <style>
        :host { display: contents; }
        #deck-metrics-strip {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          margin-left: 2px;
          flex-shrink: 0;
          font-family: var(--agy-font-family, system-ui, -apple-system, sans-serif);
          font-size: var(--agy-footer-font-size, 11.5px);
          font-weight: var(--agy-footer-font-weight, 500);
          color: var(--muted-foreground, #8e8e93);
          user-select: none;
          position: relative;
        }
        #deck-metrics-strip .dk-grp {
          position: relative;
          display: inline-flex;
          align-items: center;
        }
        #deck-metrics-strip .dk-grp[hidden],
        #deck-metrics-strip [hidden] {
          display: none !important;
        }
        #deck-metrics-strip .dk-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 24px;
          padding: 0 7px;
          border-radius: 6px;
          border: 1px solid transparent;
          background: transparent;
          color: inherit;
          font: inherit;
          cursor: pointer;
          white-space: nowrap;
          transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
        }
        #deck-metrics-strip .dk-pill:hover,
        #deck-metrics-strip .dk-grp.pinned > .dk-pill {
          background: rgba(142, 142, 147, 0.14);
          color: var(--foreground, inherit);
        }
        #deck-metrics-strip .dk-pill[data-stale] {
          opacity: 0.72;
        }
        #deck-metrics-strip .dk-seg {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        #deck-metrics-strip .dk-seg-sep {
          width: 1px;
          height: 12px;
          background: rgba(142, 142, 147, 0.34);
          margin: 0 1px;
          flex-shrink: 0;
        }
        #deck-metrics-strip .dk-brand {
          width: 12px;
          height: 12px;
          flex-shrink: 0;
        }
        #deck-metrics-strip .dk-brand-gemini { color: #60a5fa; }
        #deck-metrics-strip .dk-brand-claude { color: #f59e0b; }
        #deck-metrics-strip .dk-q-pair {
          display: inline-flex;
          align-items: center;
          gap: 3px;
        }
        #deck-metrics-strip .dk-win-lbl {
          font-size: 11px;
          font-weight: 400;
          opacity: 0.68;
          flex-shrink: 0;
        }
        #deck-metrics-strip .dk-pair-dot {
          opacity: 0.36;
          margin: 0 1px;
          font-weight: 700;
          flex-shrink: 0;
        }
        #deck-metrics-strip .dk-q-meter-box {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 3px;
          flex-shrink: 0;
        }
        /* 默认样式 fill：干净圆角进度条内嵌百分比槽（无底部下划线） */
        #deck-metrics-strip .dk-seg[data-quota-style="fill"] .dk-q-meter-box {
          min-width: 34px;
          height: 17px;
          padding: 0 5px;
          border-radius: 5px;
          background: rgba(142, 142, 147, 0.12);
          box-shadow: inset 0 0 0 1px rgba(142, 142, 147, 0.18);
          overflow: hidden;
        }
        #deck-metrics-strip .dk-seg[data-quota-style="fill"] .dk-q-fill {
          position: absolute;
          inset: 0 auto 0 0;
          width: 0%;
          background: rgba(var(--q-rgb, 78, 168, 78), 0.30);
          pointer-events: none;
          transition: width 200ms ease;
        }
        #deck-metrics-strip .dk-seg[data-quota-style="fill"] .dk-q-bar { display: none; }
        #deck-metrics-strip .dk-seg[data-quota-style="fill"] .dk-q-pct {
          position: relative;
          z-index: 1;
          font-size: 10.5px;
          font-variant-numeric: tabular-nums;
          line-height: 1;
          color: var(--foreground, inherit);
        }
        /* 样式 bar：迷你进度条 + 百分比并排 */
        #deck-metrics-strip .dk-seg[data-quota-style="bar"] .dk-q-fill { display: none; }
        #deck-metrics-strip .dk-seg[data-quota-style="bar"] .dk-q-bar {
          display: inline-flex;
          width: 22px;
          height: 4px;
          border-radius: 999px;
          background: rgba(142, 142, 147, 0.26);
          overflow: hidden;
          flex-shrink: 0;
        }
        #deck-metrics-strip .dk-seg[data-quota-style="bar"] .dk-q-bar > span {
          display: block;
          height: 100%;
          width: 0%;
          border-radius: inherit;
          background: var(--q-color, #4ea84e);
          transition: width 200ms ease;
        }
        #deck-metrics-strip .dk-seg[data-quota-style="bar"] .dk-q-pct {
          font-variant-numeric: tabular-nums;
          color: var(--foreground, inherit);
        }
        /* 样式 percent：纯百分比 */
        #deck-metrics-strip .dk-seg[data-quota-style="percent"] .dk-q-fill,
        #deck-metrics-strip .dk-seg[data-quota-style="percent"] .dk-q-bar { display: none; }
        #deck-metrics-strip .dk-seg[data-quota-style="percent"] .dk-q-pct {
          font-variant-numeric: tabular-nums;
          color: var(--foreground, inherit);
        }
        #deck-metrics-strip .dk-q-pct {
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          color: var(--agy-q-normal, #18181b);
        }
        #deck-metrics-strip .dk-q-meter-box[data-tone="normal"] .dk-q-pct,
        #deck-metrics-strip .dk-q-pct[data-tone="normal"] { color: var(--agy-q-normal, #18181b); }
        #deck-metrics-strip .dk-q-meter-box[data-tone="warning"] .dk-q-pct,
        #deck-metrics-strip .dk-q-pct[data-tone="warning"] { color: var(--agy-q-warning, #eab308); }
        #deck-metrics-strip .dk-q-meter-box[data-tone="critical"] .dk-q-pct,
        #deck-metrics-strip .dk-q-pct[data-tone="critical"] { color: var(--agy-q-critical, #e51919); }
        #deck-metrics-strip .dk-q-cd {
          font-size: 10px;
          font-weight: 400;
          font-variant-numeric: tabular-nums;
          opacity: 0.56;
          margin-left: 1px;
        }
        /* 右侧极简手动刷新图标按钮 */
        #deck-metrics-strip .dk-refresh-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 22px;
          height: 22px;
          padding: 0;
          border: none;
          border-radius: 5px;
          background: transparent;
          color: inherit;
          cursor: pointer;
          flex-shrink: 0;
          opacity: 0.76;
          transition: background-color 120ms ease, opacity 120ms ease, color 120ms ease;
        }
        #deck-metrics-strip .dk-refresh-btn:hover {
          background: rgba(142, 142, 147, 0.16);
          color: var(--foreground, inherit);
          opacity: 1;
        }
        #deck-metrics-strip .dk-refresh-btn svg {
          width: 12px;
          height: 12px;
        }
        #deck-metrics-strip .dk-refresh-btn.spinning svg,
        #deck-metrics-strip .dk-pop-refresh.spinning svg {
          animation: dk-spin 700ms linear infinite;
        }
        @keyframes dk-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        /* 窄窗口渐进折叠（仅隐藏 Claude，始终保留 Gemini 和刷新按钮） */
        #deck-metrics-strip.dk-hide-c-wk-cd [data-k="cdCWk"] { display: none !important; }
        #deck-metrics-strip.dk-hide-c-wk [data-el="pairCWk"],
        #deck-metrics-strip.dk-hide-c-wk [data-el="dotC"] { display: none !important; }
        #deck-metrics-strip.dk-hide-claude [data-el="segClaude"],
        #deck-metrics-strip.dk-hide-claude [data-el="segSep"] { display: none !important; }
        #deck-metrics-strip.dk-compact .dk-pill { gap: 4px; padding: 0 5px; }
        #deck-metrics-strip.dk-compact .dk-seg { gap: 3px; }
        #deck-metrics-strip.dk-compact .dk-seg[data-quota-style="fill"] .dk-q-meter-box { min-width: 28px; padding: 0 3px; }
        #deck-metrics-strip.dk-compact .dk-seg[data-quota-style="bar"] .dk-q-bar { width: 14px; }
      </style>

      <div class="dk-grp" data-el="grpQuota">
        <button type="button" class="dk-pill dk-pill-quota" aria-expanded="false">
          <span class="dk-seg" data-el="segGemini">
            <svg class="dk-brand dk-brand-gemini" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c.7 5.2 4.8 9.3 10 10-5.2.7-9.3 4.8-10 10-.7-5.2-4.8-9.3-10-10 5.2-.7 9.3-4.8 10-10Z"/></svg>
            <span class="dk-q-pair" data-el="pair5h">
              <span class="dk-win-lbl" data-i18n="win5h">5h</span>
              <span class="dk-q-meter-box" data-el="meterG5h"><span class="dk-q-fill" data-fill></span><span class="dk-q-bar"><span data-bar></span></span><span class="dk-q-pct notranslate" translate="no" data-pct>--%</span></span>
              <span class="dk-q-cd notranslate" translate="no" data-k="cd5h" hidden></span>
            </span>
            <span class="dk-pair-dot" data-el="dotG" aria-hidden="true">·</span>
            <span class="dk-q-pair" data-el="pairWk">
              <span class="dk-win-lbl" data-i18n="winWk">周</span>
              <span class="dk-q-meter-box" data-el="meterGWk"><span class="dk-q-fill" data-fill></span><span class="dk-q-bar"><span data-bar></span></span><span class="dk-q-pct notranslate" translate="no" data-pct>--%</span></span>
              <span class="dk-q-cd notranslate" translate="no" data-k="cdWk" hidden></span>
            </span>
          </span>
          <span class="dk-seg-sep" data-el="segSep" hidden></span>
          <span class="dk-seg" data-el="segClaude" hidden>
            <svg class="dk-brand dk-brand-claude" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></svg>
            <span class="dk-q-pair" data-el="pairC5h">
              <span class="dk-win-lbl" data-i18n="win5h">5h</span>
              <span class="dk-q-meter-box" data-el="meterC5h"><span class="dk-q-fill" data-fill></span><span class="dk-q-bar"><span data-bar></span></span><span class="dk-q-pct notranslate" translate="no" data-pct>--%</span></span>
              <span class="dk-q-cd notranslate" translate="no" data-k="cdC5h" hidden></span>
            </span>
            <span class="dk-pair-dot" data-el="dotC" aria-hidden="true">·</span>
            <span class="dk-q-pair" data-el="pairCWk">
              <span class="dk-win-lbl" data-i18n="winWk">周</span>
              <span class="dk-q-meter-box" data-el="meterCWk"><span class="dk-q-fill" data-fill></span><span class="dk-q-bar"><span data-bar></span></span><span class="dk-q-pct notranslate" translate="no" data-pct>--%</span></span>
              <span class="dk-q-cd notranslate" translate="no" data-k="cdCWk" hidden></span>
            </span>
          </span>
        </button>
      </div>
      <button type="button" class="dk-refresh-btn" data-el="btnRefresh" aria-label="Refresh quota">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
      </button>
    `;

    // 独立顶层 Portal 浮层：挂载于 document.body 最高层级，彻底避免被输入框或聊天区装饰线遮挡。
    const popHost = document.createElement('div');
    popHost.dataset.agyCapsulePop = 'true';
    popHost.dataset.instanceTs = String(d.instanceTs);
    popHost.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
    const popShadow = popHost.attachShadow({ mode: 'open' });
    const popRoot = document.createElement('div');
    popRoot.id = 'deck-pop-root';
    popRoot.innerHTML = `
      <style>
        #deck-pop-root {
          --pop-fg: #18181b;
          --pop-muted: #6b7280;
          --pop-line: rgba(15, 23, 42, 0.14);
          --pop-card: #f4f4f5;
          --pop-subtle: rgba(15, 23, 42, 0.06);
          --pop-cell-empty: rgba(15, 23, 42, 0.08);
          --foreground: var(--pop-fg);
          --muted-foreground: var(--pop-muted);
          --border: var(--pop-line);
          --card: var(--pop-card);
          font-family: var(--agy-font-family, system-ui, -apple-system, sans-serif);
          color: var(--agy-panel-fg, var(--pop-fg));
          user-select: none;
        }
        #deck-pop-root[data-theme="dark"] {
          --pop-fg: #eceef2;
          --pop-muted: #9ca3af;
          --pop-line: rgba(255, 255, 255, 0.14);
          --pop-card: #222225;
          --pop-subtle: rgba(255, 255, 255, 0.07);
          --pop-cell-empty: rgba(255, 255, 255, 0.10);
          --foreground: var(--pop-fg);
          --muted-foreground: var(--pop-muted);
          --border: var(--pop-line);
          --card: var(--pop-card);
        }
        #deck-pop-root [hidden] { display: none !important; }
        #deck-pop-root .dk-pop {
          display: none;
          position: fixed;
          left: 0;
          bottom: 48px;
          pointer-events: auto;
          box-sizing: border-box;
          min-width: 244px;
          max-width: min(340px, calc(100vw - 16px));
          max-height: calc(100vh - 20px);
          overflow-x: auto;
          overflow-y: auto;
          border-radius: 10px;
          border: 1px solid var(--agy-panel-border, rgba(142, 142, 147, 0.26));
          background: var(--agy-panel-bg, #ffffff);
          -webkit-backdrop-filter: var(--agy-panel-blur, none);
          backdrop-filter: var(--agy-panel-blur, none);
          color: var(--agy-panel-fg, var(--pop-fg));
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.22);
          padding: var(--agy-pad-y, 8px) var(--agy-pad-x, 10px);
          font-size: 12px;
          line-height: 1.4;
          cursor: default;
        }
        #deck-pop-root .dk-pop[data-cols="2"] {
          width: min(600px, calc(100vw - 16px));
          max-width: calc(100vw - 16px);
        }
        #deck-pop-root .dk-pop[data-cols="3"] {
          width: min(936px, calc(100vw - 16px));
          max-width: calc(100vw - 16px);
        }
        #deck-pop-root .dk-pop-cols {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          align-items: stretch;
          gap: 14px;
        }
        #deck-pop-root .dk-pop[data-cols="2"] .dk-pop-cols {
          grid-template-columns: minmax(215px, 236px) minmax(280px, 1fr);
        }
        #deck-pop-root .dk-pop[data-cols="3"] .dk-pop-cols {
          grid-template-columns: minmax(215px, 236px) minmax(290px, 1fr) minmax(290px, 1fr);
        }
        #deck-pop-root .dk-pop-col {
          min-width: 0;
        }
        #deck-pop-root .dk-pop-col-usage:not([hidden]) {
          border-left: 1px solid var(--pop-line);
          padding-left: 14px;
        }
        #deck-pop-root .usage-block {
          display: flex;
          flex-direction: column;
          gap: var(--agy-section-gap, 6px);
          min-width: 0;
          height: 100%;
          container-type: inline-size;
          container-name: usage;
          font-variant-numeric: tabular-nums;
          font-size: 12px;
        }
        #deck-pop-root .usage-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        #deck-pop-root .usage-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; color: var(--foreground); }
        #deck-pop-root .usage-seg { display: inline-flex; flex-shrink: 0; gap: 2px; padding: 2px; border-radius: 6px; background: var(--pop-subtle); border: 1px solid var(--pop-line); }
        #deck-pop-root .usage-seg button { padding: 1px 7px; border: 0; border-radius: 4px; background: transparent; color: var(--muted-foreground); font: inherit; font-size: 11px; cursor: pointer; }
        #deck-pop-root .usage-seg button:hover, #deck-pop-root .usage-seg button[aria-pressed="true"] { color: var(--foreground); }
        #deck-pop-root .usage-seg button[aria-pressed="true"] { background: color-mix(in srgb, var(--foreground) 14%, var(--card)); }
        #deck-pop-root .usage-note, #deck-pop-root .usage-foot, #deck-pop-root .usage-total > span { font-size: 11px; color: var(--muted-foreground); }
        #deck-pop-root .usage-totals { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
        #deck-pop-root .usage-total { display: flex; flex-direction: column; min-width: 0; border-radius: 4px; padding: 1px 2px; }
        #deck-pop-root .usage-total > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #deck-pop-root .usage-total > b { overflow: hidden; text-overflow: ellipsis; font-weight: 600; white-space: nowrap; color: var(--foreground); font-size: 12.5px; }
        #deck-pop-root .usage-heat { --usage-cell: 14px; display: flex; justify-content: space-between; gap: 3px; width: 100%; max-width: 100%; margin: auto 0; padding: 16px 2px 2px 2px; overflow: hidden; }
        #deck-pop-root .usage-heat-col { position: relative; flex: none; display: flex; flex-direction: column; gap: 3px; }
        #deck-pop-root .usage-heat-month { position: absolute; left: 0; top: -15px; font-size: 10px; line-height: 12px; white-space: nowrap; color: var(--muted-foreground); }
        #deck-pop-root .usage-heat-col:nth-last-child(-n+2) .usage-heat-month { left: auto; right: 0; }
        #deck-pop-root .usage-cell { display: block; flex: none; width: var(--usage-cell, 14px); height: var(--usage-cell, 14px); border-radius: 3px; background: var(--pop-cell-empty); }
        #deck-pop-root .usage-cell[data-month-start="true"] { border-radius: 50%; }
        #deck-pop-root .usage-heat[data-scale="week"] .usage-cell { height: calc(7 * var(--usage-cell) + 18px); }
        #deck-pop-root .usage-cell[data-level="1"] { background: color-mix(in srgb, #388bfd 32%, transparent); }
        #deck-pop-root .usage-cell[data-level="2"] { background: color-mix(in srgb, #388bfd 54%, transparent); }
        #deck-pop-root .usage-cell[data-level="3"] { background: color-mix(in srgb, #388bfd 76%, transparent); }
        #deck-pop-root .usage-cell[data-level="4"] { background: #388bfd; }
        @container usage (width < 580px) { #deck-pop-root .usage-heat-col:nth-last-child(n+40) { display: none; } }
        @container usage (width < 440px) { #deck-pop-root .usage-heat-col:nth-last-child(n+27) { display: none; } }
        @container usage (width < 310px) { #deck-pop-root .usage-heat-col:nth-last-child(n+24) { display: none; } }
        @container usage (width < 260px) { #deck-pop-root .usage-heat-col:nth-last-child(n+20) { display: none; } }
        #deck-pop-root .usage-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: auto; }
        #deck-pop-root .usage-foot > :first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #deck-pop-root .usage-legend { display: inline-flex; flex-shrink: 0; align-items: center; gap: 3px; }
        #deck-pop-root .usage-legend .usage-cell { width: 9px; height: 9px; border-radius: 2px; }
        #deck-pop-root .usage-nav { display: flex; align-items: center; gap: 4px; min-height: 20px; font-size: 11px; color: var(--muted-foreground); }
        #deck-pop-root .usage-nav button[data-usage-shift] { flex: none; width: 18px; height: 18px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; font-size: 14px; line-height: 1; cursor: pointer; }
        #deck-pop-root .usage-nav button[data-usage-shift]:hover:enabled { color: var(--foreground); background: var(--pop-subtle); }
        #deck-pop-root .usage-nav button[data-usage-shift]:disabled { opacity: .35; cursor: default; }
        #deck-pop-root .usage-range { flex: 0 1 auto; min-width: 0; display: inline-flex; align-items: center; height: 20px; padding: 0 5px; font-size: 11px; line-height: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #deck-pop-root button.usage-range { gap: 3px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
        #deck-pop-root button.usage-range:hover, #deck-pop-root button.usage-range[aria-expanded="true"] { color: var(--foreground); background: var(--pop-subtle); }
        #deck-pop-root .usage-range-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #deck-pop-root .usage-range-caret { flex: none; font-size: 9px; opacity: .7; transition: transform .14s ease; }
        #deck-pop-root .usage-range[aria-expanded="true"] .usage-range-caret { transform: rotate(180deg); }
        #deck-pop-root .usage-nav-total { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; margin-left: auto; white-space: nowrap; color: var(--foreground); }
        #deck-pop-root .usage-bars { display: flex; gap: 3px; height: 72px; margin-bottom: 14px; border-bottom: 1px solid var(--pop-line); }
        #deck-pop-root .usage-bar { position: relative; flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; }
        #deck-pop-root .usage-bar-stack { display: flex; flex-direction: column-reverse; width: 100%; max-width: 16px; min-height: 2px; border-radius: 2px 2px 0 0; overflow: hidden; }
        #deck-pop-root .usage-bar-x { position: absolute; top: 100%; left: 50%; transform: translateX(-50%); font-size: 9.5px; line-height: 14px; white-space: nowrap; color: var(--muted-foreground); }
        #deck-pop-root .usage-models { display: flex; flex-direction: column; gap: var(--agy-row-gap, 4px); }
        #deck-pop-root .usage-model { display: grid; grid-template-columns: 10px minmax(0, 1fr) auto auto; align-items: center; column-gap: 8px; border-radius: 4px; padding: 1px 2px; }
        #deck-pop-root .usage-dot { width: 10px; height: 10px; border-radius: 3px; }
        #deck-pop-root .usage-model-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #deck-pop-root .usage-model-share { min-width: 30px; text-align: right; color: var(--muted-foreground); }
        #deck-pop-root .usage-model-tokens { min-width: 40px; text-align: right; white-space: nowrap; font-weight: 500; color: var(--foreground); }
        #deck-pop-root .usage-title[data-usage-tip] { cursor: help; }
        #deck-pop-root .usage-total[data-usage-tip], #deck-pop-root .usage-model[data-usage-tip], #deck-pop-root .usage-nav-total[data-usage-tip] { transition: background .1s ease; }
        #deck-pop-root .usage-total[data-usage-tip]:hover, #deck-pop-root .usage-total[data-usage-tip][data-tip-active],
        #deck-pop-root .usage-model[data-usage-tip]:hover, #deck-pop-root .usage-model[data-usage-tip][data-tip-active],
        #deck-pop-root .usage-nav-total[data-usage-tip]:hover, #deck-pop-root .usage-nav-total[data-usage-tip][data-tip-active] { background: var(--pop-subtle); }
        #deck-pop-root .usage-cell[data-usage-tip]:hover, #deck-pop-root .usage-cell[data-usage-tip][data-tip-active] { position: relative; z-index: 1; box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--foreground) 72%, transparent); }
        #deck-pop-root .usage-bar[data-usage-tip] { border-radius: 3px 3px 0 0; transition: background .1s ease; }
        #deck-pop-root .usage-bar[data-usage-tip]:hover, #deck-pop-root .usage-bar[data-usage-tip][data-tip-active] { background: var(--pop-subtle); }
        #deck-pop-root .usage-calendar {
          position: fixed; inset: auto; margin: 0; top: 0; left: 0; z-index: 2147483647;
          pointer-events: auto; box-sizing: border-box; width: 224px; max-width: calc(100vw - 16px);
          padding: 8px; border-radius: 8px; border: 1px solid var(--agy-panel-border, var(--pop-line));
          background: var(--agy-panel-bg, #ffffff); color: var(--agy-panel-fg, var(--pop-fg));
          box-shadow: 0 8px 24px rgba(0, 0, 0, .28), 0 1px 3px rgba(0, 0, 0, .18);
          font-size: 11.5px; font-variant-numeric: tabular-nums;
          backdrop-filter: var(--agy-panel-blur, blur(8px)); -webkit-backdrop-filter: var(--agy-panel-blur, blur(8px));
        }
        #deck-pop-root .usage-cal-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; }
        #deck-pop-root .usage-cal-title { font-weight: 600; font-size: 12px; color: var(--foreground); }
        #deck-pop-root .usage-cal-nav { flex: none; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--muted-foreground); font: inherit; font-size: 14px; line-height: 1; cursor: pointer; }
        #deck-pop-root .usage-cal-nav:hover:enabled { color: var(--foreground); background: var(--pop-subtle); }
        #deck-pop-root .usage-cal-nav:disabled { opacity: .3; cursor: default; }
        #deck-pop-root .usage-cal-weekdays { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; margin-bottom: 3px; text-align: center; font-size: 10px; color: var(--muted-foreground); }
        #deck-pop-root .usage-cal-days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
        #deck-pop-root .usage-cal-months { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
        #deck-pop-root .usage-cal-cell { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 26px; padding: 0; border: 0; border-radius: 5px; background: transparent; color: var(--foreground); font: inherit; font-size: 11px; line-height: 1; cursor: pointer; }
        #deck-pop-root .usage-cal-month { height: 30px; font-size: 11.5px; }
        #deck-pop-root .usage-cal-cell:hover:enabled { background: var(--pop-subtle); }
        #deck-pop-root .usage-cal-cell[data-outside] { color: var(--muted-foreground); opacity: .55; }
        #deck-pop-root .usage-cal-cell[data-in-range] { background: color-mix(in srgb, #388bfd 16%, transparent); }
        #deck-pop-root .usage-cal-cell[data-today] { box-shadow: inset 0 0 0 1px color-mix(in srgb, #388bfd 65%, transparent); }
        #deck-pop-root .usage-cal-cell[data-selected] { background: #388bfd; color: #fff; font-weight: 600; opacity: 1; }
        #deck-pop-root .usage-cal-cell:disabled { opacity: .28; cursor: default; }
        #deck-pop-root .usage-cal-dot { width: 4px; height: 4px; border-radius: 50%; background: #388bfd; margin-top: 2px; flex: none; }
        #deck-pop-root .usage-cal-cell[data-selected] .usage-cal-dot { background: #fff; }
        #deck-pop-root .usage-cal-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--pop-line); font-size: 10.5px; color: var(--muted-foreground); }
        #deck-pop-root .usage-cal-legend { display: inline-flex; align-items: center; gap: 4px; }
        #deck-pop-root .usage-cal-legend .usage-cal-dot { margin-top: 0; }
        #deck-pop-root .usage-cal-today { padding: 2px 6px; border: 0; border-radius: 4px; background: var(--pop-subtle); color: var(--foreground); font: inherit; font-size: 10.5px; cursor: pointer; }
        #deck-pop-root .usage-cal-today:hover:enabled { background: color-mix(in srgb, var(--foreground) 14%, transparent); }
        #deck-pop-root .usage-cal-today:disabled { opacity: .35; cursor: default; }
        #deck-pop-root .usage-tooltip {
          position: fixed; inset: auto; margin: 0; top: 0; left: 0; z-index: 2147483647;
          pointer-events: none; box-sizing: border-box; width: max-content; max-width: min(296px, calc(100vw - 16px));
          padding: 8px 10px; border-radius: 8px; border: 1px solid var(--agy-panel-border, var(--pop-line));
          background: var(--agy-panel-bg, #ffffff); color: var(--agy-panel-fg, var(--pop-fg));
          box-shadow: 0 6px 20px rgba(0, 0, 0, .28), 0 1px 3px rgba(0, 0, 0, .18);
          font-size: 11.5px; line-height: 1.45; font-variant-numeric: tabular-nums;
          backdrop-filter: var(--agy-panel-blur, blur(8px)); -webkit-backdrop-filter: var(--agy-panel-blur, blur(8px));
        }
        #deck-pop-root .usage-tip-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
        #deck-pop-root .usage-tip-title { font-weight: 600; color: var(--foreground); white-space: nowrap; }
        #deck-pop-root .usage-tip-meta { font-size: 11px; color: var(--muted-foreground); white-space: nowrap; }
        #deck-pop-root .usage-tip-total { margin-top: 2px; font-size: 12.5px; font-weight: 600; color: var(--foreground); }
        #deck-pop-root .usage-tip-rows { display: flex; flex-direction: column; gap: 2px; margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--pop-line); }
        #deck-pop-root .usage-tip-rows:first-child { margin-top: 0; padding-top: 0; border-top: 0; }
        #deck-pop-root .usage-tip-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        #deck-pop-root .usage-tip-k { display: inline-flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted-foreground); }
        #deck-pop-root .usage-tip-dot { width: 7px; height: 7px; border-radius: 2px; flex: none; }
        #deck-pop-root .usage-tip-v { flex: none; font-weight: 500; color: var(--foreground); white-space: nowrap; }
        #deck-pop-root .usage-tip-foot { margin-top: 6px; padding-top: 5px; border-top: 1px solid var(--pop-line); font-size: 10.5px; color: var(--muted-foreground); overflow-wrap: anywhere; }
        #deck-pop-root .usage-tip-prose { color: var(--foreground); overflow-wrap: anywhere; }
        #deck-pop-root[data-panel-transparent="full"] .dk-pop { box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08); }
        #deck-pop-root[data-panel-shadow="none"] .dk-pop { box-shadow: none; }
        #deck-pop-root[data-panel-shadow="subtle"] .dk-pop { box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16); }
        #deck-pop-root.open > .dk-pop,
        #deck-pop-root.pinned > .dk-pop {
          display: block;
        }
        #deck-pop-root[data-panel-animation="fast"].open > .dk-pop { animation: dk-fade 120ms ease; }
        #deck-pop-root[data-panel-animation="slow"].open > .dk-pop { animation: dk-fade 240ms ease; }
        @keyframes dk-fade { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes dk-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        #deck-pop-root .dk-panel-content {
          display: flex;
          flex-direction: column;
          gap: var(--agy-section-gap, 6px);
        }
        #deck-pop-root .dk-pop-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          min-height: 18px;
        }
        #deck-pop-root .dk-pop-stale {
          font-size: 11px;
          color: var(--pop-muted);
        }
        #deck-pop-root .dk-pop-refresh {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 20px;
          height: 20px;
          padding: 0;
          border: none;
          border-radius: 4px;
          background: transparent;
          color: var(--pop-muted);
          cursor: pointer;
        }
        #deck-pop-root .dk-pop-refresh:hover {
          background: rgba(142, 142, 147, 0.18);
          color: var(--agy-panel-fg, inherit);
        }
        #deck-pop-root .dk-pop-refresh svg { width: 12px; height: 12px; }
        #deck-pop-root .dk-pop-refresh.spinning svg { animation: dk-spin 700ms linear infinite; }
        #deck-pop-root .dk-reset-news {
          font-size: 11px;
          padding: 5px 7px;
          border-radius: 6px;
          background: rgba(96, 165, 250, 0.10);
          border: 1px solid rgba(96, 165, 250, 0.22);
          color: var(--agy-panel-fg, inherit);
        }
        #deck-pop-root .dk-reset-news a {
          color: #3b82f6;
          text-decoration: none;
        }
        #deck-pop-root[data-theme="dark"] .dk-reset-news a { color: #60a5fa; }
        #deck-pop-root .dk-reset-news a:hover { text-decoration: underline; }
        #deck-pop-root .dk-reset-source { font-size: 10px; opacity: 0.78; }
        #deck-pop-root .dk-q-group {
          display: flex;
          flex-direction: column;
          gap: var(--agy-row-gap, 4px);
          padding-top: 4px;
          border-top: 1px solid rgba(142, 142, 147, 0.16);
        }
        #deck-pop-root .dk-q-group:first-of-type { border-top: none; padding-top: 0; }
        #deck-pop-root[data-highlight-active-model="true"] .dk-q-group[data-active="false"] { opacity: 0.62; }
        #deck-pop-root .dk-q-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: 11.5px;
          font-weight: 600;
        }
        #deck-pop-root .dk-q-title-main {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }
        #deck-pop-root .dk-q-daily {
          font-size: 10.5px;
          font-weight: 500;
          font-variant-numeric: tabular-nums;
          color: var(--pop-muted);
          padding: 1px 6px;
          border-radius: 999px;
          background: rgba(142, 142, 147, 0.12);
          white-space: nowrap;
        }
        #deck-pop-root .dk-q-daily[data-critical="true"] {
          color: var(--agy-q-critical, #e51919);
          font-weight: 600;
          background: rgba(229, 25, 25, 0.12);
        }
        #deck-pop-root .dk-q-active {
          display: none;
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: currentColor;
        }
        #deck-pop-root[data-highlight-active-model="true"] .dk-q-group[data-active="true"] .dk-q-active { display: inline-block; }
        #deck-pop-root .dk-q-row {
          display: grid;
          grid-template-columns: minmax(46px, auto) 1fr auto;
          align-items: center;
          gap: 8px;
          font-size: 11.5px;
        }
        #deck-pop-root .dk-q-label { color: var(--pop-muted); }
        #deck-pop-root .dk-q-right {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        #deck-pop-root .dk-q-pct {
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          color: var(--agy-q-normal, #18181b);
        }
        #deck-pop-root .dk-q-pct[data-tone="normal"] { color: var(--agy-q-normal, #18181b); }
        #deck-pop-root .dk-q-pct[data-tone="warning"] { color: var(--agy-q-warning, #eab308); }
        #deck-pop-root .dk-q-pct[data-tone="critical"] { color: var(--agy-q-critical, #e51919); }
        #deck-pop-root .dk-q-meter {
          display: inline-flex;
          width: 56px;
          height: 5px;
          border-radius: 999px;
          background: rgba(142, 142, 147, 0.24);
          overflow: hidden;
        }
        #deck-pop-root .dk-q-meter > span {
          display: block;
          height: 100%;
          border-radius: inherit;
        }
        #deck-pop-root .dk-q-mid {
          font-variant-numeric: tabular-nums;
          color: var(--pop-muted);
          text-align: right;
          min-width: 44px;
        }
      </style>
      <div class="dk-pop dk-quota-pop" data-el="quotaPop" data-cols="1">
        <div class="dk-pop-cols" data-el="popCols">
          <div class="dk-pop-col dk-pop-col-quota" data-el="quotaCol"></div>
          <div class="dk-pop-col dk-pop-col-usage usage-block" data-usage-block="activity" hidden></div>
          <div class="dk-pop-col dk-pop-col-usage usage-block" data-usage-block="models" hidden></div>
        </div>
      </div>
      <div class="usage-calendar" data-el="usageCal" role="dialog" aria-modal="false" hidden></div>
      <div class="usage-tooltip" data-el="usageTip" role="tooltip" hidden></div>
    `;
    popShadow.appendChild(popRoot);
    document.body.appendChild(popHost);
    host._popHost = popHost;
    host._popRoot = popRoot;

    let nativeStyle = document.getElementById('agy-capsule-native-layout');
    if (!nativeStyle) {
      nativeStyle = document.createElement('style');
      nativeStyle.id = 'agy-capsule-native-layout';
      document.head.appendChild(nativeStyle);
    }
    nativeStyle.textContent = `
      .dk-fl-squeezed { min-width: 0 !important; }
      .dk-model-squeezed { min-width: 0 !important; flex-shrink: 1 !important; overflow: hidden !important; }
      .dk-model-squeezed-hard { max-width: 112px !important; }
      .dk-native-ctx-merged {
        width: auto !important;
        min-width: 28px !important;
        padding-left: 6px !important;
        padding-right: 7px !important;
        gap: 4px !important;
        border-radius: 9999px !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
    `;

    shadow.appendChild(root);
    footerLeft.appendChild(host);

    const grpQuota = root.querySelector('[data-el="grpQuota"]');
    const pill = grpQuota.querySelector('.dk-pill');
    const pop = popRoot.querySelector('[data-el="quotaPop"]');
    const usageCalEl = popRoot.querySelector('[data-el="usageCal"]');
    const usageTipEl = popRoot.querySelector('[data-el="usageTip"]');
    const btnRefresh = root.querySelector('[data-el="btnRefresh"]');
    let closeTimer = null;

    const usageUi = createUsagePresentation(presentation.formatTokens, presentation.escapeHtml);
    const usageState = root._usageState = {
      ui: usageUi, scale: 'day', period: 'day', anchor: null, calendarOpen: false, calendarCursor: null,
      keys: { activity: null, models: null }, tipTarget: null, data: null, dailyWeeklyHistory: null, prefs: null, language: 'zh-CN',
    };

    const hideUsageTip = () => {
      if (usageState.tipTarget) {
        usageState.tipTarget.removeAttribute('data-tip-active');
        usageState.tipTarget = null;
      }
      if (usageTipEl) usageTipEl.hidden = true;
    };
    const positionUsageTip = (target) => {
      if (!usageTipEl || usageTipEl.hidden || !target) return;
      const rect = target.getBoundingClientRect();
      const box = usageTipEl.getBoundingClientRect();
      const pad = 8, gap = 6;
      const vw = window.innerWidth || 320, vh = window.innerHeight || 500;
      let top = rect.top - box.height - gap;
      if (top < pad) top = rect.bottom + gap;
      top = Math.max(pad, Math.min(vh - box.height - pad, top));
      let left = rect.left + rect.width / 2 - box.width / 2;
      left = Math.max(pad, Math.min(vw - box.width - pad, left));
      usageTipEl.style.left = Math.round(left) + 'px';
      usageTipEl.style.top = Math.round(top) + 'px';
    };
    const showUsageTip = (target) => {
      if (!usageTipEl) return;
      const raw = target?.getAttribute?.('data-usage-tip');
      if (!raw) { hideUsageTip(); return; }
      if (usageState.tipTarget !== target) {
        if (usageState.tipTarget) usageState.tipTarget.removeAttribute('data-tip-active');
        usageState.tipTarget = target;
        target.setAttribute('data-tip-active', '');
        usageTipEl.innerHTML = usageUi.tooltipHtml(raw);
      }
      usageTipEl.hidden = false;
      positionUsageTip(target);
    };
    const positionUsageCal = () => {
      const anchor = pop.querySelector('[data-usage-calendar-toggle]');
      if (!usageCalEl || usageCalEl.hidden || !anchor) return;
      const rect = anchor.getBoundingClientRect();
      const box = usageCalEl.getBoundingClientRect();
      const pad = 8, gap = 6;
      const vw = window.innerWidth || 320, vh = window.innerHeight || 500;
      let top = rect.bottom + gap;
      if (top + box.height > vh - pad && rect.top - gap - box.height >= pad) top = rect.top - box.height - gap;
      top = Math.max(pad, Math.min(vh - box.height - pad, top));
      let left = rect.left;
      left = Math.max(pad, Math.min(vw - box.width - pad, left));
      usageCalEl.style.left = Math.round(left) + 'px';
      usageCalEl.style.top = Math.round(top) + 'px';
    };
    const renderUsageCal = () => {
      if (!usageCalEl) return;
      if (!usageState.calendarOpen || !usageState.data || usageState.prefs?.showModelUsage === false || usageState.period === 'month') {
        usageCalEl.hidden = true;
        return;
      }
      usageCalEl.innerHTML = usageUi.calendarHtml(usageState.data, {
        today: usageUi.localDay(Date.now()),
        period: usageState.period,
        anchor: usageState.anchor,
        cursor: usageState.calendarCursor,
        language: usageState.language,
      });
      usageCalEl.hidden = false;
      positionUsageCal();
    };
    const closeUsageCal = (redraw = true) => {
      if (!usageState.calendarOpen) return;
      usageState.calendarOpen = false;
      usageState.calendarCursor = null;
      if (usageCalEl) usageCalEl.hidden = true;
      if (redraw) root._renderUsagePanels?.();
    };

    const positionPop = () => {
      if (!popRoot.classList.contains('open') && !popRoot.classList.contains('pinned')) return;
      const r = pill.getBoundingClientRect();
      if (r.width <= 0 && r.height <= 0) return;
      const margin = 8;
      const pr = pop.getBoundingClientRect();
      const popW = pr.width || 250;
      const popH = pr.height || 180;
      const bottom = Math.max(margin, window.innerHeight - r.top + 8);
      if (window.innerHeight - bottom - popH < margin) {
        pop.style.bottom = '';
        pop.style.top = margin + 'px';
      } else {
        pop.style.top = '';
        pop.style.bottom = Math.round(bottom) + 'px';
      }
      const left = Math.max(margin, Math.min(r.left, window.innerWidth - popW - margin));
      pop.style.left = Math.round(left) + 'px';
      if (usageState.calendarOpen) positionUsageCal();
    };
    root._positionPop = positionPop;

    const isPopVisible = () => popRoot.classList.contains('open') || popRoot.classList.contains('pinned');
    const sameUsageKey = (prev, next) => Boolean(prev)
      && prev.data === next.data
      && prev.history === next.history
      && prev.today === next.today
      && prev.language === next.language
      && prev.scale === next.scale
      && prev.period === next.period
      && prev.anchor === next.anchor
      && prev.calendarOpen === next.calendarOpen
      && prev.showUnread === next.showUnread;

    const renderUsagePanels = (force = false) => {
      if (!force && !isPopVisible()) return;
      const showActivity = usageState.prefs?.showUsageActivity !== false;
      const showModels = usageState.prefs?.showModelUsage !== false;
      const cols = 1 + (showActivity ? 1 : 0) + (showModels ? 1 : 0);
      pop.dataset.cols = String(cols);
      if (!showModels) closeUsageCal(false);
      const today = usageUi.localDay(Date.now());
      const language = usageState.language;
      const common = { today, language };
      const showUnread = !showActivity;
      const views = {
        activity: { ...common, scale: usageState.scale },
        models: { ...common, period: usageState.period, anchor: usageState.anchor, calendarOpen: usageState.calendarOpen, showUnread, dailyWeeklyHistory: usageState.dailyWeeklyHistory },
      };
      const keys = {
        activity: { data: usageState.data, history: null, today, language, scale: usageState.scale, period: '', anchor: null, calendarOpen: false, showUnread: false },
        models: { data: usageState.data, history: usageState.dailyWeeklyHistory, today, language, scale: '', period: usageState.period, anchor: usageState.anchor, calendarOpen: usageState.calendarOpen, showUnread },
      };
      for (const [name, enabled] of [['activity', showActivity], ['models', showModels]]) {
        const block = pop.querySelector(`[data-usage-block="${name}"]`);
        if (!block) continue;
        if (block.hidden === enabled) block.hidden = !enabled;
        if (!enabled) continue;
        if (sameUsageKey(usageState.keys[name], keys[name])) continue;
        usageState.keys[name] = keys[name];
        hideUsageTip();
        block.innerHTML = name === 'activity'
          ? usageUi.activityHtml(usageState.data, views.activity)
          : usageUi.modelsHtml(usageState.data, views.models);
      }
      if (usageState.calendarOpen) renderUsageCal();
      positionPop();
    };
    root._renderUsagePanels = renderUsagePanels;

    const flushPopContent = () => {
      const quotaCol = popRoot.querySelector('[data-el="quotaCol"]');
      if (quotaCol && root._popQuotaDirty && root._popQuotaHtml !== undefined) {
        if (quotaCol.innerHTML !== root._popQuotaHtml) {
          quotaCol.innerHTML = root._popQuotaHtml;
          const popRefresh = quotaCol.querySelector('[data-action="refresh"]');
          if (popRefresh) popRefresh.title = root._popRefreshTip || '';
          if (root._popDetailLabels) presentation.applyQuotaTooltips(quotaCol, root._popDetailLabels);
        }
        root._popQuotaDirty = false;
      }
      renderUsagePanels(true);
    };
    root._flushPopContent = flushPopContent;

    const closePinned = () => {
      hideUsageTip();
      closeUsageCal(false);
      grpQuota.classList.remove('pinned', 'open');
      popRoot.classList.remove('pinned', 'open');
      pill.setAttribute('aria-expanded', 'false');
    };
    root._closePinned = closePinned;

    const openHover = () => {
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      grpQuota.classList.add('open');
      popRoot.classList.add('open');
      pill.setAttribute('aria-expanded', 'true');
      flushPopContent();
      positionPop();
      root._refreshCountdowns?.();
    };
    const scheduleClose = () => {
      if (grpQuota.classList.contains('pinned')) return;
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (!grpQuota.classList.contains('pinned')) {
          hideUsageTip();
          closeUsageCal(false);
          grpQuota.classList.remove('open');
          popRoot.classList.remove('open');
          pill.setAttribute('aria-expanded', 'false');
        }
      }, 140);
    };

    grpQuota.addEventListener('mouseenter', openHover);
    grpQuota.addEventListener('mouseleave', scheduleClose);
    pop.addEventListener('mouseenter', openHover);
    pop.addEventListener('mouseleave', scheduleClose);
    usageCalEl?.addEventListener('mouseenter', openHover);
    usageCalEl?.addEventListener('mouseleave', scheduleClose);
    pill.addEventListener('click', event => {
      event.stopPropagation();
      const willPin = !grpQuota.classList.contains('pinned');
      if (!willPin) {
        hideUsageTip();
        closeUsageCal(false);
      }
      grpQuota.classList.toggle('pinned', willPin);
      grpQuota.classList.toggle('open', willPin);
      popRoot.classList.toggle('pinned', willPin);
      popRoot.classList.toggle('open', willPin);
      pill.setAttribute('aria-expanded', String(willPin));
      if (willPin) {
        flushPopContent();
        positionPop();
        root._refreshCountdowns?.();
      }
    });

    const fireRefresh = (btnEl) => {
      window.__agyCapsuleQuotaManualRefresh?.();
      for (const el of [btnRefresh, btnEl].filter(Boolean)) {
        el.classList.add('spinning');
        clearTimeout(el._spinTimer);
        el._spinTimer = setTimeout(() => el.classList.remove('spinning'), 1100);
      }
    };
    btnRefresh.addEventListener('click', event => {
      event.stopPropagation();
      fireRefresh(btnRefresh);
    });
    usageCalEl?.addEventListener('click', event => {
      event.stopPropagation();
      const calControl = event.target?.closest?.('[data-usage-cal-nav], [data-usage-cal-pick], [data-usage-cal-today]');
      if (!calControl || calControl.disabled) return;
      const today = usageUi.localDay(Date.now());
      const earliest = (usageState.data?.days || []).find(item => item?.date && item.date <= today)?.date || '2000-01-01';
      if (calControl.dataset.usageCalNav) {
        const delta = Number(calControl.dataset.usageCalNav) || 0;
        if (usageState.period === 'week') {
          const maxYear = Number(today.slice(0, 4));
          const minYear = Math.min(maxYear, Number(earliest.slice(0, 4)));
          const cur = Number(String(usageState.calendarCursor || (usageState.anchor || today).slice(0, 4)).slice(0, 4));
          usageState.calendarCursor = String(Math.max(minYear, Math.min(maxYear, cur + delta)));
        } else {
          const maxYm = today.slice(0, 7);
          const minYm = earliest.slice(0, 7) < maxYm ? earliest.slice(0, 7) : maxYm;
          const cur = usageState.calendarCursor || (usageState.anchor || today).slice(0, 7);
          const next = usageUi.addMonths(cur, delta);
          usageState.calendarCursor = next > maxYm ? maxYm : next < minYm ? minYm : next;
        }
        renderUsageCal();
        return;
      }
      if (calControl.dataset.usageCalPick) {
        const picked = calControl.dataset.usageCalPick;
        usageState.anchor = picked >= today ? null : picked;
        closeUsageCal(false);
        renderUsagePanels();
        return;
      }
      if ('usageCalToday' in calControl.dataset) {
        usageState.anchor = null;
        closeUsageCal(false);
        renderUsagePanels();
      }
    });
    pop.addEventListener('click', event => {
      const target = event.target?.closest?.('[data-action="refresh"]');
      if (target) {
        event.stopPropagation();
        fireRefresh(target);
        return;
      }
      const control = event.target?.closest?.('[data-usage-scale], [data-usage-period], [data-usage-shift], [data-usage-calendar-toggle]');
      if (!control || control.disabled) {
        if (usageState.calendarOpen) closeUsageCal();
        return;
      }
      event.stopPropagation();
      if ('usageCalendarToggle' in control.dataset) {
        if (usageState.calendarOpen) {
          closeUsageCal();
        } else if (usageState.data && usageState.prefs?.showModelUsage !== false && usageState.period !== 'month') {
          hideUsageTip();
          const today = usageUi.localDay(Date.now());
          const effective = usageState.anchor || today;
          usageState.calendarOpen = true;
          usageState.calendarCursor = usageState.period === 'week' ? effective.slice(0, 4) : effective.slice(0, 7);
          renderUsagePanels();
        }
        return;
      }
      const { usageScale, usagePeriod, usageShift } = control.dataset;
      if (usageScale) usageState.scale = usageScale;
      if (usagePeriod) { usageState.period = usagePeriod; usageState.anchor = null; closeUsageCal(false); }
      if (usageShift) {
        const today = usageUi.localDay(Date.now());
        const next = usageUi.stepAnchor(usageState.anchor || today, usageState.period, Number(usageShift), today);
        usageState.anchor = next >= today ? null : next;
        closeUsageCal(false);
      }
      renderUsagePanels();
    });
    pop.addEventListener('pointerover', event => {
      const target = event.target?.closest?.('[data-usage-tip]');
      if (target) showUsageTip(target);
    });
    pop.addEventListener('pointerout', event => {
      const target = event.target?.closest?.('[data-usage-tip]');
      if (!target) return;
      const related = event.relatedTarget?.closest?.('[data-usage-tip]');
      if (related !== target) hideUsageTip();
    });
    pop.addEventListener('scroll', () => {
      hideUsageTip();
      if (usageState.calendarOpen) closeUsageCal();
    }, { passive: true });

    const onDocClick = event => {
      if (!grpQuota.classList.contains('pinned')) return;
      const path = event.composedPath?.() || [];
      if (!path.includes(grpQuota) && !path.includes(pop) && (!usageCalEl || !path.includes(usageCalEl))) closePinned();
    };
    const onKeyDown = event => {
      if (event.key === 'Escape' && (grpQuota.classList.contains('pinned') || usageState.calendarOpen)) closePinned();
    };
    const onViewportChange = () => {
      if (popRoot.classList.contains('open') || popRoot.classList.contains('pinned')) {
        hideUsageTip();
        positionPop();
      }
    };
    document.addEventListener('click', onDocClick, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onViewportChange, true);
    window.addEventListener('scroll', onViewportChange, true);

    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { root._scheduleLayout?.(); onViewportChange(); }) : null;
    if (ro && footerLeft.parentElement) ro.observe(footerLeft.parentElement);

    host._dispose = () => {
      if (closeTimer) clearTimeout(closeTimer);
      clearTimeout(root._layoutTimer);
      hideUsageTip();
      closeUsageCal(false);
      document.removeEventListener('click', onDocClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onViewportChange, true);
      window.removeEventListener('scroll', onViewportChange, true);
      ro?.disconnect();
      footerLeft.classList.remove('dk-fl-squeezed');
      for (const child of footerLeft.children) {
        child.classList.remove('dk-model-squeezed', 'dk-model-squeezed-hard');
      }
      popHost.remove();
      host._ctxHost?._mergedBtn?.classList?.remove('dk-native-ctx-merged');
      if (host._ctxHost) host._ctxHost._mergedBtn = null;
      host._ctxHost?.remove();
      host._ctxHost = null;
      host.remove();
    };
  } else {
    shadow = host.shadowRoot;
  }

  const root = shadow.getElementById('deck-metrics-strip');
  const popHost = host._popHost;
  const popRoot = host._popRoot;
  const labels = presentation.apply(root, d.prefs);
  const detailLang = presentation.detailLocale(d.prefs);
  const detailLabels = presentation.dictionaries[detailLang] || presentation.dictionaries['zh-CN'];
  if (popRoot) presentation.apply(popRoot, d.prefs, { language: detailLang });
  const visual = presentation.appearance(d.prefs);
  root.querySelector('[data-el="segGemini"]').dataset.quotaStyle = visual.footerGeminiStyle;
  root.querySelector('[data-el="segClaude"]').dataset.quotaStyle = visual.footerClaudeStyle;
  root._deckData = d;
  const ctxView = options?.view || footerLeft.closest('[data-testid="conversation-view"]') || null;
  const ctxPrimary = options?.primary !== false;
  host._ctxHost = mountContextBadge(footerLeft, ctxView, ctxPrimary, d, host._ctxHost || null);

  // 应用字体大小与字重
  const fs = d.prefs?.footerFontSize;
  if (fs && fs !== 'auto') root.style.setProperty('--agy-footer-font-size', fs + 'px');
  else root.style.removeProperty('--agy-footer-font-size');
  const fw = d.prefs?.footerFontWeight;
  if (fw && fw !== 'auto') root.style.setProperty('--agy-footer-font-weight', fw);
  else root.style.removeProperty('--agy-footer-font-weight');

  const showCapsule = d.prefs?.showQuotaCapsule !== false && !d.cloudPaygo && !d.hideQuota;
  host.hidden = !showCapsule;
  host.style.display = showCapsule ? 'contents' : 'none';
  if (popHost) popHost.style.display = showCapsule ? '' : 'none';
  if (!showCapsule) {
    root._closePinned?.();
    return 'hidden';
  }

  const grpQuota = root.querySelector('[data-el="grpQuota"]');
  const quotaPill = grpQuota.querySelector('.dk-pill');
  const btnRefresh = root.querySelector('[data-el="btnRefresh"]');
  quotaPill.setAttribute('aria-label', [detailLabels.quota, d.staleNote].filter(Boolean).join(' · '));
  quotaPill.toggleAttribute('data-stale', d.isStale === true);
  const refreshTip = [detailLabels.refreshNow || 'Refresh quota', d.staleNote].filter(Boolean).join(' · ');
  btnRefresh.title = refreshTip;
  btnRefresh.setAttribute('aria-label', detailLabels.refreshNow || 'Refresh quota');

  root._popQuotaHtml = d.quotaHtml;
  root._popRefreshTip = refreshTip;
  root._popDetailLabels = detailLabels;
  root._popQuotaDirty = true;
  const uState = root._usageState;
  if (uState) {
    uState.data = d.usageData ?? null;
    uState.dailyWeeklyHistory = d.dailyWeeklyHistory || null;
    uState.prefs = d.prefs || null;
    uState.language = detailLang;
  }
  if (popRoot && (popRoot.classList.contains('open') || popRoot.classList.contains('pinned'))) {
    root._flushPopContent?.();
  }

  const setMeter = (elKey, pctText, frac, prefs, windowKind = '5h', dailyBurnPct = 0) => {
    const box = root.querySelector(`[data-el="${elKey}"]`);
    if (!box) return;
    const pctEl = box.querySelector('[data-pct]');
    const fillEl = box.querySelector('[data-fill]');
    const barEl = box.querySelector('[data-bar]');
    if (pctEl && pctEl.textContent !== pctText) pctEl.textContent = pctText;
    const valid = Number.isFinite(frac);
    const width = valid ? Math.max(0, Math.min(100, Math.round(frac * 100))) + '%' : '0%';
    const tone = valid ? presentation.quotaBucketTone(frac, prefs, { window: windowKind, dailyBurnPct }) : 'normal';
    const color = valid ? presentation.toneColor(tone, prefs) : 'rgba(142,142,147,0.5)';
    const rgb = valid ? presentation.toneRgb(tone, prefs) : '142, 142, 147';
    box.dataset.tone = tone;
    box.style.setProperty('--q-color', color);
    box.style.setProperty('--q-rgb', rgb);
    if (fillEl) fillEl.style.width = width;
    if (barEl) barEl.style.width = width;
  };

  const applyModelQuota = () => {
    let mt = '';
    for (const child of footerLeft.children) {
      if (child !== host && child.textContent) mt += ' ' + child.textContent.trim();
    }
    mt = mt.trim().toLowerCase();
    const cur = root._deckData || d;
    const { gemini, claude } = resolveFooterPools(cur.quotaSummaryGroups || [], mt, cur.prefs);
    root._matchedPools = { gemini, claude };

    const activePools = new Set(claude ? [claude.rawName] : [gemini?.rawName].filter(Boolean));
    if (popRoot) {
      for (const group of popRoot.querySelectorAll('.dk-q-group')) {
        group.dataset.active = activePools.has(group.dataset.pool) ? 'true' : 'false';
      }
    }

    const hideAbsent = cur.prefs?.hideUnavailableQuota === true;
    // 左段 Gemini（常驻）
    const g5h = gemini?.q5h || '--%';
    const gWk = gemini?.qWk || '--%';
    setMeter('meterG5h', g5h, gemini?.frac5h ?? null, cur.prefs, '5h', 0);
    setMeter('meterGWk', gWk, gemini?.fracWk ?? null, cur.prefs, 'weekly', gemini?.dailyBurnWk ?? 0);
    const pair5h = root.querySelector('[data-el="pair5h"]');
    const pairWk = root.querySelector('[data-el="pairWk"]');
    const dotG = root.querySelector('[data-el="dotG"]');
    pair5h.hidden = hideAbsent && g5h === '--%' && gWk !== '--%';
    pairWk.hidden = hideAbsent && gWk === '--%' && g5h !== '--%';
    if (dotG) dotG.hidden = pair5h.hidden || pairWk.hidden;

    // 右段 Claude/GPT（仅选中 Claude/GPT 时显示）
    const segClaude = root.querySelector('[data-el="segClaude"]');
    const segSep = root.querySelector('[data-el="segSep"]');
    if (claude) {
      const c5h = claude.q5h || '--%';
      const cWk = claude.qWk || '--%';
      setMeter('meterC5h', c5h, claude.frac5h ?? null, cur.prefs, '5h', 0);
      setMeter('meterCWk', cWk, claude.fracWk ?? null, cur.prefs, 'weekly', claude.dailyBurnWk ?? 0);
      const pairC5h = root.querySelector('[data-el="pairC5h"]');
      const pairCWk = root.querySelector('[data-el="pairCWk"]');
      const dotC = root.querySelector('[data-el="dotC"]');
      pairC5h.hidden = hideAbsent && c5h === '--%' && cWk !== '--%';
      pairCWk.hidden = hideAbsent && cWk === '--%' && c5h !== '--%';
      if (dotC) dotC.hidden = pairC5h.hidden || pairCWk.hidden;
      segClaude.hidden = false;
      segSep.hidden = false;
    } else {
      segClaude.hidden = true;
      segSep.hidden = true;
    }

    refreshCountdowns();
    root._lastModelText = mt;
    return mt;
  };

  const refreshCountdowns = () => {
    const cur = root._deckData || d;
    const now = Date.now();
    const gemini = root._matchedPools?.gemini;
    const claude = root._matchedPools?.claude;
    const showCd = cur.prefs?.showCountdownInFooter !== false;
    const setCd = (key, iso) => {
      const el = root.querySelector(`[data-k="${key}"]`);
      if (!el) return;
      const text = showCd && iso ? presentation.formatReset(iso, cur.prefs, now) : '';
      el.hidden = !text;
      if (text && el.textContent !== text) el.textContent = text;
    };
    setCd('cd5h', gemini?.reset5h);
    setCd('cdWk', gemini?.resetWk);
    setCd('cdC5h', claude?.reset5h);
    setCd('cdCWk', claude?.resetWk);

    // 同步悬停 title
    const detailLang = presentation.detailLocale(cur.prefs);
    const dict = presentation.dictionaries[detailLang] || presentation.dictionaries['zh-CN'];
    const pair5h = root.querySelector('[data-el="pair5h"]');
    const pairWk = root.querySelector('[data-el="pairWk"]');
    if (pair5h && gemini) {
      pair5h.title = `${gemini.title} ${dict.fiveHours}: ${gemini.q5h}` + (gemini.reset5h ? ` · ${presentation.quotaTooltip({ window: '5h', resetTime: gemini.reset5h }, dict)}` : '');
    }
    if (pairWk && gemini) {
      const wkTip = presentation.quotaTooltip({ window: 'weekly', resetTime: gemini.resetWk, dailyBurnPct: gemini.dailyBurnWk, dailyBurnCritical: gemini.dailyBurnCriticalWk }, dict);
      pairWk.title = `${gemini.title} ${dict.weekly}: ${gemini.qWk}` + (wkTip ? ` · ${wkTip}` : '');
    }
    const pairC5h = root.querySelector('[data-el="pairC5h"]');
    const pairCWk = root.querySelector('[data-el="pairCWk"]');
    if (pairC5h && claude) {
      pairC5h.title = `${claude.title} ${dict.fiveHours}: ${claude.q5h}` + (claude.reset5h ? ` · ${presentation.quotaTooltip({ window: '5h', resetTime: claude.reset5h }, dict)}` : '');
    }
    if (pairCWk && claude) {
      const cWkTip = presentation.quotaTooltip({ window: 'weekly', resetTime: claude.resetWk, dailyBurnPct: claude.dailyBurnWk, dailyBurnCritical: claude.dailyBurnCriticalWk }, dict);
      pairCWk.title = `${claude.title} ${dict.weekly}: ${claude.qWk}` + (cWkTip ? ` · ${cWkTip}` : '');
    }

    // 若详情浮层当前展开，顺便刷新浮层内倒计时
    if (popRoot && (popRoot.classList.contains('open') || popRoot.classList.contains('pinned'))) {
      for (const el of popRoot.querySelectorAll('[data-reset-time]')) {
        const iso = el.dataset.resetTime;
        if (!iso) continue;
        const next = presentation.formatReset(iso, cur.prefs, now, detailLang);
        if (el.textContent !== next) el.textContent = next;
      }
    }
  };

  root._applyModelQuota = applyModelQuota;
  root._refreshCountdowns = refreshCountdowns;

  // 窄窗口自适应：优先隐藏 Claude/GPT，绝不隐藏 Gemini 和刷新按钮。
  const adjustLayout = () => {
    if (root._adjustingLayout) return;
    root._adjustingLayout = true;
    try {
      const footer = footerLeft.parentElement;
      if (!footer) return;
      const footerRect = footer.getBoundingClientRect();
      if (footerRect.width <= 0) return;
      const visible = el => {
        const st = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      };
      const children = Array.from(footerLeft.children);
      const nativeChildren = children.slice(0, children.indexOf(host)).filter(el => !el.hasAttribute?.('data-agy-capsule-ctx') && (visible(el) || el.classList.contains('dk-model-squeezed')));
      const modeClasses = ['dk-hide-c-wk-cd', 'dk-hide-c-wk', 'dk-hide-claude', 'dk-compact'];
      const modes = [
        { classes: [], compress: '' },
        { classes: ['dk-hide-c-wk-cd'], compress: '' },
        { classes: ['dk-hide-c-wk'], compress: '' },
        { classes: ['dk-hide-claude'], compress: '' },
        { classes: ['dk-hide-claude', 'dk-compact'], compress: '' },
        { classes: ['dk-hide-claude', 'dk-compact'], compress: 'soft' },
        { classes: ['dk-hide-claude', 'dk-compact'], compress: 'hard' },
      ];

      const leftRect = footerLeft.getBoundingClientRect();
      const rightControls = Array.from(footer.children).filter(el => {
        if (el === footerLeft || !visible(el)) return false;
        const rect = el.getBoundingClientRect();
        return rect.bottom > leftRect.top + 2 && rect.top < leftRect.bottom - 2;
      });
      const footerCs = getComputedStyle(footer);
      const footerRightEdge = footerRect.right - (parseFloat(footerCs.paddingRight) || 0);
      const rightLimit = rightControls.length > 0
        ? Math.min(...rightControls.map(el => el.getBoundingClientRect().left)) - 4
        : footerRightEdge;
      const layoutSig = `${Math.round(footerRect.width)}|${Math.round(rightLimit)}|${root._lastModelText || ''}|${host.hidden ? 0 : 1}|${root.querySelector('[data-el="segClaude"]')?.hidden ? 0 : 1}`;
      if (root._lastLayoutSig === layoutSig) return;
      root._lastLayoutSig = layoutSig;

      for (const mode of modes) {
        for (const cls of modeClasses) root.classList.toggle(cls, mode.classes.includes(cls));
        footerLeft.classList.toggle('dk-fl-squeezed', Boolean(mode.compress));
        for (const el of nativeChildren) {
          el.classList.toggle('dk-model-squeezed', Boolean(mode.compress));
          el.classList.toggle('dk-model-squeezed-hard', mode.compress === 'hard');
        }
        const r = root.getBoundingClientRect();
        if (r.right <= rightLimit + 1) break;
      }
    } finally {
      root._adjustingLayout = false;
    }
  };
  root._scheduleLayout = () => {
    clearTimeout(root._layoutTimer);
    root._layoutTimer = setTimeout(adjustLayout, 40);
  };

  const modelText = applyModelQuota();
  adjustLayout();
  return 'ok:' + modelText;
}

function installRuntime(owner, hash) {
  if (globalThis.__agyCapsuleDeck?.owner > owner) return 'superseded';
  globalThis.__agyCapsuleDeck?.dispose?.();
  for (const el of document.querySelectorAll('.dk-native-ctx-merged')) {
    el.classList.remove('dk-native-ctx-merged');
  }
  for (const el of document.querySelectorAll('[data-agy-capsule-pop], [data-agy-capsule-ctx]')) {
    if (el.dataset.instanceTs !== String(owner)) el.remove();
  }

  let disposed = false;
  let manualQuotaRefreshSeq = 0;
  let latestData = null;
  let cachedView = null;
  let cachedViewSource = null;
  let observerTimer = null;
  let activityTimer = null;
  const mainHosts = new Map();

  const getView = () => {
    if (!latestData) return null;
    if (cachedViewSource !== latestData || !cachedView) {
      cachedViewSource = latestData;
      cachedView = toView(latestData);
    }
    return cachedView;
  };

  const isPageActive = () => !document.hidden;

  const notifyActivityChange = () => {
    if (disposed) return;
    clearTimeout(activityTimer);
    activityTimer = setTimeout(() => {
      activityTimer = null;
      if (disposed) return;
      try { window.__agyCapsuleActivity?.(isPageActive() ? '1' : '0'); } catch {}
    }, 80);
  };
  window.addEventListener('focus', notifyActivityChange);
  document.addEventListener('visibilitychange', notifyActivityChange);

  const triggerManualQuotaRefresh = () => {
    if (disposed) return;
    manualQuotaRefreshSeq += 1;
    try { window.__agyCapsuleRefresh?.(''); } catch {}
  };
  window.__agyCapsuleQuotaManualRefresh = triggerManualQuotaRefresh;

  const removeMain = (footer, entry) => {
    entry.host?._dispose?.();
    mainHosts.delete(footer);
  };

  const sync = (render = false) => {
    if (disposed) return { panes: [] };
    const found = findMainFooters();
    const activeFooters = new Set(found.map(f => f.footer));
    for (const [footer, entry] of [...mainHosts]) {
      if (!activeFooters.has(footer)) removeMain(footer, entry);
    }
    for (const item of found) {
      let entry = mainHosts.get(item.footer);
      if (!entry) {
        entry = { footer: item.footer, view: item.view, primary: item.primary, host: null };
        mainHosts.set(item.footer, entry);
      } else {
        entry.view = item.view;
        entry.primary = item.primary;
      }
      if (render && latestData) {
        const viewData = getView();
        if (viewData) pageMount(viewData, { footer: item.footer, view: item.view, primary: item.primary });
        entry.host = item.footer.querySelector(':scope > [data-agy-capsule-main]');
      }
    }
    return { panes: [...mainHosts.values()] };
  };

  // 防抖监听 DOM 变化：忽略插件自身节点变更；仅在新增输入框或模型文本变化时更新。
  const isOwnNode = node => {
    const el = node?.nodeType === 1 ? node : node?.parentElement;
    return Boolean(el?.closest?.('[data-agy-capsule-main], [data-agy-capsule-pop], [data-agy-capsule-ctx]'));
  };
  const readModelText = (footerLeft, host) => {
    let mt = '';
    for (const child of footerLeft.children) {
      if (child !== host && child.textContent) mt += ' ' + child.textContent.trim();
    }
    return mt.trim().toLowerCase();
  };
  const scheduleObserverSync = (mutations) => {
    if (disposed || observerTimer) return;
    if (Array.isArray(mutations) && mutations.length > 0 && mutations.every(m => isOwnNode(m.target))) return;
    observerTimer = setTimeout(() => {
      observerTimer = null;
      if (disposed) return;
      sync(false);
      const viewData = getView();
      for (const entry of mainHosts.values()) {
        if (!entry.host || !entry.footer.contains(entry.host)) {
          if (viewData) {
            pageMount(viewData, { footer: entry.footer, view: entry.view, primary: entry.primary });
            entry.host = entry.footer.querySelector(':scope > [data-agy-capsule-main]');
          }
          continue;
        }
        const root = entry.host.shadowRoot?.getElementById('deck-metrics-strip');
        if (!root) continue;
        const mt = readModelText(entry.footer, entry.host);
        if (mt !== root._lastModelText) {
          root._applyModelQuota?.();
          root._scheduleLayout?.();
        }
      }
    }, 200);
  };
  const observer = typeof MutationObserver === 'function' ? new MutationObserver(scheduleObserverSync) : null;
  if (observer && document.body) {
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  // 每 2 秒轻量刷新内存中的上下文占用（零 CDP 通信，无变化不改 DOM）。
  const contextTimer = setInterval(() => {
    if (disposed || document.hidden || !latestData) return;
    for (const entry of mainHosts.values()) {
      if (!entry.host) continue;
      entry.host._ctxHost = mountContextBadge(entry.footer, entry.view, entry.primary, { prefs: latestData.prefs, instanceTs: owner }, entry.host._ctxHost || null);
    }
  }, 2_000);

  // 每 15 秒本地轻量更新分钟级倒计时（无 CDP 通信、无全量重排）。
  const countdownTimer = setInterval(() => {
    if (disposed || document.hidden) return;
    for (const entry of mainHosts.values()) {
      const root = entry.host?.shadowRoot?.getElementById('deck-metrics-strip');
      root?._refreshCountdowns?.();
    }
  }, 15_000);

  const api = {
    owner,
    hash,
    readState(caller) {
      if (caller < owner) return 'superseded';
      const { panes } = sync(false);
      return {
        owner,
        hash,
        path: location.pathname,
        hasFooter: panes.length > 0,
        loadedMain: panes.length > 0 && panes.every(p => Boolean(p.host && p.footer.contains(p.host))),
        pageActive: isPageActive(),
        manualQuotaRefreshSeq,
      };
    },
    apply(next, path, caller) {
      if (caller < owner) return 'superseded';
      if (caller !== owner || disposed || path !== location.pathname) return false;
      latestData = next;
      const { panes } = sync(true);
      return panes.length > 0;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(observerTimer);
      clearTimeout(activityTimer);
      clearInterval(contextTimer);
      clearInterval(countdownTimer);
      window.removeEventListener('focus', notifyActivityChange);
      document.removeEventListener('visibilitychange', notifyActivityChange);
      observer?.disconnect();
      if (window.__agyCapsuleQuotaManualRefresh === triggerManualQuotaRefresh) {
        delete window.__agyCapsuleQuotaManualRefresh;
      }
      for (const [footer, entry] of [...mainHosts]) removeMain(footer, entry);
      for (const el of document.querySelectorAll('.dk-native-ctx-merged')) {
        el.classList.remove('dk-native-ctx-merged');
      }
      for (const el of document.querySelectorAll('[data-agy-capsule-pop], [data-agy-capsule-ctx]')) el.remove();
      if (globalThis.__agyCapsuleDeck === api) delete globalThis.__agyCapsuleDeck;
    },
  };

  globalThis.__agyCapsuleDeck = api;
  return true;
}

export function buildRuntimeBundle(owner = INSTANCE_TS) {
  const functions = [
    findMainFooters,
    composerConversationId,
    conversationIdOf,
    conversationIdFromPath,
    readConversationState,
    readConversationContext,
    formatCompactTokens,
    findContextMountTarget,
    mountContextBadge,
    resolveFooterPools,
    toView,
    resetHeader,
    createUsagePresentation,
    pageMount,
    installRuntime,
  ].map(fn => fn.toString()).join('\n');
  const source = getPresentationScript() + '\n' + functions;
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
  const code = `(()=>{const INSTANCE_TS=${Number(owner)};if(globalThis.__agyCapsuleDeck?.owner>INSTANCE_TS)return 'superseded';${source}\nconst {dictionaries,systemLocale,detailLocale,escapeHtml,appearance,quotaView,quotaStaleNote,makeRingSvg}=globalThis.__agyCapsulePresentation;\nreturn installRuntime(INSTANCE_TS,${JSON.stringify(hash)});})()`;
  return { code, hash };
}

const isValidPort = port => Number.isInteger(port) && port >= 1 && port <= 65535;

function readDaemonHub(root, httpPort) {
  const daemonDir = join(root, 'daemon');
  const parseValid = file => {
    try {
      const hub = JSON.parse(readFileSync(join(daemonDir, file), 'utf8'));
      if (hub?.httpPort === httpPort && isValidPort(hub.httpPort)) return hub;
    } catch {}
    return null;
  };
  const direct = parseValid('hub_' + httpPort + '.json');
  if (direct) return direct;
  let files;
  try { files = readdirSync(daemonDir).filter(name => /^ls_[0-9a-f]+\.json$/i.test(name)).sort(); }
  catch { return null; }
  for (const name of files) {
    const hub = parseValid(name);
    if (hub) return hub;
  }
  return null;
}

export function createComposerOriginResolver(productRoots = [], env = process.env, now = Date.now, options = {}) {
  let session;
  const verify = typeof options?.verify === 'function' ? options.verify : null;
  return async function composerOrigin() {
    const address = env.ANTIGRAVITY_LS_ADDRESS, token = env.ANTIGRAVITY_CSRF_TOKEN;
    const match = /^(127\.0\.0\.1|localhost):([1-9]\d{0,4})$/.exec(address || '');
    if (!match || +match[2] > 65535 || !token) { session = null; return null; }
    const httpPort = +match[2];
    for (const root of productRoots) {
      const hub = readDaemonHub(root, httpPort);
      if (!hub) continue;
      const origins = Object.freeze([
        new URL('http://127.0.0.1:' + hub.httpPort).origin,
        ...(isValidPort(hub.httpsPort) ? [new URL('https://127.0.0.1:' + hub.httpsPort).origin] : []),
      ]);
      const originKey = origins.join('|');
      if (!session || session.address !== address || session.token !== token || session.originKey !== originKey || session.pid !== hub.pid) {
        session = { address, token, originKey, origins, pid: hub.pid, verified: false, retryAt: 0, delay: 4000 };
      }
      if (session.verified) return session.origins;
      if (now() < session.retryAt) return null;
      try {
        let ok = false;
        if (verify) {
          ok = Boolean(await verify(`${match[1]}:${match[2]}`, token));
        } else {
          const res = await loopbackFetch('http://' + match[1] + ':' + match[2] + '/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-codeium-csrf-token': token },
            body: '{}',
            redirect: 'error',
            signal: AbortSignal.timeout(3000),
          });
          await res.body?.cancel();
          ok = res.ok;
        }
        if (ok) { session.verified = true; return session.origins; }
      } catch {}
      session.retryAt = now() + session.delay;
      session.delay = Math.min(60_000, session.delay * 2);
      return null;
    }
    session = null;
    return null;
  };
}

function readCdpPorts(portFile) {
  const ports = new Set();
  let foundFile = false;
  try {
    const port = readFileSync(portFile, 'utf8').split(/\r?\n/)[0].trim();
    foundFile = true;
    if (/^\d{1,5}$/.test(port) && +port >= 1 && +port <= 65535) ports.add(String(+port));
  } catch {}
  return { ports: [...ports], foundFile };
}

export function startDeckInjector(inspect, options = {}) {
  const owner = options.instanceTs ?? INSTANCE_TS;
  const bundle = buildRuntimeBundle(owner);
  const sockets = new Map();
  let cachedPages = [];
  let lastListAt = 0;
  let lastErr = '';
  const RETRY_DELAYS_MS = [400, 800, 1500, INTERVAL_MS];
  let stopped = false;
  let busy = false;
  let pendingTick = false;
  let nextTimer = null;
  let retryAttempt = 0;
  let cdpState = 'unknown';
  let discovery = 'unknown', noAnchorSince = null, failedRounds = 0;
  const now = options.now || Date.now;
  const composerOrigin = options.composerOrigin ?? createComposerOriginResolver(options.productRoots, options.env, now, { verify: options.verifyOrigin });

  const scheduleTick = (delayMs = INTERVAL_MS) => {
    if (stopped) return;
    if (nextTimer) clearTimeout(nextTimer);
    nextTimer = setTimeout(() => {
      nextTimer = null;
      void tick();
    }, Math.max(0, delayMs));
    nextTimer.unref?.();
  };

  const logOnce = message => {
    if (lastErr !== message) { lastErr = message; console.error('[deck]', message); }
  };

  const retire = (entry, id) => {
    if (entry.closed) return;
    entry.closed = true;
    for (const callback of entry.pending.values()) callback(undefined);
    entry.pending.clear();
    try { entry.ws.close(); } catch {}
    if (sockets.get(id) === entry) sockets.delete(id);
  };

  const command = (entry, method, params) => new Promise(resolve => {
    if (entry.ws.readyState !== 1) return resolve(undefined);
    const id = entry.nextId++;
    const timer = setTimeout(() => { entry.pending.delete(id); resolve(undefined); }, 3000);
    entry.pending.set(id, message => { clearTimeout(timer); resolve(message?.result); });
    try { entry.ws.send(JSON.stringify({ id, method, params })); }
    catch { clearTimeout(timer); entry.pending.delete(id); resolve(undefined); }
  });

  const evaluate = async (entry, context, expression) => {
    if (!context || context !== entry.context) return;
    return (await command(entry, 'Runtime.evaluate', { uniqueContextId: context, expression, returnByValue: true }))?.result?.value;
  };

  const connect = async target => {
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    const entry = { ws, debuggerUrl: target.webSocketDebuggerUrl, pending: new Map(), nextId: 1, lastPayload: '', lastPath: '', origin: new URL(target.url).origin };
    await new Promise((resolve, reject) => {
      const fail = message => { clearTimeout(timer); retire(entry, target.id); reject(new Error(message)); };
      const timer = setTimeout(() => fail('ws timeout'), 3000);
      ws.onopen = () => { clearTimeout(timer); resolve(); };
      ws.onerror = () => fail('ws error');
    });
    if (stopped) { retire(entry, target.id); throw new Error('injector stopped'); }
    ws.onmessage = event => {
      try {
        const message = JSON.parse(event.data);
        if (message.method === 'Runtime.executionContextCreated') {
          const ctx = message.params.context;
          if (ctx.auxData?.isDefault && ctx.auxData.frameId === entry.frameId) {
            entry.context = ctx.origin === entry.origin ? ctx.uniqueId : null;
            entry.lastPayload = '';
            if (entry.context) scheduleTick(30);
          }
        } else if (message.method === 'Runtime.executionContextsCleared' ||
                   (message.method === 'Runtime.executionContextDestroyed' && message.params.executionContextUniqueId === entry.context)) {
          entry.context = null;
        } else if (message.method === 'Runtime.bindingCalled' && message.params?.name === '__agyCapsuleRefresh') {
          try { options.onManualQuotaRefresh?.(); } catch {}
        } else if (message.method === 'Runtime.bindingCalled' && message.params?.name === '__agyCapsuleActivity') {
          void tick();
        }
        const callback = entry.pending.get(message.id);
        if (callback) { entry.pending.delete(message.id); callback(message); }
      } catch {}
    };
    ws.onerror = ws.onclose = () => retire(entry, target.id);
    sockets.set(target.id, entry);
    const tree = await command(entry, 'Page.getFrameTree', {});
    entry.frameId = tree?.frameTree?.frame?.id;
    if (!entry.frameId) {
      retire(entry, target.id);
      throw new Error('could not identify composer document');
    }
    const [enabled] = await Promise.all([
      command(entry, 'Runtime.enable', {}),
      command(entry, 'Runtime.addBinding', { name: '__agyCapsuleRefresh' }),
      command(entry, 'Runtime.addBinding', { name: '__agyCapsuleActivity' }),
    ]);
    if (!enabled) {
      retire(entry, target.id);
      throw new Error('could not identify composer document');
    }
    return entry;
  };

  const pages = async () => {
    if (lastListAt && now() - lastListAt < 4000) return cachedPages;
    const { ports, foundFile } = readCdpPorts(options.portFile || PORT_FILE);
    if (!ports.length) {
      discovery = foundFile ? 'unreachable' : 'missing';
      logOnce(foundFile ? 'CDP list failed: invalid CDP port' : 'DevToolsActivePort not found');
      return [];
    }
    try {
      const results = await Promise.allSettled(ports.map(async port => {
        const response = await loopbackFetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(3000), redirect: 'error' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const targets = await response.json();
        if (!Array.isArray(targets)) throw new Error('invalid CDP target list');
        return { targets, wsOrigin: new URL('ws://127.0.0.1:' + port).origin };
      }));
      const reachable = results.filter(r => r.status === 'fulfilled').map(r => r.value);
      if (!reachable.length) throw results[0].reason;
      const allowedList = await composerOrigin();
      const allowed = allowedList ? new Set(allowedList) : null;
      cachedPages = [];
      for (const { targets, wsOrigin } of reachable) {
        const matched = targets.filter(t => {
          if (!allowed || t?.type !== 'page' || typeof t.id !== 'string' || !t.id || !URL.canParse(t.url) || !allowed.has(new URL(t.url).origin) || !URL.canParse(t.webSocketDebuggerUrl)) return false;
          const ws = new URL(t.webSocketDebuggerUrl);
          return ws.origin === wsOrigin && ws.pathname === '/devtools/page/' + t.id && !ws.username && !ws.password && !ws.search && !ws.hash;
        });
        if (matched.length) { cachedPages = matched; break; }
      }
      if (allowed && cachedPages.length > 0) lastListAt = now();
      discovery = allowed ? 'ok' : 'unverified';
      if (!allowed) logOnce('composer origin not verified for this host session; footer paused');
      const targetsById = new Map(cachedPages.map(t => [t.id, t]));
      for (const [id, entry] of sockets) {
        const target = targetsById.get(id);
        if (target?.webSocketDebuggerUrl !== entry.debuggerUrl || !allowed?.has(entry.origin) || (target && new URL(target.url).origin !== entry.origin)) retire(entry, id);
      }
      return cachedPages;
    } catch (error) {
      discovery = 'unreachable';
      logOnce('CDP list failed: ' + error.message);
      return [];
    }
  };

  const stop = async () => {
    if (stopped) return;
    stopped = true;
    pendingTick = false;
    if (nextTimer) { clearTimeout(nextTimer); nextTimer = null; }
    await Promise.all([...sockets].map(async ([id, entry]) => {
      try { await evaluate(entry, entry.context, `globalThis.__agyCapsuleDeck?.owner===${owner}&&globalThis.__agyCapsuleDeck.dispose()`); }
      finally { retire(entry, id); }
    }));
  };

  const supersede = async () => {
    await stop();
    (options.onSuperseded || (() => process.exit(0)))();
  };

  const tick = async () => {
    if (stopped) return;
    if (busy) {
      pendingTick = true;
      return;
    }
    busy = true;
    let nextDelay = INTERVAL_MS;
    try {
      const list = await pages();
      let noAnchor = 0, failed = 0, unloaded = 0, anyPageActive = false, superseded = false;
      const results = await Promise.all(list.map(async target => {
        if (stopped || superseded) return { kind: 'skipped' };
        try {
          const entry = sockets.get(target.id) || await connect(target);
          const context = entry.context;
          const run = expression => evaluate(entry, context, expression);
          let state = await run(`globalThis.__agyCapsuleDeck?.readState(${owner})??null`);
          if (state === undefined || stopped) return { kind: 'failed' };
          if (state === 'superseded') { superseded = true; return { kind: 'superseded' }; }
          if (state?.owner !== owner || state.hash !== bundle.hash) {
            const installed = await run(bundle.code);
            if (installed === 'superseded') { superseded = true; return { kind: 'superseded' }; }
            if (!installed || stopped) return { kind: 'failed' };
            entry.lastPayload = '';
            state = await run(`globalThis.__agyCapsuleDeck?.readState(${owner})??null`);
          }
          if (state === 'superseded') { superseded = true; return { kind: 'superseded' }; }
          if (state?.owner !== owner || !state.path) return { kind: 'failed' };
          const pageActive = state.pageActive === true;
          if (pageActive && state.hasFooter) options.onResetActivity?.();

          const refreshSeq = Number(state.manualQuotaRefreshSeq) || 0;
          if (refreshSeq > (entry.lastManualQuotaRefreshSeq || 0)) {
            entry.lastManualQuotaRefreshSeq = refreshSeq;
            try { options.onManualQuotaRefresh?.(); } catch {}
          }

          if (!state.hasFooter) return { kind: 'no-anchor', pageActive };
          const data = await Promise.resolve().then(() => inspect()).catch(() => null);
          let loadedMain = Boolean(state.loadedMain);
          if (data && !stopped) {
            const payload = JSON.stringify(data);
            if (entry.lastPayload !== payload || entry.lastPath !== state.path || !state.loadedMain) {
              const applied = await run(`globalThis.__agyCapsuleDeck?.apply(${payload},${JSON.stringify(state.path)},${owner})??false`);
              if (applied === 'superseded') { superseded = true; return { kind: 'superseded' }; }
              if (applied) { entry.lastPayload = payload; entry.lastPath = state.path; loadedMain = true; }
              else { entry.lastPayload = ''; return { kind: 'failed', pageActive }; }
            }
          }
          lastErr = '';
          return { kind: 'ok', pageActive, loadedMain };
        } catch (error) {
          if (stopped) return { kind: 'skipped' };
          const entry = sockets.get(target.id);
          if (entry) retire(entry, target.id);
          logOnce('page ' + target.id + ': ' + error.message);
          return { kind: 'failed' };
        }
      }));
      if (superseded) return await supersede();
      for (const r of results) {
        if (r.pageActive) anyPageActive = true;
        if (r.kind === 'no-anchor') noAnchor++;
        else if (r.kind === 'failed') failed++;
        else if (r.kind === 'ok' && !r.loadedMain) unloaded++;
      }
      if (stopped) return;
      noAnchorSince = list.length && noAnchor === list.length ? (noAnchorSince ?? now()) : null;
      failedRounds = list.length && failed === list.length ? failedRounds + 1 : 0;
      cdpState = discovery !== 'ok' ? discovery : failedRounds >= 3 ? 'inject-failed'
        : noAnchorSince !== null && now() - noAnchorSince >= 60_000 ? 'no-anchor' : 'ok';
      const needsFastRetry = discovery !== 'ok' || list.length === 0 || noAnchor > 0 || failed > 0 || unloaded > 0;
      if (needsFastRetry) {
        nextDelay = RETRY_DELAYS_MS[Math.min(retryAttempt, RETRY_DELAYS_MS.length - 1)];
        retryAttempt = Math.min(retryAttempt + 1, RETRY_DELAYS_MS.length - 1);
      } else {
        retryAttempt = 0;
        nextDelay = INTERVAL_MS;
      }
      options.onStatus?.(cdpState);
      options.onActivityState?.(anyPageActive);
    } finally {
      busy = false;
      if (pendingTick && !stopped) {
        pendingTick = false;
        queueMicrotask(() => { void tick(); });
      } else if (!stopped) {
        scheduleTick(nextDelay);
      }
    }
  };

  scheduleTick(INTERVAL_MS);
  console.log('[deck] lite injector started, port file:', options.portFile || PORT_FILE);
  return { tick, stop, status: () => cdpState };
}
