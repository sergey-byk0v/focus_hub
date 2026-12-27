importScripts('shared.js');

// ==================== AM Modulator Section ====================

const OFFSCREEN_URL = chrome.runtime.getURL('offscreen.html');
let capturedTabId = null;

async function loadState() {
  const result = await chrome.storage.local.get('capturedTabId');
  if (result.capturedTabId) {
    capturedTabId = result.capturedTabId;
  }
}

async function saveState() {
  await chrome.storage.local.set({ capturedTabId });
}

async function clearState() {
  capturedTabId = null;
  await chrome.storage.local.remove(["capturedTabId", "captureStartTime"]);
}

async function getOrCreateOffscreen() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [OFFSCREEN_URL]
  });

  if (contexts.length > 0) {
    return;
  }

  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: ['USER_MEDIA'],
    justification: 'Process tab audio with amplitude modulation effects'
  });
}

async function closeOffscreen() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [OFFSCREEN_URL]
  });

  if (contexts.length > 0) {
    await chrome.offscreen.closeDocument();
  }
}

function sendMessageToOffscreen(data) {
  return chrome.runtime.sendMessage(data);
}

// ==================== Site Reason Blocker Section ====================

const BLOCK_PAGE = chrome.runtime.getURL('block.html');
const APPROVAL_WINDOW_MS = 15000; // how long an unused approval waits for its page to load

function normalizeHost(h) {
  return String(h || '').replace(/^www\./, '').toLowerCase();
}

function sameDomain(a, b) {
  a = normalizeHost(a);
  b = normalizeHost(b);
  return a === b || a.endsWith('.' + b) || b.endsWith('.' + a);
}

// One grant per tab in chrome.storage.session: { domain, expires } until the tab reaches the
// approved domain, then { domain } for as long as it stays there (see the tabs.onUpdated listener).
// `music` marks the focus-music tab, the only grant that also holds during a focus session.
async function approveUrl(tabId, url, music = false) {
  let domain = '';
  try { domain = normalizeHost(new URL(url).hostname); } catch (_) {}
  await chrome.storage.session.set({ [String(tabId)]: { domain, music, expires: Date.now() + APPROVAL_WINDOW_MS } });
}

// Session key for the last page the tab showed other than the block page.
const pageKey = (tabId) => 'page:' + tabId;

function grantCovers(grant, url) {
  return !!grant && sameDomain(grant.domain, url.hostname);
}

function grantAllows(grant, url, state) {
  return grantCovers(grant, url) && (!state.session || grant.music);
}

// ---- Focus session: on while the dashboard stopwatch runs in an open dashboard ----
// focusStopwatch alone is not enough: it keeps saying "running" after the last dashboard closes or
// the browser crashes, until a dashboard opens again. The dashboard writes focusSessionRun (session
// storage, gone after a browser restart) on Start; it must match the stopwatch, and it is dropped
// when the last dashboard goes away, so a reopened dashboard cannot revive the session while it loads.
const DASHBOARD_PAGE = chrome.runtime.getURL('dashboard.html');

// A reloading dashboard still counts. A discarded or crashed one keeps its tab but has no document.
async function isDashboardOpen(exceptTabId) {
  const [tabs, documents] = await Promise.all([
    chrome.tabs.query({ url: DASHBOARD_PAGE + '*' }),
    chrome.runtime.getContexts({ contextTypes: ['TAB'] })
  ]);
  return tabs.some(t => t.id !== exceptTabId && (t.status === 'loading' || documents.some(d => d.tabId === t.id)));
}

async function isFocusSessionOn() {
  const [{ focusStopwatch: sw }, { focusSessionRun }] = await Promise.all([
    chrome.storage.local.get('focusStopwatch'), chrome.storage.session.get('focusSessionRun')
  ]);
  return !!sw && sw.phase === 'running' && sw.since === focusSessionRun && isDashboardOpen();
}

async function endSessionWithoutDashboard(exceptTabId) {
  const { focusSessionRun } = await chrome.storage.session.get('focusSessionRun');
  if (focusSessionRun && !(await isDashboardOpen(exceptTabId))) await chrome.storage.session.remove('focusSessionRun');
}

chrome.tabs.onRemoved.addListener((tabId) => { endSessionWithoutDashboard(tabId); });
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url && !changeInfo.url.startsWith(DASHBOARD_PAGE)) endSessionWithoutDashboard();
});

