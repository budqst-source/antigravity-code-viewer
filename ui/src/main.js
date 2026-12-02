// Copyright 2026 budqst
// SPDX-License-Identifier: Apache-2.0

import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps/app-with-deps";
import {
  THEMES,
  FONT_FAMILIES,
  THEME_COLOR_FIELDS,
  resolveTheme,
  hexToRgba,
} from "./themes.js";
import { highlightLines, parseUnifiedDiff } from "./highlighter.js";

const PREFS_STORAGE_KEY = "antigravity.codeViewer.prefs.v1";

const DEFAULT_PREFS = {
  theme: "tokyo-night",
  customThemes: {},
  fontFamily: "Cascadia Code",
  customFont: "",
  fontSize: 14,
  lineHeight: 1.55,
  showLineNumbers: true,
  wordWrap: false,
  showHidden: false,
};

const state = {
  prefs: { ...DEFAULT_PREFS },
  defaultRoot: "",
  currentDir: "",
  listing: null,
  sidebarTab: "files", // "files" | "changes"
  sidebarCollapsed: false,
  customizerOpen: false,
  filterText: "",
  mode: "file", // "file" | "diff"
  stagedDiff: false,
  fileData: null,
  diffData: null,
  selectedPath: "",
  statusText: "Ready",
  hostCaps: null,
  connected: false,
};

const app = new App({ name: "Code Viewer", version: "1.0.0" });

function loadLocalPrefs() {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalPrefs(prefs) {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Sandboxed opaque iframes may disable localStorage; server persistence handles it.
  }
}

let saveTimer = null;
function persistPrefs(partial = {}) {
  state.prefs = { ...state.prefs, ...partial };
  applyAppearance();
  saveLocalPrefs(state.prefs);

  if (!state.connected || !state.hostCaps?.serverTools) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    app
      .callServerTool({
        name: "save_preferences",
        arguments: state.prefs,
      })
      .catch(() => {});
  }, 220);
}

function resolveFontStack(prefs) {
  if (prefs.fontFamily === "custom" && prefs.customFont.trim()) {
    return `${prefs.customFont.trim()}, monospace`;
  }
  const found = FONT_FAMILIES.find((f) => f.id === prefs.fontFamily);
  return found ? found.stack : FONT_FAMILIES[0].stack;
}

function buildThemeOptionsHtml(customThemes = {}) {
  const std = Object.values(THEMES).filter((t) => t.group !== "high-contrast");
  const hc = Object.values(THEMES).filter((t) => t.group === "high-contrast");
  const customList = Object.entries(customThemes || {}).map(([id, t]) => ({
    id,
    label: t?.label || id,
  }));

  const renderOpts = (arr) =>
    arr.map((t) => `<option value="${escapeText(t.id)}">${escapeText(t.label)}</option>`).join("");

  let html = `<optgroup label="Standard Themes">${renderOpts(std)}</optgroup>`;
  html += `<optgroup label="High Contrast">${renderOpts(hc)}</optgroup>`;
  if (customList.length) {
    html += `<optgroup label="Custom Themes">${renderOpts(customList)}</optgroup>`;
  }
  return html;
}

function renderThemeSelectOptions() {
  const themeSelect = document.getElementById("theme-select");
  if (!themeSelect) return;
  themeSelect.innerHTML = buildThemeOptionsHtml(state.prefs.customThemes);
}

function ensureEditableCustomTheme() {
  const active = resolveTheme(state.prefs.theme, state.prefs.customThemes);
  if (active.isCustom) return active.id;
  return cloneCurrentTheme(active);
}

function cloneCurrentTheme(sourceTheme = null) {
  const src = sourceTheme || resolveTheme(state.prefs.theme, state.prefs.customThemes);
  const customThemes = { ...(state.prefs.customThemes || {}) };
  const baseLabel = String(src.label || "Theme").replace(/\s*\(Custom(?:\s+\d+)?\)$/i, "");
  let n = 1;
  let candidateLabel = `${baseLabel} (Custom)`;
  const existingLabels = new Set(Object.values(customThemes).map((t) => t?.label));
  while (existingLabels.has(candidateLabel)) {
    n += 1;
    candidateLabel = `${baseLabel} (Custom ${n})`;
  }
  const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  customThemes[id] = {
    label: candidateLabel,
    kind: src.kind === "light" ? "light" : "dark",
    vars: { ...src.vars },
  };
  persistPrefs({ customThemes, theme: id });
  setStatus(`Created custom theme "${candidateLabel}"`);
  return id;
}

function updateCustomThemeColor(varKey, rawColor) {
  const id = ensureEditableCustomTheme();
  const customThemes = { ...(state.prefs.customThemes || {}) };
  const entry = { ...(customThemes[id] || {}) };
  const vars = { ...(entry.vars || {}) };
  vars[varKey] = rawColor;
  if (varKey === "--diff-add-fg") vars["--diff-add-bg"] = hexToRgba(rawColor, 0.18);
  if (varKey === "--diff-del-fg") vars["--diff-del-bg"] = hexToRgba(rawColor, 0.18);
  if (varKey === "--diff-hunk-fg") vars["--diff-hunk-bg"] = hexToRgba(rawColor, 0.18);
  entry.vars = vars;
  customThemes[id] = entry;
  persistPrefs({ customThemes });
}

