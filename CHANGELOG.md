# Changelog

## 0.5.0 · 2026-12-18
- Bot name list researched against vendor docs and IT block lists: about 50 patterns, up from about 25.
- New generic patterns for bots named "… Agent", "… Scribe" or "… Copilot" (Sembly, Otter, Read AI, Clari).
- Now caught: Notion AI, OtterPilot and OtterBot, Outreach's Kaia (exact name only), MindTickle, Jiminny, Salesloft, Wingman, Sybill, Dubber, Colibri, MeetRecord, Clovers, Spinach, Nyota, Nylas, Laxis, Wudpecker, BuildBetter and hal.ai.
- Gong is now matched only as "Gong Recorder/Notetaker/AI" or "… by Gong", so people with the surname Gong are no longer hidden.

## 0.4.2 · 2026-12-18
- When bot tiles are hidden, the remaining tiles are laid out again to fill the space instead of keeping their old spots. Only in a plain grid; presentation layouts are left alone.

## 0.4.1 · 2026-12-18
- Shortened the manifest description to 130 characters to meet the Chrome Web Store's 132-character limit.

## 0.4.0 · 2026-12-18
- Renamed to **Bot Tile Hider for Google Meet** for the Chrome Web Store, with a "not affiliated with Google" note.
- Moved to its own repository, with a README, MIT licence, privacy policy, store listing text and a release workflow.
- Settings page links to the source code.

## 0.3.1 · 2026-12-18
- Fixed an error logged when clicking **Settings** in the popover: the background script now replies to the message.
- If the extension was updated while a Meet tab was open, the popover asks you to reload the tab instead of failing.

## 0.3.0 · 2026-12-18
- New icon in the toolbar, on `chrome://extensions` and on the settings page.

## 0.2.2 · 2026-12-18
- Unsaved-change markers are red, in light and dark themes.
- Editing the patterns marks the whole patterns card.

## 0.2.1 · 2026-12-18
- Settings page flags unsaved changes: a label, a marker on each changed setting, a Discard button, `Cmd/Ctrl+S` to save, and a warning before closing the tab.
- **Reset to defaults** fills the form; nothing changes until you save.

## 0.2.0 · 2026-12-18
- Names no longer include Meet's tooltip wording ("More options for …").
- Version shown in the popover, the button tooltip, the console and the settings page.
- Settings page follows the browser's light or dark theme, and has a **Test a name** box.

## 0.1.x · 2026-12-18
- Bot button with a count badge in Meet's control bar, and a popover with each bot's name and a **Show bot tiles** switch.
- Name detection reads tile text and accessibility labels, skipping Meet's icon labels.
- First version: hides or dims bot tiles by name pattern, with editable patterns.