// What applies to a navigation right now. Read every time: nothing cached in memory can go stale
// when the worker restarts, and a session overrides the switch and the mode without rewriting them.
async function getBlockerState() {
  const [prefs, session] = await Promise.all([
    chrome.storage.local.get({ blockEnabled: false, listMode: 'blocklist', blocklistSites: [], whitelistSites: [], blockingMode: 'reason' }),
    isFocusSessionOn()
  ]);
  const whitelist = prefs.listMode === 'whitelist';
  const domains = (whitelist ? prefs.whitelistSites : prefs.blocklistSites)
    .filter(site => typeof site === 'string' || (site && site.enabled))
    .map(site => siteHost(site.domain || site))
    .filter(Boolean);
  return {
    session,
    whitelist,
    domains,
    // An empty whitelist would block the whole web, so a session with an empty list blocks nothing.
    enabled: session ? domains.length > 0 : prefs.blockEnabled,
    hard: prefs.blockingMode === 'complete'
  };
}

function isBlocked(url, state) {
  if (!state.enabled || !/^https?:$/.test(url.protocol)) return false;
  const host = normalizeHost(url.hostname);
  return state.domains.some(d => host === d || host.endsWith('.' + d)) !== state.whitelist;
}

// The page "Never mind" can return to: where the tab was, unless that would prompt as well.
function returnUrl(from, state, grant) {
  try {
    if (from.startsWith(BLOCK_PAGE)) return '';
    if (from.startsWith(chrome.runtime.getURL(''))) return from;
    const url = new URL(from);
    if (/^https?:$/.test(url.protocol) && (!isBlocked(url, state) || grantAllows(grant, url, state))) return from;
  } catch (_) {}
  return '';
}

chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  // Recent Chrome fires repeated top-level events for one navigation
  // (prerender/bfcache activation, redirect chains, non-zero prerender frameIds).
  // Filter to the active outermost frame instead of relying on frameId === 0.
  if (details.documentLifecycle && details.documentLifecycle !== 'active') return;
  if (details.frameType && details.frameType !== 'outermost_frame') return;
  if (details.frameId !== 0 && details.frameType === undefined) return;

  try {
    const url = new URL(details.url);
    const key = String(details.tabId);
    let [tab, state, { [key]: grant, [pageKey(key)]: page }] = await Promise.all([
      chrome.tabs.get(details.tabId).catch(() => null),
      getBlockerState(),
      chrome.storage.session.get([key, pageKey(key)])
    ]);
    if (grant && grant.expires <= Date.now()) {
      await chrome.storage.session.remove(key);
      grant = null;
    }
    // Checking does not consume the grant: one navigation can fire this event repeatedly.
    if (!isBlocked(url, state) || grantAllows(grant, url, state)) return;

    const params = new URLSearchParams({ target: details.url });
    const prev = returnUrl(page || (tab && tab.url) || '', state, grant);
    if (prev) params.set('prev', prev);
    if (state.session) params.set('mode', 'session');
    else if (state.hard) params.set('mode', 'block');
    await chrome.tabs.update(details.tabId, { url: BLOCK_PAGE + '?' + params });
  } catch (e) {
    // Invalid URL or the tab is gone — skip
  }
});

// The tab's address changed: a waiting grant becomes active on the approved domain, and a
// move to any other domain ends it. The block page is not a move, the tab only paused there.
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (!changeInfo.url || changeInfo.url.startsWith(BLOCK_PAGE)) return;
  const url = new URL(changeInfo.url);
  const key = String(tabId);
  const [state, { [key]: grant }] = await Promise.all([getBlockerState(), chrome.storage.session.get(key)]);
  // A fast site can show up for a moment before the block page replaces it; not a move either.
  if (isBlocked(url, state) && !grantAllows(grant, url, state)) return;
  const covered = grantCovers(grant, url);
  await chrome.storage.session.set({ [pageKey(tabId)]: changeInfo.url });

  if (covered) {
    if (grant.expires) await chrome.storage.session.set({ [key]: { domain: grant.domain, music: grant.music } });
  } else if (grant && (!grant.expires || /^https?:$/.test(url.protocol))) {
    // A waiting grant outlives only the new-tab page that openMusicTab() starts from.
    await chrome.storage.session.remove(key);
  }
});

// ==================== Message Handlers ====================

