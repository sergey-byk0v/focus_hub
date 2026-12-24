// A full page, not a popup panel: a popup is destroyed when it loses focus to the file picker,
// and the chosen file would never arrive.
(async function () {
  const $ = id => document.getElementById(id);
  const { selectedTheme } = await chrome.storage.local.get('selectedTheme');
  if (selectedTheme) applyThemeById(selectedTheme);

  let pending = null;

  function show({ intro = '', error = '', summary = '' }) {
    $('intro').textContent = intro;
    $('intro').hidden = !intro;
    $('error').textContent = error;
    $('error').hidden = !error;
    $('summary').textContent = summary;
    $('confirm').hidden = $('replace').hidden = $('cancel').hidden = !summary;
    $('choose').hidden = !!summary;
  }

  function describe({ exportedAt, data }) {
    const count = (key, one, many) => data[key] ? [data[key].length + ' ' + (data[key].length === 1 ? one : many)] : [];
    const parts = [
      ...count('plannerCards', 'to-do card', 'to-do cards'),
      ...count('plannerSlots', 'timeline slot', 'timeline slots'),
      ...count('focusLog', 'focus session', 'focus sessions'),
      ...count('checkinLog', 'focus check-in', 'focus check-ins'),
      ...count('entries', 'blocked-site entry', 'blocked-site entries'),
      ...count('savedArticles', 'saved article', 'saved articles')
    ];
    const made = new Date(exportedAt);
    return 'Backup' + (isNaN(made) ? '' : ' from ' + made.toLocaleString()) + ': ' + (parts.join(', ') || 'settings only') +
      '. Importing replaces your current data and settings with the ones in this file. This cannot be undone.';
  }

  $('choose').addEventListener('click', () => $('file').click());

  $('file').addEventListener('change', async () => {
    const file = $('file').files[0];
    $('file').value = '';
    if (!file) return;
    try {
      pending = parseBackup(await file.text());
      show({ summary: describe(pending) });
    } catch (e) {
      show({ error: e.message + ' Nothing was changed.' });
    }
  });

  $('cancel').addEventListener('click', () => {
    pending = null;
    show({ intro: 'Import cancelled. Nothing was changed.' });
  });

  $('replace').addEventListener('click', async () => {
    $('replace').disabled = true;
    try {
      await applyBackup(pending.data);
      if (pending.data.selectedTheme) applyThemeById(pending.data.selectedTheme);
      show({ intro: 'Backup imported. Reload any open Focus Hub pages to see everything.' });
    } catch (e) {
      show({ error: 'Import failed: ' + e.message });
    }
    pending = null;
    $('replace').disabled = false;
  });
})();