function renderCustomizer() {
  const panel = document.getElementById("theme-customizer");
  const toggleBtn = document.getElementById("customize-theme-btn");
  if (toggleBtn) toggleBtn.classList.toggle("active", state.customizerOpen);
  if (!panel) return;
  panel.classList.toggle("hidden", !state.customizerOpen);
  if (!state.customizerOpen) return;

  const active = resolveTheme(state.prefs.theme, state.prefs.customThemes);
  const nameInput = document.getElementById("customizer-name-input");
  if (nameInput && document.activeElement !== nameInput) {
    nameInput.value = active.label || active.id;
  }
  const kindSelect = document.getElementById("customizer-kind-select");
  if (kindSelect) {
    kindSelect.value = active.kind === "light" ? "light" : "dark";
  }
  const delBtn = document.getElementById("customizer-delete-btn");
  if (delBtn) {
    delBtn.disabled = !active.isCustom;
  }
  const hint = document.getElementById("customizer-hint");
  if (hint) {
    hint.textContent = active.isCustom
      ? "Editing custom theme (saved automatically)"
      : "Built-in theme: changing any color auto-clones a custom copy";
  }

  const sectionsEl = document.getElementById("customizer-sections");
  if (!sectionsEl) return;

  if (!sectionsEl.dataset.built) {
    const sectionDefs = [
      { id: "ui", title: "UI & Chrome" },
      { id: "syntax", title: "Syntax Tokens" },
      { id: "diff", title: "Diff Highlights" },
    ];

    sectionsEl.innerHTML = sectionDefs
      .map((sec) => {
        const fields = THEME_COLOR_FIELDS.filter((f) => f.section === sec.id);
        const rows = fields
          .map((f) => `<div class="color-field-row">
              <span class="color-field-label" title="${escapeText(f.key)}">${escapeText(f.label)}</span>
              <span class="color-field-controls">
                <input type="color" class="color-swatch" data-var="${escapeText(f.key)}" value="#7aa2f7" />
                <input type="text" class="color-hex" data-var="${escapeText(f.key)}" value="#7aa2f7" spellcheck="false" />
              </span>
            </div>`)
          .join("");
        return `<div class="customizer-section">
          <div class="customizer-section-title">${escapeText(sec.title)}</div>
          ${rows}
        </div>`;
      })
      .join("");
    sectionsEl.dataset.built = "1";
  }

  for (const f of THEME_COLOR_FIELDS) {
    const val = String(active.vars[f.key] || "#ffffff");
    const swatchVal = /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : "#7aa2f7";
    const swatch = sectionsEl.querySelector(`.color-swatch[data-var="${f.key}"]`);
    if (swatch && document.activeElement !== swatch) {
      swatch.value = swatchVal;
    }
    const hexInput = sectionsEl.querySelector(`.color-hex[data-var="${f.key}"]`);
    if (hexInput && document.activeElement !== hexInput) {
      hexInput.value = val;
    }
  }
}

function applyAppearance() {
  const theme = resolveTheme(state.prefs.theme, state.prefs.customThemes);
  const rootEl = document.documentElement;
  rootEl.style.colorScheme = theme.kind === "light" ? "light" : "dark";
  for (const [k, v] of Object.entries(theme.vars)) {
    rootEl.style.setProperty(k, v);
  }
  const size = Math.min(28, Math.max(10, Number(state.prefs.fontSize) || 14));
  const lh = Math.min(2.2, Math.max(1.1, Number(state.prefs.lineHeight) || 1.55));
  rootEl.style.setProperty("--cv-font-code", resolveFontStack(state.prefs));
  rootEl.style.setProperty("--cv-font-size", `${size}px`);
  rootEl.style.setProperty("--cv-line-height", String(lh));

  const customWrap = document.getElementById("custom-font-wrap");
  if (customWrap) {
    customWrap.style.display = state.prefs.fontFamily === "custom" ? "inline-flex" : "none";
  }
  const sizeReadout = document.getElementById("font-size-readout");
  if (sizeReadout) sizeReadout.textContent = `${size}px`;

  const sizeSlider = document.getElementById("font-size-slider");
  if (sizeSlider) sizeSlider.value = String(size);

  renderThemeSelectOptions();
  const themeSelect = document.getElementById("theme-select");
  if (themeSelect) themeSelect.value = theme.id;

  const fontSelect = document.getElementById("font-select");
  if (fontSelect) fontSelect.value = state.prefs.fontFamily;

  const customInput = document.getElementById("custom-font-input");
  if (customInput && document.activeElement !== customInput) {
    customInput.value = state.prefs.customFont || "";
  }

  const lhSelect = document.getElementById("line-height-select");
  if (lhSelect) lhSelect.value = String(state.prefs.lineHeight);

  const lnCheck = document.getElementById("line-numbers-check");
  if (lnCheck) lnCheck.checked = Boolean(state.prefs.showLineNumbers);

  const wrapCheck = document.getElementById("word-wrap-check");
  if (wrapCheck) wrapCheck.checked = Boolean(state.prefs.wordWrap);

  const hiddenCheck = document.getElementById("show-hidden-check");
  if (hiddenCheck) hiddenCheck.checked = Boolean(state.prefs.showHidden);

  const scrollEl = document.getElementById("code-scroll");
  if (scrollEl) {
    scrollEl.classList.toggle("wrap-lines", Boolean(state.prefs.wordWrap));
    scrollEl.classList.toggle("hide-line-numbers", !state.prefs.showLineNumbers);
  }

  renderCustomizer();
}