async function openMusicTab(url) {
  const target = url || 'https://www.youtube.com/watch?v=lTRiuFIWV54';
  const tab = await chrome.tabs.create({});
  await approveUrl(tab.id, target, true);
  await chrome.tabs.update(tab.id, { url: target });
  await chrome.storage.local.set({ musicTabId: tab.id });
  return tab;
}

async function maybeAutoOpenMusic() {
  const result = await chrome.storage.local.get(['launchMusicOnStart', 'focusMusicUrl']);
  if (result.launchMusicOnStart === true) {
    try { await openMusicTab(result.focusMusicUrl); } catch (_) {}
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'START_CAPTURE') {
    (async () => {
      try {
        await getOrCreateOffscreen();
        const streamId = await chrome.tabCapture.getMediaStreamId({
          targetTabId: message.tabId
        });
        capturedTabId = message.tabId || null;
        await saveState();
        await chrome.storage.local.set({ captureStartTime: Date.now() });
        await sendMessageToOffscreen({
          type: 'SET_STREAM_ID',
          streamId: streamId
        });
        sendResponse({ success: true });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true;
  }

  if (message.type === 'STOP_CAPTURE') {
    (async () => {
      // Modulation stops independently of the timer: keep the countdown
      // running, and only tear down the offscreen doc (alert-sound host)
      // when no timer session is pending.
      await sendMessageToOffscreen({ type: 'STOP' }).catch(() => {});
      await clearState();
      const { countdownEndTime } = await chrome.storage.local.get('countdownEndTime');
      if (!(countdownEndTime && countdownEndTime > Date.now())) {
        await closeOffscreen().catch(() => {});
      }
      sendResponse({ success: true });
    })();
    return true;
  }

  if (message.type === 'UPDATE_PARAMS') {
    sendMessageToOffscreen({
      type: 'UPDATE_PARAMS',
      params: message.params
    });
    sendResponse({ success: true });
    return true;
  }

  if (message.type === 'QUERY_STATUS') {
    (async () => {
      // Read from storage, not memory: after a SW restart the async loadState()
      // may not have applied capturedTabId yet when the popup asks first.
      const result = await chrome.storage.local.get("capturedTabId");
      const tabId = result.capturedTabId;
      sendResponse({ capturing: !!tabId, tabId });
    })();
    return true;
  }

  if (message.type === 'START_COUNTDOWN') {
    (async () => {
      const endTime = Date.now() + (message.seconds * 1000);
      await chrome.storage.local.set({ countdownEndTime: endTime, countdownTotalMs: message.seconds * 1000 });
      await chrome.storage.local.remove('countdownPausedRemaining');
      await chrome.alarms.create('timer-expiry', { delayInMinutes: message.seconds / 60 });
      sendResponse({ success: true, endTime });
    })();
    return true;
  }

  if (message.type === 'PAUSE_COUNTDOWN') {
    (async () => {
      const { countdownEndTime } = await chrome.storage.local.get('countdownEndTime');
      if (!countdownEndTime || countdownEndTime <= Date.now()) {
        sendResponse({ success: false });
        return;
      }
      const remaining = Math.max(0, Math.round((countdownEndTime - Date.now()) / 1000));
      await chrome.alarms.clear('timer-expiry');
      await chrome.storage.local.remove('countdownEndTime');
      await chrome.storage.local.set({ countdownPausedRemaining: remaining });
      sendResponse({ success: true, pausedRemaining: remaining });
    })();
    return true;
  }

  if (message.type === 'RESUME_COUNTDOWN') {
    (async () => {
      const { countdownPausedRemaining } = await chrome.storage.local.get('countdownPausedRemaining');
      const seconds = Number(countdownPausedRemaining) || 0;
      if (seconds <= 0) {
        sendResponse({ success: false });
        return;
      }
      const endTime = Date.now() + seconds * 1000;
      await chrome.storage.local.set({ countdownEndTime: endTime });
      await chrome.storage.local.remove('countdownPausedRemaining');
      await chrome.alarms.create('timer-expiry', { delayInMinutes: seconds / 60 });
      sendResponse({ success: true, endTime });
    })();
    return true;
  }

  if (message.type === 'ADD_COUNTDOWN') {
    // Add minutes to the remaining time; works while running and while paused.
    (async () => {
      const addMs = Math.max(0, (message.seconds || 0)) * 1000;
      const MAX_MS = 86400 * 1000; // same 24 h cap as MAX_TIMER_SECONDS in popup.js
      const { countdownEndTime, countdownPausedRemaining, countdownTotalMs } =
        await chrome.storage.local.get(['countdownEndTime', 'countdownPausedRemaining', 'countdownTotalMs']);
      if (countdownPausedRemaining) {
        const remaining = Math.max(countdownPausedRemaining, Math.min(MAX_MS, countdownPausedRemaining * 1000 + addMs) / 1000);
        const total = Math.max(countdownTotalMs || 0, remaining * 1000);
        await chrome.storage.local.set({ countdownPausedRemaining: Math.round(remaining), countdownTotalMs: total });
        sendResponse({ success: true, state: 'paused', pausedRemaining: Math.round(remaining), totalMs: total });
      } else if (countdownEndTime && countdownEndTime > Date.now()) {
        const endTime = Math.max(countdownEndTime, Math.min(Date.now() + MAX_MS, countdownEndTime + addMs));
        const remaining = endTime - Date.now();
        const total = Math.max(countdownTotalMs || 0, remaining);
        await chrome.storage.local.set({ countdownEndTime: endTime, countdownTotalMs: total });
        // alarms.create replaces the existing timer-expiry alarm
        await chrome.alarms.create('timer-expiry', { delayInMinutes: remaining / 60000 });
        sendResponse({ success: true, state: 'running', endTime, totalMs: total });
      } else {
        sendResponse({ success: false });
      }
    })();
    return true;
  }

  if (message.type === 'STOP_COUNTDOWN') {
    (async () => {
      await chrome.alarms.clear('timer-expiry');
      await chrome.storage.local.remove(['countdownEndTime', 'countdownPausedRemaining', 'countdownTotalMs']);
      sendResponse({ success: true });
    })();
    return true;
  }

  if (message.type === 'QUERY_COUNTDOWN') {
    (async () => {
      const { countdownEndTime, countdownPausedRemaining, countdownTotalMs } =
        await chrome.storage.local.get(['countdownEndTime', 'countdownPausedRemaining', 'countdownTotalMs']);
      if (countdownEndTime && countdownEndTime > Date.now()) {
        // Alarms can be lost across browser restarts while endTime survives;
        // re-create from remaining time so expiry still fires.
        const alarm = await chrome.alarms.get('timer-expiry').catch(() => null);
        if (!alarm) {
          await chrome.alarms.create('timer-expiry', { delayInMinutes: (countdownEndTime - Date.now()) / 60000 });
        }
        sendResponse({ state: 'running', endTime: countdownEndTime, totalMs: countdownTotalMs || null });
      } else {
        if (countdownEndTime) await chrome.storage.local.remove('countdownEndTime');
        if (countdownPausedRemaining) {
          sendResponse({ state: 'paused', pausedRemaining: countdownPausedRemaining, totalMs: countdownTotalMs || null });
        } else {
          sendResponse({ state: 'idle' });
        }
      }
    })();
    return true;
  }

  if (message.type === 'TIMER_EXPIRED') {
    (async () => {
      await handleTimerExpiry();
      sendResponse({ success: true });
    })();
    return true;
  }

  if (message.type === 'SET_BLOCKING_MODE') {
    chrome.storage.local.set({ blockingMode: message.mode }).then(() => sendResponse({ success: true }));
    return true;
  }

  if (message.type === 'OPEN_MUSIC_TAB') {
    (async () => {
      try {
        const tab = await openMusicTab(message.url);
        sendResponse({ ok: true, tabId: tab.id });
      } catch (e) {
        sendResponse({ ok: false, error: e.message });
      }
    })();
    return true;
  }

  if (message.type === 'APPROVE_TAB') {
    (async () => {
      // A reason page that was open when the session started cannot approve its way through it.
      const { session } = await getBlockerState();
      if (!session) await approveUrl(message.tabId, message.url);
      sendResponse({ success: !session });
    })();
    return true;
  }

  if (message.type === 'GET_BLOCKER_STATE') {
    getBlockerState().then(sendResponse);
    return true;
  }

  if (message.type === 'CHECKIN_SAVE') {
    (async () => {
      const cfg = {
        enabled: !!message.enabled,
        fromH: Math.max(0, Math.min(23, message.fromH | 0)),
        fromM: Math.max(0, Math.min(59, message.fromM | 0)),
        toH: Math.max(0, Math.min(23, message.toH | 0)),
        toM: Math.max(0, Math.min(59, message.toM | 0)),
        count: Math.max(1, Math.min(20, message.count | 0))
      };
      if (cfg.fromH * 60 + cfg.fromM >= cfg.toH * 60 + cfg.toM) {
        sendResponse({ error: 'Window must end after it starts.' });
        return;
      }
      cfg.times = [];
      cfg.day = '';
      await chrome.storage.local.set({ [CHECKIN_KEY]: cfg });
      await scheduleNextCheckin();
      sendResponse(await checkinStatus());
    })();
    return true;
  }

  if (message.type === 'CHECKIN_STATUS') {
    (async () => {
      sendResponse(await checkinStatus());
    })();
    return true;
  }
});

async function handleTimerExpiry() {
  const done = (p) => p.catch(() => {});
  await chrome.storage.local.remove(['countdownEndTime', 'countdownPausedRemaining', 'countdownTotalMs']).catch(() => {});
  // Each step is independent: a missing/unresponsive offscreen document must
  // never abort cleanup, or the capture keeps running forever with no alert.
  await done(sendMessageToOffscreen({ type: 'STOP' }));
  await done(closeOffscreen());
  const { capturedTabId: amTab } = await chrome.storage.local.get('capturedTabId');
  await clearState();
  try {
    await chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'Timer finished',
      message: amTab ? 'Time is up. AM has stopped.' : 'Time is up.'
    });
  } catch (_) {}
  try {
    // Alert sound runs last so nothing above can prevent the stop sequence.
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [OFFSCREEN_URL]
    });
    if (contexts.length === 0) {
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_URL,
        reasons: ['AUDIO_PLAYBACK'],
        justification: 'Play timer expiry alert tone'
      });
      await new Promise(r => setTimeout(r, 100));
    }
    await sendMessageToOffscreen({ type: 'PLAY_ALERT' }).catch(() => {});
    await new Promise(r => setTimeout(r, 1500));
    await done(sendMessageToOffscreen({ type: 'STOP' }));
    await done(closeOffscreen());
  } catch (_) {}
  chrome.runtime.sendMessage({ type: 'CAPTURE_ENDED' }).catch(() => {});
}

