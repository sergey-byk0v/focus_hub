// Used by the service worker (importScripts) and by extension pages.

// The host a site list entry means: "https://www.facebook.com/reels" is facebook.com. '' if there is none.
function siteHost(text) {
  const address = String(text || '').trim();
  try {
    return new URL(/^https?:/i.test(address) ? address : 'https://' + address).hostname.replace(/^www\./, '');
  } catch (_) {
    return '';
  }
}

// `edit` changes the list as it is stored at that moment. The lock spans pages and the worker, so
// two edits at once cannot both start from the same copy.
function editSavedArticles(edit) {
  return navigator.locks.request('savedArticles', async () => {
    const { savedArticles } = await chrome.storage.local.get('savedArticles');
    const articles = Array.isArray(savedArticles) ? savedArticles : [];
    edit(articles);
    await chrome.storage.local.set({ savedArticles: articles });
  });
}

// Shows the page's open tab, or opens one.
async function showExtensionPage(page) {
  const url = chrome.runtime.getURL(page);
  const tabs = await chrome.tabs.query({ url: url + '*' });
  if (!tabs.length) return chrome.tabs.create({ url });
  const here = await chrome.windows.getCurrent();
  const tab = tabs.find(t => t.windowId === here.id) || tabs[0];
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}
