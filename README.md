# Bot Tile Hider for Google Meet

<img src="extension/icons/icon128.png" alt="" width="96" align="right">

A Chrome extension that hides AI notetaker and transcription bots (Fireflies, Otter, Read.ai, tl;dv, Fathom and many more) from your Google Meet video grid, so the screen is left for the actual people in the call.

You still know who's recording: a bot button with a count sits next to Meet's own buttons. Click it to see each bot by name, or to bring their tiles back.

> Only **your** view changes. Everyone else in the call still sees the bots, and the bots keep recording as usual.
>
> Not affiliated with, endorsed or sponsored by Google. Google Meet is a trademark of Google LLC.

## Features

- **Hides or dims bot tiles.** Hide removes them from the grid; dim fades them out (hover to see them).
- **Bot button in Meet's control bar** with a count badge and a popover listing each bot by name.
- **Show bot tiles** switch in the popover, or `Alt+Shift+B` from anywhere in the call.
- **Editable name patterns**: one regular expression per line, with about 25 known notetaker vendors built in, and a **Test a name** box to check a pattern.
- **Settings page** that follows your light or dark theme and flags unsaved changes.
- **Private by design**: no network requests, no analytics, no data leaves your browser. See [PRIVACY.md](PRIVACY.md).

## Install

**From the Chrome Web Store:** coming soon.

**From source (unpacked):**

1. Download or clone this repo.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `extension/` folder.
4. Join a Google Meet call. Bot tiles disappear and the bot button appears next to Meet's buttons, bottom right.

After updating the extension, reload any open Meet tab. Until you do, that tab keeps running the old version.

## Try it without a real bot

1. Start a call at `meet.google.com/new`.
2. Join the same link from an Incognito window as a guest named **"Fireflies Notetaker"** and admit them.
3. The guest's tile disappears in your main window, and the bot button shows **1**.

Or add part of a colleague's name to the patterns in the settings. Their tile hides straight away.

## How it works

- Every Meet participant tile has a `data-participant-id` attribute. The extension anchors on that and on participant names, never on Meet's generated CSS class names, which change often.
- A `MutationObserver` rescans the page (debounced to 250 ms) when people join or leave.
- Names are matched against your patterns. Tiles that match get a `data-bth-bot` attribute, and `content.css` hides or dims them.
- Names are read from the tile's text, skipping Meet's icon labels and tooltips. If no name text is found, the name is worked out from the tile's accessibility labels ("More options for X", "Pin X to your main screen"), which works in any Meet language.
- Permissions: `storage` (your settings) and access to `meet.google.com` only.

### Debugging

Open DevTools on a Meet tab and use `window.__botTileHider`:

| Call | Returns |
|---|---|
| `__botTileHider.version` | The running version |
| `__botTileHider.findTiles().length` | Number of participant tiles found. `0` means Meet changed its page structure |
| `__botTileHider.names` | Names of the bots currently detected |
| `__botTileHider.findBarAnchor()` | The Meet button the bot button sits next to. `null` means it's floating bottom right |

## Known limits

- **Gaps in the grid:** Meet places tiles itself, so a hidden tile can leave an empty slot until Meet next rearranges the grid. Dim mode avoids it.
- **Bots joining under a person's name** can't be told apart by name. Add custom patterns for those.
- **Generic patterns** like `\bbot\b` or `recorder` could match a real person. Remove them in the settings if that happens.
- **Meet changes its page** from time to time. If detection stops working, open an issue with the output of the debugging calls above.

## Development

The extension is plain JavaScript, with no build step. Edit files in `extension/`, then click reload ↻ on the extension in `chrome://extensions` and reload the Meet tab.

### Releasing

1. Bump `version` in `extension/manifest.json` and add an entry to [CHANGELOG.md](CHANGELOG.md).
2. Commit, then tag and push: `git tag v0.4.0 && git push --tags`.
3. The [release workflow](.github/workflows/release.yml) checks that the tag matches the manifest, builds `bot-tile-hider-v0.4.0.zip`, and attaches it to a GitHub release.
4. Upload that zip in the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole). The workflow can also do this automatically: see the comments at the bottom of the workflow file.

Store listing text and permission justifications are in [store/listing.md](store/listing.md).

## Contributing

Issues and pull requests are welcome, especially new bot name patterns. Please include the exact display name the bot uses in Meet.

## License

[MIT](LICENSE)