// ==================== Alarm Handler ====================

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'timer-expiry') {
    await handleTimerExpiry();
  } else if (alarm.name === 'checkin-due') {
    await handleCheckinDue();
  } else if (alarm.name === CHECKIN_EXPIRE_ALARM) {
    await clearCheckinPrompts();
  }
});

// ==================== Focus Check-ins ====================

const CHECKIN_KEY = 'focusCheckins';
const CHECKIN_ALARM = 'checkin-due';
const CHECKIN_MIN_GAP_MS = 60 * 1000;

function checkinDayStr(date) {
  return date.getFullYear() + '-' +
    String(date.getMonth() + 1).padStart(2, '0') + '-' +
    String(date.getDate()).padStart(2, '0');
}

// Random N timestamps inside [from, to) for a given day; sorted, >= 60s apart.
function generateCheckinTimes(cfg, day) {
  const from = day.setHours(cfg.fromH, cfg.fromM, 0, 0);
  const to = day.setHours(cfg.toH, cfg.toM, 0, 0);
  const span = to - from;
  const n = Math.min(Math.max(1, cfg.count || 1), 20);
  if (span <= 0) return [];
  // Shrink the min gap if the window can't fit N spaced check-ins
  const gap = Math.min(CHECKIN_MIN_GAP_MS, Math.max(0, Math.floor(span / n) - 1));
  const times = [];
  for (let i = 0; i < n; i++) {
    let t = 0;
    for (let attempt = 0; attempt < 20; attempt++) {
      t = from + Math.floor(Math.random() * span);
      if (!times.some(u => Math.abs(u - t) < gap)) break;
    }
    times.push(t);
  }
  return times.sort((a, b) => a - b);
}