function formatBytes(bytes) {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeText(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setStatus(msg) {
  state.statusText = msg;
  const el = document.getElementById("status-msg");
  if (el) el.textContent = msg;
}

async function callServer(name, args) {
  if (!state.connected) throw new Error("Not connected to host");
  const res = await app.callServerTool({ name, arguments: args });
  if (res?.structuredContent) return res.structuredContent;
  const text = res?.content?.find((c) => c.type === "text")?.text;
  if (text) {
    try {
      return JSON.parse(text);
    } catch {
      return { error: text };
    }
  }
  return {};
}

async function navigateDirectory(dirPath) {
  setStatus(`Listing ${dirPath || state.defaultRoot}...`);
  try {
    const data = await callServer("list_directory", {
      path: dirPath || state.defaultRoot,
      showHidden: Boolean(state.prefs.showHidden),
    });
    state.listing = data;
    if (data.path) {
      state.currentDir = data.path;
      const pathInput = document.getElementById("path-input");
      if (pathInput) pathInput.value = data.path;
    }
    if (data.error) {
      setStatus(data.error);
    } else {
      setStatus(`${data.entries?.length || 0} items in ${data.path}`);
    }
    renderSidebar();
  } catch (err) {
    setStatus(`Directory error: ${err.message}`);
  }
}

async function openFile(filePath) {
  state.selectedPath = filePath;
  state.mode = "file";
  updateModeButtons();
  setStatus(`Reading ${filePath}...`);
  renderSidebar();
  try {
    const data = await callServer("read_code_file", { path: filePath });
    state.fileData = data;
    const pathInput = document.getElementById("path-input");
    if (pathInput && data.path) pathInput.value = data.path;
    if (data.error) {
      setStatus(data.error);
    } else {
      setStatus(`${data.name} • ${data.lines} lines • ${formatBytes(data.size)}`);
    }
    renderCodeView();
  } catch (err) {
    setStatus(`Read error: ${err.message}`);
  }
}

async function openDiff(targetPath) {
  const pathToUse = targetPath || state.selectedPath || state.currentDir || state.defaultRoot;
  state.mode = "diff";
  updateModeButtons();
  setStatus(`Loading git diff for ${pathToUse}...`);
  try {
    const data = await callServer("git_diff_file", {
      path: pathToUse,
      staged: Boolean(state.stagedDiff),
      contextLines: 3,
    });
    state.diffData = data;
    if (data.error) {
      setStatus(data.error);
    } else if (data.clean) {
      setStatus(`No ${state.stagedDiff ? "staged " : ""}changes for ${data.name || data.path}`);
    } else {
      setStatus(`Diff loaded (${data.gitBranch || "git"})`);
    }
    renderCodeView();
  } catch (err) {
    setStatus(`Diff error: ${err.message}`);
  }
}

async function handlePathGo(rawInput) {
  const target = (rawInput || "").trim();
  if (!target) {
    await navigateDirectory(state.defaultRoot);
    return;
  }
  // Try reading as file first; if it says path is a directory, list it.
  try {
    const fileRes = await callServer("read_code_file", { path: target });
    if (!fileRes.error || fileRes.isBinary) {
      state.fileData = fileRes;
      state.selectedPath = fileRes.path || target;
      if (fileRes.dir && fileRes.dir !== state.currentDir) {
        await navigateDirectory(fileRes.dir);
      }
      if (state.mode === "diff") {
        await openDiff(fileRes.path || target);
      } else {
        updateModeButtons();
        renderCodeView();
      }
      return;
    }
  } catch {
    // Fall through to directory listing
  }
  await navigateDirectory(target);
  if (state.mode === "diff") {
    await openDiff(target);
  }
}

function updateModeButtons() {
  const fileBtn = document.getElementById("mode-file-btn");
  const diffBtn = document.getElementById("mode-diff-btn");
  const stagedWrap = document.getElementById("staged-wrap");
  if (fileBtn) fileBtn.classList.toggle("active", state.mode === "file");
  if (diffBtn) diffBtn.classList.toggle("active", state.mode === "diff");
  if (stagedWrap) stagedWrap.style.display = state.mode === "diff" ? "inline-flex" : "none";
}

function renderSidebar() {
  const sidebarEl = document.getElementById("sidebar");
  if (sidebarEl) {
    sidebarEl.classList.toggle("collapsed", state.sidebarCollapsed);
  }
  const toggleBtn = document.getElementById("toggle-sidebar-btn");
  if (toggleBtn) {
    toggleBtn.classList.toggle("active", !state.sidebarCollapsed);
  }

  const filesTab = document.getElementById("tab-files");
  const changesTab = document.getElementById("tab-changes");
  const changedCount = state.listing?.changedCount ?? state.diffData?.changedFiles?.length ?? 0;
  if (filesTab) filesTab.classList.toggle("active", state.sidebarTab === "files");
  if (changesTab) {
    changesTab.classList.toggle("active", state.sidebarTab === "changes");
    changesTab.textContent = `Changes (${changedCount})`;
  }

  const branchBadge = document.getElementById("git-branch-badge");
  const branch = state.listing?.gitBranch || state.diffData?.gitBranch;
  if (branchBadge) {
    branchBadge.textContent = branch ? `git:${branch}` : "no git";
  }

  const listEl = document.getElementById("tree-list");
  if (!listEl) return;
  const filter = state.filterText.trim().toLowerCase();

  if (state.sidebarTab === "changes") {
    const changes = state.listing?.changedFiles || state.diffData?.changedFiles || [];
    const filtered = filter
      ? changes.filter((c) => c.relPath.toLowerCase().includes(filter))
      : changes;
    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state" style="padding:24px 12px;"><p>${
        changes.length ? "No matching changed files." : "Working tree clean."
      }</p></div>`;
      return;
    }
    listEl.innerHTML = filtered
      .map((item) => {
        const active = state.selectedPath === item.path ? " selected" : "";
        const badgeCls = item.status === "??" ? "git-qq" : `git-${item.status[0] || "M"}`;
        return `<div class="tree-item${active}" data-kind="change" data-path="${escapeText(item.path)}" title="${escapeText(item.relPath)}">
          <span class="tree-icon">Δ</span>
          <span class="tree-name">${escapeText(item.relPath)}</span>
          <span class="git-badge ${badgeCls}">${escapeText(item.status)}</span>
        </div>`;
      })
      .join("");
    return;
  }

  const listing = state.listing;
  if (!listing) {
    listEl.innerHTML = `<div class="empty-state" style="padding:24px 12px;"><p>Loading directory...</p></div>`;
    return;
  }
  if (listing.error) {
    listEl.innerHTML = `<div class="empty-state" style="padding:24px 12px;"><p>${escapeText(listing.error)}</p></div>`;
    return;
  }

  const entries = (listing.entries || []).filter((e) =>
    !filter ? true : e.name.toLowerCase().includes(filter)
  );
  let html = "";
  if (listing.parent && !filter) {
    html += `<div class="tree-item" data-kind="dir" data-path="${escapeText(listing.parent)}">
      <span class="tree-icon">↩</span>
      <span class="tree-name">..</span>
      <span class="tree-sub">up</span>
    </div>`;
  }
  if (!entries.length) {
    html += `<div class="empty-state" style="padding:24px 12px;"><p>No matching files or folders.</p></div>`;
  } else {
    html += entries
      .map((e) => {
        const active = !e.isDir && state.selectedPath === e.path ? " selected" : "";
        const icon = e.isDir ? "📁" : "📄";
        let gitHtml = "";
        if (e.gitStatus) {
          const cls =
            e.gitStatus === "*"
              ? "git-star"
              : e.gitStatus === "??"
              ? "git-qq"
              : `git-${e.gitStatus[0] || "M"}`;
          gitHtml = `<span class="git-badge ${cls}">${escapeText(e.gitStatus)}</span>`;
        }
        const sizeHtml = !e.isDir && e.size != null ? `<span class="tree-sub">${formatBytes(e.size)}</span>` : "";
        return `<div class="tree-item${active}" data-kind="${e.isDir ? "dir" : "file"}" data-path="${escapeText(e.path)}" title="${escapeText(e.path)}">
          <span class="tree-icon">${icon}</span>
          <span class="tree-name">${escapeText(e.name)}</span>
          ${sizeHtml}
          ${gitHtml}
        </div>`;
      })
      .join("");
  }
  listEl.innerHTML = html;
}

function renderCodeView() {
  const headerName = document.getElementById("file-header-name");
  const headerPath = document.getElementById("file-header-path");
  const langBadge = document.getElementById("file-lang-badge");
  const metaBadge = document.getElementById("file-meta-badge");
  const container = document.getElementById("code-container");
  const openIdeBtn = document.getElementById("open-ide-btn");
  if (!container) return;

  const scrollEl = document.getElementById("code-scroll");
  if (scrollEl) {
    scrollEl.classList.toggle("wrap-lines", Boolean(state.prefs.wordWrap));
    scrollEl.classList.toggle("hide-line-numbers", !state.prefs.showLineNumbers);
  }
  const lnClass = "ln-cell";

  if (state.mode === "diff") {
    const d = state.diffData;
    if (!d) {
      if (headerName) headerName.textContent = "Git Diff";
      if (headerPath) headerPath.textContent = state.currentDir || "";
      if (langBadge) langBadge.textContent = "diff";
      if (metaBadge) metaBadge.textContent = "";
      container.innerHTML = `<div class="empty-state"><h3>Diff View</h3><p>Select a changed file or click Diff to inspect uncommitted changes.</p></div>`;
      return;
    }
    if (headerName) headerName.textContent = d.name ? `Diff: ${d.name}` : "Repository Diff";
    if (headerPath) headerPath.textContent = d.path || "";
    if (langBadge) langBadge.textContent = d.staged ? "git diff --staged" : "git diff";
    if (metaBadge) metaBadge.textContent = d.gitBranch || "";
    if (openIdeBtn) openIdeBtn.disabled = !d.path || d.isDir;

    if (d.error) {
      container.innerHTML = `<div class="empty-state"><h3>Cannot load diff</h3><p>${escapeText(d.error)}</p></div>`;
      return;
    }
    if (!d.diff || !d.diff.trim()) {
      container.innerHTML = `<div class="empty-state"><h3>Working tree clean</h3><p>No ${d.staged ? "staged " : ""}uncommitted changes found for ${escapeText(d.path || "this path")}.</p></div>`;
      return;
    }

    const rows = parseUnifiedDiff(d.diff);
    const bodyHtml = rows
      .map((row) => {
        const rowCls =
          row.kind === "add"
            ? "code-row diff-row-add"
            : row.kind === "del"
            ? "code-row diff-row-del"
            : row.kind === "hunk"
            ? "code-row diff-row-hunk"
            : row.kind === "meta"
            ? "code-row diff-row-meta"
            : "code-row";
        return `<tr class="${rowCls}">
          <td class="${lnClass}">${escapeText(row.oldNum)}</td>
          <td class="${lnClass}">${escapeText(row.newNum)}</td>
          <td class="code-cell">${escapeText(row.text)}</td>
        </tr>`;
      })
      .join("");
    container.innerHTML = `<table class="code-table"><tbody>${bodyHtml}</tbody></table>`;
    return;
  }

  const f = state.fileData;
  if (!f) {
    if (headerName) headerName.textContent = "No file open";
    if (headerPath) headerPath.textContent = state.currentDir || "";
    if (langBadge) langBadge.textContent = "ready";
    if (metaBadge) metaBadge.textContent = "";
    if (openIdeBtn) openIdeBtn.disabled = true;
    container.innerHTML = `<div class="empty-state"><h3>Select a source file</h3><p>Pick any file from the tree on the left, enter a path above, or switch to Diff mode to inspect repository changes.</p></div>`;
    return;
  }

  if (headerName) headerName.textContent = f.name || "File";
  if (headerPath) headerPath.textContent = f.path || "";
  if (langBadge) langBadge.textContent = f.language || "text";
  if (metaBadge) {
    const parts = [];
    if (f.lines != null) parts.push(`${f.lines} lines`);
    if (f.size != null) parts.push(formatBytes(f.size));
    if (f.truncated) parts.push("truncated");
    metaBadge.textContent = parts.join(" · ");
  }
  if (openIdeBtn) openIdeBtn.disabled = !f.path;

  if (f.error) {
    container.innerHTML = `<div class="empty-state"><h3>${f.isBinary ? "Binary File" : "Cannot Read File"}</h3><p>${escapeText(f.error)}</p></div>`;
    return;
  }

  const highlighted = highlightLines(f.content || "", f.language || "text");
  const rowsHtml = highlighted
    .map(
      (htmlLine, idx) =>
        `<tr class="code-row"><td class="${lnClass}">${idx + 1}</td><td class="code-cell">${
          htmlLine || " "
        }</td></tr>`
    )
    .join("");
  container.innerHTML = `<table class="code-table"><tbody>${rowsHtml}</tbody></table>`;
}

async function copyActiveContent() {
  const text =
    state.mode === "diff"
      ? state.diffData?.diff || ""
      : state.fileData?.content || "";
  if (!text) {
    setStatus("Nothing to copy");
    return;
  }
  const btn = document.getElementById("copy-btn");
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error("no clipboard API");
    }
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
  if (btn) {
    const orig = btn.textContent;
    btn.textContent = "Copied!";
    setTimeout(() => {
      btn.textContent = orig;
    }, 1300);
  }
  setStatus(`Copied ${text.length.toLocaleString()} characters`);
}

function buildSkeleton() {
  const themeOptions = buildThemeOptionsHtml(state.prefs.customThemes);
  const fontOptions = FONT_FAMILIES.map(
    (f) => `<option value="${escapeText(f.id)}">${escapeText(f.label)}</option>`
  ).join("");

  document.getElementById("app").innerHTML = `
    <div class="toolbar">
      <div class="toolbar-row">
        <button id="toggle-sidebar-btn" class="btn btn-icon" title="Toggle File Tree">☰</button>
        <div class="path-group">
          <button id="up-btn" class="btn btn-icon" title="Parent Folder">↑</button>
          <button id="home-btn" class="btn btn-icon" title="Default Repository Root">⌂</button>
          <input id="path-input" class="input path-input" type="text" placeholder="Enter folder or file path..." />
          <button id="go-btn" class="btn">Open</button>
          <button id="refresh-btn" class="btn btn-icon" title="Refresh">↻</button>
        </div>
        <div class="seg-group">
          <button id="mode-file-btn" class="btn active">Source</button>
          <button id="mode-diff-btn" class="btn">Diff</button>
        </div>
        <label id="staged-wrap" class="checkbox-label" style="display:none;">
          <input id="staged-check" type="checkbox" />
          Staged
        </label>
        <button id="copy-btn" class="btn" title="Copy visible code or diff">Copy</button>
        <button id="open-ide-btn" class="btn" title="Open in Antigravity file pane" disabled>Pane ↗</button>
        <button id="attach-ctx-btn" class="btn" style="display:none;" title="Attach active file path to next chat message">Attach</button>
      </div>
      <div class="toolbar-row">
        <div class="control-group" title="Syntax Theme">
          <span class="control-label">Theme</span>
          <select id="theme-select" class="select">${themeOptions}</select>
        </div>
        <button id="clone-theme-btn" class="btn" title="Copy current theme into a new customizable theme">Copy Theme</button>
        <button id="customize-theme-btn" class="btn" title="Customize theme colors">Colors</button>
        <div class="control-group" title="Monospace Font Family">
          <span class="control-label">Font</span>
          <select id="font-select" class="select">${fontOptions}</select>
        </div>
        <div id="custom-font-wrap" class="control-group" style="display:none;">
          <input id="custom-font-input" class="input custom-font-input" type="text" placeholder="e.g. Iosevka, Mono" style="border:none;height:22px;padding:0 4px;" />
        </div>
        <div class="control-group" title="Font Size (10px - 28px)">
          <span class="control-label">Size</span>
          <button id="font-dec-btn" class="mini-btn" aria-label="Decrease font size">−</button>
          <input id="font-size-slider" class="size-slider" type="range" min="10" max="28" step="1" value="14" />
          <button id="font-inc-btn" class="mini-btn" aria-label="Increase font size">+</button>
          <span id="font-size-readout" class="size-readout">14px</span>
        </div>
        <div class="control-group" title="Line Height">
          <span class="control-label">Leading</span>
          <select id="line-height-select" class="select">
            <option value="1.25">1.25</option>
            <option value="1.4">1.40</option>
            <option value="1.55">1.55</option>
            <option value="1.75">1.75</option>
            <option value="2">2.00</option>
          </select>
        </div>
        <label class="checkbox-label"><input id="line-numbers-check" type="checkbox" checked />Lines</label>
        <label class="checkbox-label"><input id="word-wrap-check" type="checkbox" />Wrap</label>
      </div>
    </div>

    <div id="theme-customizer" class="theme-customizer hidden">
      <div class="customizer-header">
        <div class="customizer-title-row">
          <span class="control-label">Theme Name</span>
          <input id="customizer-name-input" class="input customizer-name-input" type="text" placeholder="Custom Theme Name" />
          <select id="customizer-kind-select" class="select" title="Base Light/Dark Mode">
            <option value="dark">Dark Mode</option>
            <option value="light">Light Mode</option>
          </select>
          <span id="customizer-hint" class="badge"></span>
        </div>
        <div class="customizer-title-row">
          <button id="customizer-clone-btn" class="btn">Duplicate</button>
          <button id="customizer-export-btn" class="btn" title="Copy theme JSON to clipboard">Copy JSON</button>
          <button id="customizer-delete-btn" class="btn">Delete</button>
          <button id="customizer-close-btn" class="btn">Done</button>
        </div>
      </div>
      <div id="customizer-sections" class="customizer-sections"></div>
    </div>

    <div class="workspace">
      <aside id="sidebar" class="sidebar">
        <div class="sidebar-tabs">
          <button id="tab-files" class="sidebar-tab active">Files</button>
          <button id="tab-changes" class="sidebar-tab">Changes (0)</button>
        </div>
        <div class="sidebar-filter">
          <input id="filter-input" class="input" type="text" placeholder="Filter files..." />
          <div class="sidebar-filter-row">
            <label class="checkbox-label"><input id="show-hidden-check" type="checkbox" />Dotfiles</label>
            <span id="git-branch-badge" class="badge">no git</span>
          </div>
        </div>
        <div id="tree-list" class="tree-list"></div>
      </aside>

      <main class="viewer-pane">
        <div class="file-header">
          <div class="file-title-group">
            <span id="file-header-name" class="file-name">Code Viewer</span>
            <span id="file-header-path" class="file-path-sub"></span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span id="file-lang-badge" class="badge accent">ready</span>
            <span id="file-meta-badge" class="badge"></span>
          </div>
        </div>
        <div id="code-scroll" class="code-scroll">
          <div id="code-container"></div>
        </div>
      </main>
    </div>

    <div class="status-bar">
      <div class="status-left">
        <span id="status-msg" class="status-msg">Initializing...</span>
      </div>
      <div class="status-right">
        <span>Offline Highlighting</span>
      </div>
    </div>
  `;

  wireEvents();
}

function wireEvents() {
  document.getElementById("toggle-sidebar-btn").addEventListener("click", () => {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    renderSidebar();
  });

  document.getElementById("up-btn").addEventListener("click", () => {
    if (state.listing?.parent) navigateDirectory(state.listing.parent);
  });

  document.getElementById("home-btn").addEventListener("click", () => {
    navigateDirectory(state.defaultRoot);
  });

  document.getElementById("refresh-btn").addEventListener("click", async () => {
    await navigateDirectory(state.currentDir || state.defaultRoot);
    if (state.mode === "diff") {
      await openDiff(state.selectedPath || state.currentDir);
    } else if (state.selectedPath) {
      await openFile(state.selectedPath);
    }
  });

  const pathInput = document.getElementById("path-input");
  document.getElementById("go-btn").addEventListener("click", () => handlePathGo(pathInput.value));
  pathInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handlePathGo(pathInput.value);
  });

  document.getElementById("mode-file-btn").addEventListener("click", () => {
    state.mode = "file";
    updateModeButtons();
    if (state.selectedPath && (!state.fileData || state.fileData.path !== state.selectedPath)) {
      openFile(state.selectedPath);
    } else {
      renderCodeView();
    }
  });

  document.getElementById("mode-diff-btn").addEventListener("click", () => {
    openDiff(state.selectedPath || state.currentDir);
  });

  document.getElementById("staged-check").addEventListener("change", (e) => {
    state.stagedDiff = Boolean(e.target.checked);
    openDiff(state.selectedPath || state.currentDir);
  });

  document.getElementById("copy-btn").addEventListener("click", copyActiveContent);

  document.getElementById("open-ide-btn").addEventListener("click", async () => {
    const p = state.mode === "diff" ? state.diffData?.path : state.fileData?.path;
    if (!p) return;
    const normalized = p.replace(/\\/g, "/");
    const fileUri = normalized.startsWith("/") ? `file://${normalized}` : `file:///${normalized}`;
    try {
      await app.request({
        method: "com.google.antigravity/toggle-aux-pane",
        params: { tabType: "fileView", uri: fileUri },
      });
    } catch {
      setStatus("Side-pane fileView is unavailable in this surface.");
    }
  });

  document.getElementById("attach-ctx-btn").addEventListener("click", async () => {
    const p = state.selectedPath || state.currentDir;
    if (!p) return;
    try {
      await app.updateModelContext({
        content: [{ type: "text", text: `Currently viewing in Code Viewer: ${p}` }],
      });
      setStatus(`Attached ${p} to next message context.`);
    } catch (err) {
      setStatus(`Context attach unavailable: ${err.message}`);
    }
  });

  document.getElementById("theme-select").addEventListener("change", (e) => {
    persistPrefs({ theme: e.target.value });
  });

  document.getElementById("clone-theme-btn").addEventListener("click", () => {
    cloneCurrentTheme();
    state.customizerOpen = true;
    renderCustomizer();
  });

  document.getElementById("customize-theme-btn").addEventListener("click", () => {
    state.customizerOpen = !state.customizerOpen;
    renderCustomizer();
  });

  document.getElementById("customizer-close-btn").addEventListener("click", () => {
    state.customizerOpen = false;
    renderCustomizer();
  });

  document.getElementById("customizer-clone-btn").addEventListener("click", () => {
    cloneCurrentTheme();
  });

  document.getElementById("customizer-name-input").addEventListener("change", (e) => {
    const newName = e.target.value.trim();
    if (!newName) return;
    const id = ensureEditableCustomTheme();
    const customThemes = { ...(state.prefs.customThemes || {}) };
    customThemes[id] = { ...(customThemes[id] || {}), label: newName };
    persistPrefs({ customThemes });
  });

  document.getElementById("customizer-kind-select").addEventListener("change", (e) => {
    const id = ensureEditableCustomTheme();
    const customThemes = { ...(state.prefs.customThemes || {}) };
    customThemes[id] = {
      ...(customThemes[id] || {}),
      kind: e.target.value === "light" ? "light" : "dark",
    };
    persistPrefs({ customThemes });
  });

  document.getElementById("customizer-delete-btn").addEventListener("click", () => {
    const active = resolveTheme(state.prefs.theme, state.prefs.customThemes);
    if (!active.isCustom) return;
    const customThemes = { ...(state.prefs.customThemes || {}) };
    delete customThemes[active.id];
    persistPrefs({ customThemes, theme: "github-dark" });
    setStatus(`Deleted custom theme "${active.label}"`);
  });

  document.getElementById("customizer-export-btn").addEventListener("click", async () => {
    const active = resolveTheme(state.prefs.theme, state.prefs.customThemes);
    const jsonText = JSON.stringify(
      { label: active.label, kind: active.kind, vars: active.vars },
      null,
      2
    );
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(jsonText);
        setStatus(`Copied JSON for "${active.label}"`);
      }
    } catch {
      setStatus("Clipboard unavailable");
    }
  });

  const sectionsEl = document.getElementById("customizer-sections");
  sectionsEl.addEventListener("input", (e) => {
    const target = e.target;
    const varKey = target?.dataset?.var;
    if (!varKey) return;
    if (target.classList.contains("color-swatch")) {
      updateCustomThemeColor(varKey, target.value);
    } else if (target.classList.contains("color-hex")) {
      const v = target.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(v) || /^rgba?\([^)]+\)$/i.test(v)) {
        updateCustomThemeColor(varKey, v);
      }
    }
  });

  document.getElementById("font-select").addEventListener("change", (e) => {
    persistPrefs({ fontFamily: e.target.value });
  });

  document.getElementById("custom-font-input").addEventListener("input", (e) => {
    persistPrefs({ customFont: e.target.value });
  });

  document.getElementById("font-size-slider").addEventListener("input", (e) => {
    persistPrefs({ fontSize: parseInt(e.target.value, 10) });
  });

  document.getElementById("font-dec-btn").addEventListener("click", () => {
    const next = Math.max(10, (Number(state.prefs.fontSize) || 14) - 1);
    persistPrefs({ fontSize: next });
  });

  document.getElementById("font-inc-btn").addEventListener("click", () => {
    const next = Math.min(28, (Number(state.prefs.fontSize) || 14) + 1);
    persistPrefs({ fontSize: next });
  });

  document.getElementById("line-height-select").addEventListener("change", (e) => {
    persistPrefs({ lineHeight: parseFloat(e.target.value) });
  });

  document.getElementById("line-numbers-check").addEventListener("change", (e) => {
    persistPrefs({ showLineNumbers: Boolean(e.target.checked) });
  });

  document.getElementById("word-wrap-check").addEventListener("change", (e) => {
    persistPrefs({ wordWrap: Boolean(e.target.checked) });
  });

  document.getElementById("show-hidden-check").addEventListener("change", (e) => {
    persistPrefs({ showHidden: Boolean(e.target.checked) });
    navigateDirectory(state.currentDir || state.defaultRoot);
  });

  document.getElementById("tab-files").addEventListener("click", () => {
    state.sidebarTab = "files";
    renderSidebar();
  });

  document.getElementById("tab-changes").addEventListener("click", () => {
    state.sidebarTab = "changes";
    renderSidebar();
  });

  document.getElementById("filter-input").addEventListener("input", (e) => {
    state.filterText = e.target.value;
    renderSidebar();
  });

  document.getElementById("tree-list").addEventListener("click", (e) => {
    const item = e.target.closest(".tree-item");
    if (!item) return;
    const kind = item.dataset.kind;
    const targetPath = item.dataset.path;
    if (!targetPath) return;

    if (kind === "dir") {
      navigateDirectory(targetPath);
    } else if (kind === "change") {
      state.selectedPath = targetPath;
      if (window.innerWidth < 680) state.sidebarCollapsed = true;
      openDiff(targetPath);
    } else {
      if (window.innerWidth < 680) state.sidebarCollapsed = true;
      openFile(targetPath);
    }
  });
}

