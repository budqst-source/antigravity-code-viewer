# Code Viewer — Antigravity MCP App Plugin

Interactive source code and git diff viewer for local repositories, packaged as an Antigravity 2.0 MCP App plugin.

## Features

- **Zero-dependency Python 3 MCP Server** (`server/server.py`) implementing `open_code_viewer` (`aux_pane` + `global` entrypoints) and app-only tools (`list_directory`, `read_code_file`, `git_diff_file`, `get_preferences`, `save_preferences`).
- **19 Curated Syntax Themes**: Includes Dark Fyniks, Electric Fyniks, GitHub Dark/Light, Tokyo Night, Dracula, Catppuccin Mocha, Monokai, Gruvbox Dark, Nord, One Dark, and High-Contrast variants — plus live **Copy Theme** and **Colors** customization.
- **Monospace Font Picker**: Cascadia Code, JetBrains Mono, Fira Code, Consolas, Courier New, plus custom font input.
- **Exact Point-Size & Leading Controls**: `10px`–`28px` slider and `−` / `+` 1px step buttons, plus line-height selector.
- **Persistent Preferences**: Saved in both `localStorage` and `${PLUGIN_DATA}/prefs.json`.
- **100% Offline Syntax Highlighter**: Built-in pure JS/CSS tokenizer for C/C++, CMake, Python, JSON/JSON5, Markdown, FlatBuffers (`.fbs`), and unified Diffs.
- **Repository Navigation**: Quick path bar, folder tree, git status badges, changed-files tab, line numbers toggle, word-wrap toggle, and one-click copy.

## Opening in Antigravity 2.0

1. Open the **+** menu in the right side pane and select **Code Viewer** (`aux_pane`), or click **Code Viewer** in the left sidebar (`global` view).
2. Or ask the agent: *"Open Code Viewer for `F:\github\forgecraft`"*.

## License

Licensed under the [Apache License, Version 2.0](LICENSE) (`SPDX-License-Identifier: Apache-2.0`), Copyright 2026 `budqst`. See [NOTICE](NOTICE) for attribution details.