// Reschedule the one-shot check-in alarm: drop past times, roll the day over
// when exhausted. Safe to call at any time (startup, install, save, popup).
async function scheduleNextCheckin() {
  const { [CHECKIN_KEY]: cfg } = await chrome.storage.local.get(CHECKIN_KEY);
  if (!cfg || !cfg.enabled) {
    await chrome.alarms.clear(CHECKIN_ALARM).catch(() => {});
    return;
  }
  const now = new Date();
  // Later than today means today is done and tomorrow is already planned.
  if ((cfg.day || '') < checkinDayStr(now)) {
    cfg.times = generateCheckinTimes(cfg, new Date());
    cfg.day = checkinDayStr(now);
    await chrome.storage.local.set({ [CHECKIN_KEY]: cfg });
  }
  const nowMs = Date.now();
  const remaining = (cfg.times || []).filter(t => t > nowMs);
  if (remaining.length) {
    if (remaining.length !== (cfg.times || []).length) {
      cfg.times = remaining;
      await chrome.storage.local.set({ [CHECKIN_KEY]: cfg });
    }
    await chrome.alarms.create(CHECKIN_ALARM, { when: remaining[0] });
    return;
  }
  // All of today's check-ins done — generate tomorrow's and schedule the first
  const tomorrow = new Date(nowMs + 24 * 60 * 60 * 1000);
  cfg.times = generateCheckinTimes(cfg, tomorrow);
  cfg.day = checkinDayStr(tomorrow);
  await chrome.storage.local.set({ [CHECKIN_KEY]: cfg });
  if (cfg.times.length) {
    await chrome.alarms.create(CHECKIN_ALARM, { when: cfg.times[0] });
  } else {
    await chrome.alarms.clear(CHECKIN_ALARM).catch(() => {});
  }
}