function hydrateFromToolResult(sc) {
  if (!sc || typeof sc !== "object") return;
  if (sc.defaultRoot) state.defaultRoot = sc.defaultRoot;
  if (sc.root) {
    state.currentDir = sc.root;
    const pathInput = document.getElementById("path-input");
    if (pathInput) pathInput.value = sc.root;
  }
  if (sc.listing) {
    state.listing = sc.listing;
  }
  if (sc.preferences) {
    const local = loadLocalPrefs();
    state.prefs = {
      ...DEFAULT_PREFS,
      ...sc.preferences,
      ...local,
      customThemes: {
        ...(sc.preferences.customThemes || {}),
        ...(local.customThemes || {}),
      },
    };
    applyAppearance();
  }
  if (sc.activeMode === "diff" || sc.activeMode === "file") {
    state.mode = sc.activeMode;
    updateModeButtons();
  }
  if (sc.fileData) {
    state.fileData = sc.fileData;
    state.selectedPath = sc.fileData.path || "";
    const pathInput = document.getElementById("path-input");
    if (pathInput && sc.fileData.path) pathInput.value = sc.fileData.path;
  }
  if (sc.diffData) {
    state.diffData = sc.diffData;
    if (sc.diffData.path) state.selectedPath = sc.diffData.path;
  }
  renderSidebar();
  renderCodeView();
  setStatus(
    state.fileData?.name
      ? `${state.fileData.name} (${state.fileData.lines} lines)`
      : `Browsing ${state.currentDir || state.defaultRoot}`
  );
}

