import { chromium, firefox } from "playwright-core";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";

const gecko = process.argv.includes("--firefox");
const folder = resolve(gecko ? "dist/firefox" : "dist/chromium");
const ctx = gecko
  ? await firefox.launchPersistentContext("", {
      args: ["-start-debugger-server", "6097"],
      firefoxUserPrefs: {
        "devtools.debugger.remote-enabled": true,
        "devtools.debugger.prompt-connection": false,
        "devtools.chrome.enabled": true,
      },
    })
  : await chromium.launchPersistentContext("", {
      channel: "chromium",
      executablePath: process.env.CHROMIUM,
      args: [
        "--disable-extensions-except=" + folder,
        "--load-extension=" + folder,
        "--host-resolver-rules=MAP * ~NOTFOUND",
      ],
    });
try {
  console.log("Started", gecko ? "Firefox" : "Chromium");
  if (gecko) {
    const { connectWithMaxRetries } = await import("../node_modules/web-ext/lib/firefox/remote.js");
    const remote = await connectWithMaxRetries({ port: 6097 });
    try {
      await remote.installTemporaryAddon(folder, false);
    } finally {
      remote.disconnect();
    }
  }
  ctx.setDefaultTimeout(9000);
  const reader = ctx.pages()[0];
  const errors = [];
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  reader.on("pageerror", (e) => errors.push(e.message));
  let mode = "normal";
  // Chromium may start an extension-created tab's first navigation before
  // Playwright attaches its router. Block DNS and repeat through the fixture.
  if (!gecko)
    ctx.on("page", async (page) => {
      await page.goto(mode.startsWith("claude") ? "https://claude.ai/new" : "https://chatgpt.com/");
    });
  let pages = 0;
  await ctx.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (process.env.DEBUG) console.log("fixture", url.href);
    if (url.href === "https://bazqux.com/")
      return route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" });
    if (url.href === "https://bazqux.com/i/") {
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><style>
        .topToolbar{display:flex;height:34px}.flexSpacer{margin:auto}
        .topToolbar input{width:145px}.topToolbar button{min-width:0}
        @media(max-width:540px){.topToolbar{display:none}}
        </style><div class="top" id="topId"><div class="topToolbar">
        <input><button>Search</button><div class="flexSpacer"></div><button>Settings</button>
        </div></div><div class="articles"><div class="msgsHeader"><div class="subscriptionTitle">Feed</div></div></div>`,
      });
    }
    if (url.pathname === "/reader/api/0/stream/contents") {
      assert.equal(url.searchParams.get("xt"), "user/-/state/com.google/read");
      assert.equal(route.request().method(), "GET");
      pages++;
      if (mode === "error") return route.fulfill({ status: 401 });
      if (mode === "empty") return route.fulfill({ json: { items: [] } });
      if (mode === "file")
        return route.fulfill({
          json: {
            items: Array.from({ length: 1000 }, (_, i) => ({
              title: "Project " + i + " version 3.5 is out",
            })),
          },
        });
      if (url.searchParams.get("c") === "next+page")
        return route.fulfill({ json: { items: [{ title: "Second item" }] } });
      return route.fulfill({
        json: {
          items: [
            { title: "Release &amp; news", summary: { content: "PRIVATE BODY" } },
            { title: "release  & news" },
            { title: "Read", categories: ["user/123/state/com.google/read"] },
          ],
          continuation: "next+page",
        },
      });
    }
    if (url.href === "https://chatgpt.com/") {
      const modern = mode !== "normal";
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><meta charset="utf-8">
        ${modern ? '<button aria-label="Open profile menu"></button>' : '<div data-testid="accounts-profile-button"></div>'}
        <button aria-label="Send" onclick="window.wrongButton = true">Unrelated</button>
        <main><${modern ? "section" : "form"}><div ${modern ? 'class="ProseMirror"' : 'id="prompt-textarea"'} contenteditable="true">${mode === "draft" ? "existing" : ""}</div>
        <input id="upload-files" type="file" hidden><span></span>
        <button type="button" ${modern ? 'aria-label="Send"' : 'data-testid="send-button"'}>Send</button></${modern ? "section" : "form"}></main>
        <script>
          const editor = document.querySelector("[contenteditable]");
          editor.onpaste = e => {
            e.preventDefault();
            editor.innerText = e.clipboardData.getData("text/plain");
          };
          document.querySelector("input").onchange = async e => {
            const file = e.target.files[0];
            window.attached = JSON.parse(await file.text());
            document.querySelector('span').textContent = file.name;
          };
          document.querySelector("main button").onclick = () => {
            window.sent = editor.innerText;
            editor.innerText = "";
          };
        </script>`,
      });
    }
    if (url.href === "https://claude.ai/new") {
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><meta charset="utf-8"><main></main><script>
        const mode = "${mode}";
        if (mode === "claude-login") history.replaceState(null, "", "/login");
        else setTimeout(() => {
          document.querySelector("main").innerHTML = \`<fieldset>
            <div class="ProseMirror" contenteditable="true"></div><div id="files"></div>
            <input type="file" id="chat-input-file-upload-onpage" data-testid="file-upload" multiple hidden>
            <button aria-label="Send message">Send</button></fieldset>\`;
          let editor = document.querySelector(".ProseMirror");
          // A saved draft appears shortly after the editor.
          if (mode === "claude-draft") setTimeout(() => { editor.textContent = "existing"; }, 300);
          const listen = () => { editor.onpaste = e => {
            e.preventDefault();
            // Numbered lines become list items without their markers in innerText.
            editor.replaceChildren(...e.clipboardData.getData("text/plain").split("\\n").map(line => {
              const item = document.createElement(/^\\d+\\. /.test(line) ? "li" : "p");
              item.textContent = line.replace(/^\\d+\\. /, "");
              return item;
            }));
          }; };
          listen();
          document.querySelector("input").onchange = async e => {
            const file = e.target.files[0];
            window.attached = JSON.parse(await file.text());
            editor.replaceWith(editor = editor.cloneNode());
            listen();
            if (mode === "claude") setTimeout(() => {
              document.querySelector("#files").innerHTML = '<div data-testid="file-thumbnail">' + file.name + "</div>";
            }, 200);
          };
          document.querySelector("button").onclick = () => { window.sent = true; };
        }, 200);
        </script>`,
      });
    }
    return route.abort();
  });
  // On a signed-in landing page the reader can render after document_idle.
  await reader.goto("https://bazqux.com/");
  await reader.waitForTimeout(350);
  await reader.evaluate(() => {
    document.body.innerHTML =
      '<div class="top" id="topId"><div class="topToolbar"><div class="flexSpacer"></div><button>Settings</button></div></div><div class="articles"></div>';
  });
  const star = reader.locator("#topId .topToolbar #quxbrief button svg");
  await star.first().waitFor({ timeout: 2000 });
  assert.equal(await star.count(), 2);
  await reader.goto("https://bazqux.com/i/");
  const run = reader.locator("#quxbrief button").first();
  const status = reader.locator("#quxbrief [role=status]");
  async function checkLayout() {
    for (const width of [320, 540, 565, 900, 1440]) {
      await reader.setViewportSize({ width, height: 700 });
      const position = width <= 540 ? ".msgsHeader" : ".topToolbar";
      const box = reader.locator(position + " > #quxbrief");
      await box.waitFor();
      const fits = await box.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const parent = element.parentElement.getBoundingClientRect();
        return (
          rect.left >= parent.left &&
          rect.right <= parent.right &&
          rect.top >= parent.top &&
          rect.bottom <= parent.bottom &&
          element.scrollWidth <= element.clientWidth + 1 &&
          [...element.parentElement.children].every((sibling) => {
            if (sibling === element) return true;
            const other = sibling.getBoundingClientRect();
            return (
              other.right <= rect.left ||
              other.left >= rect.right ||
              other.bottom <= rect.top ||
              other.top >= rect.bottom
            );
          })
        );
      });
      assert.ok(fits, "control overlaps at " + width);
    }
  }
  await reader.locator("#quxbrief button svg").first().waitFor();
  await checkLayout();
  if (process.env.SHOT)
    for (const width of [500, 900]) {
      await reader.setViewportSize({ width, height: 200 });
      await reader.screenshot({ path: process.env.SHOT + "-" + width + ".png" });
    }
  for (mode of ["normal", "modern", "file", "draft", "empty", "error"]) {
    const start = performance.now();
    await run.click();
    await reader.getByRole("button", { name: "Dismiss" }).waitFor({ timeout: 45000 });
    const message = await status.innerText();
    if (mode === "normal") await checkLayout();
    const chat = ctx.pages().find((p) => p.url().startsWith("https://chatgpt.com/"));
    console.log(mode, message, Math.round(performance.now() - start), "ms");
    if (mode === "error" || mode === "empty") {
      assert.equal(chat, undefined);
      assert.match(message, mode === "empty" ? /No unread/ : /Sign in/);
    } else {
      assert.ok(chat);
      const data = await chat.evaluate(() => ({
        wrongButton: window.wrongButton,
        text: window.sent,
        file: window.attached,
        draft: document.querySelector("[contenteditable]").innerText,
      }));
      assert.equal(data.wrongButton, undefined);
      if (mode === "draft") {
        assert.equal(data.text, undefined);
        assert.equal(data.draft, "existing");
        assert.match(message, /already/);
      } else {
        assert.match(message, /Submitted/);
        assert.match(data.text, /Key software releases/);
        assert.doesNotMatch(data.text, /PRIVATE BODY/);
        if (mode !== "file") {
          assert.equal(pages, mode === "normal" ? 2 : 4);
          assert.deepEqual(JSON.parse(data.text.split("Headlines:").pop()), [
            "Release & news",
            "Second item",
          ]);
        } else assert.equal(data.file.length, 1000);
      }
      await reader.getByText("Open ChatGPT").click();
      await chat.waitForFunction(() => document.visibilityState === "visible");
      await chat.close();
    }
    await reader.getByRole("button", { name: "Dismiss" }).click();
  }
  for (mode of ["claude", "claude-draft", "claude-login", "claude-nochip"]) {
    const start = performance.now();
    await reader.locator('#quxbrief button[data-site="Claude"]').click();
    await reader.getByRole("button", { name: "Dismiss" }).waitFor({ timeout: 45000 });
    const message = await status.innerText();
    if (mode === "claude") await checkLayout();
    console.log(mode, message, Math.round(performance.now() - start), "ms");
    const chat = ctx.pages().find((p) => p.url().startsWith("https://claude.ai/"));
    const data = await chat.evaluate(() => ({
      sent: window.sent,
      file: window.attached,
      draft: document.querySelector(".ProseMirror")?.innerText,
    }));
    assert.equal(data.sent, undefined);
    if (mode === "claude-draft") {
      assert.match(message, /already a Claude draft/);
      assert.equal(data.draft, "existing");
      assert.equal(data.file, undefined);
    } else if (mode === "claude-login") assert.match(message, /Sign in to Claude/);
    else {
      assert.match(
        message,
        mode === "claude" ? /^Press Send in Claude/ : /Could not confirm quxbrief/,
      );
      assert.deepEqual(data.file, ["Release & news", "Second item"]);
      assert.match(data.draft, /attached quxbrief\.json/);
      assert.doesNotMatch(data.draft, /Second item/);
    }
    await reader.getByText("Open Claude").click();
    await chat.waitForFunction(() => document.visibilityState === "visible");
    await chat.close();
    await reader.getByRole("button", { name: "Dismiss" }).click();
  }
  assert.deepEqual(errors, []);
} finally {
  await ctx.close();
}