// checkinLog: [{ at, answer: 'on-task' | 'drifted' | null, session, answeredAt? }], one per prompt shown.
// It is written unanswered as soon as the prompt is up, so a missed or dismissed prompt stays in the data.
const CHECKIN_LOG_KEY = 'checkinLog';
const CHECKIN_ID_PREFIX = 'checkin:'; // + at, so a click finds its own prompt after a worker restart
const CHECKIN_EXPIRE_ALARM = 'checkin-expire';
const CHECKIN_VISIBLE_MIN = 10; // later than this, "right now" would mean another moment
const CHECKIN_ANSWERS = [{ answer: 'on-task', title: 'On task' }, { answer: 'drifted', title: 'Drifted' }];

// One edit at a time: a double click sends two events that would both read the unanswered log.
let checkinLogEdit = Promise.resolve();
function editCheckinLog(edit) {
  const run = async () => {
    const { [CHECKIN_LOG_KEY]: log } = await chrome.storage.local.get({ [CHECKIN_LOG_KEY]: [] });
    if (edit(log)) await chrome.storage.local.set({ [CHECKIN_LOG_KEY]: log });
  };
  return checkinLogEdit = checkinLogEdit.then(run, run);
}

async function clearCheckinPrompts() {
  const ids = Object.keys(await chrome.notifications.getAll()).filter(id => id.startsWith(CHECKIN_ID_PREFIX));
  await Promise.all(ids.map(id => chrome.notifications.clear(id)));
}

async function handleCheckinDue() {
  try {
    const at = Date.now();
    const session = await isFocusSessionOn();
    await clearCheckinPrompts();
    await chrome.notifications.create(CHECKIN_ID_PREFIX + at, {
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'Focus check-in',
      message: "How's your focus right now? Take a breath and notice.",
      buttons: CHECKIN_ANSWERS.map(({ title }) => ({ title })),
      requireInteraction: true
    });
    await editCheckinLog(log => log.push({ at, answer: null, session }));
    await chrome.alarms.create(CHECKIN_EXPIRE_ALARM, { delayInMinutes: CHECKIN_VISIBLE_MIN });
  } catch (_) {}
  await scheduleNextCheckin();
}

chrome.notifications.onButtonClicked.addListener(async (id, button) => {
  if (!id.startsWith(CHECKIN_ID_PREFIX)) return;
  const at = Number(id.slice(CHECKIN_ID_PREFIX.length));
  await editCheckinLog(log => {
    const prompt = log.find(p => p.at === at);
    if (!prompt || prompt.answer) return false; // the first click counts
    prompt.answer = CHECKIN_ANSWERS[button].answer;
    prompt.answeredAt = Date.now();
    return true;
  });
  await chrome.notifications.clear(id);
});

async function checkinStatus() {
  const { [CHECKIN_KEY]: cfg } = await chrome.storage.local.get(CHECKIN_KEY);
  if (!cfg || !cfg.enabled) return { enabled: false };
  const today = checkinDayStr(new Date());
  if ((cfg.day || '') < today || !(await chrome.alarms.get(CHECKIN_ALARM))) await scheduleNextCheckin();
  const { [CHECKIN_KEY]: plan } = await chrome.storage.local.get(CHECKIN_KEY);
  return { enabled: true, remaining: plan.day === today ? plan.times.filter(t => t > Date.now()).length : 0 };
}

