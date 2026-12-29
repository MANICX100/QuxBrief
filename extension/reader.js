"use strict";

(function mount() {
  if (document.getElementById("quxbrief")) return;
  const toolbar = document.querySelector("#topId .topToolbar, .top > .topToolbar");
  const header =
    document.querySelector(".articles .msgsHeader") ?? document.querySelector(".articles");
  if (!toolbar && !header) {
    if (location.pathname !== "/" && !/^\/i(?:\/|$)/.test(location.pathname)) return;
    // Some sessions build the reader after document_idle.
    const observer = new MutationObserver(() => {
      if (!document.querySelector(".articles, #topId .topToolbar, .top > .topToolbar")) return;
      observer.disconnect();
      clearTimeout(timer);
      mount();
    });
    const timer = setTimeout(() => observer.disconnect(), 30000);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    return;
  }

  const box = document.createElement("div");
  box.id = "quxbrief";
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "QuxBrief");
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  const buttons = document.createElement("div");
  box.append(status, buttons);
  // BazQux hides its search toolbar at narrow widths and in fullscreen.
  // In that case give the control its own row in the scrolling feed header.
  function place() {
    const target = toolbar && (!header || toolbar.clientWidth >= 480) ? toolbar : header;
    if (box.parentElement === target) return;
    if (target === toolbar) {
      const spacer = toolbar.querySelector(":scope > .flexSpacer");
      toolbar.insertBefore(box, spacer ? spacer.nextSibling : null);
    } else header.prepend(box);
  }
  place();
  if (toolbar && header) new ResizeObserver(place).observe(toolbar);

  function button(label, action, title = label) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = label;
    node.title = title;
    node.setAttribute("aria-label", title);
    node.onclick = (event) => {
      event.stopPropagation();
      if (event.isTrusted) action();
    };
    return node;
  }

  function reset() {
    status.textContent = "";
    buttons.replaceChildren(
      star("ChatGPT", "AI summary — send all unread titles to ChatGPT in a background tab"),
      star("Claude", "AI summary — draft all unread titles in a background Claude tab"),
    );
  }

  function star(site, title) {
    const node = button("", () => run(site), title);
    node.className = "quxbrief-star";
    node.dataset.site = site;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const shape of [
      "M10 3C11.8 10 12 11 19 13C12 15 11.8 16 10 23C8.2 16 8 15 1 13C8 11 8.2 10 10 3Z",
      "M18 0Q18.8 4.2 23 5Q18.8 5.8 18 10Q17.2 5.8 13 5Q17.2 4.2 18 0Z",
    ]) {
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", shape);
      svg.append(path);
    }
    node.append(svg);
    return node;
  }

  function request(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, (result) => {
        if (chrome.runtime.lastError || !result)
          reject(new Error("Extension unavailable. Reload BazQux and try again."));
        else resolve(result);
      });
    });
  }

  async function run(site) {
    const controller = new AbortController();
    const close = button("×", reset, "Dismiss");
    status.textContent = "Collecting unread titles…";
    buttons.replaceChildren(button("Cancel", () => controller.abort()));
    const leave = () => controller.abort();
    window.addEventListener("pagehide", leave, { once: true });
    try {
      const { titles, scanned, untitled } = await collectHeadlines(
        controller.signal,
        (count, unique) => {
          status.textContent = count + " unread · " + unique + " unique titles";
        },
      );
      if (!titles.length) {
        status.textContent = scanned ? "Unread items have no titles." : "No unread items.";
        buttons.replaceChildren(close);
        return;
      }
      buttons.replaceChildren();
      status.textContent = "Preparing " + titles.length + " titles in " + site + "…";
      const { id, error } = await request({ site, brief: makeBrief(titles, site === "Claude") });
      status.textContent =
        error ||
        (site === "Claude" ? "Press Send in Claude · " : "Submitted to ChatGPT · ") +
          titles.length +
          " unique of " +
          scanned +
          " unread" +
          (untitled ? " · " + untitled + " untitled" : "");
      if (id != null) {
        buttons.append(
          button("Open " + site, async () => {
            try {
              const result = await request({ open: id });
              if (result.error) status.textContent = result.error;
            } catch (error) {
              status.textContent = error.message;
            }
          }),
        );
      }
      buttons.append(close);
    } catch (error) {
      status.textContent = error.message;
      buttons.replaceChildren(close);
    } finally {
      status.title = status.textContent;
      window.removeEventListener("pagehide", leave);
    }
  }
  reset();
})();
