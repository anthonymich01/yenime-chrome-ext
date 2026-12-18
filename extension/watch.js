(() => {
  const playerOrigin = "https://player.yenime.net";
  let pending = null;

  function finishTransition() {
    clearTimeout(pending?.timeout);
    pending = null;
  }

  async function toggleFullscreen(frame) {
    const root = document.documentElement;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    // The outer document survives Yenime's client-side episode changes.
    root.classList.add("yenime-auto-screen");
    try {
      await root.requestFullscreen({ navigationUI: "hide" });
    } catch {
      root.classList.remove("yenime-auto-screen");
      frame.contentWindow?.postMessage("yenime:native", playerOrigin);
    }
  }

  document.addEventListener("fullscreenchange", () => {
    const root = document.documentElement;
    if (document.fullscreenElement !== root) {
      root.classList.remove("yenime-auto-screen");
    }
  });

  window.addEventListener("message", (event) => {
    if (event.origin !== playerOrigin || !location.pathname.startsWith("/watch/")) return;
    const frame = document.querySelector("iframe.watch-iframe");
    if (!frame || frame.contentWindow !== event.source) return;

    switch (event.data) {
      case "yenime:hello":
        event.source.postMessage("yenime:connected", playerOrigin);
        break;
      case "yenime:ready":
        event.source.postMessage("yenime:connected", playerOrigin);
        if (pending && pending.path !== location.pathname) {
          finishTransition();
          event.source.postMessage("yenime:play", playerOrigin);
        }
        break;
      case "yenime:fullscreen":
        toggleFullscreen(frame);
        break;
      case "yenime:ended": {
        if (pending) return;
        const next = document.querySelector('button[title="Next Episode"]');
        if (!next || next.matches(':disabled, [aria-disabled="true"]')) return;
        pending = {
          path: location.pathname,
          timeout: setTimeout(finishTransition, 30000)
        };
        next.click();
      }
    }
  });
})();
