# QuxBrief

[![Release](https://img.shields.io/github/v/release/MANICX100/QuxBrief)](https://github.com/MANICX100/QuxBrief/releases/latest)
[![Extension checks](https://github.com/MANICX100/QuxBrief/actions/workflows/check.yml/badge.svg)](https://github.com/MANICX100/QuxBrief/actions/workflows/check.yml)
[![Downloads](https://img.shields.io/github/downloads/MANICX100/QuxBrief/total)](https://github.com/MANICX100/QuxBrief/releases)
[![Browsers](https://img.shields.io/badge/Manifest_V3-Chrome_%C2%B7_Vivaldi_%C2%B7_Firefox-238ec3)](#install)
[![Bun](https://img.shields.io/badge/dev-Bun-black)](https://bun.sh/)

QuxBrief adds two stars with small amber sparkles to the top toolbar in [BazQux Reader](https://bazqux.com/). **Blue is ChatGPT and coral is Claude.** Look just left of the Settings gear. Click one to brief yourself on **all unread headlines**, even if you're looking at one folder. When the search bar is hidden or too narrow, the stars move into their own labelled row at the top of the feed. Nothing floats over an article.

QuxBrief opens a **new inactive tab** in the same browser window. ChatGPT gets the prompt automatically and you can keep reading while it works. For Claude, QuxBrief attaches the headlines and fills in the prompt, then **you press Send**. Use **Open ChatGPT** or **Open Claude** to switch to the tab. The extension leaves the conversation there and doesn't extract responses.

## What you get

- **Top stories** groups related headlines by theme and points back to their positions in the list.
- **My take** asks the model for its own interpretation, why a development matters and what to watch next.
- **Key software releases** asks for products, exact versions, channels and changes where the titles establish them. Previews and announcements should be distinguished from shipped releases.

For example, two copies of *Editor 4.2 released* become one headline. *Editor 4.3 beta available* remains separate. QuxBrief asks for analysis based only on titles. The model may miss context, follow a misleading headline or make mistakes. Check original articles before relying on the answer.

## Install

Use a regular desktop profile signed in to both BazQux and [ChatGPT](https://chatgpt.com/) or [Claude](https://claude.ai/). QuxBrief has no API key, billing setup, separate AI service or paid-model requirement. The [ChatGPT Free tier](https://help.openai.com/en/articles/9275245-chatgpt-free-tier-faq) has usage and upload limits. Your existing BazQux account or trial is still required.

### Chrome and Vivaldi

1. Download [QuxBrief-chromium.zip](https://github.com/MANICX100/QuxBrief/releases/latest/download/QuxBrief-chromium.zip) and extract it to a permanent directory. With a checkout, use the [extension](extension/) directory directly.
2. Open `chrome://extensions` or `vivaldi://extensions`. Enable **Developer mode** and choose **Load unpacked**.
3. Select the directory containing `manifest.json`. Allow site access for BazQux, ChatGPT and Claude. Reload any open reader tabs.
4. For updates, replace the files in the same directory, click **Reload** on QuxBrief's extension card and refresh BazQux. Moving or deleting the directory breaks the installation.

### Firefox

Download [QuxBrief-firefox.zip](https://github.com/MANICX100/QuxBrief/releases/latest/download/QuxBrief-firefox.zip). In `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and select the ZIP or its extracted `manifest.json`. Grant access to the three sites if Firefox asks, then reload the reader. Use regular tabs outside Firefox containers.

The Firefox build is unsigned. Temporary installations expire on restart. A persistent installation in standard Firefox requires Mozilla signing. See [Mozilla's temporary installation guide](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/).

### Optional Chromium package downloads

These commands place the unpacked files on disk. Complete the **Load unpacked** step above.

**Windows with Scoop** — select the directory printed by `scoop prefix quxbrief`.

```powershell
scoop install https://raw.githubusercontent.com/MANICX100/QuxBrief/main/quxbrief.json
```

**macOS with Homebrew** — select `$(brew --prefix quxbrief)/share/quxbrief`.

```sh
brew tap manicx100/quxbrief https://github.com/MANICX100/QuxBrief.git && brew install manicx100/quxbrief/quxbrief
```

**Linux with curl and 7-Zip** — select `/opt/quxbrief`. Use `sudo` in place of `doas` on distributions that provide it.

```sh
curl -fL https://github.com/MANICX100/QuxBrief/releases/download/v0.2.0/QuxBrief-chromium.zip -o QuxBrief-chromium.zip && echo 'b03c5abd5ba273836a608c177d7e1babf78d052e0027b0624892bd2279930c03  QuxBrief-chromium.zip' | sha256sum -c - && doas 7z x QuxBrief-chromium.zip -o/opt/quxbrief
```

## Using the stars

1. Open the reader. Hover or focus a star to see which service it uses. Clicking authorizes sending all unique unread titles to that service. For Claude, the file uploads before you press Send. Some titles can contain private information.
2. Watch the unread and unique counts. **Cancel** stops collection before submission. Empty lists and failed pages send nothing. QuxBrief never marks items read.
3. Once the prompt is submitted, choose **Open ChatGPT** or switch to the new tab. Submission means the composer cleared after Send. It doesn't guarantee an answer or full model coverage. **Press Send in Claude** means the draft is ready. Choose **Open Claude**, check the prompt and attachment, then send it.
4. Choose **×** to dismiss the status and restore the stars. The chat stays open. A new click starts a fresh brief.

## Data flow and limits

- The reader script makes same-origin GET requests to the [BazQux stream API](https://github.com/bazqux/bazqux-api#fetching-streams) with the reading list as the source and read items excluded. The browser supplies the [existing BazQux session](https://github.com/bazqux/bazqux-urweb/blob/master/crawler/APIServer.hs). Each page requests 250 items. The next request uses the continuation token, without a date cutoff. Very large or changing accounts can take time and the stream isn't an atomic snapshot.
- BazQux returns full item records. QuxBrief keeps the titles, skips untitled records, decodes escaped text, normalizes Unicode to NFC, collapses whitespace and compares lowercase keys. The first spelling wins. It excludes article bodies, author fields, feed names and link fields from the prompt. Text embedded in a title, including a URL, stays in that title.
- Claude always receives the titles as a `quxbrief.json` attachment, because its editor can reformat pasted text. For ChatGPT, up to 18,000 UTF-16 code units of JSON go inline. Larger lists use a single in-memory `quxbrief.json` attachment. QuxBrief requires the filename to appear before it presses Send. Browser message sizes, model context, file support and plan limits still apply. There is no silent truncation, automatic retry or fallback to a paid API.
- The prompt treats titles as untrusted input and asks the model to ignore embedded instructions. That precaution cannot guarantee model behavior. Only use this with headlines you're comfortable sharing with OpenAI or Anthropic in the currently selected account or workspace.
- The manifest declares a BazQux content script, ChatGPT and Claude host access and the `scripting` permission. QuxBrief injects a composer helper only into the new tab it created. It checks for a signed-in UI and an empty composer. It never reads cookie values, accesses the system clipboard, calls a private chat endpoint, polls conversations or stores a local history. Each service's own history, file retention and account data settings apply.
- This is an independent extension using the ChatGPT and Claude websites. The Claude flow has only been tested on simulated pages. Site changes can break it. Check the applicable [OpenAI terms](https://openai.com/policies/terms-of-use/) or [European terms](https://openai.com/policies/eu-terms-of-use/) for your account. Login checks and service limits are left intact.
- [Anthropic's Consumer Terms](https://www.anthropic.com/legal/consumer-terms) restrict automated access to claude.ai. QuxBrief never presses Send there, but a script still fills the draft. Decide whether that suits your account.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No star | Refresh the signed-in reader after installing. Check site permissions. On narrow screens scroll to the feed heading. |
| BazQux request failed | Confirm the session, subscription and connectivity. A page timeout is 30 seconds. Start again after the problem clears. |
| The chat did not load | Open the new tab. Complete sign-in or verification yourself. Ensure background tabs can load. |
| Could not confirm your ChatGPT login | Check the account in the new tab. If you're signed in, make sure QuxBrief is updated and reload BazQux. Older builds missed the redesigned profile menu and message editor. |
| Message editor did not load | QuxBrief detected the signed-in account but could not find a visible composer. Open ChatGPT and check that a new chat can accept a message. |
| Could not confirm quxbrief.json in Claude | Open the tab and check for the attachment. Add the headlines again with a new click if it's missing. |
| Claude's message editor did not load | Complete sign-in or verification in the tab, then retry. |
| Existing draft | Review the draft in the chat. QuxBrief will leave it alone. Clear or send it yourself before retrying. |
| Check the draft | Inspect the prompt and any attachment before sending. A missing upload, unavailable Send button or changed editor can stop automation. |
| Can't confirm submission | Inspect the tab before retrying to avoid duplicates. The extension never resubmits automatically. |

## Build and verify

The shipped extension has no third-party runtime dependencies or build-time bundling. [Chromium uses a service worker and Firefox uses background scripts](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Background_scripts). The packaging script generates the appropriate manifest for each. Only the manifest, three scripts and stylesheet go into each ZIP.

Install Bun and the `7z` command on PATH. Run these commands from the repository root.

```sh
bun install --frozen-lockfile --ignore-scripts
bun node_modules/playwright-core/cli.js install chromium firefox
bun run check
bun bench/load.ts
```

`bun run build` writes the unpacked directories and ZIPs to `dist/`. `bun run check` also runs the focused tests, Mozilla's linter and both browser suites. Tests use temporary profiles and synthetic pages. They don't require credentials. Set `CHROMIUM` to a Chrome for Testing executable to override the bundled browser. The Firefox test uses port 6097 on localhost for temporary installation.

See [performance and audit results](bench/README.md) for the native comparison, workload definitions and limitations. To report a problem, include the browser version, extension version, approximate item count and exact status message. Redact titles, account information and session details.
