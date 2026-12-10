const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function browser(script, storage = new Map(), guides = []) {
  function element() {
    return {
      children: [],
      value: "",
      dataset: {},
      style: {},
      classList: { toggle() {} },
      events: new Map(),
      setAttribute() {},
      removeAttribute() {},
      focus() {},
      replaceChildren(...children) {
        this.children = children;
        this.value = children[0]?.value ?? "";
      },
      querySelector() { return this.children[0]; },
      querySelectorAll() { return this.children; },
      addEventListener(event, listener) { this.events.set(event, listener); },
      dispatch(event) { this.events.get(event)({ preventDefault() {} }); },
    };
  }

  const elements = new Map();
  function get(id) {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  }

  const window = element();
  window.location = { href: "" };
  window.matchMedia = () => ({ matches: false, addEventListener() {} });
  const document = {
    documentElement: get("html"),
    getElementById: get,
    querySelector: get,
    querySelectorAll: (selector) => {
      if (selector === ".guide-list [data-search]") return guides;
      if (selector === ".progress-track span") return Array.from({ length: 4 }, element);
      return [];
    },
    createElement: element,
  };
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  const code = fs.readFileSync(path.join(__dirname, "..", "dist", script), "utf8");
  vm.runInNewContext(code, { document, window, localStorage });
  return { get, window };
}

const key = "hello-family.practice.v1";
const progress = ({ get }) => get("practice-progress").textContent;

test("guest can finish, go back, and restart without writing to storage", () => {
  const storage = new Map();
  const app = browser("practice.js", storage);
  const next = app.get("practice-next");
  for (let i = 0; i < 4; i++) next.dispatch("click");
  assert.equal(progress(app), "4 of 4 steps complete");
  app.get("practice-back").dispatch("click");
  assert.equal(progress(app), "Step 4 of 4");
  next.dispatch("click");
  next.dispatch("click");
  assert.equal(progress(app), "Step 1 of 4");
  assert.equal(storage.size, 0);
  assert.equal(app.window.location.href, "");
});

test("a demo profile keeps the guest checkpoint through reload, sign-out, and return", () => {
  const storage = new Map();
  const app = browser("practice.js", storage);
  app.get("practice-next").dispatch("click");
  app.get("profile-create").dispatch("submit");

  const reloaded = browser("practice.js", storage);
  assert.equal(reloaded.get("open-profile").textContent, "Demo A");
  assert.equal(progress(reloaded), "Step 2 of 4");
  reloaded.get("profile-sign-out").dispatch("click");
  assert.equal(progress(reloaded), "Step 1 of 4");

  const signedOut = browser("practice.js", storage);
  assert.equal(signedOut.get("open-profile").textContent, "Demo sign-in");
  signedOut.get("profile-list").children[0].dispatch("click");
  assert.equal(progress(signedOut), "Step 2 of 4");
});

test("malformed or out-of-range state falls back to guest mode", () => {
  const invalidProfile = JSON.stringify({ active: "Demo A", profiles: { "Demo A": 99 } });
  for (const invalid of ["{", invalidProfile]) {
    const app = browser("practice.js", new Map([[key, invalid]]));
    assert.equal(progress(app), "Step 1 of 4");
    assert.equal(app.get("open-profile").textContent, "Demo sign-in");
  }
});

test("blocked storage leaves a usable in-page demo with a useful status", () => {
  const unavailable = {
    get() { throw new Error("Storage blocked"); },
    set() { throw new Error("Storage blocked"); },
  };
  const app = browser("practice.js", unavailable);
  app.get("profile-create").dispatch("submit");
  app.get("practice-next").dispatch("click");
  assert.equal(progress(app), "Step 2 of 4");
  assert.match(app.get("practice-save").textContent, /can’t save progress/);
});

test("real FaceTime form validates and formats numbers and email addresses", () => {
  const { get, window } = browser("site.js");
  const submit = (input) => {
    get("#recipient").value = input;
    get("#call-form").dispatch("submit");
  };
  submit("not a contact");
  assert.equal(window.location.href, "");
  assert.equal(get("#call-error").hidden, false);
  submit("+1 (415) 555-0100");
  assert.equal(window.location.href, "facetime:+14155550100");
  assert.equal(get("#call-error").hidden, true);
  submit("4155550100");
  assert.equal(window.location.href, "facetime:4155550100");
  submit("＋１ (４１５) ５５５‑０１００\u200B");
  assert.equal(window.location.href, "facetime:+14155550100");
  window.location.href = "";
  submit("415555010O");
  assert.equal(window.location.href, "");
  submit("example@example.com");
  assert.equal(window.location.href, "facetime:example@example.com");
});

