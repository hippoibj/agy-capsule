export const QUOTA_FOREGROUND_INTERVAL_MS = 30_000;
export const QUOTA_BACKGROUND_INTERVAL_MS = 60_000;
export const QUOTA_BASE_INTERVAL_MS = 30_000;
export const QUOTA_JITTER_MS = 15_000;
export const QUOTA_MIN_INTERVAL_MS = 10_000;
export const QUOTA_FOCUS_COOLDOWN_MS = 30_000;
export const QUOTA_DEBOUNCE_MS = 1_000;
export const QUOTA_COMPLETION_DELAY_MIN_MS = 1_500;
export const QUOTA_COMPLETION_DELAY_MAX_MS = 2_500;
export const QUOTA_RATE_LIMIT_BACKOFF_MS = 15 * 60_000;
export const QUOTA_ERROR_BACKOFF_STEPS_MS = Object.freeze([2 * 60_000, 5 * 60_000, 10 * 60_000]);

// Self-contained so buildRuntimeBundle can serialize it into renderer contexts.
export function classifyQuotaFailure(input = {}) {
  const status = Number(input?.status || input?.error?.status || input?.error?.httpStatus || 0);
  if (status === 403 || status === 429) return 'rate_limited';
  const rawCode = String(
    input?.body?.code ?? input?.body?.error?.code ?? input?.body?.error?.status ??
    input?.error?.code ?? input?.error?.rawCode ?? ''
  ).toLowerCase();
  if (rawCode === 'permission_denied' || rawCode === 'resource_exhausted' || rawCode === '403' || rawCode === '429') {
    return 'rate_limited';
  }
  const message = String(
    input?.body?.message ?? input?.body?.error?.message ?? input?.error?.message ?? ''
  );
  if (/\b(?:403|429)\b|permission_denied|resource_exhausted|too many requests|rate.?limit/i.test(message)) {
    return 'rate_limited';
  }
  return 'transient';
}

