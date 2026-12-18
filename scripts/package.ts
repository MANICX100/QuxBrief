import { mkdir, copyFile, rm } from "node:fs/promises";
import { resolve } from "node:path";

const manifest = await Bun.file("extension/manifest.json").json();
const files = ["manifest.json", "headlines.js", "reader.js", "reader.css", "background.js"];
for (const browser of ["chromium", "firefox"]) {
  const cwd = resolve("dist", browser);
  await mkdir(cwd, { recursive: true });
  const config =
    browser === "chromium"
      ? manifest
      : {
          ...manifest,
          background: { scripts: ["background.js"] },
          browser_specific_settings: {
            gecko: {
              id: "quxbrief@manicx100.github.io",
              data_collection_permissions: { required: ["websiteContent"] },
            },
          },
        };
  await Bun.write(resolve(cwd, "manifest.json"), JSON.stringify(config, null, 2) + "\n");
  for (const file of files.slice(1)) await copyFile("extension/" + file, resolve(cwd, file));
  const archive = resolve("dist", "QuxBrief-" + browser + ".zip");
  await rm(archive, { force: true });
  const result = Bun.spawnSync(
    ["7z", "a", "-tzip", "-mx=9", "-mtc=off", "-mtm=off", "-mta=off", archive, ...files],
    { cwd },
  );
  if (result.exitCode) throw new Error(result.stderr.toString());
  console.log(archive);
}