test("guide search matches familiar terms and recovers from an empty result", () => {
  const details = [
    { textContent: "Send a photo to family", dataset: { search: "pictures share" } },
    { textContent: "Connect to Wi-Fi", dataset: { search: "wifi wireless internet" } },
  ];
  const { get, window } = browser("guide-search.js", new Map(), details);
  const query = get("guide-query");
  const search = (value) => {
    query.value = value;
    get("guide-search").dispatch("submit");
  };

  search("Wi‑Fi");
  assert.deepEqual(details.map((guide) => guide.hidden), [true, false]);
  assert.equal(get("guide-results").textContent, "1 guide found.");
  assert.equal(window.location.hash, "guides");

  search("How do I SHARE PICTURES?");
  assert.deepEqual(details.map((guide) => guide.hidden), [false, true]);
  search("weather");
  assert.deepEqual(details.map((guide) => guide.hidden), [true, true]);
  assert.match(get("guide-results").textContent, /No guides found/);

  get("clear-guide-search").dispatch("click");
  assert.equal(query.value, "");
  assert.deepEqual(details.map((guide) => guide.hidden), [false, false]);
  assert.equal(get("clear-guide-search").hidden, true);
});

test("a homepage topic opens its guide even when search hid it", () => {
  let focused = false;
  let scrolled = false;
  const photos = {
    id: "guide-photos",
    textContent: "Share photos",
    dataset: { search: "pictures" },
    querySelector: () => ({ focus() { focused = true; } }),
    getBoundingClientRect: () => ({ top: 320 }),
  };
  const { get, window } = browser("guide-search.js", new Map(), [photos]);
  get("guides-title").scrollIntoView = () => { scrolled = true; };
  get(".guide-list").getBoundingClientRect = () => ({ top: 80 });
  get(".guide-list").clientTop = 1;
  get("guide-query").value = "scams";
  get("guide-search").dispatch("submit");
  assert.equal(photos.hidden, true);

  window.location.hash = "#guide-photos";
  window.dispatch("hashchange");
  assert.equal(photos.hidden, false);
  assert.equal(photos.open, true);
  assert.equal(get("guide-query").value, "");
  assert.equal(focused && scrolled, true);
  assert.equal(get(".guide-list").scrollTop, 239);
});

test("display settings restore the theme and cap and reset text size", () => {
  const key = "phone-at-your-pace.display.v1";
  const storage = new Map([[key, JSON.stringify({ theme: "dark", size: 175 })]]);
  const { get } = browser("display-settings.js", storage);
  assert.equal(get("html").dataset.theme, "dark");
  assert.equal(get("html").style.fontSize, "calc(var(--base-font-size) * 1.75)");

  get("text-larger").dispatch("click");
  get("text-larger").dispatch("click");
  assert.equal(get("text-size-status").textContent, "200% of the usual size");
  assert.equal(browser("display-settings.js", storage).get("html").style.fontSize, "calc(var(--base-font-size) * 2)");

  get("text-smaller").dispatch("click");
  assert.equal(get("text-size-status").textContent, "175% of the usual size");
  get("text-reset").dispatch("click");
  assert.deepEqual(JSON.parse(storage.get(key)), { theme: "dark", size: 100 });
});

test("practice video controls update and reset without opening FaceTime", () => {
  const { get, window } = browser("practice.js");
  const next = get("practice-next");
  for (let step = 0; step < 3; step++) next.dispatch("click");
  assert.equal(get("practice-video").hidden, false);
  get("practice-mic").dispatch("click");
  get("practice-camera").dispatch("click");
  assert.match(get("practice-device-state").textContent, /microphone muted.*camera off/i);
  next.dispatch("click");
  assert.equal(get("practice-video").hidden, true);
  get("practice-back").dispatch("click");
  assert.match(get("practice-device-state").textContent, /microphone on.*camera on/i);
  assert.equal(window.location.href, "");
});
