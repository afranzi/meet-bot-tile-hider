# Chrome Web Store listing

Text to paste into the [developer dashboard](https://chrome.google.com/webstore/devconsole).

## Store listing

**Name:** Bot Tile Hider for Google Meet

**Summary** (max 132 characters):
> Hide AI notetaker and transcript bot tiles in Google Meet, so your screen shows only the people in the call.

**Category:** Workflow & Planning

**Language:** English

**Description:**

```
AI notetakers like Fireflies, Otter, Read.ai, tl;dv and Fathom join calls as participants, and in Google Meet their tiles can take up a third of your screen in a small meeting.

Bot Tile Hider removes those tiles from your view, so the grid is left for the actual people in the call.

You still know who's recording: a bot button with a count sits next to Meet's own buttons. Click it to see each bot by name, or flip "Show bot tiles" to bring them back. Alt+Shift+B toggles them from anywhere in the call.

FEATURES
• Hide or dim bot tiles
• Bot button with a count in Meet's control bar
• Popover listing each bot by name, with a show/hide switch
• Around 25 notetaker vendors recognised out of the box
• Add your own name patterns, with a "Test a name" box
• Settings page in light or dark theme

PRIVATE BY DESIGN
• Only your view changes. Everyone else still sees the bots, and recording continues as usual.
• No data collection, no network requests, no analytics.
• Open source: https://github.com/afranzi/meet-bot-tile-hider

Not affiliated with, endorsed or sponsored by Google. Google Meet is a trademark of Google LLC.
```

## Graphics

| Asset | Size | Status |
|---|---|---|
| Store icon | 128×128 PNG | `extension/icons/icon128.png` |
| Screenshots (1 required, up to 5) | 1280×800 or 640×400, 24-bit PNG/JPEG, no alpha | `store/screenshots/1-bots-hidden.png`, `2-bot-button.png`, `3-settings.png` (upload in that order; personal details blurred) |
| Small promo tile | 440×280 PNG | `store/promo-small-440x280.png` |

## Privacy practices tab

**Single purpose:**
> Hides AI notetaker and transcription bot participant tiles from the user's own view of Google Meet calls, and shows which bots are present.

**Permission justification: `storage`:**
> Saves the user's settings (on/off, hide or dim, bot button on/off, and the list of bot name patterns).

**Permission justification: host permission `https://meet.google.com/*`:**
> The extension must read participant tiles on Google Meet pages to recognise bot participants by name, hide or dim their tiles, and add its bot button to Meet's control bar. It runs on no other site.

**Remote code:** No, I am not using remote code.

**Data usage:** tick none of the data types. The extension doesn't collect or transmit any user data.
Then tick all three certifications (no selling data, no unrelated use, no creditworthiness use).

**Privacy policy URL:**
> https://github.com/afranzi/meet-bot-tile-hider/blob/main/PRIVACY.md

## Distribution
- **Visibility:** Public (or Unlisted to test with a few people first).
- **Regions:** All regions.
