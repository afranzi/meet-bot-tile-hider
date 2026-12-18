# Privacy policy

_Bot Tile Hider for Google Meet. Last updated: 18 December 2026._

**Bot Tile Hider does not collect, send, sell or share any data.**

## What the extension does
It runs only on `https://meet.google.com/*`. On those pages it reads the names of participants shown in the call, in your browser, to decide which tiles belong to notetaker or transcription bots, and then hides or dims those tiles on your screen.

## What it stores
Only your settings: whether it's on, hide or dim, whether the bot button shows, and your list of name patterns. They're kept with Chrome's `storage.sync`, which Chrome may sync between your own signed-in browsers. Participant names are never stored.

## What it sends
Nothing. The extension makes no network requests and includes no analytics, tracking or third-party code.

## Permissions
- `storage`: to save your settings.
- Access to `meet.google.com`: to find bot tiles and add the bot button to the call.

## Contact
Questions or concerns: open an issue at <https://github.com/afranzi/meet-bot-tile-hider/issues>.
