"use strict";

const api = globalThis.browser ?? chrome;
const chat = "https://chatgpt.com/";

// Serialized by scripting.executeScript. Keep this function self-contained.
async function submitBrief({ prompt, file }) {
  const atHome = () => location.origin === "https://chatgpt.com" && location.pathname === "/";
  const editor = () =>
    document.querySelector('#prompt-textarea[contenteditable="true"], textarea#prompt-textarea');
  const signedIn = () =>
    document.querySelector(
      '[data-testid="accounts-profile-button"], [data-testid="profile-button"], a[href^="/c/"]',
    );
  const send = () =>
    document.querySelector(
      'button[data-testid="send-button"], button#composer-submit-button[aria-label^="Send"]',
    );
  const text = (node) => (node.value ?? node.innerText).replace(/\s+/gu, " ").trim();
  const draft = "Check the draft in ChatGPT. QuxBrief did not press Send.";
  const login = "Could not confirm your ChatGPT login. Open the tab, sign in and retry.";

  async function waitFor(test, ms) {
    const until = performance.now() + ms;
    do {
      const result = test();
      if (result) return result;
      await new Promise((resolve) => setTimeout(resolve, 150));
    } while (performance.now() < until);
  }

  const input = await waitFor(() => atHome() && signedIn() && editor(), 15000);
  if (!input) return login;
  const form = input.closest("form") ?? input.parentElement;
  if (
    text(input) ||
    form.querySelector('[data-testid*="attachment"], [data-testid*="file-thumbnail"]')
  )
    return "There is already a ChatGPT draft. Send or discard it before retrying.";

  input.focus();
  if (input instanceof HTMLTextAreaElement) {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(input, prompt);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  } else {
    // ProseMirror handles paste in its own document model. No system clipboard access.
    const paste = new ClipboardEvent("paste", {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    paste.clipboardData.setData("text/plain", prompt);
    input.dispatchEvent(paste);
    if (!text(input)) document.execCommand("insertText", false, prompt);
  }

  const expected = prompt.replace(/\s+/gu, " ").trim();
  const matches = () => atHome() && editor() === input && text(input) === expected;
  if (!matches()) return draft;
  if (file) {
    const files = new DataTransfer();
    files.items.add(new File([file], "quxbrief.json", { type: "application/json" }));
    const upload = document.querySelector(
      'input#upload-files, input[type="file"][multiple]:not([accept]), input[type="file"][accept*="json"]',
    );
    if (upload) {
      upload.files = files.files;
      upload.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      input.dispatchEvent(
        new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: files }),
      );
    }
  }

  const ready = await waitFor(() => {
    const button = send();
    if (!button || button.disabled || button.getAttribute("aria-disabled") === "true") return;
    if (
      file &&
      (!form.innerText.includes("quxbrief.json") || form.querySelector('[role="progressbar"]'))
    )
      return;
    return button;
  }, 18000);
  if (!ready || !matches() || !signedIn()) return draft;
  ready.click();
  return (await waitFor(() => !input.isConnected || !text(input), 5000))
    ? ""
    : "Could not confirm submission. Check ChatGPT before trying again.";
}

function waitForChat(id) {
  return new Promise((resolve, reject) => {
    const finish = (error) => {
      clearTimeout(timer);
      api.tabs.onUpdated.removeListener(updated);
      api.tabs.onRemoved.removeListener(removed);
      if (error) reject(error);
      else resolve();
    };
    const removed = (tabId) => {
      if (id === tabId) finish(new Error("ChatGPT tab closed."));
    };
    const updated = (tabId, change, tab) => {
      if (id === tabId && tab.status === "complete" && tab.url?.startsWith(chat)) finish();
    };
    const timer = setTimeout(
      () => finish(new Error("ChatGPT did not load. Check the new tab.")),
      25000,
    );
    api.tabs.onRemoved.addListener(removed);
    api.tabs.onUpdated.addListener(updated);
    api.tabs.get(id).then(
      (tab) => updated(id, {}, tab),
      () => removed(id),
    );
  });
}

async function handle(message, sender) {
  if (message.open != null) {
    const tab = await api.tabs.get(message.open);
    if (!tab.url?.startsWith(chat) || tab.windowId !== sender.tab.windowId)
      throw new Error("ChatGPT tab unavailable.");
    await api.tabs.update(tab.id, { active: true });
    return {};
  }

  const options = { url: chat, active: false, windowId: sender.tab.windowId };
  if (sender.tab.cookieStoreId?.startsWith("firefox-container-"))
    throw new Error("Open BazQux and ChatGPT in regular Firefox tabs outside a container.");
  const { id } = await api.tabs.create(options);
  try {
    await waitForChat(id);
    const [frame] = await api.scripting.executeScript({
      target: { tabId: id },
      func: submitBrief,
      args: [message.brief],
    });
    return { id, error: frame?.result ?? "Could not prepare the ChatGPT composer." };
  } catch (error) {
    return { id, error: error.message };
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.frameId !== 0 || !sender.tab || !sender.url?.startsWith("https://bazqux.com/")) return;
  handle(message, sender).then(reply, () =>
    reply({ error: "ChatGPT tab unavailable. Please try again." }),
  );
  return true;
});
