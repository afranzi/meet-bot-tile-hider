// Clicking the toolbar icon, or "Settings" in the in-call popover, opens the settings page.
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "bth-open-options") {
    chrome.runtime.openOptionsPage();
    sendResponse({ ok: true }); // reply, so the sender's promise resolves cleanly
  }
});
