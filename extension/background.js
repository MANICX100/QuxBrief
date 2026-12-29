"use strict";

const api = globalThis.browser ?? chrome;
const sites = {
  ChatGPT: { origin: "https://chatgpt.com/", path: "", func: submitBrief },
  Claude: { origin: "https://claude.ai/", path: "new", func: prepareClaude },
};

// Serialized by scripting.executeScript. Keep this function self-contained.
async function submitBrief({ prompt, file }) {
  const atHome = () => location.origin === "https://chatgpt.com" && location.pathname === "/";
  // ChatGPT also renders ProseMirror without the legacy prompt-textarea ID.
  const editor = () => {
    const rich = document.querySelector(
      '#prompt-textarea[contenteditable="true"], .ProseMirror[contenteditable="true"]',
    );
    if (rich?.getClientRects().length) return rich;
    const plain = document.querySelector("textarea#prompt-textarea");
    return plain?.getClientRects().length ? plain : null;
  };
  const signedIn = () =>
    document.querySelector(
      '[data-testid="accounts-profile-button"], [data-testid="profile-button"], button[aria-label="Open profile menu"], a[href^="/c/"]',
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
  if (!input) {
    if (!atHome()) return "ChatGPT did not open a new chat. Check the tab and try again.";
    return signedIn() ? "ChatGPT is signed in but the message editor did not load." : login;
  }
  const form = input.closest("form") ?? input.closest("main") ?? input.parentElement;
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
  if (!matches()) return "ChatGPT did not accept the complete prompt. Check the draft.";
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
    const button = form.querySelector(
      'button[data-testid="send-button"], button#composer-submit-button[aria-label^="Send"], button[aria-label="Send prompt"], button[aria-label="Send"], button[title="Send"]',
    );
    if (
      !button?.getClientRects().length ||
      button.disabled ||
      button.getAttribute("aria-disabled") === "true"
    )
      return;
    if (
      file &&
      (!form.innerText.includes("quxbrief.json") || form.querySelector('[role="progressbar"]'))
    )
      return;
    return button;
  }, 18000);
  if (!ready && file && !form.innerText.includes("quxbrief.json"))
    return "Could not attach quxbrief.json. Check uploads in ChatGPT before retrying.";
  if (!ready) return "ChatGPT's Send button was unavailable. Check the draft.";
  if (!matches() || !signedIn()) return draft;
  ready.click();
  return (await waitFor(() => !input.isConnected || !text(input), 5000))
    ? ""
    : "Could not confirm submission. Check ChatGPT before trying again.";
}

// Also serialized. Fills a new Claude chat and leaves Send to the user.
async function prepareClaude({ prompt, file }) {
  const name = "quxbrief.json";
  const shown = (selector) =>
    [...document.querySelectorAll(selector)].find((node) => node.getClientRects().length);
  const editor = () => shown('.ProseMirror[contenteditable="true"]');
  // Claude can render numbered lines as a list, which drops the markers from innerText.
  const clean = (value) =>
    value
      .replace(/^\s*\d+\.\s/gmu, "")
      .replace(/\s+/gu, " ")
      .trim();
  async function waitFor(test, ms) {
    const until = performance.now() + ms;
    do {
      const result = test();
      if (result) return result;
      await new Promise((resolve) => setTimeout(resolve, 150));
    } while (performance.now() < until);
  }

  // Startup can replace the editor or restore a saved draft. Wait for it to settle.
  const signedOut = () => /^\/(login|logout)/.test(location.pathname);
  let input;
  let since = 0;
  const settled = await waitFor(() => {
    const current = editor();
    if (!current || current !== input) {
      input = current;
      since = performance.now();
    }
    return signedOut() || (input && performance.now() - since >= 1000);
  }, 20000);
  if (signedOut()) return "Sign in to Claude in the new tab and retry.";
  if (!settled) return "Claude's message editor did not load. Check the tab and sign-in.";
  if (
    location.pathname !== "/new" ||
    input.innerText.trim() ||
    shown('[data-testid="file-thumbnail"]')
  )
    return "There is already a Claude draft. Send or discard it before retrying.";

  const mentions = () =>
    document.body.innerText.split(name).length +
    document.querySelectorAll(
      ["title", "aria-label", "alt", "data-testid"].map((a) => `[${a}*="${name}"]`).join(),
    ).length;
  const before = mentions();
  const files = new DataTransfer();
  files.items.add(new File([file], name, { type: "application/json" }));
  const upload =
    document.querySelector("input#chat-input-file-upload-onpage") ??
    document.querySelector('input[type="file"][data-testid="file-upload"]');
  if (!upload) return "Could not find Claude's file upload. Nothing was added.";
  upload.files = files.files;
  upload.dispatchEvent(new Event("change", { bubbles: true }));
  const attached = await waitFor(() => mentions() > before, 18000);

  // Uploading can remount the editor.
  input = editor();
  if (!input || input.innerText.trim() || location.pathname !== "/new")
    return "The Claude composer changed. Check the draft.";
  input.focus();
  const paste = new ClipboardEvent("paste", {
    bubbles: true,
    cancelable: true,
    clipboardData: new DataTransfer(),
  });
  // Firefox hides extension-owned transfer items from the page.
  (paste.wrappedJSObject ?? paste).clipboardData.setData("text/plain", prompt);
  if (input.dispatchEvent(paste) && !input.innerText.trim())
    document.execCommand("insertText", false, prompt);
  if (!(await waitFor(() => clean((editor() ?? input).innerText) === clean(prompt), 3000)))
    return "Claude did not accept the complete prompt. Check the draft.";
  return attached
    ? ""
    : "Could not confirm quxbrief.json in Claude. Check it before pressing Send.";
}

function waitForChat(id, origin) {
  return new Promise((resolve, reject) => {
    const finish = (error) => {
      clearTimeout(timer);
      api.tabs.onUpdated.removeListener(updated);
      api.tabs.onRemoved.removeListener(removed);
      if (error) reject(error);
      else resolve();
    };
    const removed = (tabId) => {
      if (id === tabId) finish(new Error("The chat tab closed."));
    };
    const updated = (tabId, change, tab) => {
      if (id === tabId && tab.status === "complete" && tab.url?.startsWith(origin)) finish();
    };
    const timer = setTimeout(
      () => finish(new Error("The chat did not load. Check the new tab.")),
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
    if (
      !Object.values(sites).some(({ origin }) => tab.url?.startsWith(origin)) ||
      tab.windowId !== sender.tab.windowId
    )
      throw new Error("Chat tab unavailable.");
    await api.tabs.update(tab.id, { active: true });
    return {};
  }

  const { origin, path, func } = sites[message.site];
  const options = { url: origin + path, active: false, windowId: sender.tab.windowId };
  if (sender.tab.cookieStoreId?.startsWith("firefox-container-"))
    throw new Error("Open BazQux and the chat in regular Firefox tabs outside a container.");
  const { id } = await api.tabs.create(options);
  try {
    await waitForChat(id, origin);
    const [frame] = await api.scripting.executeScript({
      target: { tabId: id },
      func,
      args: [message.brief],
    });
    return { id, error: frame?.result ?? "Could not prepare the chat composer." };
  } catch (error) {
    return { id, error: error.message };
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.frameId !== 0 || !sender.tab || !sender.url?.startsWith("https://bazqux.com/")) return;
  handle(message, sender).then(reply, () =>
    reply({ error: "Chat tab unavailable. Please try again." }),
  );
  return true;
});
