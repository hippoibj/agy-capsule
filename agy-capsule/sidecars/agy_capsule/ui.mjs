export function createPresentation() {
  const dictionaries = {
    en: {
      quota: 'Quota',
      quotaTab: 'Quota',
      settingsTab: 'Settings',
      fiveHours: '5h',
      weekly: 'Weekly',
      win5h: '5h',
      winWk: 'W',
      soon: 'Soon',
      resetAt: 'Resets at',
      resetUnknown: 'Reset time unavailable',
      noQuota: 'No quota data yet',
      cloudPaygoTitle: 'Vertex AI pay-as-you-go',
      cloudPaygoDesc: 'This account uses Cloud pay-as-you-go with no subscription quota pools.',
      refreshNow: 'Refresh quota',
      refreshing: 'Refreshing…',
      resetDay: '{n}d',
      resetHour: '{n}h',
      resetMinute: '{n}m',
      resetMinuteOnly: '{n}m',
      resetJoin: ' ',
      scopeQuota: 'Quota & Countdown',
      scopeAppearance: 'Appearance & Font',
      scopeGeneral: 'Language & Startup',
      showQuotaCapsule: 'Footer quota capsule',
      showContextInFooter: 'Context usage in footer',
      showContextInFooterTip: 'Show current conversation context ring and percentage right after the native usage ring (falls back to the start of the right toolbar or footer left; red above 70%).',
      contextUsedTip: 'Context used {pct}% ({used} / {limit} tokens)',
      contextHighWarn: 'High context usage',
      showGitRemoteInFooter: 'Remote branch button in footer',
      showGitRemoteInFooterTip: 'Show a Remote button beside the mode selector to open the current conversation\'s remote branch in your default browser. Hidden when no Git remote is found.',
      gitRemoteLabel: 'Remote',
      gitRemoteBranchTip: 'Open remote branch: {ref}',
      gitRemoteCommitTip: 'Open remote commit: {ref}',
      showUsageActivity: 'Token activity in popup',
      showUsageActivityTip: 'Show local token totals and daily/weekly heatmap beside the quota panel.',
      showModelUsage: 'Usage by model in popup',
      showModelUsageTip: 'Show per-model stacked chart and share breakdown beside the quota panel.',
      showQuotaTrend: 'Quota trend in popup',
      showQuotaTrendTip: 'Show rolling 48-hour remaining quota line chart with idle compression beside the quota panel.',
      pinPopup: 'Pin popup',
      unpinPopup: 'Unpin popup',
      closePopup: 'Close popup',
      showQuotaSidebar: 'Sidebar quota view',
      quotaRefreshInterval: 'Refresh interval (sec)',
      quotaRefreshIntervalTip: 'Foreground polls while the window is visible (10–3600s); background polls while minimized or hidden (0 = pause, or 10–3600s).',
      quotaRefreshFgLabel: 'FG',
      quotaRefreshBgLabel: 'BG',
      showCountdownInFooter: 'Reset countdown in footer',
      showCountdownInFooterTip: 'Show 5h and weekly reset countdowns next to the Gemini and Claude / GPT quota bars in the composer footer.',
      showClaudeQuotaInFooter: 'Show Claude / GPT when selected',
      showClaudeQuotaInFooterTip: 'Keep Gemini pinned in the footer; append Claude / GPT quota on the right only when a Claude or GPT model is selected.',
      footerGeminiStyle: 'Gemini footer style',
      footerClaudeStyle: 'Claude / GPT footer style',
      footerStyleFill: 'Filled bar + %',
      footerStyleBar: 'Bar + %',
      footerStylePercent: '% only',
      hideUnavailableQuota: 'Hide unavailable windows',
      highlightActiveModel: 'Highlight matched pool',
      resetFormat: 'Reset time format',
      clock24Time: '24h time',
      compactTime: 'Compact',
      localizedTime: 'Localized',
      quotaThresholds: 'Alert thresholds (Red / Yellow)',
      quotaThresholdsTip: 'At or below red uses red, below yellow uses yellow, at or above yellow uses normal.',
      quotaCriticalLabel: 'Red ≤',
      quotaWarnLabel: 'Yellow <',
      quotaColors: 'Quota colors',
      quotaColorsTip: 'Pick custom colors for red, yellow, and normal ranges.',
      colorCritical: 'Red',
      colorWarn: 'Yellow',
      colorNormal: 'Normal',
      resetColors: 'Reset',
      weeklyDailyBurnCriticalPct: 'Daily weekly-quota burn alert',
      weeklyDailyBurnCriticalTip: 'Turn weekly quota red once today\'s usage reaches this % (0 to disable; still turns red below the red threshold).',
      dailyWeeklyUsed: 'Used {n}% weekly today',
      dailyWeeklyBurnHit: 'daily alert',
      dailyWeeklyBadge: 'Today W: {n}%',
      quotaIndicator: 'Detail indicator',
      bar: 'Bar',
      ring: 'Ring',
      showGeminiResets: 'Gemini Resets feed',
      showGeminiResetsTip: 'Fetch community reset announcements from gemini-resets.com.',
      showGeminiResetsSource: 'Show source link',
      geminiResetsIntervalMin: 'Feed interval (min)',
      geminiResetsIntervalTip: 'Auto-refresh interval in minutes (1–1440). Set 0 for manual refresh only.',
      geminiResetsManualOnly: '0 = manual only',
      fontFamily: 'Font',
      fontSourceHan: 'Noto Sans SC / Source Han',
      fontGoogleSans: 'Google Sans',
      fontSystem: 'System default',
      footerFontSize: 'Footer font size',
      footerFontWeight: 'Footer font weight',
      autoOpt: 'Auto',
      density: 'Panel spacing',
      compact: 'Compact',
      standard: 'Standard',
      spacious: 'Spacious',
      panelAnimation: 'Panel fade-in',
      animNone: 'None',
      animSlow: 'Slow',
      animFast: 'Fast',
      panelShadow: 'Panel shadow',
      shadowNone: 'None',
      shadowSubtle: 'Subtle',
      shadowRich: 'Rich',
      panelTransparency: 'Panel transparency',
      language: 'Capsule language',
      detailLanguage: 'Detail language',
      settingsLanguage: 'Settings language',
      notifyCdpRestart: 'Debug port startup alert',
      notifyCdpRestartTip: 'Show a desktop reminder if Antigravity starts without the local debugging port.',
      cdpNotifyTitle: 'agy-capsule: footer capsule paused',
      cdpNotifyBodyMissing: 'Antigravity started without --remote-debugging-port=0. Repair the shortcut in the sidebar and restart Antigravity.',
      cdpNotifyBodyOk: 'Antigravity started without the debugging port. Quit and relaunch from the configured shortcut.',
      healthSidebarTitle: 'agy-capsule: sidebar unavailable',
      healthS5: 'Host did not supply a sidebar UI token.',
      cdpMissingTitle: 'Footer capsule paused (no debugging port)',
      cdpMissingDesc: 'Launch Antigravity with --remote-debugging-port=0 to show the footer capsule. No plugin update is needed.',
      cdpUnreachableDesc: 'Debugging port file was found, but the local port is unreachable. Quit and relaunch Antigravity.',
      cdpFixBtn: 'Repair shortcut',
      cdpFixDone: 'Shortcut updated. Quit and reopen Antigravity.',
      cdpFixFailed: 'Could not update shortcut automatically.',
      cdpDismiss: 'Hide notice',
    },
    'zh-CN': {
      quota: '额度',
      quotaTab: '额度',
      settingsTab: '设置',
      fiveHours: '5 小时',
      weekly: '每周',
      win5h: '5h',
      winWk: '周',
      soon: '即将重置',
      resetAt: '重置时间',
      resetUnknown: '暂无重置时间',
      noQuota: '暂无额度数据',
      cloudPaygoTitle: 'Vertex AI 按量计费',
      cloudPaygoDesc: '当前账号使用 Google Cloud 按量计费，无订阅额度池。',
      refreshNow: '立即刷新额度',
      refreshing: '刷新中…',
      resetDay: '{n}天',
      resetHour: '{n}小时',
      resetMinute: '{n}分',
      resetMinuteOnly: '{n}分钟',
      resetJoin: '',
      scopeQuota: '额度与倒计时',
      scopeAppearance: '外观与字体',
      scopeGeneral: '语言与启动提示',
      showQuotaCapsule: '底栏显示额度胶囊',
      showContextInFooter: '底栏显示上下文占用',
      showContextInFooterTip: '优先在官方用量圆环右侧显示当前对话的上下文环形与百分比（超过 70% 标红；找不到圆环时回退至右侧工具区最前或底栏最左侧）。',
      contextUsedTip: '上下文已用 {pct}%（{used} / {limit} tokens）',
      contextHighWarn: '上下文偏高',
      showGitRemoteInFooter: '底栏显示远端分支按钮',
      showGitRemoteInFooterTip: '在底栏模式选择按钮左侧显示「远端」，点击用默认浏览器打开当前会话的远端分支（无 Git 远端信息时自动隐藏）。',
      gitRemoteLabel: '远端',
      gitRemoteBranchTip: '打开远端分支：{ref}',
      gitRemoteCommitTip: '打开远端提交：{ref}',
      showUsageActivity: '浮层显示 Token 活动',
      showUsageActivityTip: '在底栏额度浮层右侧横向展示本机 Token 统计与每日/每周热力图。',
      showModelUsage: '浮层显示按模型统计',
      showModelUsageTip: '在底栏额度浮层右侧横向展示按日/周/月的模型用量柱状图与占比。',
      showQuotaTrend: '浮层显示剩余用量走势',
      showQuotaTrendTip: '在底栏额度浮层右侧横向展示近 48 小时剩余额度折线图（空闲 ≥ 30 分钟自动压缩）。',
      pinPopup: '置顶浮层',
      unpinPopup: '取消置顶',
      closePopup: '关闭浮层',
      showQuotaSidebar: '侧栏显示额度',
      quotaRefreshInterval: '额度刷新间隔（秒）',
      quotaRefreshIntervalTip: '窗口可见时按前台间隔拉取（10–3600 秒）；窗口最小化或隐藏时按后台间隔拉取（0 = 暂停，或 10–3600 秒）。',
      quotaRefreshFgLabel: '前台',
      quotaRefreshBgLabel: '后台',
      showCountdownInFooter: '底栏显示重置倒计时',
      showCountdownInFooterTip: '在底栏 Gemini 与 Claude / GPT 额度旁直接显示 5 小时和每周刷新倒计时。',
      showClaudeQuotaInFooter: '选中 Claude / GPT 时底栏附加显示',
      showClaudeQuotaInFooterTip: '底栏常驻显示 Gemini；仅在切换到 Claude / GPT 模型时于右侧附加显示对应额度，切回后自动隐藏。',
      footerGeminiStyle: 'Gemini 底栏样式',
      footerClaudeStyle: 'Claude / GPT 底栏样式',
      footerStyleFill: '进度条内嵌%',
      footerStyleBar: '进度条 + %',
      footerStylePercent: '仅百分比',
      hideUnavailableQuota: '隐藏不存在的窗口',
      highlightActiveModel: '高亮当前匹配池',
      resetFormat: '重置时间格式',
      clock24Time: '24h 时刻',
      compactTime: '简写',
      localizedTime: '中文',
      quotaThresholds: '预警阈值（红 / 黄）',
      quotaThresholdsTip: '≤ 红阈值用严重色，< 黄阈值用警告色，≥ 黄阈值用正常色。',
      quotaCriticalLabel: '红 ≤',
      quotaWarnLabel: '黄 <',
      quotaColors: '额度颜色（调色板）',
      quotaColorsTip: '用调色板自定义严重、警告、正常三段颜色（默认大红 / 黄 / 黑）。',
      colorCritical: '严重',
      colorWarn: '警告',
      colorNormal: '正常',
      resetColors: '重置',
      weeklyDailyBurnCriticalPct: '单日周额度消耗标红',
      weeklyDailyBurnCriticalTip: '当天累计消耗周额度达到该比例时将周额度标红（不影响低于红阈值时标红；填 0 关闭）。',
      dailyWeeklyUsed: '今日已用周额度 {n}%',
      dailyWeeklyBurnHit: '已达当日预警',
      dailyWeeklyBadge: '日内周占比：{n}%',
      quotaIndicator: '详情图形',
      bar: '进度条',
      ring: '圆环',
      showGeminiResets: '显示 Gemini 重置动态',
      showGeminiResetsTip: '查询 gemini-resets.com 获取全网重置公告与社区推测。',
      showGeminiResetsSource: '显示来源链接',
      geminiResetsIntervalMin: '重置动态刷新间隔（分钟）',
      geminiResetsIntervalTip: '自动查询间隔，范围 1–1440 分钟；填 0 表示关闭定时查询，仅在点刷新按钮时更新。',
      geminiResetsManualOnly: '0 = 仅手动刷新',
      fontFamily: '字体',
      fontSourceHan: '思源黑体 / Noto',
      fontGoogleSans: 'Google Sans',
      fontSystem: '系统默认',
      footerFontSize: '底栏字号',
      footerFontWeight: '底栏字重',
      autoOpt: '自动',
      density: '面板间距',
      compact: '紧凑',
      standard: '标准',
      spacious: '舒展',
      panelAnimation: '面板渐显动画',
      animNone: '无',
      animSlow: '慢',
      animFast: '快',
      panelShadow: '面板阴影',
      shadowNone: '无',
      shadowSubtle: '轻',
      shadowRich: '深',
      panelTransparency: '面板透明度',
      language: '底栏胶囊语言',
      detailLanguage: '详情信息语言',
      settingsLanguage: '设置界面语言',
      notifyCdpRestart: '异常启动系统提醒',
      notifyCdpRestartTip: 'Antigravity 未带调试端口启动时弹出一次系统提醒。',
      cdpNotifyTitle: 'agy-capsule：底栏胶囊未连接',
      cdpNotifyBodyMissing: 'Antigravity 启动快捷方式缺少调试参数，请在侧栏一键修复后重启客户端。',
      cdpNotifyBodyOk: '本次启动未开启调试端口，完全退出后从快捷方式重新打开即可恢复。',
      healthSidebarTitle: 'agy-capsule：侧栏暂不可用',
      healthS5: '宿主未提供侧栏鉴权令牌。',
      cdpMissingTitle: '底栏未连接（未开启调试端口）',
      cdpMissingDesc: '需要带 --remote-debugging-port=0 启动 Antigravity 才能显示底栏胶囊，无需重装插件。',
      cdpUnreachableDesc: '已检测到端口文件但无法连接，请完全退出并重新打开 Antigravity。',
      cdpFixBtn: '一键修复快捷方式',
      cdpFixDone: '快捷方式已修复，请完全退出并重启 Antigravity。',
      cdpFixFailed: '未能自动修改快捷方式，请手动添加启动参数。',
      cdpDismiss: '隐藏提示',
    },
    'zh-TW': {
      quota: '額度',
      quotaTab: '額度',
      settingsTab: '設定',
      fiveHours: '5 小時',
      weekly: '每週',
      win5h: '5h',
      winWk: '週',
      soon: '即將重設',
      resetAt: '重設時間',
      resetUnknown: '暫無重設時間',
      noQuota: '暫無額度資料',
      cloudPaygoTitle: 'Vertex AI 按量計費',
      cloudPaygoDesc: '目前帳號使用 Google Cloud 按量計費，無訂閱額度池。',
      refreshNow: '立即重新整理額度',
      refreshing: '重新整理中…',
      resetDay: '{n}天',
      resetHour: '{n}小時',
      resetMinute: '{n}分',
      resetMinuteOnly: '{n}分鐘',
      resetJoin: '',
      scopeQuota: '額度與倒數',
      scopeAppearance: '外觀與字體',
      scopeGeneral: '語言與啟動提示',
      showQuotaCapsule: '底欄顯示額度膠囊',
      showContextInFooter: '底欄顯示上下文佔用',
      showContextInFooterTip: '優先在官方用量圓環右側顯示目前對話的上下文圓環與百分比（超過 70% 標紅；找不到圓環時退回右側工具區最前或底欄最左側）。',
      contextUsedTip: '上下文已用 {pct}%（{used} / {limit} tokens）',
      contextHighWarn: '上下文偏高',
      showGitRemoteInFooter: '底欄顯示遠端分支按鈕',
      showGitRemoteInFooterTip: '在底欄模式選擇按鈕左側顯示「遠端」，點擊用預設瀏覽器開啟目前對話的遠端分支（無 Git 遠端資訊時自動隱藏）。',
      gitRemoteLabel: '遠端',
      gitRemoteBranchTip: '開啟遠端分支：{ref}',
      gitRemoteCommitTip: '開啟遠端提交：{ref}',
      showUsageActivity: '浮層顯示 Token 活動',
      showUsageActivityTip: '在底欄額度浮層右側橫向顯示本機 Token 統計與每日/每週熱力圖。',
      showModelUsage: '浮層顯示按模型統計',
      showModelUsageTip: '在底欄額度浮層右側橫向顯示按日/週/月的模型用量柱狀圖與佔比。',
      showQuotaTrend: '浮層顯示剩餘用量走勢',
      showQuotaTrendTip: '在底欄額度浮層右側橫向顯示近 48 小時剩餘額度折線圖（閒置 ≥ 30 分鐘自動壓縮）。',
      pinPopup: '置頂浮層',
      unpinPopup: '取消置頂',
      closePopup: '關閉浮層',
      showQuotaSidebar: '側欄顯示額度',
      quotaRefreshInterval: '額度重新整理間隔（秒）',
      quotaRefreshIntervalTip: '視窗可見時按前景間隔拉取（10–3600 秒）；視窗最小化或隱藏時按背景間隔拉取（0 = 暫停，或 10–3600 秒）。',
      quotaRefreshFgLabel: '前景',
      quotaRefreshBgLabel: '背景',
      showCountdownInFooter: '底欄顯示重設倒數',
      showCountdownInFooterTip: '在底欄 Gemini 與 Claude / GPT 額度旁直接顯示 5 小時與每週重設倒數。',
      showClaudeQuotaInFooter: '選取 Claude / GPT 時底欄附加顯示',
      showClaudeQuotaInFooterTip: '底欄常駐顯示 Gemini；僅於切換至 Claude / GPT 模型時在右側附加顯示對應額度，切回後自動隱藏。',
      footerGeminiStyle: 'Gemini 底欄樣式',
      footerClaudeStyle: 'Claude / GPT 底欄樣式',
      footerStyleFill: '進度條內嵌%',
      footerStyleBar: '進度條 + %',
      footerStylePercent: '僅百分比',
      hideUnavailableQuota: '隱藏不存在的視窗',
      highlightActiveModel: '高亮相符額度池',
      resetFormat: '重設時間格式',
      clock24Time: '24h 時刻',
      compactTime: '簡寫',
      localizedTime: '中文',
      quotaThresholds: '預警閾值（紅 / 黃）',
      quotaThresholdsTip: '≤ 紅閾值用嚴重色，< 黃閾值用警告色，≥ 黃閾值用正常色。',
      quotaCriticalLabel: '紅 ≤',
      quotaWarnLabel: '黃 <',
      quotaColors: '額度顏色（調色盤）',
      quotaColorsTip: '用調色盤自訂嚴重、警告、正常三段顏色（預設大紅 / 黃 / 黑）。',
      colorCritical: '嚴重',
      colorWarn: '警告',
      colorNormal: '正常',
      resetColors: '重設',
      weeklyDailyBurnCriticalPct: '單日每週額度消耗標紅',
      weeklyDailyBurnCriticalTip: '當天累計消耗每週額度達此比例時將每週額度標紅（不影響低於紅閾值時標紅；填 0 關閉）。',
      dailyWeeklyUsed: '今日已用每週額度 {n}%',
      dailyWeeklyBurnHit: '已達當日預警',
      dailyWeeklyBadge: '日內週佔比：{n}%',
      quotaIndicator: '詳情圖形',
      bar: '進度條',
      ring: '圓環',
      showGeminiResets: '顯示 Gemini 重設動態',
      showGeminiResetsTip: '查詢 gemini-resets.com 取得全網重設公告與社群推測。',
      showGeminiResetsSource: '顯示來源連結',
      geminiResetsIntervalMin: '重設動態間隔（分鐘）',
      geminiResetsIntervalTip: '自動查詢間隔 1–1440 分鐘；填 0 表示僅在點擊重新整理時查詢。',
      geminiResetsManualOnly: '0 = 僅手動更新',
      fontFamily: '字體',
      fontSourceHan: '思源黑體 / Noto',
      fontGoogleSans: 'Google Sans',
      fontSystem: '系統預設',
      footerFontSize: '底欄字號',
      footerFontWeight: '底欄字重',
      autoOpt: '自動',
      density: '面板間距',
      compact: '緊湊',
      standard: '標準',
      spacious: '舒展',
      panelAnimation: '面板漸顯動畫',
      animNone: '無',
      animSlow: '慢',
      animFast: '快',
      panelShadow: '面板陰影',
      shadowNone: '無',
      shadowSubtle: '輕',
      shadowRich: '深',
      panelTransparency: '面板透明度',
      language: '底欄膠囊語言',
      detailLanguage: '詳情資訊語言',
      settingsLanguage: '設定介面語言',
      notifyCdpRestart: '異常啟動系統提醒',
      notifyCdpRestartTip: 'Antigravity 未帶除錯連接埠啟動時彈出系統提醒。',
      cdpNotifyTitle: 'agy-capsule：底欄膠囊未連線',
      cdpNotifyBodyMissing: 'Antigravity 捷徑缺少除錯參數，請在側欄一鍵修復後重啟。',
      cdpNotifyBodyOk: '本次啟動未開啟除錯連接埠，完全退出後從捷徑重新開啟即可恢復。',
      healthSidebarTitle: 'agy-capsule：側欄暫不可用',
      healthS5: '宿主未提供側欄驗證權杖。',
      cdpMissingTitle: '底欄未連線（未開啟除錯連接埠）',
      cdpMissingDesc: '需要帶 --remote-debugging-port=0 啟動 Antigravity 才能顯示底欄膠囊。',
      cdpUnreachableDesc: '已偵測到連接埠檔案但無法連線，請完全退出並重新開啟 Antigravity。',
      cdpFixBtn: '一鍵修復捷徑',
      cdpFixDone: '捷徑已修復，請完全退出並重啟 Antigravity。',
      cdpFixFailed: '未能自動修改捷徑，請手動加入啟動參數。',
      cdpDismiss: '隱藏提示',
    },
  };

  function locale(prefs = {}, candidates = []) {
    if (dictionaries[prefs.language]) return prefs.language;
    for (const raw of candidates) {
      const value = String(raw || '').toLowerCase().replace(/_/g, '-');
      if (!value) continue;
      if (value.startsWith('zh')) return /hant|tw|hk|mo/.test(value) ? 'zh-TW' : 'zh-CN';
      if (value.startsWith('en')) return 'en';
    }
    return 'zh-CN';
  }

  function systemLocale(prefs) {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    return locale(prefs, [nav?.language, ...(nav?.languages || [])]);
  }

  function detailLocale(prefs = {}) {
    if (dictionaries[prefs?.detailLanguage]) return prefs.detailLanguage;
    return systemLocale(prefs);
  }

  const DEFAULT_QUOTA_COLORS = { critical: '#e51919', warning: '#eab308', normal: '#18181b' };

  function normalizeHexColor(val, fallback) {
    return typeof val === 'string' && /^#[0-9a-f]{6}$/i.test(val.trim()) ? val.trim().toLowerCase() : fallback;
  }

  function quotaColors(prefs = {}) {
    return {
      critical: normalizeHexColor(prefs?.quotaCriticalColor, DEFAULT_QUOTA_COLORS.critical),
      warning: normalizeHexColor(prefs?.quotaWarnColor, DEFAULT_QUOTA_COLORS.warning),
      normal: normalizeHexColor(prefs?.quotaNormalColor, DEFAULT_QUOTA_COLORS.normal),
    };
  }

  function hexToRgb(hex) {
    const clean = normalizeHexColor(hex, DEFAULT_QUOTA_COLORS.normal).slice(1);
    return `${parseInt(clean.slice(0, 2), 16)}, ${parseInt(clean.slice(2, 4), 16)}, ${parseInt(clean.slice(4, 6), 16)}`;
  }

  function quotaThresholds(prefs = {}) {
    const rawCrit = Number(prefs?.quotaCriticalPct);
    const rawWarn = Number(prefs?.quotaWarnPct);
    const rawBurn = Number(prefs?.weeklyDailyBurnCriticalPct);
    let criticalPct = Number.isInteger(rawCrit) && rawCrit >= 1 && rawCrit <= 98 ? rawCrit : 20;
    let warnPct = Number.isInteger(rawWarn) && rawWarn >= 2 && rawWarn <= 99 ? rawWarn : 60;
    const weeklyDailyBurnPct = Number.isInteger(rawBurn) && rawBurn >= 0 && rawBurn <= 100 ? rawBurn : 20;
    if (warnPct <= criticalPct) warnPct = Math.min(99, criticalPct + 1);
    return { criticalPct, warnPct, weeklyDailyBurnPct };
  }

  function quotaTone(frac, prefs = {}) {
    if (!Number.isFinite(Number(frac))) return 'normal';
    const clamped = Math.max(0, Math.min(1, Number(frac)));
    const pctLeft = Math.round(clamped * 100);
    const { criticalPct, warnPct } = quotaThresholds(prefs);
    return pctLeft <= criticalPct ? 'critical' : pctLeft < warnPct ? 'warning' : 'normal';
  }

  function quotaBucketTone(frac, prefs = {}, opts = {}) {
    if (!Number.isFinite(Number(frac))) return 'normal';
    const baseTone = quotaTone(frac, prefs);
    if (opts?.window === 'weekly') {
      const { weeklyDailyBurnPct } = quotaThresholds(prefs);
      if (weeklyDailyBurnPct > 0 && Number(opts.dailyBurnPct) >= weeklyDailyBurnPct) {
        return 'critical';
      }
    }
    return baseTone;
  }

  function toneColor(tone, prefs = {}) {
    const colors = quotaColors(prefs);
    return tone === 'critical' ? colors.critical : tone === 'warning' ? colors.warning : colors.normal;
  }

  function toneRgb(tone, prefs = {}) {
    return hexToRgb(toneColor(tone, prefs));
  }

  function quotaColor(frac, prefs = {}) {
    return toneColor(quotaTone(frac, prefs), prefs);
  }

  function quotaRgb(frac, prefs = {}) {
    return toneRgb(quotaTone(frac, prefs), prefs);
  }

  function makeRingSvg(frac, size = 16, prefs = {}, toneOverride = null) {
    const clamped = Math.max(0, Math.min(1, Number(frac || 0)));
    const r = 6.5;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - clamped);
    const color = toneOverride ? toneColor(toneOverride, prefs) : quotaColor(clamped, prefs);
    return (
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 18 18" style="transform: rotate(-90deg); flex-shrink: 0;">' +
      '<circle cx="9" cy="9" r="' + r + '" fill="none" stroke="rgba(142,142,147,0.28)" stroke-width="2.2"/>' +
      '<circle cx="9" cy="9" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linecap="round" ' +
      'stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '"/>' +
      '</svg>'
    );
  }

  function formatGroupTitle(raw) {
    const s = String(raw || '').trim();
    if (s === 'Gemini Models') return 'Gemini';
    if (s.toLowerCase().startsWith('claude')) return 'Claude';
    return s;
  }

  function formatBucketLabel(bucket = {}, t = dictionaries['zh-CN']) {
    if (bucket.window === 'weekly') return t.weekly;
    if (bucket.window === '5h') return t.fiveHours;
    return String(bucket.displayName || bucket.window || '')
      .replace(/\s*limit\b/gi, '')
      .replace(/\b5h(?:ours)?\b/gi, '5 Hours')
      .trim();
  }

  function activeGroupColor(group = {}, prefs = {}, dailyBurnPct = 0) {
    const knownBuckets = (group.buckets || []).filter(b => Number.isFinite(b.remainingFraction));
    const weeklyBucket = knownBuckets.find(b => b.window === 'weekly');
    const activeBucket = knownBuckets.find(b => b.window === '5h') || weeklyBucket;
    if (!activeBucket) return 'var(--muted-foreground, #8e8e93)';
    if (weeklyBucket && Math.round(weeklyBucket.remainingFraction * 100) <= 0) return toneColor('critical', prefs);
    if (activeBucket === weeklyBucket) {
      return toneColor(quotaBucketTone(weeklyBucket.remainingFraction, prefs, { window: 'weekly', dailyBurnPct }), prefs);
    }
    return quotaColor(activeBucket.remainingFraction, prefs);
  }

  function quotaTooltip(data, t = dictionaries['zh-CN']) {
    const date = data?.resetTime ? new Date(data.resetTime) : null;
    const pad = n => String(n).padStart(2, '0');
    const base = date && Number.isFinite(date.getTime())
      ? `${t.resetAt} ${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
      : t.resetUnknown;
    if (data?.window === 'weekly' && Number(data?.dailyBurnPct) > 0) {
      const used = (t.dailyWeeklyUsed || 'Used {n}% weekly today').replace('{n}', Math.round(Number(data.dailyBurnPct)));
      const suffix = data.dailyBurnCritical && t.dailyWeeklyBurnHit ? ` (${t.dailyWeeklyBurnHit})` : '';
      return `${base} · ${used}${suffix}`;
    }
    return base;
  }

  function applyQuotaTooltips(root, t) {
    for (const row of root.querySelectorAll('[data-quota-tooltip]')) {
      try { row.title = quotaTooltip(JSON.parse(row.dataset.quotaTooltip), t); } catch {}
    }
  }

  function quotaStaleNote(at, prefs = {}, paused = false) {
    const lang = detailLocale(prefs);
    const hasAt = Number.isFinite(at) && at > 0;
    const timePart = hasAt
      ? (lang.startsWith('zh') ? '上次更新 ' : 'Last updated ') + new Date(at).toLocaleTimeString(lang, { hour12: false })
      : '';
    if (paused) {
      const pausedText = lang === 'zh-TW' ? '已暫停 · 點擊重試'
        : lang.startsWith('zh') ? '已暂停 · 点击重试'
        : 'Paused · click to retry';
      return timePart ? pausedText + ' · ' + timePart : pausedText;
    }
    return timePart;
  }

  function appearance(prefs = {}) {
    return {
      fontFamily: ['sourceHan', 'googleSans', 'system'].includes(prefs.fontFamily) ? prefs.fontFamily : 'sourceHan',
      density: ['compact', 'standard', 'spacious'].includes(prefs.density) ? prefs.density : 'compact',
      panelAnimation: ['none', 'slow', 'fast'].includes(prefs.panelAnimation) ? prefs.panelAnimation : 'fast',
      panelShadow: ['none', 'subtle', 'rich'].includes(prefs.panelShadow) ? prefs.panelShadow : 'rich',
      quotaIndicator: prefs.quotaIndicator === 'ring' ? 'ring' : 'bar',
      footerGeminiStyle: ['fill', 'bar', 'percent'].includes(prefs.footerGeminiStyle) ? prefs.footerGeminiStyle : 'fill',
      footerClaudeStyle: ['fill', 'bar', 'percent'].includes(prefs.footerClaudeStyle) ? prefs.footerClaudeStyle : 'percent',
      resetFormat: ['clock24', 'compact', 'localized'].includes(prefs.resetFormat) ? prefs.resetFormat : 'clock24',
    };
  }

  function formatReset(isoStr, prefs = {}, now = Date.now(), langOverride = null) {
    if (!isoStr) return '';
    const target = new Date(isoStr);
    const targetMs = target.getTime();
    if (!Number.isFinite(targetMs)) return '';
    const diffMs = targetMs - now;
    const lang = langOverride && dictionaries[langOverride] ? langOverride : systemLocale(prefs);
    const t = dictionaries[lang] || dictionaries['zh-CN'];
    if (diffMs <= 0) return t.soon;
    const fmt = appearance(prefs).resetFormat;
    if (fmt === 'clock24') {
      const pad = n => String(n).padStart(2, '0');
      const cur = new Date(now);
      const sameDay = target.getFullYear() === cur.getFullYear()
        && target.getMonth() === cur.getMonth()
        && target.getDate() === cur.getDate();
      const hm = pad(target.getHours()) + ':' + pad(target.getMinutes());
      return sameDay ? hm : (pad(target.getMonth() + 1) + '-' + pad(target.getDate()) + ' ' + hm);
    }
    const totalMin = Math.floor(diffMs / 60000);
    const d = Math.floor(totalMin / 1440);
    const h = Math.floor((totalMin % 1440) / 60);
    const m = totalMin % 60;
    if (fmt === 'localized') {
      const unit = (key, n) => t[key].replace('{n}', n);
      if (d > 0) return unit('resetDay', d) + t.resetJoin + unit('resetHour', h);
      if (h > 0) return unit('resetHour', h) + t.resetJoin + unit('resetMinute', m);
      return unit('resetMinuteOnly', Math.max(1, m));
    }
    if (d > 0) return d + 'd' + String(h).padStart(2, '0') + 'h';
    if (h > 0) return h + 'h' + String(m).padStart(2, '0') + 'm';
    return Math.max(1, m) + 'm';
  }

  function quotaView(groups = [], prefs = {}, t = dictionaries['zh-CN'], now = Date.now(), dailyWeeklyBurn = {}, langOverride = null) {
    if (!Array.isArray(groups) || groups.length === 0) return [];
    const windowOrder = { '5h': 0, weekly: 1 };
    const { weeklyDailyBurnPct } = quotaThresholds(prefs);
    return groups.map(g => {
      const rawName = String(g.displayName || '').trim().toLowerCase();
      const title = formatGroupTitle(g.displayName);
      const descMatch = String(g.description || '').match(/models within this group:\s*([^\n.]+)/i);
      const modelsInGroup = descMatch ? descMatch[1].toLowerCase() : '';
      const isClaude = rawName.includes('claude') || rawName.includes('gpt') || /\b(claude|sonnet|opus|gpt)\b/.test(modelsInGroup);
      const isGemini = !isClaude && (title === 'Gemini' || rawName.includes('gemini') || /\b(gemini|argon|carbon|hydrogen|flash)\b/.test(modelsInGroup));
      const poolKind = isGemini ? 'gemini' : isClaude ? 'claude' : 'other';
      const dailyBurnWk = Math.max(0, Math.round(Number(dailyWeeklyBurn?.[rawName] || 0)));
      const dailyBurnCriticalWk = weeklyDailyBurnPct > 0 && dailyBurnWk >= weeklyDailyBurnPct;
      let q5h = '--%';
      let qWk = '--%';
      let frac5h = null;
      let fracWk = null;
      let reset5h = '';
      let resetWk = '';
      let tone5h = 'normal';
      let toneWk = 'normal';
      const sorted = [...(g.buckets || [])].sort(
        (a, b) => (windowOrder[a.window] ?? 2) - (windowOrder[b.window] ?? 2)
      );
      const buckets = sorted.map(b => {
        const label = formatBucketLabel(b, t);
        const labelKey = b.window === 'weekly' ? 'weekly' : b.window === '5h' ? 'fiveHours' : '';
        const clamped = Math.max(0, Math.min(1, Number(b.remainingFraction || 0)));
        const pctLeft = Math.round(clamped * 100);
        const rawResetTime = typeof b.resetTime === 'string' ? b.resetTime : '';
        const resetTime = b.window === '5h' && pctLeft >= 100 ? '' : rawResetTime;
        const resetShort = formatReset(resetTime, prefs, now, langOverride);
        const isWeekly = b.window === 'weekly';
        const tone = quotaBucketTone(clamped, prefs, { window: b.window, dailyBurnPct: isWeekly ? dailyBurnWk : 0 });
        const color = toneColor(tone, prefs);
        if (b.window === '5h') { q5h = pctLeft + '%'; frac5h = clamped; reset5h = resetTime; tone5h = tone; }
        if (isWeekly) { qWk = pctLeft + '%'; fracWk = clamped; resetWk = resetTime; toneWk = tone; }
        return {
          window: b.window,
          remainingFraction: clamped,
          resetTime,
          label,
          labelKey,
          resetShort,
          pctLeft,
          barWidth: pctLeft,
          tone,
          color,
          dailyBurnPct: isWeekly ? dailyBurnWk : 0,
          dailyBurnCritical: isWeekly ? dailyBurnCriticalWk : false,
          tooltip: {
            pool: title,
            window: b.window,
            displayName: b.displayName,
            remainingFraction: clamped,
            resetTime,
            ...(isWeekly ? { dailyBurnPct: dailyBurnWk, dailyBurnCritical: dailyBurnCriticalWk } : {}),
          },
        };
      });
      const hasWeekly = buckets.some(b => b.window === 'weekly');
      const dailyWeeklyLabel = hasWeekly
        ? (t.dailyWeeklyBadge || 'Today W: {n}%').replace('{n}', dailyBurnWk)
        : '';
      return {
        title, rawName, modelsInGroup, poolKind,
        activeColor: activeGroupColor(g, prefs, dailyBurnWk),
        q5h, qWk, frac5h, fracWk, reset5h, resetWk,
        tone5h, toneWk, dailyBurnWk, dailyBurnCriticalWk,
        hasWeekly, dailyWeeklyLabel, buckets,
      };
    });
  }

  const FONT_STACKS = {
    sourceHan: '"Noto Sans SC", "Source Han Sans CN", "思源黑体 CN", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", Arial, sans-serif',
    googleSans: '"Google Sans Flex", "Google Sans", "Noto Sans SC", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
    system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei UI", "PingFang SC", Arial, sans-serif',
  };

  function resolveFontStack(prefs = {}) {
    return FONT_STACKS[prefs.fontFamily] || FONT_STACKS.sourceHan;
  }

  function detectDarkTheme(root) {
    try {
      const doc = root?.ownerDocument || (typeof document !== 'undefined' ? document : null);
      const html = doc?.documentElement;
      if (html?.classList?.contains('dark')) return true;
      if (html?.classList?.contains('light')) return false;
      if (typeof getComputedStyle === 'function') {
        const probe = doc?.body || html;
        const bg = probe ? getComputedStyle(probe).backgroundColor : '';
        const m = bg && bg.match(/[\d.]+/g);
        if (m && m.length >= 3 && (m.length < 4 || Number(m[3]) >= 0.5)) {
          return (0.2126 * Number(m[0]) + 0.7152 * Number(m[1]) + 0.0722 * Number(m[2])) / 255 < 0.5;
        }
      }
      if (typeof matchMedia === 'function') return matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {}
    return false;
  }

  function panelSurface(prefs = {}, root = null) {
    const rawTr = prefs.panelTransparency;
    const transparency = rawTr !== '' && rawTr !== null && rawTr !== undefined && Number.isFinite(Number(rawTr))
      ? Math.max(0, Math.min(100, Math.round(Number(rawTr)))) : 0;
    const opacity = 100 - transparency;
    const dark = detectDarkTheme(root);
    const baseRgb = dark ? '26, 27, 32' : '255, 255, 255';
    const alpha = (opacity / 100).toFixed(2);
    const bg = opacity === 0 ? 'transparent'
      : opacity === 100 ? (dark ? 'rgb(28, 29, 34)' : 'rgb(255, 255, 255)')
      : `rgba(${baseRgb}, ${alpha})`;
    const blur = opacity === 0 || opacity === 100 ? 'none' : 'blur(14px) saturate(135%)';
    const fg = dark ? '#eceef2' : '#18181b';
    const borderAlpha = Math.max(0.12, Math.min(0.28, 0.14 + (opacity / 100) * 0.12)).toFixed(2);
    const border = dark ? `rgba(255, 255, 255, ${borderAlpha})` : `rgba(15, 23, 42, ${borderAlpha})`;
    return { transparency, opacity, dark, bg, blur, fg, border };
  }

  function apply(root, prefs = {}, opts = {}) {
    const visual = appearance(prefs);
    for (const [key, value] of Object.entries(visual)) root.dataset[key] = value;
    const surface = panelSurface(prefs, root);
    root.dataset.theme = surface.dark ? 'dark' : 'light';
    root.dataset.panelTransparent = surface.transparency >= 90 ? 'full' : surface.transparency > 0 ? 'partial' : 'opaque';
    root.style.setProperty('--agy-panel-bg', surface.bg);
    root.style.setProperty('--agy-panel-blur', surface.blur);
    root.style.setProperty('--agy-panel-fg', surface.fg);
    root.style.setProperty('--agy-panel-border', surface.border);
    const colors = quotaColors(prefs);
    root.style.setProperty('--agy-q-critical', colors.critical);
    root.style.setProperty('--agy-q-warning', colors.warning);
    root.style.setProperty('--agy-q-normal', colors.normal);
    root.style.setProperty('--agy-font-family', resolveFontStack(prefs));
    const scale = { compact: [4, 6, 8, 10], standard: [6, 8, 10, 12], spacious: [8, 11, 12, 14] }[visual.density] || [4, 6, 8, 10];
    for (const [index, key] of ['--agy-row-gap', '--agy-section-gap', '--agy-pad-y', '--agy-pad-x'].entries()) {
      root.style.setProperty(key, scale[index] + 'px');
    }
    root.dataset.highlightActiveModel = prefs.highlightActiveModel === true ? 'true' : 'false';
    const language = opts?.language && dictionaries[opts.language] ? opts.language : systemLocale(prefs);
    root.dataset.language = language;
    const t = dictionaries[language] || dictionaries['zh-CN'];
    const settingsLanguage = dictionaries[prefs.settingsLanguage] ? prefs.settingsLanguage : 'zh-CN';
    const settings = root.querySelector('.settings');
    if (settings) settings.lang = settingsLanguage;
    for (const node of root.querySelectorAll('[data-i18n]')) {
      const dict = node.closest('.settings') ? dictionaries[settingsLanguage] : t;
      const value = dict[node.dataset.i18n];
      if (value && node.textContent !== value) node.textContent = value;
    }
    applyQuotaTooltips(root, t);
    return t;
  }

  function formatTokens(value, lang = 'en') {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
    const n = Math.max(0, Number(value));
    if (String(lang || '').startsWith('zh')) {
      const unitWan = lang === 'zh-TW' ? '萬' : '万';
      const unitYi = lang === 'zh-TW' ? '億' : '亿';
      if (n < 10_000) return String(Math.round(n));
      const w = Math.round(n / 1_000) / 10;
      if (w < 100) return (Number.isInteger(w) ? String(w) : w.toFixed(1)) + unitWan;
      const wInt = Math.round(n / 10_000);
      if (wInt < 10_000) return wInt + unitWan;
      const y = Math.round(n / 10_000_000) / 10;
      if (y < 100) return (Number.isInteger(y) ? String(y) : y.toFixed(1)) + unitYi;
      return Math.round(n / 100_000_000) + unitYi;
    }
    if (n < 1_000) return String(Math.round(n));
    const k = Math.round(n / 100) / 10;
    if (k < 100) return k.toFixed(1) + 'K';
    const kInt = Math.round(n / 1_000);
    if (kInt < 1_000) return kInt + 'K';
    const m = Math.round(n / 100_000) / 10;
    if (m < 100) return m.toFixed(1) + 'M';
    const mInt = Math.round(n / 1_000_000);
    if (mInt < 1_000) return mInt + 'M';
    const b = Math.round(n / 100_000_000) / 10;
    return b >= 100 ? Math.round(n / 1_000_000_000) + 'B' : b.toFixed(1) + 'B';
  }

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  return {
    version: 221,
    dictionaries, locale, systemLocale, detailLocale, apply, appearance, panelSurface, resolveFontStack,
    formatReset, formatTokens, escapeHtml, quotaTooltip, applyQuotaTooltips, quotaThresholds, quotaColors,
    hexToRgb, quotaTone, quotaBucketTone, toneColor, toneRgb, quotaColor, quotaRgb, makeRingSvg,
    formatGroupTitle, formatBucketLabel, activeGroupColor, quotaView, quotaStaleNote,
  };
}

export const getPresentationScript = () => `if (globalThis.__agyCapsulePresentation?.version !== 221) globalThis.__agyCapsulePresentation = (${createPresentation.toString()})();`;
