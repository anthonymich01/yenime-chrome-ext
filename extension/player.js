(() => {
  if (window === window.top) return;
  const watchOrigin = "https://yenime.net";
  const send = (action) => window.parent.postMessage("yenime:" + action, watchOrigin);
  let connected = false;
  const finalSeconds = 60;
  const stallDelayMs = 3000;
  let stallTimer;

  function cancelStall() {
    clearTimeout(stallTimer);
    stallTimer = undefined;
  }

  function waitingNearEnd(video) {
    const remaining = video.duration - video.currentTime;
    return remaining > 0 && remaining <= finalSeconds && video.currentTime > 0 &&
      !video.paused && !video.seeking && !video.ended && video.readyState < 3;
  }

  // A network stall can occur while buffered video is still playing.
  // Start timing only when playback itself runs out of data.
  document.addEventListener("waiting", ({ target: video }) => {
    if (!video.matches("video#vp") || !waitingNearEnd(video) || stallTimer !== undefined) return;
    const position = video.currentTime;
    stallTimer = setTimeout(() => {
      stallTimer = undefined;
      if (video === document.querySelector("video#vp") && waitingNearEnd(video) &&
          video.currentTime === position) send("ended");
    }, stallDelayMs);
  }, true);

  for (const type of ["playing", "pause", "seeking", "emptied", "loadstart"]) {
    document.addEventListener(type, ({ target }) => {
      if (target.matches("video#vp")) cancelStall();
    }, true);
  }

  window.addEventListener("message", (event) => {
    if (event.origin !== watchOrigin || event.source !== window.parent) return;
    if (event.data === "yenime:connected") connected = true;
    if (event.data === "yenime:native") {
      connected = false;
      document.querySelector("#fsBtn")?.click();
    }
    if (event.data === "yenime:play") {
      const video = document.querySelector("video#vp");
      // Let Yenime show its ordinary play control if Chrome blocks autoplay.
      video?.play().catch(() => {});
    }
  });

  // Enable fullscreen controls even while the stream is buffering.
  document.addEventListener("DOMContentLoaded", () => send("hello"), { once: true });
  document.addEventListener("loadedmetadata", (event) => {
    if (event.target.matches("video#vp")) send("ready");
  }, true);
  document.addEventListener("ended", (event) => {
    if (event.target.matches("video#vp") && event.target.ended) {
      cancelStall();
      send("ended");
    }
  }, true);

  function toggle(event) {
    if (!connected || document.fullscreenElement) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    send("fullscreen");
  }

  window.addEventListener("click", (event) => {
    if (event.target.closest("#fsBtn")) toggle(event);
  }, true);
  window.addEventListener("dblclick", (event) => {
    if (event.target.closest("#vw") && !event.target.closest("button, input")) toggle(event);
  }, true);
  window.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() !== "f" || event.altKey || event.ctrlKey || event.metaKey ||
        event.repeat || event.target.isContentEditable || event.target.matches("input, textarea")) return;
    toggle(event);
  }, true);
})();
