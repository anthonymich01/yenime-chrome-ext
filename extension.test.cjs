const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { test } = require("node:test");
const path = require("node:path");

function surface() {
  const handlers = {};
  return {
    addEventListener(type, handler) { handlers[type] = handler; },
    emit(type, event = {}) { handlers[type]?.(event); }
  };
}

function setup() {
  const watch = surface();
  const document = surface();
  const location = { pathname: "/watch/8675/2" };
  const frame = {};
  const root = document.documentElement = {
    classList: { add() {}, remove() {} },
    async requestFullscreen() { document.fullscreenElement = root; }
  };
  document.exitFullscreen = async () => { document.fullscreenElement = null; };
  const next = {
    clicks: 0,
    matches() { return this.disabled; },
    click() { this.clicks++; }
  };
  document.querySelector = selector => selector.startsWith("iframe") ? frame : next;
  const load = (name, context) => runInNewContext(
    readFileSync(path.join(__dirname, "extension", name + ".js"), "utf8"), context
  );
  load("watch", { window: watch, document, location, setTimeout, clearTimeout });

  function mount() {
    const player = frame.contentWindow = surface();
    const doc = surface();
    const video = {
      matches: selector => selector === "video#vp",
      plays: 0,
      async play() { this.plays++; }
    };
    doc.querySelector = () => video;
    player.parent = {
      postMessage(data, origin) {
        assert.equal(origin, "https://yenime.net");
        watch.emit("message", { source: player, origin: "https://player.yenime.net", data });
      }
    };
    player.postMessage = (data, origin) => {
      assert.equal(origin, "https://player.yenime.net");
      player.emit("message", { source: player.parent, origin: "https://yenime.net", data });
    };
    load("player", { window: player, document: doc, setTimeout, clearTimeout });
    doc.emit("DOMContentLoaded");
    doc.emit("loadedmetadata", { target: video });
    return {
      video,
      emit(type) { doc.emit(type, { target: video }); },
      end() {
        video.ended = true;
        doc.emit("ended", { target: video });
      },
      fullscreen() {
        player.emit("click", {
          target: { closest: selector => selector === "#fsBtn" },
          preventDefault() {}, stopImmediatePropagation() {}
        });
      }
    };
  }
  return { mount, next, document, location, watch, frame };
}

for (const fullscreen of [false, true]) {
  test("advance once and preserve fullscreen = " + fullscreen, () => {
    const { mount, next, document, location } = setup();
    const first = mount();
    assert.equal(first.video.plays, 0);
    if (fullscreen) first.fullscreen();
    first.end();
    first.end();
    assert.equal(next.clicks, 1);
    location.pathname = "/watch/8675/3";
    const second = mount();
    assert.equal(second.video.plays, 1);
    assert.equal(!!document.fullscreenElement, fullscreen);
    first.end();
    assert.equal(next.clicks, 1);
    if (fullscreen) second.fullscreen();
    assert.ok(!document.fullscreenElement);
  });
}

test("ignore foreign messages and stop on the last episode", () => {
  const { mount, next, watch, frame } = setup();
  const last = mount();
  watch.emit("message", { source: frame.contentWindow, origin: "https://example.org", data: "yenime:ended" });
  assert.equal(next.clicks, 0);
  next.disabled = true;
  last.end();
  assert.equal(next.clicks, 0);
});

function buffering(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const session = setup();
  const player = session.mount();
  Object.assign(player.video, {
    duration: 1461.466, currentTime: 1416.800099, readyState: 2,
    paused: false, seeking: false, ended: false
  });
  return { ...session, player };
}

test("23:36.8 freeze advances once after three seconds and keeps fullscreen", t => {
  const { player, next, location, mount, document } = buffering(t);
  player.fullscreen();
  player.emit("waiting");
  t.mock.timers.tick(2999);
  player.emit("waiting");
  assert.equal(next.clicks, 0);
  t.mock.timers.tick(1);
  assert.equal(next.clicks, 1);
  location.pathname = "/watch/8675/3";
  assert.equal(mount().video.plays, 1);
  assert.equal(document.fullscreenElement, document.documentElement);
});

for (const event of ["playing", "pause", "seeking", "loadstart", "emptied"]) {
  test(event + " cancels the countdown", t => {
    const { player, next } = buffering(t);
    player.emit("waiting");
    t.mock.timers.tick(2900);
    player.emit(event);
    t.mock.timers.tick(3000);
    assert.equal(next.clicks, 0);
  });
}

test("earlier buffering, seeking, and continued progress never trigger a skip", t => {
  const { player, next } = buffering(t);
  for (const state of [{ currentTime: 1357 }, { currentTime: 1417, seeking: true },
    { seeking: false, paused: true }, { paused: false, readyState: 4 }]) {
    Object.assign(player.video, state);
    player.emit("waiting");
    t.mock.timers.tick(3000);
    assert.equal(next.clicks, 0);
  }
  player.video.readyState = 2;
  player.emit("waiting");
  player.video.currentTime++;
  t.mock.timers.tick(3000);
  assert.equal(next.clicks, 0);
});
