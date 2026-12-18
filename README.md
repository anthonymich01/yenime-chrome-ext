# Yenime Auto Next

A Chrome extension that starts the next episode on [Yenime](https://yenime.net/) and keeps the player in fullscreen between episodes.

## Install in Chrome

1. [Download the source ZIP](https://github.com/anthonymich01/yenime-chrome-ext/archive/refs/heads/main.zip) and extract it, or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Select **Load unpacked** and choose the **extension** folder containing `manifest.json`.
4. Refresh any open Yenime watch tabs.

Use the player's fullscreen button, double-click the video, or press **F**. Press **Esc** to leave fullscreen. If Chrome blocks autoplay, press Play on the new episode.

## When playback stalls

During the final 60 seconds, the extension moves to the next episode if playback runs out of buffered data and stays at the same position for three seconds. Pausing, seeking, or resuming playback cancels the countdown. A stall earlier in the episode will not trigger a skip.

This rule uses time remaining, so it can skip a scene during the final minute. The extension stops when Yenime disables its Next Episode button.

## Development

The Manifest V3 extension runs on `yenime.net` and `player.yenime.net`. It uses the site's Next Episode button and keeps the outer watch page in fullscreen while Yenime replaces the player. No build or package installation is required.

Run the simulated player and watch page tests with Node.js 22 or newer.

```sh
node --test extension.test.cjs
```

After editing, reload the extension in Chrome and refresh the watch page.