// Self-contained recursive-setTimeout quota scheduler shared by Node sidecar and IDE renderer.
// Guarantees:
// - Never uses setInterval; computes per-cycle adaptive jitter (clamped >= minIntervalMs).
// - Supports independent foreground (default 30s) and background (default 60s, or 0 to pause) intervals.
// - Cancels pending timers immediately when disabled or when background interval is 0.
// - Focus/visible return triggers 1 fetch if >= min(30s, foregroundInterval) since last success, otherwise tightens timer.
// - Single in-flight lock; 1s debounce on rapid triggers; 1.5s-2.5s delay on completion hooks.
// - 403/429 pauses automatic polling for 15m (manual refresh can recover); transient errors back off 2m -> 5m -> 10m.
export function createQuotaScheduler(options = {}) {
  const fetcher = options.fetcher;
  const now = options.now || Date.now;
  const random = options.random || Math.random;
  const setTimer = options.setTimer || ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = options.clearTimer || (id => clearTimeout(id));
  const minIntervalMs = Math.max(10_000, Number(options.minIntervalMs) || 10_000);
  const normalizeFg = (val, fallback) => {
    const num = Number(val);
    return Number.isFinite(num) && num > 0 ? Math.max(minIntervalMs, Math.round(num)) : fallback;
  };
  const normalizeBg = (val, fallback) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    if (num <= 0) return 0;
    return Math.max(minIntervalMs, Math.round(num));
  };
  let foregroundIntervalMs = normalizeFg(
    options.foregroundIntervalMs ?? options.baseIntervalMs,
    Math.max(minIntervalMs, QUOTA_FOREGROUND_INTERVAL_MS),
  );
  let backgroundIntervalMs = normalizeBg(
    options.backgroundIntervalMs,
    Math.max(minIntervalMs, QUOTA_BACKGROUND_INTERVAL_MS),
  );
  const maxJitterMs = Math.max(0, Number.isFinite(options.jitterMs) ? options.jitterMs : 15_000);
  const jitterRatio = Number.isFinite(options.jitterRatio) ? Math.max(0, Math.min(0.5, options.jitterRatio)) : 0.2;
  const focusCooldownMs = Math.max(0, Number.isFinite(options.focusCooldownMs) ? options.focusCooldownMs : 30_000);
  const debounceMs = Math.max(0, Number.isFinite(options.debounceMs) ? options.debounceMs : 1_000);
  const completionDelayMinMs = Math.max(0, Number.isFinite(options.completionDelayMinMs) ? options.completionDelayMinMs : 1_500);
  const completionDelayMaxMs = Math.max(completionDelayMinMs, Number.isFinite(options.completionDelayMaxMs) ? options.completionDelayMaxMs : 2_500);
  const rateLimitBackoffMs = Math.max(minIntervalMs, Number(options.rateLimitBackoffMs) || 15 * 60_000);
  const errorBackoffStepsMs = Array.isArray(options.errorBackoffStepsMs) && options.errorBackoffStepsMs.length > 0
    ? options.errorBackoffStepsMs
    : [2 * 60_000, 5 * 60_000, 10 * 60_000];
  const onUpdate = typeof options.onUpdate === 'function' ? options.onUpdate : null;

  let disposed = false;
  let enabled = options.initialEnabled !== undefined ? Boolean(options.initialEnabled) : true;
  let active = Boolean(options.initialActive);
  let inFlight = null;
  let pollTimer = null;
  let triggerTimer = null;
  let lastSuccessAt = 0;
  let lastManualAt = 0;
  let nextDueAt = 0;
  let consecutiveErrors = 0;
  let pausedUntil = 0;
  let pausedReason = null;

  const currentIntervalMs = () => (active ? foregroundIntervalMs : backgroundIntervalMs);
  const canPoll = () => enabled && currentIntervalMs() > 0;
  const effectiveFocusCooldownMs = () => Math.min(focusCooldownMs, foregroundIntervalMs);
  const jitterFor = (baseMs) => Math.max(
    0,
    Math.min(maxJitterMs, Math.round(baseMs * jitterRatio), Math.max(0, baseMs - minIntervalMs)),
  );
  const sampleDelayFor = (baseMs) => {
    if (baseMs <= 0) return 0;
    const r = Math.min(1, Math.max(0, Number(random()) || 0));
    const offset = (r * 2 - 1) * jitterFor(baseMs);
    return Math.max(minIntervalMs, Math.round(baseMs + offset));
  };

  const sampleCompletionDelay = () => {
    const r = Math.min(1, Math.max(0, Number(random()) || 0));
    return Math.round(completionDelayMinMs + r * (completionDelayMaxMs - completionDelayMinMs));
  };

  const clearPollTimer = () => {
    if (pollTimer !== null) {
      clearTimer(pollTimer);
      pollTimer = null;
    }
  };

  const clearTriggerTimer = () => {
    if (triggerTimer !== null) {
      clearTimer(triggerTimer);
      triggerTimer = null;
    }
  };

  const clearAllTimers = () => {
    clearPollTimer();
    clearTriggerTimer();
  };

  const isPaused = () => pausedUntil > now();

  const emitUpdate = () => {
    if (onUpdate) {
      try { onUpdate(getState()); } catch {}
    }
  };

  const scheduleFallback = (overrideDelayMs = null) => {
    clearPollTimer();
    if (disposed || !canPoll()) return;
    if (isPaused()) {
      // During 403/429 pause, do not poll; re-check only after pause expires.
      const waitMs = Math.max(1_000, pausedUntil - now());
      nextDueAt = now() + waitMs;
      pollTimer = setTimer(() => {
        pollTimer = null;
        if (disposed || !canPoll()) return;
        if (isPaused()) {
          scheduleFallback();
          return;
        }
        pausedUntil = 0;
        pausedReason = null;
        emitUpdate();
        void executeFetch('pause-expired');
      }, waitMs);
      if (typeof pollTimer?.unref === 'function') pollTimer.unref();
      return;
    }
    const delayMs = Number.isFinite(overrideDelayMs) && overrideDelayMs >= 0
      ? Math.round(overrideDelayMs)
      : sampleDelayFor(currentIntervalMs());
    nextDueAt = now() + delayMs;
    pollTimer = setTimer(() => {
      pollTimer = null;
      if (disposed || !canPoll() || isPaused()) return;
      void executeFetch(active ? 'fallback' : 'background');
    }, delayMs);
    if (typeof pollTimer?.unref === 'function') pollTimer.unref();
  };

  const executeFetch = async (reason = 'manual', { force = false } = {}) => {
    if (disposed) return null;
    if (!force && !canPoll()) return null;
    if (!force && isPaused()) return null;
    if (inFlight) return inFlight;

    clearPollTimer();
    clearTriggerTimer();

    const run = (async () => {
      let result;
      try {
        result = await fetcher({ reason, force });
      } catch (error) {
        result = { ok: false, kind: classifyQuotaFailure({ error }), error };
      }
      if (disposed) return result;

      const ts = now();
      if (result && result.ok) {
        lastSuccessAt = ts;
        consecutiveErrors = 0;
        pausedUntil = 0;
        pausedReason = null;
        if (canPoll()) {
          const nextDelay = sampleDelayFor(currentIntervalMs());
          nextDueAt = ts + nextDelay;
          scheduleFallback(nextDelay);
        } else {
          nextDueAt = 0;
        }
        emitUpdate();
        return result;
      }

      const kind = result?.kind || classifyQuotaFailure(result);
      if (kind === 'rate_limited') {
        pausedUntil = ts + rateLimitBackoffMs;
        pausedReason = 'rate_limited';
        nextDueAt = pausedUntil;
        consecutiveErrors += 1;
        if (canPoll()) scheduleFallback();
        emitUpdate();
        return result;
      }

      consecutiveErrors += 1;
      const stepIdx = Math.min(consecutiveErrors - 1, errorBackoffStepsMs.length - 1);
      const backoffMs = errorBackoffStepsMs[stepIdx];
      nextDueAt = ts + backoffMs;
      if (canPoll()) scheduleFallback(backoffMs);
      emitUpdate();
      return result;
    })();

    inFlight = run;
    try {
      return await run;
    } finally {
      if (inFlight === run) inFlight = null;
    }
  };

  const setMode = ({ enabled: nextEnabled = enabled, foreground: nextForeground = active } = {}) => {
    const en = Boolean(nextEnabled);
    const fg = Boolean(nextForeground);
    if (disposed || (en === enabled && fg === active)) return;
    enabled = en;
    active = fg;
    if (!canPoll()) {
      clearAllTimers();
      return;
    }
    if (isPaused()) {
      scheduleFallback();
      return;
    }
    const ts = now();
    if (pausedUntil > 0 && pausedUntil <= ts) {
      pausedUntil = 0;
      pausedReason = null;
      emitUpdate();
    }
    if (consecutiveErrors > 0 && nextDueAt > ts) {
      scheduleFallback(nextDueAt - ts);
      return;
    }
    if (active) {
      if (lastSuccessAt === 0 || ts - lastSuccessAt >= effectiveFocusCooldownMs()) {
        void executeFetch('focus');
        return;
      }
      const remaining = Math.max(1_000, lastSuccessAt + foregroundIntervalMs - ts);
      scheduleFallback(Math.min(remaining, foregroundIntervalMs + jitterFor(foregroundIntervalMs)));
      return;
    }
    if (lastSuccessAt === 0) {
      void executeFetch('init');
      return;
    }
    const target = lastSuccessAt + sampleDelayFor(backgroundIntervalMs);
    if (target <= ts) {
      void executeFetch('background');
      return;
    }
    scheduleFallback(Math.max(1_000, target - ts));
  };

  const setActive = (nextActive) => {
    const flag = Boolean(nextActive);
    setMode({ enabled: enabled || flag, foreground: flag });
  };

  const updateIntervals = ({ foregroundIntervalMs: nextFg, backgroundIntervalMs: nextBg } = {}) => {
    const fg = nextFg !== undefined ? normalizeFg(nextFg, foregroundIntervalMs) : foregroundIntervalMs;
    const bg = nextBg !== undefined ? normalizeBg(nextBg, backgroundIntervalMs) : backgroundIntervalMs;
    if (fg === foregroundIntervalMs && bg === backgroundIntervalMs) return;
    foregroundIntervalMs = fg;
    backgroundIntervalMs = bg;
    if (disposed || inFlight || isPaused() || consecutiveErrors > 0) return;
    if (!canPoll()) {
      clearAllTimers();
      return;
    }
    if (lastSuccessAt === 0) {
      void executeFetch('config');
      return;
    }
    const remaining = lastSuccessAt + sampleDelayFor(currentIntervalMs()) - now();
    if (remaining <= 0) {
      void executeFetch('config');
      return;
    }
    scheduleFallback(Math.max(1_000, remaining));
  };

  const scheduleDebounced = (delayMs, reason, { force = false } = {}) => {
    if (disposed) return;
    if (!force && (!canPoll() || isPaused())) return;
    clearTriggerTimer();
    triggerTimer = setTimer(() => {
      triggerTimer = null;
      if (disposed) return;
      if (!force && (!canPoll() || isPaused())) return;
      void executeFetch(reason, { force });
    }, Math.max(0, Math.round(delayMs)));
    if (typeof triggerTimer?.unref === 'function') triggerTimer.unref();
  };

  const notifyCompletion = () => {
    if (disposed || !canPoll() || isPaused()) return;
    scheduleDebounced(sampleCompletionDelay(), 'completion');
  };

  const requestManualRefresh = () => {
    if (disposed) return;
    const ts = now();
    // Manual refresh explicitly clears a 403/429 pause so the user has a recovery path.
    if (pausedUntil > 0) {
      pausedUntil = 0;
      pausedReason = null;
      consecutiveErrors = 0;
      emitUpdate();
    }
    if (inFlight) return;
    const elapsed = ts - lastManualAt;
    if (debounceMs > 0 && lastManualAt > 0 && elapsed < debounceMs) {
      scheduleDebounced(debounceMs - elapsed, 'manual', { force: true });
      return;
    }
    lastManualAt = ts;
    void executeFetch('manual', { force: true });
  };

  const getState = () => ({
    enabled,
    active,
    disposed,
    inFlight: Boolean(inFlight),
    foregroundIntervalMs,
    backgroundIntervalMs,
    lastSuccessAt,
    nextDueAt,
    consecutiveErrors,
    paused: isPaused(),
    pausedUntil: isPaused() ? pausedUntil : 0,
    pausedReason: isPaused() ? pausedReason : null,
  });

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    enabled = false;
    active = false;
    clearAllTimers();
  };

  if (canPoll()) {
    void executeFetch('init');
  }

  return {
    setMode,
    setActive,
    updateIntervals,
    notifyCompletion,
    requestManualRefresh,
    refreshNow: (opts = {}) => executeFetch(opts.reason || 'direct', { force: Boolean(opts.force) }),
    getState,
    dispose,
  };
}
