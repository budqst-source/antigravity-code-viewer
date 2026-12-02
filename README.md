# Code Viewer — Antigravity MCP App Plugin

Interactive local source code and git diff viewer packaged as an **Antigravity 2.0 MCP App plugin**, featuring 19 built-in syntax themes, live color customization, monospace font & exact point-size controls, and 100% offline highlighting.

## Features

- **Zero-Dependency Python 3 MCP Server** (`server/server.py`): Implements `open_code_viewer` (`aux_pane` + `global` views) alongside app-only tools (`list_directory`, `read_code_file`, `git_diff_file`, `get_preferences`, `save_preferences`).
- **19 Curated Syntax Themes**: Includes **Dark Fyniks**, **Electric Fyniks**, GitHub Dark / Light, Tokyo Night, Dracula, Catppuccin Mocha, Monokai, Gruvbox Dark, Nord, One Dark, and High-Contrast variants.
- **Live Theme Cloner & Color Editor**: Clone any built-in theme with **Copy Theme** and customize UI chrome, syntax tokens, and diff colors live via **Colors**.
- **Monospace Font & Typography Controls**: Choose Cascadia Code, JetBrains Mono, Fira Code, Consolas, Courier New, or any custom installed font, with a `10px`–`28px` size slider, `−` / `+` `1px` step buttons, and line-height selector.
- **100% Offline Syntax & Diff Engine**: Built-in pure JS/CSS highlighter supporting C/C++, Go (`go` / `go.mod`), CMake, Python, JavaScript/TypeScript, JSON/JSON5, Markdown, FlatBuffers (`.fbs`), shell scripts, and unified git diffs.
- **Repository Navigation & Persistence**: Quick path bar, collapsible directory tree, git status badges, changed-files tab, line-number toggle, word-wrap toggle, one-click copy, and synced preferences (`localStorage` + `${PLUGIN_DATA}/prefs.json`).

## Installation

1. Clone or extract this repository into your Antigravity plugins directory:
   - **macOS / Linux:** `~/.gemini/config/plugins/code-viewer`
   - **Windows:** `%USERPROFILE%\.gemini\config\plugins\code-viewer`
   ```bash
   git clone https://github.com/budqst-source/antigravity-code-viewer.git ~/.gemini/config/plugins/code-viewer
   ```
2. Reload Antigravity (`Ctrl` + `R` / `Cmd` + `R`) so the plugin and MCP server (`viewer`) load automatically.
3. *(Optional)* Set `CODE_VIEWER_DEFAULT_ROOT` in your environment or `mcp_config.json` to override the initial browse folder (defaults to your home/current working directory).

## Usage

- Open the **+** menu in the right side pane and select **Code Viewer** (`aux_pane`), or click **Code Viewer** in the left sidebar (`global` view).
- Or ask your agent directly: *"Open Code Viewer for `/path/to/your/repo`"*.

## Building from Source

The pre-bundled UI lives in `dist/app.html` so no Node runtime is needed to use the plugin. To modify the frontend (`ui/src/*`) and rebuild `dist/app.html`:

```bash
cd ui
npm install
node build.mjs
```

## License

Licensed under the [Apache License, Version 2.0](LICENSE) (`SPDX-License-Identifier: Apache-2.0`), Copyright 2026 `budqst`. See [NOTICE](NOTICE) for attribution details.