async function boot() {
  // Apply saved local prefs immediately before connect so there is zero theme flash.
  state.prefs = { ...DEFAULT_PREFS, ...loadLocalPrefs() };
  buildSkeleton();
  applyAppearance();

  // Register MCP App handlers BEFORE connect() so no notifications are missed.
  app.ontoolinput = ({ arguments: args }) => {
    if (args?.path) setStatus(`Opening ${args.path}...`);
  };

  app.ontoolresult = (result) => {
    if (result?.structuredContent) {
      hydrateFromToolResult(result.structuredContent);
    }
  };

  app.ontoolcancelled = () => {
    setStatus("Tool call cancelled");
  };

  app.onhostcontextchanged = (ctx) => {
    if (ctx?.theme) applyDocumentTheme(ctx.theme);
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  };

  try {
    await app.connect();
    state.connected = true;
    state.hostCaps = app.getHostCapabilities() || {};
    const ctx = app.getHostContext();
    if (ctx?.theme) applyDocumentTheme(ctx.theme);
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

    const attachBtn = document.getElementById("attach-ctx-btn");
    if (attachBtn && state.hostCaps?.updateModelContext) {
      attachBtn.style.display = "inline-flex";
    }

    if (state.hostCaps?.serverTools) {
      try {
        const prefRes = await callServer("get_preferences", {});
        if (prefRes?.preferences) {
          const local = loadLocalPrefs();
          state.prefs = {
            ...DEFAULT_PREFS,
            ...prefRes.preferences,
            ...local,
            customThemes: {
              ...(prefRes.preferences.customThemes || {}),
              ...(local.customThemes || {}),
            },
          };
          applyAppearance();
        }
      } catch {
        // Ignore if tool call races with initial open
      }
    }
  } catch (err) {
    setStatus(`MCP bridge error: ${err?.message || err}`);
  }
}

boot();
