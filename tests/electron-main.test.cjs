const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("the local simulator denies popups and renderer navigation", () => {
  const events = new Map();
  let popupHandler;
  let loadedFile;
  const openedUrls = [];
  class FakeWindow {
    webContents = {
      setWindowOpenHandler(handler) { popupHandler = handler; },
      on(event, handler) { events.set(event, handler); }
    };
    loadFile(file) { loadedFile = file; }
  }

  const source = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");
  vm.runInNewContext(source, {
    require(name) {
      if (name !== "electron") return require(name);
      return {
        app: { whenReady: () => ({ then: (callback) => callback() }), on() {} },
        BrowserWindow: FakeWindow,
        Menu: { setApplicationMenu() {} },
        shell: { openExternal(url) { openedUrls.push(url); } }
      };
    },
    __dirname: path.join(__dirname, "..", "electron"),
    process: { env: {}, platform: "win32" }
  });

  assert.equal(loadedFile, path.resolve(__dirname, "..", "dist", "index.html"));
  assert.equal(popupHandler({ url: "https://example.invalid/" }).action, "deny");
  assert.deepEqual(openedUrls, []);
  let blocked = false;
  events.get("will-navigate")({ preventDefault() { blocked = true; } });
  assert.equal(blocked, true);
});