// ==================== Tab Cleanup ====================

chrome.tabs.onRemoved.addListener(async (tabId) => {
  // The approval ends with its tab
  await chrome.storage.session.remove([String(tabId), pageKey(tabId)]).catch(() => {});
  // Read from storage: SW memory may not be loaded after a restart
  const { capturedTabId: stored } = await chrome.storage.local.get('capturedTabId');
  if (stored && Number(stored) === tabId) {
    // Modulation source died — stop it, but keep the countdown running
    await sendMessageToOffscreen({ type: 'STOP' }).catch(() => {});
    await clearState();
    const { countdownEndTime } = await chrome.storage.local.get('countdownEndTime');
    if (!(countdownEndTime && countdownEndTime > Date.now())) {
      await closeOffscreen().catch(() => {});
    }
    chrome.runtime.sendMessage({ type: 'CAPTURE_ENDED' }).catch(() => {});
  }
});

// ==================== Startup ====================

chrome.runtime.onStartup.addListener(async () => {
  try { await chrome.storage.session.clear(); } catch (_) {}
  createReadingMenus();
  maybeAutoOpenMusic();
  scheduleNextCheckin().catch(() => {});
});

chrome.runtime.onInstalled.addListener(async (details) => {
  try { await chrome.storage.session.clear(); } catch (_) {}
  createReadingMenus();
  if (details.reason === 'install' || details.reason === 'update') {
    maybeAutoOpenMusic();
  }
  scheduleNextCheckin().catch(() => {});
});

// Chrome keeps menus between runs, so they are replaced, not added. onStartup and onInstalled can
// both fire at one start; the second call must not run its removeAll between the first one's steps.
let readingMenus = null;
function createReadingMenus() {
  readingMenus = readingMenus || new Promise(done => chrome.contextMenus.removeAll(done)).then(() => {
    chrome.contextMenus.create({ id: 'focushub-save-page', title: 'Save to Focus Hub reading list', contexts: ['page'] });
    chrome.contextMenus.create({ id: 'focushub-save-link', title: 'Save link to Focus Hub reading list', contexts: ['link'] });
  });
}

function readingMenuTitleForUrl(url, saved) {
  var item = (saved || []).find(function (a) { return a && a.url === url; });
  if (item && item.status !== 'archived') return 'Move to Focus Hub archive';
  if (item && item.status === 'archived') return 'Restore in Focus Hub reading list';
  return 'Save to Focus Hub reading list';
}

async function refreshReadingMenu(url) {
  try {
    if (!url || !/^https?:\/\//i.test(url)) return;
    var res = await chrome.storage.local.get({ savedArticles: [] });
    var saved = Array.isArray(res.savedArticles) ? res.savedArticles : [];
    await chrome.contextMenus.update('focushub-save-page', { title: readingMenuTitleForUrl(url, saved) });
  } catch (_) {}
}

chrome.tabs.onActivated.addListener(async (info) => {
  try {
    var tab = await chrome.tabs.get(info.tabId);
    if (tab && tab.url) refreshReadingMenu(tab.url);
  } catch (_) {}
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab && tab.active && tab.url) refreshReadingMenu(tab.url);
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const isLink = info.menuItemId === 'focushub-save-link';
  if (!isLink && info.menuItemId !== 'focushub-save-page') return;
  const url = (isLink ? info.linkUrl : info.pageUrl || (tab && tab.url) || '').trim();
  if (!/^https?:\/\//i.test(url)) return;
  let notice = '';
  await editSavedArticles(saved => {
    const existing = saved.find(a => a && a.url === url);
    if (!existing) {
      // Only the page's own title is known; for a link that would name the wrong article.
      const title = isLink ? url : String(tab && tab.title || url).slice(0, 240);
      saved.unshift({ title, url, addedAt: Date.now(), status: 'active' });
    } else if (existing.status === 'archived') {
      existing.status = 'active';
      notice = 'Restored to active';
    } else if (isLink) {
      notice = 'Already in the reading list';
    } else {
      existing.status = 'archived';
      notice = 'Moved to archive';
    }
  });
  if (notice) {
    chrome.notifications.create({ type: 'basic', iconUrl: 'icons/icon48.png', title: 'Focus Hub', message: notice }).catch(() => {});
  }
  if (tab && tab.url) refreshReadingMenu(tab.url);
});

loadState();
