(async function () {
  const $ = (id) => document.getElementById(id);
  const DAY_MS = 864e5;
  const MIN_MS = 6e4;

  // ==================== Storage keys ====================
  // Planner keys keep their historical names so existing cards/slots/layout carry over.

  const K = {
    theme: 'selectedTheme',
    cards: 'plannerCards',
    slots: 'plannerSlots',
    range: 'plannerTimelineRange',
    zoom: 'plannerZoom',
    width: 'plannerTimelineWidth',
    stopwatch: 'focusStopwatch',
    seen: 'focusStopwatchSeen',
    log: 'focusLog',
    goals: 'focusGoals',
    quests: 'dailyQuests',
    goalsFolded: 'dashboardGoalsFolded',
    listMode: 'listMode',
    blocklist: 'blocklistSites',
    whitelist: 'whitelistSites',
  };

  const [stored, { focusSessionRun }] = await Promise.all([
    chrome.storage.local.get(Object.values(K)), chrome.storage.session.get('focusSessionRun')
  ]);

  // ==================== Planner persistence (cross-tab contract) ====================
  // plannerCards / plannerSlots / dailyQuests are whole arrays, last writer wins. A tab adopts every remote
  // write into its model at once (see the onChanged listener); only the re-render waits for an
  // open edit or drag to end, and in-progress operations resolve their targets by id.
  // outbox[key] holds, in write order, the JSON of this tab's writes whose echo has not arrived.

  // Storage hands values back with object keys reordered, so compare a key-sorted form.
  const canon = (v) => JSON.stringify(v, function (k, x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return x;
    return Object.keys(x).sort().reduce(function (o, key) { o[key] = x[key]; return o; }, {});
  });

  const outbox = { [K.cards]: [], [K.slots]: [], [K.quests]: [] };
  const lastStored = { [K.cards]: canon(stored[K.cards]), [K.slots]: canon(stored[K.slots]), [K.quests]: canon(stored[K.quests]) };

  function persist(key, value) {
    const json = canon(value);
    const q = outbox[key];
    // Writing an unchanged value fires no onChanged, so it must not wait for an echo.
    if (json === (q.length ? q[q.length - 1] : lastStored[key])) return;
    q.push(json);
    chrome.storage.local.set({ [key]: value }).catch(function () {
      const i = q.indexOf(json);
      if (i !== -1) q.splice(i, 1);
    });
  }

  // True when a change came from another tab. Our own echo is consumed; a foreign write that
  // arrives while one of ours is still pending was applied before ours, so ours supersedes it.
  function isRemote(key, newValue) {
    const json = canon(newValue);
    const q = outbox[key];
    const i = q.indexOf(json);
    if (i !== -1) { q.splice(0, i + 1); lastStored[key] = json; return false; }
    if (q.length) return false;
    lastStored[key] = json;
    return true;
  }

  function applyTheme(id) {
    if (id && typeof applyThemeById === 'function') applyThemeById(id);
  }
  applyTheme(stored[K.theme]);

  // ==================== Time helpers ====================

  const pad2 = (n) => String(n).padStart(2, '0');
  const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const startOfWeek = (t) => { const d = new Date(startOfDay(t)); return d.getTime() - ((d.getDay() + 6) % 7) * DAY_MS; };
  const fmtHMS = (ms) => { const s = Math.floor(ms / 1000); return Math.floor(s / 3600) + ':' + pad2(Math.floor(s % 3600 / 60)) + ':' + pad2(s % 60); };
  const fmtHM = (ms) => { const m = Math.round(ms / MIN_MS), h = Math.floor(m / 60); return h ? (m % 60 ? h + 'h ' + (m % 60) + 'm' : h + 'h') : m + 'm'; };
  const fmtClockMin = (m) => pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);

  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  // ==================== Divider (timeline width) ====================

  const pageEl = $('page');
  const gridEl = $('grid');
  const timelinePanel = $('timeline-panel');
  const timelineScroll = $('timeline-scroll');
  const cardDeck = $('card-deck');
  const divider = $('divider');
  const planPanel = $('cards-panel');
  const questsPanel = $('quests-panel');
  const MIN_W = 180;
  const MAX_W = 700;
  const PLAN_MIN_W = 260;
  // The user's chosen width; the applied width is this clamped to the room the window leaves.
  let wantW = stored[K.width] || 250; // 250 = the --tl-w fallback in dashboard.css

  function setTimelineWidth(px) {
    gridEl.style.setProperty('--tl-w', px + 'px');
  }

  // Widest timeline that still leaves the To-dos pane PLAN_MIN_W layout px. The fr columns split
  // their space at a fixed ratio, so the measured plan share scales to the required total.
  function maxTimelineWidth() {
    const w = (el) => el.getBoundingClientRect().width / zoom;
    const tl = w(timelinePanel), plan = w(planPanel), fr = plan + w(questsPanel);
    if (!plan) return MIN_W;
    return Math.max(MIN_W, Math.min(MAX_W, Math.floor(tl + fr - PLAN_MIN_W * fr / plan)));
  }

  function fitTimelineWidth() {
    setTimelineWidth(MIN_W); // measure from a layout where the fr columns still have room
    setTimelineWidth(Math.max(MIN_W, Math.min(wantW, maxTimelineWidth())));
  }

  divider.addEventListener('pointerdown', function (e) {
    divider.setPointerCapture(e.pointerId);
    divider.classList.add('active');
    const startX = e.clientX;
    const startW = timelinePanel.getBoundingClientRect().width / zoom;
    const maxW = maxTimelineWidth();

    function onMove(ev) {
      wantW = Math.round(Math.min(maxW, Math.max(MIN_W, startW + (ev.clientX - startX) / zoom)));
      setTimelineWidth(wantW);
    }
    function onUp() {
      divider.classList.remove('active');
      divider.removeEventListener('pointermove', onMove);
      divider.removeEventListener('pointerup', onUp);
      chrome.storage.local.set({ [K.width]: wantW });
    }
    divider.addEventListener('pointermove', onMove);
    divider.addEventListener('pointerup', onUp);
  });

  // ==================== UI zoom ====================

  const MIN_Z = 0.5;
  const MAX_Z = 2;
  let zoom = 1;

  function reanchorScrolls() {
    [timelineScroll, cardDeck].map(function (el) {
      return { el: el, ratio: el.scrollHeight > 0 ? (el.scrollTop + el.clientHeight / 2) / el.scrollHeight : 0 };
    }).forEach(function (s) {
      s.el.scrollTop = s.ratio * s.el.scrollHeight - s.el.clientHeight / 2;
    });
  }

  function applyZoom(z) {
    z = Math.min(MAX_Z, Math.max(MIN_Z, z));
    if (z === zoom) return;
    zoom = z;
    pageEl.style.zoom = zoom;
    pageEl.style.width = 'calc(100vw / ' + zoom + ')';
    pageEl.style.height = 'calc(100vh / ' + zoom + ')';
    $('undo-toast').style.zoom = zoom;
    reanchorScrolls();
    chrome.storage.local.set({ [K.zoom]: zoom });
  }
  if (stored[K.zoom]) applyZoom(stored[K.zoom]);

  const isTyping = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);

  document.addEventListener('keydown', function (e) {
    if (isTyping(e.target) || !(e.ctrlKey || e.metaKey)) return;
    if (e.key === '+' || e.key === '=') { e.preventDefault(); applyZoom(zoom * 1.1); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); applyZoom(zoom / 1.1); }
    else if (e.key === '0') { e.preventDefault(); applyZoom(1); }
  }, true);

  document.addEventListener('wheel', function (e) {
    if (!e.ctrlKey) return;
    e.preventDefault();
    applyZoom(zoom * Math.pow(1.0015, -e.deltaY));
  }, { passive: false });

  // ==================== Undo for deletes ====================
  // One pending undo; the next delete replaces it. Restores go by id into the current model, so a
  // change another tab made in the meantime stays.

  const UNDO_MS = 8000;
  const undoToast = $('undo-toast');
  let undoRestore = null;
  let undoTimer = null;

  function hideUndo() {
    clearTimeout(undoTimer);
    undoToast.hidden = true;
    undoRestore = null;
  }

  function offerUndo(text, restore) {
    hideUndo();
    $('undo-text').textContent = text;
    undoRestore = restore;
    $('undo-btn').hidden = !restore;
    undoToast.hidden = false;
    undoTimer = setTimeout(hideUndo, UNDO_MS);
  }

  $('undo-btn').addEventListener('click', function () {
    const restore = undoRestore;
    hideUndo();
    if (restore) restore();
  });

  // Removes matching items from list in place; returns them with the ids that followed each one.
  function takeItems(list, match) {
    const ids = list.map(function (x) { return x.id; });
    const taken = [];
    for (let i = list.length - 1; i >= 0; i--) {
      if (match(list[i])) taken.push({ item: list.splice(i, 1)[0], followers: ids.slice(i + 1) });
    }
    return taken;
  }

  // Puts items back before the nearest follower that still exists, else at the end.
  function putBack(list, taken) {
    taken.forEach(function (t) {
      if (list.some(function (x) { return x.id === t.item.id; })) return;
      const at = t.followers.map(function (id) { return list.findIndex(function (x) { return x.id === id; }); })
        .find(function (i) { return i !== -1; });
      list.splice(at === undefined ? list.length : at, 0, t.item);
    });
  }

  // ==================== To-do cards ====================
  // card: { id, name, color, tasks: [{ id, text, done }] }

  const CARD_COLORS = ['#ef5350', '#ff9800', '#ffca28', '#66bb6a', '#4db6ac', '#42a5f5', '#ab47bc', '#ec407a'];
  const DECK_GAP = 10;
  const MIN_CARD_W = 220;

  // Stored data is untrusted: malformed entries are dropped so one bad record cannot stop init.
  function parseCards(v) {
    if (!Array.isArray(v)) return [];
    return v.filter(function (c) { return c && typeof c.id === 'string' && typeof c.name === 'string'; }).map(function (c) {
      return {
        id: c.id,
        name: c.name,
        color: typeof c.color === 'string' ? c.color : CARD_COLORS[0],
        tasks: (Array.isArray(c.tasks) ? c.tasks : [])
          .filter(function (t) { return t && typeof t.id === 'string' && typeof t.text === 'string'; })
          .map(function (t) { return { id: t.id, text: t.text, done: !!t.done }; }),
      };
    });
  }

  let cards = parseCards(stored[K.cards]);
  let cardsStale = false;
  let suppressClickUntil = 0;

  const findCard = (id) => cards.find(function (c) { return c.id === id; });
  const findTask = (card, id) => (card && card.tasks || []).find(function (t) { return t.id === id; });

  function saveCards() {
    persist(K.cards, cards);
  }

  function autoFit(input) {
    function fit() {
      input.style.height = 'auto';
      input.style.height = input.scrollHeight + 'px';
    }
    input.addEventListener('input', fit);
    return fit;
  }

  function createTaskElement(task) {
    const row = document.createElement('div');
    row.className = 'task' + (task.done ? ' done' : '');
    row.dataset.id = task.id;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'task-check';
    cb.checked = task.done;
    row.appendChild(cb);

    const text = document.createElement('span');
    text.className = 'task-text';
    text.textContent = task.text;
    row.appendChild(text);

    const del = document.createElement('button');
    del.className = 'task-delete';
    del.type = 'button';
    del.textContent = '×';
    del.title = 'Delete task';
    row.appendChild(del);
    return row;
  }

  function createCardElement(card) {
    const el = document.createElement('div');
    el.className = 'card aero-pane-lite aero-topline';
    el.dataset.id = card.id;
    el.style.setProperty('--c', card.color);

    const header = document.createElement('div');
    header.className = 'card-header';

    const dot = document.createElement('span');
    dot.className = 'color-dot aero-glow-dot';
    dot.title = 'Click to change color';
    header.appendChild(dot);

    const name = document.createElement('span');
    name.className = 'card-name';
    name.textContent = card.name;
    name.title = 'Click to rename';
    header.appendChild(name);

    const count = document.createElement('span');
    count.className = 'card-n';
    header.appendChild(count);

    const del = document.createElement('button');
    del.className = 'card-delete';
    del.type = 'button';
    del.textContent = '×';
    del.title = 'Delete card';
    header.appendChild(del);
    el.appendChild(header);

    const meter = document.createElement('div');
    meter.className = 'card-meter aero-meter';
    meter.appendChild(document.createElement('i'));
    el.appendChild(meter);

    const body = document.createElement('div');
    body.className = 'card-body';
    const taskList = document.createElement('div');
    taskList.className = 'task-list';
    (card.tasks || []).forEach(function (task) { taskList.appendChild(createTaskElement(task)); });
    body.appendChild(taskList);

    const addRow = document.createElement('div');
    addRow.className = 'add-task-row';
    const addInput = document.createElement('textarea');
    addInput.className = 'add-task-input aero-field';
    addInput.rows = 1;
    addInput.wrap = 'soft';
    addInput.placeholder = 'Add task…';
    requestAnimationFrame(autoFit(addInput));
    const addBtn = document.createElement('button');
    addBtn.className = 'add-task-btn aero-btn glass';
    addBtn.type = 'button';
    addBtn.textContent = '+';
    addBtn.title = 'Add task';
    addRow.appendChild(addInput);
    addRow.appendChild(addBtn);
    body.appendChild(addRow);
    el.appendChild(body);

    updateCardMeta(el, card);
    return el;
  }

  function updateCardMeta(cardEl, card) {
    const tasks = card.tasks || [];
    const done = tasks.filter(function (t) { return t.done; }).length;
    cardEl.querySelector('.card-n').textContent = tasks.length ? done + '/' + tasks.length : '';
    cardEl.querySelector('.card-meter > i').style.width = (tasks.length ? done / tasks.length * 100 : 0) + '%';
  }

  function updatePlanSummary() {
    let all = 0;
    let done = 0;
    cards.forEach(function (c) {
      (c.tasks || []).forEach(function (t) { all++; if (t.done) done++; });
    });
    $('plan-sum').textContent = all ? done + ' of ' + all + ' done' : '';
  }

  function renderCards() {
    cardsStale = false;
    cardDeck.innerHTML = '';
    const inner = document.createElement('div');
    inner.className = 'card-deck-inner';
    cards.forEach(function (card) { inner.appendChild(createCardElement(card)); });
    const addCard = document.createElement('button');
    addCard.className = 'add-card';
    addCard.type = 'button';
    addCard.title = 'Add card';
    addCard.textContent = '+ New card';
    inner.appendChild(addCard);
    cardDeck.appendChild(inner);
    layoutDeck();
    updatePlanSummary();
  }

  // Masonry: each item goes into the currently shortest column.
  function layoutDeck() {
    const inner = cardDeck.querySelector('.card-deck-inner');
    const items = inner ? Array.prototype.slice.call(inner.children) : [];
    if (!items.length) return;
    const width = inner.clientWidth;
    const cols = Math.max(1, Math.floor((width + DECK_GAP) / (MIN_CARD_W + DECK_GAP)));
    const colW = Math.floor((width - DECK_GAP * (cols - 1)) / cols);
    items.forEach(function (el) {
      el.style.position = 'absolute';
      el.style.width = colW + 'px';
    });
    const colTops = new Array(cols).fill(0);
    items.forEach(function (el) {
      const c = colTops.indexOf(Math.min.apply(null, colTops));
      el.style.left = (c * (colW + DECK_GAP)) + 'px';
      el.style.top = colTops[c] + 'px';
      colTops[c] += el.offsetHeight + DECK_GAP;
    });
    inner.style.height = (Math.max.apply(null, colTops) - DECK_GAP) + 'px';
  }

  function nextColor(current) {
    return CARD_COLORS[(CARD_COLORS.indexOf(current) + 1) % CARD_COLORS.length];
  }

  function addNewCard() {
    const card = { id: crypto.randomUUID(), name: 'New Theme', color: CARD_COLORS[cards.length % CARD_COLORS.length], tasks: [] };
    cards.push(card);
    saveCards();
    renderCards();
    const cardEl = cardDeck.querySelector('.card[data-id="' + card.id + '"]');
    if (cardEl) {
      cardEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      beginRename(cardEl, card);
    }
  }

  // Inline textarea editor shared by card names, task text, quests and slot labels.
  function inlineEdit(targetEl, className, value, onCommit, opts) {
    const input = document.createElement('textarea');
    input.className = className + ' aero-field';
    input.rows = 1;
    input.wrap = 'soft';
    if (opts && opts.maxLength) input.maxLength = opts.maxLength;
    if (opts && opts.placeholder) input.placeholder = opts.placeholder;
    input.value = value;
    targetEl.replaceWith(input);
    autoFit(input)();
    input.focus();
    input.select();

    let done = false;
    function commit(save) {
      if (done) return;
      done = true;
      input.replaceWith(targetEl);
      onCommit(save, input.value.trim());
      renderStale();
    }
    input.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== 'Escape') return;
      ev.stopPropagation();
      ev.preventDefault();
      commit(ev.key === 'Enter');
      if (ev.key === 'Enter' && opts && opts.onEnter) opts.onEnter();
    });
    input.addEventListener('blur', function () { commit(true); });
  }

  // Commits re-resolve their target by id: a remote change may have replaced the model meanwhile.
  function beginRename(cardEl, card) {
    const nameEl = cardEl.querySelector('.card-name');
    inlineEdit(nameEl, 'card-name-input', card.name, function (save, val) {
      const c = findCard(card.id);
      if (!c) return;
      if (save && val) c.name = val;
      nameEl.textContent = c.name;
      if (save) { saveCards(); layoutDeck(); }
    });
  }

  function beginTaskEdit(taskRow, card, task) {
    const textEl = taskRow.querySelector('.task-text');
    inlineEdit(textEl, 'task-edit-input', task.text, function (save, val) {
      const t = findTask(findCard(card.id), task.id);
      if (!t) return;
      if (save && val) t.text = val;
      textEl.textContent = t.text;
      if (save) { saveCards(); layoutDeck(); }
    });
  }

  function addTask(card, input) {
    const text = input.value.trim();
    if (!text) return;
    card.tasks = card.tasks || [];
    card.tasks.push({ id: crypto.randomUUID(), text: text, done: false });
    saveCards();
    renderCards();
    const el = cardDeck.querySelector('.card[data-id="' + card.id + '"] .add-task-input');
    if (el) el.focus();
  }

  $('add-card-btn').addEventListener('click', addNewCard);

  cardDeck.addEventListener('click', function (e) {
    if (Date.now() < suppressClickUntil) return;
    if (e.target.closest('.add-card')) { addNewCard(); return; }

    const cardEl = e.target.closest('.card');
    const card = cardEl && findCard(cardEl.dataset.id);
    if (!card) return;
    const cls = e.target.classList;

    if (cls.contains('color-dot')) {
      card.color = nextColor(card.color);
      cardEl.style.setProperty('--c', card.color);
      saveCards();
    } else if (cls.contains('card-delete')) {
      const taken = takeItems(cards, function (c) { return c.id === card.id; });
      saveCards();
      renderCards();
      offerUndo('Deleted card “' + card.name + '”', function () {
        putBack(cards, taken);
        saveCards();
        renderCards();
      });
    } else if (cls.contains('card-name')) {
      beginRename(cardEl, card);
    } else if (cls.contains('task-delete')) {
      const taskRow = e.target.closest('.task');
      const taken = takeItems(card.tasks, function (t) { return t.id === taskRow.dataset.id; });
      saveCards();
      renderCards();
      if (taken.length) offerUndo('Deleted task “' + taken[0].item.text + '”', function () {
        const c = findCard(card.id);
        if (!c) { offerUndo('That card no longer exists', null); return; }
        putBack(c.tasks, taken);
        saveCards();
        renderCards();
      });
    } else if (cls.contains('task-text')) {
      const taskRow = e.target.closest('.task');
      const task = findTask(card, taskRow.dataset.id);
      if (task) beginTaskEdit(taskRow, card, task);
    } else if (cls.contains('add-task-btn')) {
      addTask(card, cardEl.querySelector('.add-task-input'));
    }
  });

  cardDeck.addEventListener('change', function (e) {
    if (!e.target.classList.contains('task-check')) return;
    const cardEl = e.target.closest('.card');
    const taskRow = e.target.closest('.task');
    const card = cardEl && findCard(cardEl.dataset.id);
    const task = taskRow && findTask(card, taskRow.dataset.id);
    if (!task) return;
    task.done = e.target.checked;
    saveCards();
    taskRow.classList.toggle('done', task.done);
    updateCardMeta(cardEl, card);
    updatePlanSummary();
  });

  cardDeck.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !e.target.classList.contains('add-task-input')) return;
    e.preventDefault();
    const cardEl = e.target.closest('.card');
    const card = cardEl && findCard(cardEl.dataset.id);
    if (card) addTask(card, e.target);
  });

  // ==================== Daily quests ====================
  // quest: { id, text, done }. One disposable list: QUEST_MIN rows are always there, blank or not;
  // rows past them exist only while they have text or are being typed in.

  const QUEST_MIN = 3;
  const QUEST_ROWS = [
    { color: '#ef5350', hint: 'The one that matters most' },
    { color: '#ff9800', hint: 'Second' },
    { color: '#42a5f5', hint: 'Third' },
    { color: '#66bb6a', hint: 'One more' },
    { color: '#ab47bc', hint: 'One more' },
  ];
  const questList = $('quest-list');
  const addQuestBtn = $('add-quest-btn');
  const clearQuestsBtn = $('clear-quests-btn');

  const blankQuest = () => ({ id: crypto.randomUUID(), text: '', done: false });

  function tidyQuests(list) {
    const out = list.slice(0, QUEST_ROWS.length).filter(function (q, i) { return i < QUEST_MIN || q.text; });
    while (out.length < QUEST_MIN) out.push(blankQuest());
    return out;
  }

  function parseQuests(v) {
    return tidyQuests((Array.isArray(v) ? v : []).filter(function (q) {
      return q && typeof q.id === 'string' && typeof q.text === 'string';
    }).map(function (q) { return { id: q.id, text: q.text, done: !!q.done && !!q.text }; }));
  }

  let quests = parseQuests(stored[K.quests]);
  let questsStale = false;
  let pointerHeld = false;

  const findQuest = (id) => quests.find(function (q) { return q.id === id; });
  const questRow = (id) => questList.querySelector('.quest[data-id="' + id + '"]');

  function saveQuests() {
    quests = tidyQuests(quests);
    persist(K.quests, quests);
  }

  function createQuestElement(quest, i) {
    const row = document.createElement('div');
    row.className = 'quest aero-pane-lite aero-topline';
    row.dataset.id = quest.id;
    row.style.setProperty('--c', QUEST_ROWS[i].color);

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'quest-check';
    cb.setAttribute('aria-label', 'Q' + i + ' done');
    row.appendChild(cb);

    const text = document.createElement('span');
    text.className = 'quest-text';
    text.dataset.hint = QUEST_ROWS[i].hint;
    text.tabIndex = 0;
    text.setAttribute('role', 'button');
    row.appendChild(text);

    const n = document.createElement('span');
    n.className = 'quest-n';
    n.textContent = 'Q' + i;
    row.appendChild(n);
    return row;
  }

  function renderQuests() {
    questsStale = false;
    questList.replaceChildren(...quests.map(createQuestElement));
    syncQuests();
  }

  // Writes the model into the existing rows, so a commit never replaces an element mid-click.
  function syncQuests() {
    quests.forEach(function (q, i) {
      const row = questRow(q.id);
      if (!row) return;
      const text = row.querySelector('.quest-text');
      if (text) {
        text.textContent = q.text;
        text.setAttribute('aria-label', 'Edit Q' + i + ': ' + (q.text || 'empty'));
      }
      const cb = row.querySelector('.quest-check');
      cb.checked = q.done;
      cb.disabled = !q.text;
      row.classList.toggle('done', q.done);
      row.classList.toggle('blank', !q.text);
    });
    if (questList.children.length !== quests.length) questsStale = true;
    const filled = quests.filter(function (q) { return q.text; });
    questsPanel.classList.toggle('all-done', filled.length > 0 && filled.every(function (q) { return q.done; }));
    clearQuestsBtn.hidden = !filled.length;
    addQuestBtn.hidden = quests.length >= QUEST_ROWS.length;
  }

  function setQuestText(id, text) {
    let q = findQuest(id);
    if (!q && text) {
      // Another tab dropped this row while it was being typed in: keep the text if there is room.
      q = quests.find(function (x) { return !x.text; });
      if (!q && quests.length < QUEST_ROWS.length) quests.push(q = blankQuest());
      questsStale = true;
    }
    if (!q || q.text === text) return;
    q.text = text;
    if (!text) q.done = false;
    saveQuests();
  }

  function beginQuestEdit(id) {
    const q = findQuest(id);
    const textEl = q && questRow(id) && questRow(id).querySelector('.quest-text');
    if (!textEl) return;
    inlineEdit(textEl, 'quest-input', q.text, function (save, val) {
      if (save) setQuestText(id, val.replace(/\s+/g, ' '));
      quests = tidyQuests(quests);
      syncQuests();
    }, {
      placeholder: textEl.dataset.hint,
      onEnter: function () {
        const i = quests.findIndex(function (x) { return x.id === id; });
        if (questsStale) renderQuests();
        if (i !== -1 && quests[i + 1]) beginQuestEdit(quests[i + 1].id);
      },
    });
  }

  addQuestBtn.addEventListener('click', function () {
    quests = tidyQuests(quests);
    if (quests.length < QUEST_ROWS.length) quests.push(blankQuest());
    renderQuests();
    beginQuestEdit(quests[quests.length - 1].id);
  });

  clearQuestsBtn.addEventListener('click', function () {
    const before = quests.map(function (q) { return Object.assign({}, q); });
    quests = before.slice(0, QUEST_MIN).map(function (q) { return { id: q.id, text: '', done: false }; });
    saveQuests();
    renderQuests();
    beginQuestEdit(quests[0].id);
    offerUndo('Cleared daily quests', function () {
      // Anything typed since the clear stays and takes precedence over the old text.
      const old = before.map(function (q) { const now = findQuest(q.id); return now && now.text ? now : q; });
      const added = quests.filter(function (q) { return q.text && !old.some(function (o) { return o.id === q.id; }); });
      quests = old.slice(0, QUEST_MIN).concat(added, old.slice(QUEST_MIN));
      saveQuests();
      renderQuests();
    });
  });

  questList.addEventListener('click', function (e) {
    if (Date.now() < suppressClickUntil) return;
    if (e.target.closest('.quest-text')) beginQuestEdit(e.target.closest('.quest').dataset.id);
  });

  questList.addEventListener('keydown', function (e) {
    if (!e.target.classList.contains('quest-text') || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    beginQuestEdit(e.target.closest('.quest').dataset.id);
  });

  questList.addEventListener('change', function (e) {
    const q = e.target.classList.contains('quest-check') && findQuest(e.target.closest('.quest').dataset.id);
    if (!q) return;
    q.done = e.target.checked;
    saveQuests();
    syncQuests();
  });

  ['pointerdown', 'pointerup', 'pointercancel'].forEach(function (type) {
    window.addEventListener(type, function () { pointerHeld = type === 'pointerdown'; }, true);
  });

  // ==================== Timeline slots ====================
  // slot: { id, date: 'YYYY-MM-DD', startMinute, endMinute, label }

  const SNAP_MIN = 15;
  const DAY_MINUTES = 1440;
  const SLOT_MIN_DURATION = 15;
  const SLOT_CLICK_DURATION = 30;

  const timelineEl = $('timeline');
  const slotLayer = $('slot-layer');
  const focusLayer = $('focus-layer');
  const hourAxis = $('hour-axis');
  const nowLine = $('now-line');
  const nowBadge = $('now-badge');
  const rangeFromInput = $('timeline-from');
  const rangeToInput = $('timeline-to');
  const clearSlotsBtn = $('clear-slots-btn');

  function parseSlots(v) {
    if (!Array.isArray(v)) return [];
    return v.filter(function (s) {
      return s && typeof s.id === 'string' && typeof s.date === 'string' &&
        Number.isFinite(s.startMinute) && Number.isFinite(s.endMinute) &&
        s.startMinute >= 0 && s.startMinute < s.endMinute && s.endMinute <= DAY_MINUTES;
    }).map(function (s) {
      return { id: s.id, date: s.date, startMinute: s.startMinute, endMinute: s.endMinute, label: typeof s.label === 'string' ? s.label : '' };
    });
  }

  let slots = parseSlots(stored[K.slots]);
  let slotsStale = false;
  let selectedSlotId = null;
  let slotDraw = null;
  let slotMove = null;
  let slotResize = null;
  let rangeStartH = 0;
  let rangeEndH = 24;
  let renderedDay = todayStr();

  const r = stored[K.range];
  if (r && typeof r.startHour === 'number' && typeof r.endHour === 'number' && r.startHour >= 0 && r.startHour <= 23 && r.endHour > r.startHour && r.endHour <= 24) {
    rangeStartH = r.startHour;
    rangeEndH = r.endHour;
  }

  const snapMinute = (m) => Math.round(m / SNAP_MIN) * SNAP_MIN;
  const rangeStartMin = () => rangeStartH * 60;
  const rangeEndMin = () => rangeEndH * 60;
  const findSlot = (id) => slots.find(function (s) { return s.id === id; });

  function saveSlots() {
    persist(K.slots, slots);
  }

  function todaySlots() {
    const t = todayStr();
    return slots.filter(function (s) { return s.date === t; });
  }

  function timelineScale() {
    const span = rangeEndMin() - rangeStartMin();
    return span > 0 ? timelineEl.clientHeight / span : 0;
  }

  const minuteToY = (m, scale) => (m - rangeStartMin()) * scale;

  function timelineYAt(clientY) {
    const rect = timelineEl.getBoundingClientRect();
    const scale = timelineScale();
    return scale > 0 ? rangeStartMin() + (clientY - rect.top) / zoom / scale : rangeStartMin();
  }

  function nowMinute() {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }

  function updateNowLine() {
    const m = nowMinute();
    const inRange = m >= rangeStartMin() && m < rangeEndMin();
    nowLine.style.display = inRange ? 'block' : 'none';
    const y = minuteToY(m, timelineScale());
    if (inRange) {
      nowLine.style.top = y + 'px';
      nowBadge.textContent = fmtClockMin(m);
    }
    hourAxis.querySelectorAll('.hour-label').forEach(function (label) {
      label.classList.toggle('near-now', inRange && Math.abs(parseFloat(label.style.top) - y) < 12);
    });
  }

  function showRange() {
    rangeFromInput.value = pad2(rangeStartH);
    rangeToInput.value = pad2(rangeEndH);
  }

  function renderTimeline() {
    renderedDay = todayStr();
    slotsStale = false;
    const scale = timelineScale();
    // Resize and cross-tab renders must not overwrite an hour the user is typing.
    if (document.activeElement !== rangeFromInput && document.activeElement !== rangeToInput) showRange();

    hourAxis.innerHTML = '';
    // A short timeline (small window, zoom, wide range) thins labels instead of overlapping them.
    const labelStep = [1, 2, 3, 4, 6].find(function (st) { return st * 60 * scale >= 13; }) || 6;
    for (let h = rangeStartH; h <= rangeEndH; h++) {
      const y = (h - rangeStartH) * 60 * scale;
      const line = document.createElement('div');
      line.className = 'hour-line';
      line.style.top = y + 'px';
      hourAxis.appendChild(line);
      if (h < rangeEndH && (h - rangeStartH) % labelStep === 0) {
        const label = document.createElement('div');
        label.className = 'hour-label';
        label.style.top = y + 'px';
        label.textContent = pad2(h) + ':00';
        hourAxis.appendChild(label);
      }
    }

    slotLayer.innerHTML = '';
    todaySlots().forEach(function (slot) {
      if (slot.endMinute <= rangeStartMin() || slot.startMinute >= rangeEndMin()) return;
      slotLayer.appendChild(createSlotElement(slot, scale));
    });
    renderOverlapLayer(scale);
    clearSlotsBtn.disabled = todaySlots().length === 0;
    updateNowLine();
    renderFocusLayer();
  }

  function renderOverlapLayer(scale) {
    const sorted = todaySlots().filter(function (s) {
      return s.endMinute > rangeStartMin() && s.startMinute < rangeEndMin();
    }).sort(function (a, b) { return a.startMinute - b.startMinute || a.endMinute - b.endMinute; });

    const intervals = [];
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const st = Math.max(sorted[i].startMinute, sorted[j].startMinute);
        const en = Math.min(sorted[i].endMinute, sorted[j].endMinute);
        if (en > st) intervals.push([st, en]);
      }
    }
    intervals.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });

    const merged = [];
    intervals.forEach(function (iv) {
      const last = merged[merged.length - 1];
      if (last && iv[0] <= last[1]) last[1] = Math.max(last[1], iv[1]);
      else merged.push([iv[0], iv[1]]);
    });

    merged.forEach(function (iv) {
      const el = document.createElement('div');
      el.className = 'slot-overlap aero-hatch';
      el.style.top = minuteToY(iv[0], scale) + 'px';
      el.style.height = Math.max(1, (iv[1] - iv[0]) * scale) + 'px';
      slotLayer.appendChild(el);
    });
  }

  function sizeSlotElement(el, startMinute, endMinute, scale) {
    const h = (endMinute - startMinute) * scale;
    el.style.top = minuteToY(startMinute, scale) + 'px';
    el.style.height = h + 'px';
    // Handles never cover more than half of a short slot, so the middle stays grabbable for moves.
    el.style.setProperty('--handle', Math.min(6, h / 4) + 'px');
    el.classList.toggle('tall', h >= 38);
    el.classList.toggle('short', h < 22);
    el.classList.toggle('tiny', h < 15);
    const t = el.querySelector('.slot-t');
    t.textContent = fmtClockMin(startMinute) + '–' + fmtClockMin(endMinute);
    t.style.display = h >= 16 ? '' : 'none';
  }

  function createSlotElement(slot, scale) {
    const el = document.createElement('div');
    el.className = 'slot aero-chip' + (slot.id === selectedSlotId ? ' selected' : '');
    el.dataset.id = slot.id;
    el.title = slot.label || (slot.startMinute / 60).toFixed(1) + 'h';

    const label = document.createElement('span');
    label.className = 'slot-label';
    label.textContent = slot.label || '';
    el.appendChild(label);

    const time = document.createElement('span');
    time.className = 'slot-t';
    el.appendChild(time);

    ['slot-resize-top', 'slot-resize-bottom'].forEach(function (edge) {
      const handle = document.createElement('div');
      handle.className = 'slot-resize-handle ' + edge;
      el.appendChild(handle);
    });

    sizeSlotElement(el, slot.startMinute, slot.endMinute, scale);
    return el;
  }

  function selectSlot(id) {
    selectedSlotId = id;
    slotLayer.querySelectorAll('.slot').forEach(function (el) {
      el.classList.toggle('selected', el.dataset.id === selectedSlotId);
    });
  }

  function clampedSnap(clientY) {
    return Math.max(rangeStartMin(), Math.min(rangeEndMin(), snapMinute(timelineYAt(clientY))));
  }

  timelineEl.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    if (e.target.closest('.slot-name-input')) return;
    const handle = e.target.closest('.slot-resize-handle');
    if (handle) { startSlotResize(e, handle); return; }
    const slotEl = e.target.closest('.slot');
    if (slotEl) {
      selectSlot(slotEl.dataset.id);
      startSlotMove(e, slotEl);
      return;
    }
    const y = clampedSnap(e.clientY);
    const scale = timelineScale();
    const preview = document.createElement('div');
    preview.className = 'slot-preview';
    preview.style.top = minuteToY(y, scale) + 'px';
    preview.style.height = (SLOT_CLICK_DURATION * scale) + 'px';
    slotLayer.appendChild(preview);
    slotDraw = { start: y, preview: preview };
  });

  window.addEventListener('pointermove', function (e) {
    if (slotDraw) updateSlotDraw(e);
    else if (slotMove) updateSlotMove(e);
    else if (slotResize) updateSlotResize(e);
  });

  window.addEventListener('pointerup', function () {
    if (slotDraw) commitSlotDraw();
    else if (slotMove) commitSlotMove();
    else if (slotResize) commitSlotResize();
    renderStale();
  });

  window.addEventListener('pointercancel', function () {
    if (slotDraw && slotDraw.preview.parentNode) slotDraw.preview.remove();
    slotDraw = null;
    slotMove = null;
    slotResize = null;
    renderStale();
  });

  function updateSlotDraw(e) {
    const y = clampedSnap(e.clientY);
    slotDraw.a = Math.min(slotDraw.start, y);
    slotDraw.b = Math.max(slotDraw.start, y);
    const scale = timelineScale();
    slotDraw.preview.style.top = minuteToY(slotDraw.a, scale) + 'px';
    slotDraw.preview.style.height = Math.max(1, (slotDraw.b - slotDraw.a) * scale) + 'px';
  }

  function commitSlotDraw() {
    const p = slotDraw;
    slotDraw = null;
    p.preview.remove();
    let start = p.start;
    let end = p.start + SLOT_CLICK_DURATION;
    if (p.b !== undefined && p.b - p.a >= SLOT_MIN_DURATION) {
      start = p.a;
      end = p.b;
    }
    start = Math.max(rangeStartMin(), Math.min(rangeEndMin() - SLOT_MIN_DURATION, start));
    end = Math.min(rangeEndMin(), end);
    if (end - start < SLOT_MIN_DURATION) return;
    const slot = { id: crypto.randomUUID(), date: todayStr(), startMinute: start, endMinute: end, label: '' };
    selectedSlotId = slot.id;
    slots.push(slot);
    saveSlots();
    renderTimeline();
    const el = slotLayer.querySelector('.slot[data-id="' + slot.id + '"]');
    if (el) beginSlotRename(slot, el);
  }

  // Pointer delta (viewport px) -> snapped minutes. Divides by zoom AND scale (Gotcha 12).
  function deltaMinutes(startY, clientY) {
    return Math.round((clientY - startY) / zoom / timelineScale() / SNAP_MIN) * SNAP_MIN;
  }

  function startSlotMove(e, slotEl) {
    const slot = findSlot(slotEl.dataset.id);
    if (!slot) return;
    slotMove = { id: slot.id, startY: e.clientY, origStart: slot.startMinute, origEnd: slot.endMinute, deltaMin: 0, moved: false };
  }

  function movedStart(m) {
    const dur = m.origEnd - m.origStart;
    return Math.max(0, Math.min(DAY_MINUTES - dur, m.origStart + m.deltaMin));
  }

  function updateSlotMove(e) {
    slotMove.deltaMin = deltaMinutes(slotMove.startY, e.clientY);
    const ns = movedStart(slotMove);
    if (ns === slotMove.origStart && !slotMove.moved) return;
    if (ns !== slotMove.origStart) slotMove.moved = true;
    const el = slotLayer.querySelector('.slot[data-id="' + slotMove.id + '"]');
    if (el) {
      sizeSlotElement(el, ns, ns + slotMove.origEnd - slotMove.origStart, timelineScale());
      el.classList.add('dragging');
    }
  }

  function commitSlotMove() {
    const slot = slotMove.moved && findSlot(slotMove.id);
    if (slot) {
      const ns = movedStart(slotMove);
      slot.endMinute = ns + slotMove.origEnd - slotMove.origStart;
      slot.startMinute = ns;
      saveSlots();
      renderTimeline();
    }
    slotMove = null;
  }

  function startSlotResize(e, handle) {
    const slotEl = handle.closest('.slot');
    const slot = slotEl && findSlot(slotEl.dataset.id);
    if (!slot) return;
    slotResize = {
      id: slot.id,
      edge: handle.classList.contains('slot-resize-top') ? 'top' : 'bottom',
      startY: e.clientY,
      origStart: slot.startMinute,
      origEnd: slot.endMinute,
      deltaMin: 0,
      moved: false
    };
  }

  function resizedBounds(rs) {
    if (rs.edge === 'top') return [Math.max(0, Math.min(rs.origEnd - SLOT_MIN_DURATION, rs.origStart + rs.deltaMin)), rs.origEnd];
    return [rs.origStart, Math.min(DAY_MINUTES, Math.max(rs.origStart + SLOT_MIN_DURATION, rs.origEnd + rs.deltaMin))];
  }

  function updateSlotResize(e) {
    slotResize.deltaMin = deltaMinutes(slotResize.startY, e.clientY);
    const el = slotLayer.querySelector('.slot[data-id="' + slotResize.id + '"]');
    if (!el) return;
    const b = resizedBounds(slotResize);
    if (b[0] !== slotResize.origStart || b[1] !== slotResize.origEnd) slotResize.moved = true;
    sizeSlotElement(el, b[0], b[1], timelineScale());
  }

  function commitSlotResize() {
    const slot = slotResize.moved && findSlot(slotResize.id);
    if (slot) {
      const b = resizedBounds(slotResize);
      slot.startMinute = b[0];
      slot.endMinute = b[1];
      saveSlots();
      renderTimeline();
    }
    slotResize = null;
  }

  function beginSlotRename(slot, el) {
    const labelEl = el.querySelector('.slot-label');
    if (!labelEl) return;
    inlineEdit(labelEl, 'slot-name-input', slot.label || '', function (save, val) {
      const s = findSlot(slot.id);
      if (!s) return;
      if (save) {
        s.label = val;
        el.title = s.label || (s.startMinute / 60).toFixed(1) + 'h';
        saveSlots();
      }
      labelEl.textContent = s.label || '';
    }, { maxLength: 60 });
  }

  slotLayer.addEventListener('dblclick', function (e) {
    if (e.target.closest('.slot-resize-handle') || e.target.closest('.slot-name-input')) return;
    const slotEl = e.target.closest('.slot');
    const slot = slotEl && findSlot(slotEl.dataset.id);
    if (slot) beginSlotRename(slot, slotEl);
  });

  function deleteSlots(match) {
    const taken = takeItems(slots, match);
    saveSlots();
    renderTimeline();
    if (!taken.length) return;
    const name = taken[0].item.label || 'slot';
    offerUndo(taken.length > 1 ? 'Deleted ' + taken.length + ' slots' : 'Deleted “' + name + '”', function () {
      putBack(slots, taken);
      saveSlots();
      renderTimeline();
    });
  }

  // Planner behavior kept as-is: Delete, Backspace and Escape all remove the selected slot.
  document.addEventListener('keydown', function (e) {
    if (isTyping(e.target)) return;
    const isDelete = e.key === 'Delete' || e.key === 'Backspace';
    if (e.key !== 'Escape' && !isDelete) return;
    if (isDelete) e.preventDefault();
    if (!selectedSlotId) return;
    const id = selectedSlotId;
    selectedSlotId = null;
    deleteSlots(function (s) { return s.id === id; });
  });

  function applyRange() {
    let s = parseInt(rangeFromInput.value, 10);
    let e = parseInt(rangeToInput.value, 10);
    if (isNaN(s)) s = rangeStartH;
    if (isNaN(e)) e = rangeEndH;
    s = Math.max(0, Math.min(23, s));
    e = Math.max(1, Math.min(24, e));
    if (s < e) {
      rangeStartH = s;
      rangeEndH = e;
      chrome.storage.local.set({ [K.range]: { startHour: s, endHour: e } });
    }
    showRange();
    renderTimeline();
  }
  rangeFromInput.addEventListener('change', applyRange);
  rangeToInput.addEventListener('change', applyRange);

  // Text inputs: bounds live in the min/max attributes (Gotcha 10).
  document.querySelector('.range-control').addEventListener('click', function (e) {
    const btn = e.target.closest('.stepper-btn');
    if (!btn) return;
    const input = btn.closest('.stepper').querySelector('input');
    const min = parseInt(input.getAttribute('min'), 10) || 0;
    const max = parseInt(input.getAttribute('max'), 10) || 24;
    let v = parseInt(input.value, 10);
    if (isNaN(v)) v = min;
    input.value = Math.max(min, Math.min(max, v + parseInt(btn.dataset.dir, 10)));
    input.dispatchEvent(new Event('change'));
  });

  clearSlotsBtn.addEventListener('click', function () {
    const t = todayStr();
    if (slots.some(function (s) { return s.date === t && s.id === selectedSlotId; })) selectedSlotId = null;
    deleteSlots(function (s) { return s.date === t; });
  });

  // ==================== Drag & drop (cards, tasks, task or quest -> timeline) ====================

  const DRAG_THRESHOLD = 5;
  let dragState = null;
  let ghostEl = null;

  cardDeck.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    const header = e.target.closest('.card-header');
    const cardEl = header && header.closest('.card');
    if (!cardEl || e.target.closest('.card-name-input')) return;
    const card = findCard(cardEl.dataset.id);
    dragState = {
      source: 'card', id: cardEl.dataset.id, label: card ? card.name : '',
      startX: e.clientX, startY: e.clientY, grabY: e.clientY - cardEl.getBoundingClientRect().top, dragging: false
    };
  });

  cardDeck.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    if (e.target.closest('.task-check') || e.target.closest('.task-delete') || e.target.closest('.task-edit-input')) return;
    const taskRow = e.target.closest('.task');
    const cardEl = taskRow && taskRow.closest('.card');
    const card = cardEl && findCard(cardEl.dataset.id);
    const task = card && findTask(card, taskRow.dataset.id);
    if (!task) return;
    dragState = {
      source: 'task', id: taskRow.dataset.id, cardId: card.id, taskId: task.id, label: task.text,
      startX: e.clientX, startY: e.clientY, grabY: e.clientY - taskRow.getBoundingClientRect().top, dragging: false
    };
  });

  questList.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || e.target.closest('.quest-check, .quest-input')) return;
    const row = e.target.closest('.quest');
    const q = row && findQuest(row.dataset.id);
    if (!q || !q.text) return;
    dragState = {
      source: 'quest', id: q.id, label: q.text,
      startX: e.clientX, startY: e.clientY, grabY: e.clientY - row.getBoundingClientRect().top, dragging: false
    };
  });

  window.addEventListener('pointermove', function (e) {
    if (!dragState) return;
    if (dragState.dragging) { moveDrag(e); return; }
    if (Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) >= DRAG_THRESHOLD) beginDrag(e);
  });

  window.addEventListener('pointerup', function () {
    if (!dragState) return;
    if (dragState.dragging) endDrag();
    dragState = null;
    renderStale();
  });

  window.addEventListener('pointercancel', function () {
    if (dragState && dragState.dragging) cleanupDrag();
    dragState = null;
    renderStale();
  });

  function beginDrag(e) {
    const originEl = {
      task: () => cardDeck.querySelector('.card[data-id="' + dragState.cardId + '"] .task[data-id="' + dragState.taskId + '"]'),
      card: () => cardDeck.querySelector('.card[data-id="' + dragState.id + '"]'),
      quest: () => questRow(dragState.id),
    }[dragState.source]();
    if (!originEl) { dragState = null; return; }
    dragState.dragging = true;
    dragState.originEl = originEl;
    e.preventDefault();

    ghostEl = originEl.cloneNode(true);
    ghostEl.classList.add('dragging-ghost', 'aero-lift');
    if (dragState.source === 'task') ghostEl.classList.add('aero-strip');
    ghostEl.style.position = 'fixed';
    ghostEl.style.width = originEl.offsetWidth + 'px';
    document.body.appendChild(ghostEl);

    originEl.classList.add('dragging');
    document.body.classList.add('dragging');
    moveDrag(e);
  }

  function moveDrag(e) {
    if (!ghostEl) return;
    ghostEl.style.left = (e.clientX - 20) + 'px';
    ghostEl.style.top = (e.clientY - dragState.grabY) + 'px';
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;

    clearDropTarget();
    dragState.dropTargetCardId = null;
    dragState.dropBeforeTaskId = null;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el.closest('#timeline')) {
      timelineEl.classList.add('drop-target');
      dragState.target = timelineEl;
      updateDropPreview();
      return;
    }
    hideDropPreview();
    dragState.target = null;
    if (dragState.source === 'quest') return; // the timeline is its only target

    if (dragState.source === 'task') {
      const taskRow = el && el.closest('.task');
      const rowCard = taskRow && taskRow.closest('.card');
      if (rowCard) {
        const rect = taskRow.getBoundingClientRect();
        const inTopHalf = (e.clientY - rect.top) < rect.height / 2;
        taskRow.classList.add(inTopHalf ? 'drop-above' : 'drop-below');
        dragState.dropTargetCardId = rowCard.dataset.id;
        const next = taskRow.nextElementSibling;
        dragState.dropBeforeTaskId = inTopHalf ? taskRow.dataset.id : (next && next.classList.contains('task') ? next.dataset.id : null);
        dragState.target = rowCard;
        return;
      }
      const cardBody = el && el.closest('.card-body');
      const bodyCard = cardBody && cardBody.closest('.card');
      if (bodyCard) {
        bodyCard.classList.add('drop-target');
        dragState.target = bodyCard;
        dragState.dropTargetCardId = bodyCard.dataset.id;
        return;
      }
    }

    const target = el && el.closest('.card, .add-card');
    if (target) {
      target.classList.add('drop-target');
      dragState.target = target;
    }
  }

  function clearDropTarget() {
    if (dragState && dragState.target) dragState.target.classList.remove('drop-target');
    cardDeck.querySelectorAll('.task.drop-above, .task.drop-below').forEach(function (t) {
      t.classList.remove('drop-above', 'drop-below');
    });
  }

  function dropStartMinute() {
    return Math.max(rangeStartMin(), Math.min(rangeEndMin() - SLOT_MIN_DURATION, snapMinute(timelineYAt(dragState.lastY))));
  }

  function updateDropPreview() {
    const scale = timelineScale();
    if (!dragState.slotPreview) {
      dragState.slotPreview = document.createElement('div');
      dragState.slotPreview.className = 'slot-preview';
      slotLayer.appendChild(dragState.slotPreview);
    }
    dragState.slotPreview.style.top = minuteToY(dropStartMinute(), scale) + 'px';
    dragState.slotPreview.style.height = Math.max(1, SLOT_CLICK_DURATION * scale) + 'px';
  }

  function hideDropPreview() {
    if (dragState.slotPreview) dragState.slotPreview.remove();
    dragState.slotPreview = null;
  }

  function commitTimelineDrop() {
    const start = dropStartMinute();
    const slot = { id: crypto.randomUUID(), date: todayStr(), startMinute: start, endMinute: Math.min(DAY_MINUTES, start + SLOT_CLICK_DURATION), label: dragState.label || '' };
    selectedSlotId = slot.id;
    slots.push(slot);
    saveSlots();
    renderTimeline();
  }

  function moveTaskBetweenCards() {
    const fromCard = findCard(dragState.cardId);
    const toCard = findCard(dragState.dropTargetCardId);
    if (!fromCard || !toCard) return;
    const fromTasks = fromCard.tasks || [];
    const fromIdx = fromTasks.findIndex(function (t) { return t.id === dragState.taskId; });
    if (fromIdx === -1) return;
    const moved = fromTasks.splice(fromIdx, 1)[0];
    const toTasks = toCard.tasks || [];
    let insertIdx = toTasks.length;
    if (dragState.dropBeforeTaskId) {
      const beforeIdx = toTasks.findIndex(function (t) { return t.id === dragState.dropBeforeTaskId; });
      if (beforeIdx !== -1) insertIdx = beforeIdx;
    }
    toTasks.splice(insertIdx, 0, moved);
    fromCard.tasks = fromTasks;
    toCard.tasks = toTasks;
    saveCards();
    renderCards();
  }

  function reorderCard() {
    const fromIndex = cards.findIndex(function (c) { return c.id === dragState.id; });
    if (fromIndex === -1 || !dragState.target) return;
    let toIndex = dragState.target.classList.contains('add-card')
      ? cards.length
      : cards.findIndex(function (c) { return c.id === dragState.target.dataset.id; });
    if (toIndex === -1) return;
    const card = cards.splice(fromIndex, 1)[0];
    if (toIndex > fromIndex) toIndex -= 1;
    cards.splice(toIndex, 0, card);
    saveCards();
    renderCards();
  }

  function endDrag() {
    if (dragState.target === timelineEl) commitTimelineDrop();
    else if (dragState.source === 'task' && dragState.dropTargetCardId) moveTaskBetweenCards();
    else if (dragState.source === 'card') reorderCard();
    cleanupDrag();
  }

  function cleanupDrag() {
    if (ghostEl) ghostEl.remove();
    ghostEl = null;
    hideDropPreview();
    clearDropTarget();
    timelineEl.classList.remove('drop-target');
    if (dragState.originEl) dragState.originEl.classList.remove('dragging');
    document.body.classList.remove('dragging');
    suppressClickUntil = Date.now() + 300;
    dragState = null;
  }

  // ==================== Focus stopwatch ====================
  // focusStopwatch: { phase:'idle' } | { phase:'running', since }. No pause: a session is one undistracted run.
  // focusLog: [{ start, end }] closed segments (epoch ms). Totals are always derived, never stored.
  // focusStopwatchSeen: last epoch ms a dashboard tab was open while running (minute tick + pagehide).

  const IDLE = { phase: 'idle' };
  const RELOAD_MAX_MS = 5000; // a longer gap is a crash or a discarded tab, not a reload
  const GOAL_LIMITS = {
    dailyMin: { step: 30, min: 30, max: 12 * 60, def: 120 },
  };

  function parseStopwatch(v) {
    if (v && v.phase === 'running' && Number.isFinite(v.since)) return { phase: 'running', since: v.since };
    return IDLE;
  }
  function parseLog(v) {
    return Array.isArray(v) ? v.filter(function (s) { return s && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start; }) : [];
  }
  function parseGoals(v) {
    const out = {};
    Object.keys(GOAL_LIMITS).forEach(function (k) {
      const L = GOAL_LIMITS[k];
      out[k] = v && Number.isFinite(v[k]) ? Math.max(L.min, Math.min(L.max, v[k])) : L.def;
    });
    out.weekDays = v && v.weekDays === 5 ? 5 : 7;
    return out;
  }
  function weeklyGoalMs() {
    return goals.dailyMin * goals.weekDays * MIN_MS;
  }

  let sw = parseStopwatch(stored[K.stopwatch]);
  let log = parseLog(stored[K.log]);
  let goals = parseGoals(stored[K.goals]);
  let scope = 'day';

  // Each transition returns [nextState, closedSegment | null]. Missing entry = command not valid in that phase.
  const SW = {
    idle: {
      start: function (s, now) { return [{ phase: 'running', since: now }, null]; },
    },
    running: {
      stop: function (s, now) { return [IDLE, { start: s.since, end: now }]; },
    },
  };

  function dispatch(cmd, now = Date.now()) {
    const transition = SW[sw.phase][cmd];
    if (!transition) return;
    const result = transition(sw, now);
    sw = result[0];
    if (sw.phase === 'running') chrome.storage.session.set({ focusSessionRun: sw.since });
    const patch = { [K.stopwatch]: sw };
    const closed = result[1];
    if (closed && closed.end > closed.start) {
      log = log.concat([closed]);
      patch[K.log] = log;
    }
    chrome.storage.local.set(patch);
    renderFocus();
    syncTicker();
  }

  const sessionMs = () => sw.phase === 'running' ? Date.now() - sw.since : 0;

  function focusedIn(from, to) {
    let ms = 0;
    log.forEach(function (s) { ms += Math.max(0, Math.min(s.end, to) - Math.max(s.start, from)); });
    if (sw.phase === 'running') ms += Math.max(0, Math.min(Date.now(), to) - Math.max(sw.since, from));
    return ms;
  }

  // ==================== Track canvas ====================
  // Rough hill, Soft scenery: static fill-only ridges, 3D ribbon road.

  const HILL = { n: 120, amp: 0.10, decay: 0.90, slope: 1.6, fine: 0.018 };
  const PADX = 28;
  const canvas = $('track-canvas');
  const trackCard = $('track-card');
  let course = null;
  let ridges = [];
  let courseKey = '';
  let cw = 0;
  let ch = 0;

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function buildCourse(seed, W, H) {
    const rng = mulberry32(seed);
    const n = HILL.n, mx = 12;
    const baseY = H * 0.72, climb = H * 0.42, maxDy = (W - 2 * mx) / n * HILL.slope;
    let v = [], y = 0;
    for (let i = 0; i <= n; i++) { v.push(y); y += (rng() * 2 - 1) * H * HILL.amp; y *= HILL.decay; }
    v = v.map(function (a, i) { return (v[Math.max(0, i - 1)] + a * 2 + v[Math.min(n, i + 1)]) / 4; });
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, fine = (rng() * 2 - 1) * H * HILL.fine;
      const yy = baseY - climb * t + v[i] * (1 - Math.abs(2 * t - 1) * 0.25) + fine;
      pts.push({ x: mx + t * (W - 2 * mx), y: Math.max(H * 0.16, Math.min(H - 12, yy)) });
    }
    for (let i = 1; i <= n; i++) {
      const d = pts[i].y - pts[i - 1].y;
      if (Math.abs(d) > maxDy) pts[i].y = pts[i - 1].y + Math.sign(d) * maxDy;
    }
    // Pull the last quarter up so the finish always sits at the summit.
    const target = pts[0].y - climb, i0 = Math.floor(n * 0.75), delta = target - pts[n].y;
    if (delta < 0) for (let i = i0; i <= n; i++) pts[i].y += delta * ((i - i0) / (n - i0)) * 0.9;
    const cum = [0];
    let len = 0;
    for (let i = 1; i <= n; i++) { len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); cum.push(len); }
    return { pts: pts, cum: cum, len: len };
  }

  function buildRidge(seed, W, H, base, amp, n) {
    const rng = mulberry32(seed);
    let v = [], y = 0;
    for (let i = 0; i <= n; i++) { v.push(y); y += (rng() * 2 - 1) * amp; y *= 0.8; }
    for (let k = 0; k < 3; k++) v = v.map(function (a, i) { return (v[Math.max(0, i - 1)] + a * 2 + v[Math.min(n, i + 1)]) / 4; });
    return v.map(function (d, i) { return { x: (i / n) * W * 1.15, y: base + d - (i / n) * H * 0.08 }; });
  }

  function posAt(c, p) {
    const d = p * c.len;
    let i = 1;
    while (i < c.cum.length && c.cum[i] < d) i++;
    i = Math.min(i, c.pts.length - 1);
    const a = c.pts[i - 1], b = c.pts[i], f = (d - c.cum[i - 1]) / (c.cum[i] - c.cum[i - 1] || 1);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ang: Math.atan2(b.y - a.y, b.x - a.x), i: i };
  }

  function hexRgb(hex) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((hex || '').trim());
    if (!m) return [95, 201, 138];
    let h = m[1];
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    return [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16); });
  }

  // One course per day (Today) or per week (Week): the hill stays put, the rider advances.
  function ensureCourse() {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = (window.devicePixelRatio || 1) * zoom;
    const now = Date.now();
    const seed = (scope === 'day' ? startOfDay(now) / 1000 : startOfWeek(now) / 1000 + 7) | 1;
    const key = [W, H, dpr, seed].join('|');
    if (key === courseKey) return;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    cw = W;
    ch = H;
    canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    course = buildCourse(seed, W - 2 * PADX, H);
    ridges = [buildRidge(seed + 101, W, H, H * 0.36, H * 0.16, 22), buildRidge(seed + 202, W, H, H * 0.56, H * 0.14, 30)];
    courseKey = key;
  }

  function strokePath(ctx, pts) {
    ctx.beginPath();
    pts.forEach(function (q, i) { if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.stroke();
  }

  function drawTrack(p, done) {
    ensureCourse();
    if (cw < 2 * PADX + 30 || ch < 20) return;
    const ctx = canvas.getContext('2d'), W = cw, H = ch, pts = course.pts;
    // Colors are re-read every draw (Gotcha 19): theme switches recolor the next frame.
    const css = getComputedStyle(trackCard);
    const rgb = hexRgb(css.getPropertyValue('--accent-ink'));
    const ink = hexRgb(css.getPropertyValue('--text'));
    const acc = function (a) { return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')'; };
    const inkA = function (a) { return 'rgba(' + ink[0] + ',' + ink[1] + ',' + ink[2] + ',' + a + ')'; };
    const S = Math.min(2.4, Math.max(1, H / 64));
    ctx.clearRect(0, 0, W, H);

    const last = pts.length - 1, here = posAt(course, p), f = pts[last];
    ridges.forEach(function (rd, j) {
      const top = Math.min.apply(null, rd.map(function (q) { return q.y; }));
      const g = ctx.createLinearGradient(0, top, 0, H);
      g.addColorStop(0, acc((j ? 0.11 : 0.07) * 0.7));
      g.addColorStop(1, acc(0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(rd[0].x, H);
      rd.forEach(function (q) { ctx.lineTo(q.x, q.y); });
      ctx.lineTo(rd[rd.length - 1].x, H);
      ctx.closePath();
      ctx.fill();
    });

    ctx.save();
    ctx.translate(PADX, 0);
    const DEPTH = 7 * S, SKEW = 5 * S, RUNG = Math.max(4, Math.round(pts.length / 14));
    const bottom = pts.map(function (q) { return { x: q.x + SKEW, y: q.y + DEPTH }; });
    const traveled = pts.slice(0, here.i).concat([{ x: here.x, y: here.y }]);

    if (p > 0) {
      const g = ctx.createLinearGradient(0, H * 0.2, 0, H);
      g.addColorStop(0, acc(0.24));
      g.addColorStop(1, acc(0.02));
      ctx.fillStyle = g;
      ctx.beginPath();
      traveled.forEach(function (q, k) { if (k) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.lineTo(here.x, H);
      ctx.lineTo(pts[0].x, H);
      ctx.closePath();
      ctx.fill();
    }

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = acc(0.8);
    ctx.lineWidth = 0.9;
    for (let i = 0; i < pts.length; i += RUNG) strokePath(ctx, [pts[i], bottom[i]]);
    strokePath(ctx, [pts[last], bottom[last]]);
    ctx.strokeStyle = acc(0.45);
    ctx.lineWidth = 1.2;
    strokePath(ctx, bottom);
    ctx.strokeStyle = acc(0.6);
    ctx.lineWidth = 1.6;
    strokePath(ctx, pts);

    if (p > 0) {
      ctx.save();
      ctx.shadowColor = acc(0.9);
      ctx.shadowBlur = 10;
      ctx.strokeStyle = acc(1);
      ctx.lineWidth = 2.8;
      strokePath(ctx, traveled);
      ctx.restore();
    }

    ctx.strokeStyle = inkA(0.45);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, 3 * S, 0, Math.PI * 2);
    ctx.stroke();

    const fh = 11 * S, fw = 7 * S;
    if (done) { ctx.save(); ctx.shadowColor = acc(1); ctx.shadowBlur = 14; }
    ctx.strokeStyle = acc(1);
    ctx.lineWidth = 1.4;
    strokePath(ctx, [f, { x: f.x, y: f.y - fh - 2 }]);
    ctx.strokeStyle = inkA(0.8);
    ctx.lineWidth = 0.8;
    ctx.strokeRect(f.x, f.y - fh - 2, fw, fh * 0.45);
    ctx.fillStyle = acc(1);
    for (let rr = 0; rr < 2; rr++) for (let cc = 0; cc < 2; cc++) if ((rr + cc) % 2 === 0) ctx.fillRect(f.x + cc * fw / 2, f.y - fh - 2 + rr * fh * 0.225, fw / 2, fh * 0.225);
    if (done) ctx.restore();

    const halo = ctx.createRadialGradient(here.x, here.y, 0, here.x, here.y, 9 * S);
    halo.addColorStop(0, acc(0.45));
    halo.addColorStop(1, acc(0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(here.x, here.y, 9 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = acc(1);
    ctx.shadowBlur = 12;
    ctx.fillStyle = acc(1);
    ctx.beginPath();
    ctx.arc(here.x, here.y, 2.6 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(here.x, here.y, 1.1 * S, 0, Math.PI * 2);
    ctx.fill();

    // Hiker; ink follows --text so light themes keep contrast. The 1 Hz ticker lands once per
    // session second, so each second is a half step: the stride alternates instead of aliasing.
    ctx.translate(here.x, here.y);
    ctx.scale(S, S);
    drawTrackHiker(ctx, here.ang, (Math.floor(sessionMs() / 1000) * 0.5 + 0.25) * Math.PI * 2, inkA(1), acc(1), 1.2 / S * 1.1);
    ctx.restore();
  }

  // ==================== Focus rendering ====================

  const ICON = {
    play: '<svg viewBox="0 0 10 10"><path d="M1.5 0.8v8.4L9 5z" fill="currentColor"/></svg>',
    stop: '<svg viewBox="0 0 10 10"><rect width="10" height="10" rx="1.5" fill="currentColor"/></svg>',
    flag: '<svg viewBox="0 0 11 13"><path d="M1 12.5V1" stroke="currentColor" stroke-width="1.3"/><path d="M1.6 1h8.4l-2 3 2 3H1.6z" fill="currentColor"/></svg>',
  };
  const PHASE_UI = {
    idle: { icon: 'play', label: 'Start focus', cmd: 'start', kicker: 'Focus session · not started' },
    running: { icon: 'stop', label: 'Stop', cmd: 'stop', kicker: 'Focus session · in progress' },
  };
  const playBtn = $('play-btn');
  const goalLeft = $('goal-left');
  let renderedPhase = null;

  function renderTrack() {
    const now = Date.now();
    const have = scope === 'day' ? focusedIn(startOfDay(now), now + 1) : focusedIn(startOfWeek(now), now + 1);
    const goal = scope === 'day' ? goals.dailyMin * MIN_MS : weeklyGoalMs();
    const done = have >= goal;
    $('sw-time').textContent = fmtHMS(sessionMs());
    goalLeft.classList.toggle('done', done);
    goalLeft.innerHTML = done
      ? ICON.flag.replace('<svg', '<svg class="aero-glow-icon"') + 'Goal reached' + (have > goal ? ' · +' + fmtHM(have - goal) : '')
      : ICON.flag + '<b>' + fmtHM(goal - have) + '</b> to go';
    if (renderedPhase !== sw.phase) {
      const ui = PHASE_UI[sw.phase];
      trackCard.classList.remove('st-idle', 'st-running');
      trackCard.classList.add('st-' + sw.phase);
      $('kicker').textContent = ui.kicker;
      playBtn.innerHTML = ICON[ui.icon] + ui.label;
      playBtn.dataset.cmd = ui.cmd;
      renderedPhase = sw.phase;
    }
    drawTrack(Math.min(1, have / goal), done);
  }

  // Says what the service worker blocks while the session runs; an empty list blocks nothing.
  const siteLists = { [K.listMode]: stored[K.listMode], [K.blocklist]: stored[K.blocklist], [K.whitelist]: stored[K.whitelist] };

  function renderSessionBlock() {
    const whitelist = siteLists[K.listMode] === 'whitelist';
    const n = (siteLists[whitelist ? K.whitelist : K.blocklist] || []).filter(function (s) { return typeof s === 'string' || (s && s.enabled); }).length;
    const sites = n + (n === 1 ? ' site' : ' sites');
    $('session-block').textContent = !n ? '' : whitelist ? '· only ' + sites + ' open' : '· ' + sites + ' blocked';
  }

  function renderWeek() {
    const now = Date.now(), sow = startOfWeek(now), sod = startOfDay(now);
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const goal = goals.dailyMin * MIN_MS, cap = goal * 1.4;
    const bars = $('week-bars');
    const labels = $('week-days');
    bars.innerHTML = '';
    labels.innerHTML = '';

    const goalLine = document.createElement('div');
    goalLine.className = 'wk-goal';
    goalLine.style.bottom = (goal / cap * 100) + '%';
    const goalTag = document.createElement('span');
    goalTag.textContent = 'Goal ' + fmtHM(goal);
    goalLine.appendChild(goalTag);
    bars.appendChild(goalLine);

    days.slice(0, goals.weekDays).forEach(function (name, i) {
      // Local midnight of each weekday; DST-safe via setDate.
      const d = new Date(sow);
      d.setDate(d.getDate() + i);
      const a = d.getTime();
      const next = new Date(a);
      next.setDate(next.getDate() + 1);
      const ms = a > now ? 0 : focusedIn(a, next.getTime());
      const h = Math.min(1, ms / cap) * 100;
      const cls = a === sod ? 'today' : a > now ? 'future' : '';

      const col = document.createElement('div');
      col.className = 'wk-col ' + cls;
      col.title = name + ': ' + fmtHM(ms);
      const tube = document.createElement('div');
      tube.className = 'wk-tube aero-tube';
      if (ms) {
        const bar = document.createElement('div');
        bar.className = 'wk-bar aero-vfill aero-column' + (cls === 'today' ? ' lit' : '');
        bar.style.height = h + '%';
        const val = document.createElement('span');
        val.className = 'wk-val';
        val.style.bottom = 'calc(' + h + '% + 3px)';
        val.textContent = fmtHM(ms);
        tube.appendChild(bar);
        tube.appendChild(val);
      }
      col.appendChild(tube);
      bars.appendChild(col);

      const label = document.createElement('span');
      label.className = 'wk-day ' + cls;
      label.textContent = name;
      labels.appendChild(label);
    });

    const wk = focusedIn(sow, now + 1);
    const wkGoal = weeklyGoalMs();
    $('wk-total').innerHTML = '<b>' + fmtHM(wk) + '</b> / ' + fmtHM(wkGoal);
    $('wk-meter').style.width = Math.min(100, wk / wkGoal * 100) + '%';
  }

  function renderGoals() {
    $('goal-daily').value = fmtHM(goals.dailyMin * MIN_MS);
    $('goal-weekly').value = fmtHM(weeklyGoalMs());
    $('goal-days').querySelectorAll('[data-days]').forEach(function (b) {
      b.classList.toggle('active', Number(b.dataset.days) === goals.weekDays);
    });
  }

  // Focus segments as capsules on today's timeline.
  function renderFocusLayer() {
    const now = Date.now(), sod = startOfDay(now);
    const scale = timelineScale();
    const segs = log.filter(function (s) { return s.end > sod; }).map(function (s) { return [s.start, s.end]; });
    if (sw.phase === 'running') segs.push([sw.since, now]);
    focusLayer.innerHTML = '';
    segs.forEach(function (seg) {
      const a = Math.max(rangeStartMin(), (Math.max(seg[0], sod) - sod) / MIN_MS);
      const b = Math.min(rangeEndMin(), (seg[1] - sod) / MIN_MS);
      if (b < a) return;
      const el = document.createElement('div');
      el.className = 'focus-seg aero-vfill aero-capsule';
      el.style.top = minuteToY(a, scale) + 'px';
      el.style.height = Math.max(4, (b - a) * scale) + 'px';
      el.title = 'Focused ' + fmtHM(seg[1] - seg[0]);
      focusLayer.appendChild(el);
    });
  }

  function renderFocus() {
    renderTrack();
    renderWeek();
    renderGoals();
    renderFocusLayer();
  }

  playBtn.addEventListener('click', function () { dispatch(playBtn.dataset.cmd); });

  $('goals').addEventListener('click', function (e) {
    const btn = e.target.closest('[data-goal], [data-days]');
    if (!btn) return;
    if (btn.dataset.days) {
      goals = Object.assign({}, goals, { weekDays: Number(btn.dataset.days) });
    } else {
      const k = btn.dataset.goal, L = GOAL_LIMITS[k];
      goals = Object.assign({}, goals, { [k]: Math.max(L.min, Math.min(L.max, goals[k] + L.step * parseInt(btn.dataset.dir, 10))) });
    }
    chrome.storage.local.set({ [K.goals]: goals });
    renderFocus();
  });

  function applyGoalsFold(folded) {
    $('goals-pane').classList.toggle('folded', folded);
    $('goals').hidden = folded;
    const btn = $('goals-fold');
    btn.setAttribute('aria-expanded', String(!folded));
    btn.setAttribute('aria-label', folded ? 'Unfold goals' : 'Fold goals');
  }
  applyGoalsFold(stored[K.goalsFolded] === true);

  $('goals-pane').querySelector('.pane-h').addEventListener('click', function () {
    const folded = !$('goals').hidden;
    applyGoalsFold(folded);
    chrome.storage.local.set({ [K.goalsFolded]: folded });
  });

  $('scope-seg').addEventListener('click', function (e) {
    const s = e.target.dataset.scope;
    if (!s) return;
    scope = s;
    document.querySelectorAll('#scope-seg button').forEach(function (b) { b.classList.toggle('active', b.dataset.scope === scope); });
    renderTrack();
  });

  // ==================== Cross-tab sync ====================

  const editingIn = (root) => root.contains(document.activeElement) && isTyping(document.activeElement);

  // Re-render a model replaced by a remote change once no edit or drag holds its DOM.
  // Runs a tick later so the click that ends a gesture still lands on the elements it began on.
  function renderStale() {
    setTimeout(function () {
      if (cardsStale && !dragState && !editingIn(cardDeck)) renderCards();
      if (questsStale && !dragState && !pointerHeld && !questList.querySelector('.quest-input')) renderQuests();
      if (slotsStale && !dragState && !slotDraw && !slotMove && !slotResize && !editingIn(timelineEl)) renderTimeline();
    });
  }
  document.addEventListener('focusout', renderStale);

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'local') return;
    let focusChanged = false;
    if (changes[K.stopwatch]) { sw = parseStopwatch(changes[K.stopwatch].newValue); focusChanged = true; }
    if (changes[K.log]) { log = parseLog(changes[K.log].newValue); focusChanged = true; }
    if (changes[K.goals]) { goals = parseGoals(changes[K.goals].newValue); focusChanged = true; }
    if (focusChanged) { renderFocus(); syncTicker(); }

    const listKeys = Object.keys(siteLists).filter(function (k) { return changes[k]; });
    listKeys.forEach(function (k) { siteLists[k] = changes[k].newValue; });
    if (listKeys.length) renderSessionBlock();

    if (changes[K.theme]) { applyTheme(changes[K.theme].newValue); renderTrack(); }
    if (changes[K.goalsFolded]) applyGoalsFold(changes[K.goalsFolded].newValue === true);

    if (changes[K.cards] && isRemote(K.cards, changes[K.cards].newValue)) {
      cards = parseCards(changes[K.cards].newValue);
      cardsStale = true;
    }
    if (changes[K.slots] && isRemote(K.slots, changes[K.slots].newValue)) {
      slots = parseSlots(changes[K.slots].newValue);
      if (selectedSlotId && !findSlot(selectedSlotId)) selectedSlotId = null;
      slotsStale = true;
    }
    if (changes[K.quests] && isRemote(K.quests, changes[K.quests].newValue)) {
      quests = parseQuests(changes[K.quests].newValue);
      questsStale = true;
    }
    if (cardsStale || slotsStale || questsStale) renderStale();
  });

  // ==================== Ticker ====================
  // 1 Hz only while the stopwatch runs; minute tick otherwise. Every frame costs real compositor/GPU
  // time on this page, so nothing here may animate faster. Each tick lands just past the session's
  // next whole second, so the clock never skips or repeats a second.

  let tickTimer = null;

  function syncTicker() {
    if (sw.phase === 'running' && !tickTimer) scheduleTick();
    else if (sw.phase !== 'running' && tickTimer) { clearTimeout(tickTimer); tickTimer = null; }
  }

  function scheduleTick() {
    tickTimer = setTimeout(function () {
      renderTrack();
      renderWeek();
      renderFocusLayer();
      scheduleTick();
    }, 1020 - sessionMs() % 1000);
  }

  function markSeen() {
    if (sw.phase === 'running') chrome.storage.local.set({ [K.seen]: Date.now() });
  }
  window.addEventListener('pagehide', markSeen);

  function minuteTick() {
    markSeen();
    if (renderedDay !== todayStr()) renderTimeline();
    else updateNowLine();
    renderFocus();
    updateDateLabels();
  }

  function scheduleMinuteTick() {
    const now = new Date();
    setTimeout(function () {
      minuteTick();
      setInterval(minuteTick, 60000);
    }, (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50);
  }

  function updateDateLabels() {
    const d = new Date();
    $('date-label').textContent = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  $('goto-reading').addEventListener('click', function () {
    location.href = chrome.runtime.getURL('reading-list.html');
  });

  // ==================== Init ====================

  new ResizeObserver(fitTimelineWidth).observe(gridEl);
  new ResizeObserver(layoutDeck).observe(cardDeck);
  new ResizeObserver(function () { renderTimeline(); }).observe(timelineScroll);
  new ResizeObserver(function () { renderTrack(); }).observe(canvas);

  // The stopwatch counts only while a dashboard tab is open. The first tab to open after the last one
  // closed stops the session where the closed tabs were last seen. Tabs share one renderer
  // thread, so tabs restored together run this block one at a time and only the first one stops.
  // Reloading this page is not closing it: the session goes on.
  const reloaded = performance.getEntriesByType('navigation')[0].type === 'reload' &&
    focusSessionRun === sw.since && Date.now() - stored[K.seen] < RELOAD_MAX_MS;
  const otherDashboardOpen = chrome.extension.getViews({ type: 'tab' }).some(function (v) { return v !== window && v.focusDashboardOpen; });
  window.focusDashboardOpen = true;
  if (sw.phase === 'running' && !otherDashboardOpen && !reloaded) dispatch('stop', Math.max(sw.since, Math.min(Date.now(), stored[K.seen] || 0)));

  updateDateLabels();
  renderCards();
  renderQuests();
  renderTimeline();
  renderSessionBlock();
  renderFocus();
  syncTicker();
  scheduleMinuteTick();
})();
