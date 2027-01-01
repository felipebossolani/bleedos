// Drives a headless Chrome over its debugging protocol, without dependencies.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const hasBrowser = () => existsSync(CHROME);

export class Browser {
  static async launch(options = []) {
    const browser = new Browser();
    browser.profile = mkdtempSync(join(tmpdir(), "bleedos-chrome-"));
    browser.process = spawn(CHROME, [
      "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${browser.profile}`,
      "--no-first-run", "--no-default-browser-check", "--mute-audio", "--hide-scrollbars",
      "--autoplay-policy=user-gesture-required", ...options, "about:blank",
    ], { stdio: "ignore" });
    const portFile = join(browser.profile, "DevToolsActivePort");
    for (let i = 0; !existsSync(portFile) || !readFileSync(portFile, "utf8").includes("\n"); i++) {
      // A cold machine may need far more than ten seconds. Left alive, Chrome would keep Node waiting forever.
      if (i > 1200) {
        browser.process.kill("SIGKILL");
        throw new Error("Chrome did not start");
      }
      await sleep(50);
    }
    const [port, path] = readFileSync(portFile, "utf8").split("\n");
    browser.socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
    await new Promise((resolve, reject) => {
      browser.socket.onopen = resolve;
      browser.socket.onerror = reject;
    });
    browser.nextId = 1;
    browser.calls = new Map();
    browser.pages = new Map();
    browser.socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      const call = browser.calls.get(message.id);
      if (call) {
        browser.calls.delete(message.id);
        if (message.error) call.reject(new Error(message.error.message));
        else call.resolve(message.result);
      } else {
        browser.pages.get(message.sessionId)?.event(message);
      }
    };
    return browser;
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.calls.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  /** `size` is [width, height]; phones also get touch and three pixels per point. */
  async open(url, { size = [1280, 720], phone = false, language = "en-US", calm = false } = {}) {
    const { browserContextId } = await this.send("Target.createBrowserContext");
    const { targetId } = await this.send("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await this.send("Target.attachToTarget", { targetId, flatten: true });
    const page = new Page(this, sessionId, targetId);
    this.pages.set(sessionId, page);
    await page.send("Page.enable");
    await page.send("Runtime.enable");
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: size[0], height: size[1], deviceScaleFactor: phone ? 3 : 1, mobile: phone,
    });
    if (phone) await page.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await page.send("Emulation.setLocaleOverride", { locale: language });
    await page.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `Object.defineProperty(navigator, "languages", { get: () => [${JSON.stringify(language)}] });`,
    });
    if (calm) {
      await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    }
    await page.go(url);
    return page;
  }

  async close() {
    const ended = new Promise((resolve) => this.process.once("exit", resolve));
    await this.send("Browser.close").catch(() => {});
    await ended;
    rmSync(this.profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

class Page {
  constructor(browser, sessionId, targetId) {
    Object.assign(this, { browser, sessionId, targetId, problems: [], waiters: [] });
  }

  send(method, params) {
    return this.browser.send(method, params, this.sessionId);
  }

  event({ method, params }) {
    if (method === "Runtime.exceptionThrown") {
      this.problems.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    }
    if (method === "Runtime.consoleAPICalled" && params.type === "error") {
      this.problems.push(params.args.map((a) => a.value ?? a.description).join(" "));
    }
    this.waiters = this.waiters.filter((w) => w.method !== method || (w.resolve(params), false));
  }

  async go(url) {
    const loaded = new Promise((resolve) => this.waiters.push({ method: "Page.loadEventFired", resolve }));
    await this.send("Page.navigate", { url });
    await loaded;
  }

  async run(code) {
    const { result, exceptionDetails } = await this.send("Runtime.evaluate", {
      expression: code, awaitPromise: true, returnByValue: true, userGesture: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  async until(code, limit = 20000) {
    for (let waited = 0; waited < limit; waited += 50) {
      if (await this.run(code)) return;
      await sleep(50);
    }
    throw new Error(`never true: ${code}`);
  }

  /** A real click in the middle of an element, so it counts as a user action. */
  async click(selector) {
    const at = await this.run(`(() => {
      const e = document.querySelector(${JSON.stringify(selector)});
      if (!e) return null;
      e.scrollIntoView({ block: "nearest" });
      const r = e.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    })()`);
    if (!at) throw new Error(`no element: ${selector}`);
    for (const type of ["mousePressed", "mouseReleased"]) {
      await this.send("Input.dispatchMouseEvent", { type, x: at[0], y: at[1], button: "left", clickCount: 1 });
    }
  }

  async press(key, extra = {}) {
    const text = key.length === 1 ? key : key === "Enter" ? "\r" : undefined;
    await this.send("Input.dispatchKeyEvent", { type: "keyDown", key, text, ...extra });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", key, ...extra });
  }

  async type(text) {
    for (const c of text) {
      await this.press(c === "\n" ? "Enter" : c);
      await sleep(15);
    }
  }

  async shot(path, clip) {
    const { data } = await this.send("Page.captureScreenshot", {
      format: path.endsWith(".jpg") ? "jpeg" : "png", ...(path.endsWith(".jpg") && { quality: 86 }), ...(clip && { clip: { ...clip, scale: 1 } }),
    });
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, Buffer.from(data, "base64"));
  }

  close() {
    this.browser.pages.delete(this.sessionId);
    return this.browser.send("Target.closeTarget", { targetId: this.targetId });
  }
}
