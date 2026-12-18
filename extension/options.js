const $ = (id) => document.getElementById(id);

$("version").textContent = "v" + chrome.runtime.getManifest().version;

let saved = null; // last state known to be in storage

// ---------- form <-> state ----------
function readForm() {
  return {
    enabled: $("enabled").checked,
    showIndicator: $("showIndicator").checked,
    mode: document.querySelector('input[name="mode"]:checked')?.value || "hide",
    patterns: $("patterns").value
  };
}

function fillForm(s) {
  $("enabled").checked = !!s.enabled;
  $("showIndicator").checked = !!s.showIndicator;
  document.querySelectorAll('input[name="mode"]').forEach((r) => { r.checked = r.value === s.mode; });
  $("patterns").value = s.patterns;
  validate();
  updateDirty();
}

// Trailing whitespace on lines doesn't change behaviour, so don't flag it.
const norm = (p) => String(p || "").split("\n").map((l) => l.trimEnd()).join("\n").trimEnd();
const same = (k, a, b) => (k === "patterns" ? norm(a) === norm(b) : a === b);

// ---------- dirty tracking ----------
const FIELD_ROW = {
  enabled: () => $("enabled").closest(".row"),
  showIndicator: () => $("showIndicator").closest(".row"),
  mode: () => document.querySelector('input[name="mode"]').closest(".row"),
  patterns: () => $("patterns").closest("section")
};

function changedKeys() {
  if (!saved) return [];
  const now = readForm();
  return Object.keys(FIELD_ROW).filter((k) => !same(k, now[k], saved[k]));
}

function isDirty() { return changedKeys().length > 0; }

function updateDirty() {
  const changed = changedKeys();
  for (const [k, row] of Object.entries(FIELD_ROW)) row().classList.toggle("changed", changed.includes(k));
  const dirty = changed.length > 0;
  document.querySelector(".actions").classList.toggle("dirty", dirty);
  $("save").disabled = !dirty;
  document.title = (dirty ? "• " : "") + "Bot Tile Hider for Google Meet: settings";
}

// ---------- patterns ----------
function compiled() {
  const ok = [], bad = [];
  $("patterns").value.split("\n").forEach((line, i) => {
    const p = line.trim();
    if (!p || p.startsWith("#")) return;
    try { ok.push({ p, re: new RegExp(p, "i") }); } catch (e) { bad.push(`Line ${i + 1}: ${p} (${e.message})`); }
  });
  return { ok, bad };
}

function validate() {
  const { bad } = compiled();
  $("errors").textContent = bad.length ? "Invalid patterns (they'll be ignored):\n" + bad.join("\n") : "";
  test();
}

function test() {
  const name = $("testName").value.trim();
  const out = $("testResult");
  if (!name) { out.textContent = ""; out.className = ""; return; }
  const hit = compiled().ok.find(({ re }) => re.test(name));
  const note = isDirty() ? " (with your unsaved patterns)" : "";
  if (hit) { out.textContent = `Treated as a bot: matches ${hit.p}${note}`; out.className = "yes"; }
  else { out.textContent = `Not a bot: no pattern matches${note}`; out.className = "no"; }
}

// ---------- status ----------
function flash(msg) {
  $("status").textContent = msg;
  clearTimeout(flash.t);
  flash.t = setTimeout(() => ($("status").textContent = ""), 2200);
}

// ---------- events ----------
chrome.storage.sync.get(BTH_DEFAULTS, (s) => { saved = { ...BTH_DEFAULTS, ...s }; fillForm(saved); });

document.querySelectorAll("#enabled, #showIndicator, input[name=mode]").forEach((el) =>
  el.addEventListener("change", () => { updateDirty(); test(); }));
$("patterns").addEventListener("input", () => { validate(); updateDirty(); });
$("testName").addEventListener("input", test);

function save() {
  if (!isDirty()) return;
  const next = readForm();
  chrome.storage.sync.set(next, () => {
    saved = next;
    updateDirty();
    test();
    flash("Saved. Open calls update right away.");
  });
}
$("save").addEventListener("click", save);

$("discard").addEventListener("click", () => {
  fillForm(saved);
  flash("Changes discarded.");
});

// Reset only fills the form with the defaults; Save makes it stick.
$("reset").addEventListener("click", () => {
  fillForm(BTH_DEFAULTS);
  flash(isDirty() ? "Defaults loaded. Save to apply." : "Already using the defaults.");
});

// Cmd/Ctrl+S saves.
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
});

// Warn before closing the tab with unsaved changes.
window.addEventListener("beforeunload", (e) => {
  if (isDirty()) { e.preventDefault(); e.returnValue = ""; }
});

// Settings saved from another tab: take them as the new baseline, and keep
// the form's unsaved edits only for fields the user has actually changed.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync" || !saved) return;
  const edited = new Set(changedKeys());
  for (const [k, { newValue }] of Object.entries(changes)) saved[k] = newValue;
  const form = readForm();
  const merged = { ...saved };
  for (const k of edited) merged[k] = form[k];
  fillForm(merged);
});
