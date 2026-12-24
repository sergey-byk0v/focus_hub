// Backup file: { app, format, exportedAt, data: { <storage key>: value } }.
// Used by popup.js (export) and import.js (import).

const BACKUP_APP = 'focus-hub';
const BACKUP_FORMAT = 1;

const Shape = {
  str: v => typeof v === 'string',
  num: v => Number.isFinite(v),
  bool: v => typeof v === 'boolean',
  int: (min, max) => v => Number.isInteger(v) && v >= min && v <= max,
  oneOf: (...values) => v => values.includes(v),
  webUrl: v => typeof v === 'string' && /^https?:\/\//i.test(v),
  either: (a, b) => v => a(v) || b(v),
  // Fields in `optional` may be missing; fields in neither list are allowed.
  obj: (required, optional = {}) => v => !!v && typeof v === 'object' && !Array.isArray(v) &&
    Object.entries(required).every(([k, check]) => check(v[k])) &&
    Object.entries(optional).every(([k, check]) => v[k] === undefined || check(v[k])),
  mapOf: check => v => Shape.obj({})(v) && Object.values(v).every(check),
  list: item => Object.assign(v => Array.isArray(v) && v.every(item), { item })
};

const SITE_LIST = Shape.list(Shape.either(Shape.str, Shape.obj({ domain: Shape.str }, { enabled: Shape.bool })));
const isCheckinWindow = v => v.fromH * 60 + v.fromM < v.toH * 60 + v.toM;
const isCheckinConfig = Shape.obj({
  enabled: Shape.bool, fromH: Shape.int(0, 23), fromM: Shape.int(0, 59),
  toH: Shape.int(0, 23), toM: Shape.int(0, 59), count: Shape.int(1, 20)
});
const isTimeRange = v => v.start < v.end;
const isSlotRange = v => v.startMinute >= 0 && v.startMinute < v.endMinute && v.endMinute <= 1440;
const both = (a, b) => v => a(v) && b(v);

// Every storage key that is user data. Runtime state stays out: countdown*, timerTrackSeed,
// capturedTabId, captureStartTime, musicTabId, nextUnlockTime, focusStopwatch(Seen).
const BACKUP_KEYS = {
  // Dashboard
  plannerCards: Shape.list(Shape.obj(
    { id: Shape.str, name: Shape.str },
    { color: Shape.str, tasks: Shape.list(Shape.obj({ id: Shape.str, text: Shape.str }, { done: Shape.bool })) })),
  dailyQuests: Shape.list(Shape.obj({ id: Shape.str, text: Shape.str }, { done: Shape.bool })),
  plannerSlots: Shape.list(both(
    Shape.obj({ id: Shape.str, date: Shape.str, startMinute: Shape.num, endMinute: Shape.num }, { label: Shape.str }), isSlotRange)),
  plannerTimelineRange: Shape.obj({ startHour: Shape.int(0, 23), endHour: Shape.int(1, 24) }),
  plannerZoom: Shape.num,
  plannerTimelineWidth: Shape.num,
  focusLog: Shape.list(both(Shape.obj({ start: Shape.num, end: Shape.num }), isTimeRange)),
  focusGoals: Shape.obj({ dailyMin: Shape.num }, { weekDays: Shape.oneOf(5, 7) }),
  dashboardNotes: Shape.obj({}, { today: Shape.str, inbox: Shape.str, ideas: Shape.str }),
  dashboardGoalsFolded: Shape.bool,
  // Timer, sound, check-ins
  timerDefaultMinutes: Shape.int(1, 1440),
  settings: Shape.mapOf(Shape.either(Shape.str, Shape.either(Shape.num, Shape.bool))),
  userPresets: Shape.list(Shape.obj({ name: Shape.str, params: Shape.obj({}) })),
  focusMusicUrl: Shape.str,
  launchMusicOnStart: Shape.bool,
  focusCheckins: both(isCheckinConfig, isCheckinWindow),
  checkinLog: Shape.list(Shape.obj({ at: Shape.num, answer: Shape.oneOf('on-task', 'drifted', null), session: Shape.bool }, { answeredAt: Shape.num })),
  // Blocking
  blockEnabled: Shape.bool,
  listMode: Shape.oneOf('blocklist', 'whitelist'),
  blockingMode: Shape.oneOf('reason', 'complete'),
  blocklistSites: SITE_LIST,
  whitelistSites: SITE_LIST,
  siteBlocking: Shape.mapOf(Shape.mapOf(Shape.bool)),
  deepCleanEnabled: Shape.bool,
  shuffleReasons: Shape.bool,
  reasonContentMode: Shape.oneOf('none', 'suggestions', 'articles'),
  showSuggestions: Shape.bool,
  suggestionsContent: Shape.str,
  entries: Shape.list(Shape.obj({ url: Shape.str, timestamp: Shape.num }, {
    reason: Shape.str, tag: Shape.str, customText: Shape.str, date: Shape.str, outcome: Shape.oneOf('proceeded', 'dismissed', 'session') })),
  savedArticles: Shape.list(Shape.obj({ url: Shape.webUrl }, { title: Shape.str, addedAt: Shape.num, status: Shape.oneOf('active', 'archived') })),
  // Look and layout
  selectedTheme: Shape.str,
  themeUnlocks: Shape.list(Shape.str),
  enabledTabs: Shape.list(Shape.oneOf('timer', 'modulation', 'block', 'themes'))
};

// Malformed leftovers in storage are skipped, so every exported file passes parseBackup().
async function buildBackup() {
  const stored = await chrome.storage.local.get(Object.keys(BACKUP_KEYS));
  if (stored.focusCheckins) {
    const { times, day, ...config } = stored.focusCheckins; // today's schedule is runtime state
    stored.focusCheckins = config;
  }
  const data = {};
  Object.entries(BACKUP_KEYS).forEach(([key, check]) => {
    let value = stored[key];
    if (check.item && Array.isArray(value)) value = value.filter(check.item);
    if (value !== undefined && check(value)) data[key] = value;
  });
  return { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), data };
}

async function downloadBackup() {
  const blob = new Blob([JSON.stringify(await buildBackup())], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'focus-hub-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

// Returns the parsed backup or throws an Error whose message is shown to the user.
function parseBackup(text) {
  let backup;
  try { backup = JSON.parse(text.replace(/^\ufeff/, '')); } catch (_) { throw new Error('This file is not valid JSON.'); }
  if (!backup || backup.app !== BACKUP_APP || !Shape.obj({})(backup.data)) throw new Error('This is not a Focus Hub backup.');
  if (backup.format !== BACKUP_FORMAT) throw new Error('This backup was made by a different version of Focus Hub.');
  const keys = Object.keys(backup.data);
  if (!keys.length) throw new Error('This backup is empty.');
  const bad = keys.filter(key => !Object.hasOwn(BACKUP_KEYS, key) || !BACKUP_KEYS[key](backup.data[key]));
  if (bad.length) throw new Error('This backup has invalid data in: ' + bad.join(', ') + '.');
  return backup;
}

// Takes data from parseBackup(). Keys missing from the file keep their current value.
async function applyBackup({ focusCheckins, ...data }) {
  await chrome.storage.local.set(data);
  // Through the service worker, which owns the check-in schedule and its alarm.
  if (focusCheckins) await chrome.runtime.sendMessage({ ...focusCheckins, type: 'CHECKIN_SAVE' });
}
