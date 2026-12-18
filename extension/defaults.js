// Shared defaults for the content script and the options page.
// One regex per line, case-insensitive, matched against the tile's display name.
// Lines starting with # are comments.
var BTH_DEFAULTS = {
  enabled: true,
  mode: "hide", // "hide" | "dim"
  showIndicator: true,
  patterns: [
    "# Generic",
    "note[\\s-]?taker",
    "\\bnotes?\\s+bot\\b",
    "\\bmeeting\\s+(notes|recorder|assistant)\\b",
    "\\b(ai|transcript(ion)?|recording)\\s+(bot|assistant)\\b",
    "\\brecorder\\b",
    "\\bbot\\b",
    "# Known vendors",
    "fireflies",
    "otter(\\.ai)?\\b",
    "\\bread(\\.ai| ai)\\b",
    "\\btl;?dv\\b",
    "\\bfathom\\b",
    "fellow\\.app",
    "\\bavoma\\b",
    "\\bgong\\b",
    "\\bchorus\\b",
    "\\bsembly\\b",
    "\\bmeetgeek\\b",
    "\\bnotta\\b",
    "\\bairgram\\b",
    "\\bcircleback\\b",
    "\\bsupernormal\\b",
    "\\bnoota\\b",
    "\\bleexi\\b",
    "\\bmodjo\\b",
    "\\bclaap\\b",
    "\\bgrain\\b",
    "calendly",
    "zoominfo"
  ].join("\n")
};
