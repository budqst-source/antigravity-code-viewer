#!/usr/bin/env python3
# Copyright 2026 budqst
# SPDX-License-Identifier: Apache-2.0
"""Zero-dependency MCP server for the Antigravity Code Viewer MCP App."""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

APP_URI = "ui://code-viewer/app.html"
APP_MIME = "text/html;profile=mcp-app"
SUPPORTED_PROTOCOL_VERSIONS = (
    "2025-11-25",
    "2025-06-18",
    "2025-03-26",
    "2024-11-05",
)
MAX_FILE_BYTES = 512 * 1024
MAX_DIFF_BYTES = 700 * 1024

# Extension-to-language ID lookup table shared with the frontend syntax highlighter.
EXT_LANGUAGE_MAP = {
    ".c": "c",
    ".h": "cpp",
    ".cpp": "cpp",
    ".cc": "cpp",
    ".cxx": "cpp",
    ".hpp": "cpp",
    ".hh": "cpp",
    ".hxx": "cpp",
    ".ipp": "cpp",
    ".tpp": "cpp",
    ".inl": "cpp",
    ".cmake": "cmake",
    ".go": "go",
    ".py": "python",
    ".pyi": "python",
    ".pyw": "python",
    ".json": "json",
    ".json5": "json5",
    ".jsonc": "json5",
    ".md": "markdown",
    ".markdown": "markdown",
    ".fbs": "fbs",
    ".diff": "diff",
    ".patch": "diff",
    ".js": "javascript",
    ".mjs": "javascript",
    ".cjs": "javascript",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".jsx": "javascript",
    ".sh": "bash",
    ".bash": "bash",
    ".ps1": "powershell",
    ".yml": "yaml",
    ".yaml": "yaml",
    ".toml": "toml",
    ".ini": "ini",
    ".cfg": "ini",
    ".txt": "text",
}

DEFAULT_PREFS = {
    "theme": "tokyo-night",
    "customThemes": {},
    "fontFamily": "Cascadia Code",
    "customFont": "",
    "fontSize": 14,
    "lineHeight": 1.55,
    "showLineNumbers": True,
    "wordWrap": False,
    "showHidden": False,
}


def _subprocess_kwargs() -> dict[str, Any]:
    kwargs: dict[str, Any] = {
        "capture_output": True,
        "text": True,
        "encoding": "utf-8",
        "errors": "replace",
        "timeout": 8,
    }
    if os.name == "nt" and hasattr(subprocess, "CREATE_NO_WINDOW"):
        kwargs["creationflags"] = subprocess.CREATE_NO_WINDOW
    return kwargs


# Infers a Code Viewer highlighter language key from filename and extension.
def detect_language(file_path: Path) -> str:
    """Map exact filenames and extensions to frontend highlighter language IDs."""
    name_lower = file_path.name.lower()
    if name_lower == "cmakelists.txt" or name_lower.endswith(".cmake"):
        return "cmake"
    if name_lower in ("go.mod", "go.work"):
        return "gomod"
    if name_lower in ("makefile", "gnumakefile"):
        return "bash"
    return EXT_LANGUAGE_MAP.get(file_path.suffix.lower(), "text")


# Resolves the initial repository root from CODE_VIEWER_DEFAULT_ROOT, home directory, or cwd.
def resolve_default_root() -> str:
    """Return the initial browse directory when no explicit root argument is provided."""
    candidates = [
        os.environ.get("CODE_VIEWER_DEFAULT_ROOT", ""),
        str(Path.home()),
    ]
    for candidate in candidates:
        if candidate and Path(candidate).exists():
            return str(Path(candidate).resolve())
    return str(Path.cwd().resolve())


def _run_git(cwd: Path, args: list[str]) -> tuple[int, str, str]:
    try:
        proc = subprocess.run(
            ["git", "-C", str(cwd), *args],
            **_subprocess_kwargs(),
        )
        return proc.returncode, proc.stdout, proc.stderr
    except (OSError, subprocess.SubprocessError) as exc:
        return 1, "", str(exc)


def find_git_root(target: Path) -> Path | None:
    probe = target if target.is_dir() else target.parent
    if not probe.exists():
        return None
    rc, out, _ = _run_git(probe, ["rev-parse", "--show-toplevel"])
    if rc != 0 or not out.strip():
        return None
    return Path(out.strip()).resolve()


def get_git_branch(repo_root: Path) -> str | None:
    rc, out, _ = _run_git(repo_root, ["rev-parse", "--abbrev-ref", "HEAD"])
    if rc != 0:
        return None
    branch = out.strip()
    return branch or None


def get_git_status(repo_root: Path) -> tuple[dict[str, str], list[dict[str, str]]]:
    rc, out, _ = _run_git(
        repo_root,
        ["status", "--porcelain=v1", "-uall", "--no-renames"],
    )
    status_map: dict[str, str] = {}
    changed_files: list[dict[str, str]] = []
    if rc != 0 or not out:
        return status_map, changed_files

    for raw_line in out.splitlines():
        if len(raw_line) < 4:
            continue
        code = raw_line[:2].strip() or "M"
        rel_part = raw_line[3:].strip()
        if rel_part.startswith('"') and rel_part.endswith('"'):
            rel_part = rel_part[1:-1]
        abs_path = (repo_root / rel_part).resolve()
        norm_key = os.path.normcase(str(abs_path))
        status_map[norm_key] = code
        changed_files.append(
            {
                "path": str(abs_path),
                "relPath": rel_part.replace("\\", "/"),
                "name": abs_path.name,
                "status": code,
            }
        )
    return status_map, changed_files


def list_directory(path_str: str | None = None, show_hidden: bool = False) -> dict[str, Any]:
    target = Path(path_str).expanduser() if path_str else Path(resolve_default_root())
    try:
        resolved = target.resolve()
    except OSError as exc:
        return {"error": f"Invalid path: {exc}", "path": str(target), "entries": []}

    if resolved.is_file():
        resolved = resolved.parent

    if not resolved.exists():
        return {
            "error": f"Directory does not exist: {resolved}",
            "path": str(resolved),
            "entries": [],
        }

    git_root = find_git_root(resolved)
    git_branch = get_git_branch(git_root) if git_root else None
    status_map, changed_files = get_git_status(git_root) if git_root else ({}, [])

    # Precompute which directories have dirty descendants
    dirty_dirs: set[str] = set()
    for ch in changed_files:
        p = Path(ch["path"]).parent
        while True:
            dirty_dirs.add(os.path.normcase(str(p)))
            if git_root and p == git_root:
                break
            if p.parent == p:
                break
            p = p.parent

    entries: list[dict[str, Any]] = []
    try:
        items = list(resolved.iterdir())
    except OSError as exc:
        return {
            "error": f"Cannot list directory: {exc}",
            "path": str(resolved),
            "entries": [],
        }

    for entry in items:
        name = entry.name
        if not show_hidden and name.startswith("."):
            continue
        try:
            is_dir = entry.is_dir()
            size = None if is_dir else entry.stat().st_size
        except OSError:
            continue

        abs_entry = str(entry.resolve())
        norm_entry = os.path.normcase(abs_entry)
        git_status = status_map.get(norm_entry)
        if is_dir and not git_status and norm_entry in dirty_dirs:
            git_status = "*"

        entries.append(
            {
                "name": name,
                "path": abs_entry,
                "isDir": is_dir,
                "size": size,
                "ext": "" if is_dir else entry.suffix.lower(),
                "language": "dir" if is_dir else detect_language(entry),
                "gitStatus": git_status,
            }
        )

    entries.sort(key=lambda e: (not e["isDir"], e["name"].lower()))

    parent_path = str(resolved.parent) if resolved.parent != resolved else None
    return {
        "path": str(resolved),
        "parent": parent_path,
        "isGitRepo": git_root is not None,
        "gitRoot": str(git_root) if git_root else None,
        "gitBranch": git_branch,
        "entries": entries,
        "changedFiles": changed_files[:250],
        "changedCount": len(changed_files),
    }


def read_code_file(path_str: str, max_bytes: int = MAX_FILE_BYTES) -> dict[str, Any]:
    if not path_str:
        return {"error": "Missing file path"}

    target = Path(path_str).expanduser()
    try:
        resolved = target.resolve()
    except OSError as exc:
        return {"error": f"Invalid file path: {exc}", "path": path_str}

    if not resolved.exists():
        return {"error": f"File not found: {resolved}", "path": str(resolved)}
    if resolved.is_dir():
        return {"error": f"Path is a directory, not a file: {resolved}", "path": str(resolved)}

    limit = max(4096, min(int(max_bytes or MAX_FILE_BYTES), MAX_FILE_BYTES))
    try:
        file_size = resolved.stat().st_size
        with resolved.open("rb") as fh:
            raw = fh.read(limit + 1)
    except OSError as exc:
        return {"error": f"Cannot read file: {exc}", "path": str(resolved)}

    truncated = len(raw) > limit
    if truncated:
        raw = raw[:limit]

    if b"\x00" in raw[:8192]:
        return {
            "path": str(resolved),
            "name": resolved.name,
            "ext": resolved.suffix.lower(),
            "language": "binary",
            "size": file_size,
            "lines": 0,
            "truncated": False,
            "isBinary": True,
            "content": "",
            "error": "Binary file cannot be displayed as source text.",
        }

    text = raw.decode("utf-8", errors="replace").replace("\r\n", "\n")
    git_root = find_git_root(resolved)
    git_status = None
    if git_root:
        status_map, _ = get_git_status(git_root)
        git_status = status_map.get(os.path.normcase(str(resolved)))

    return {
        "path": str(resolved),
        "dir": str(resolved.parent),
        "name": resolved.name,
        "ext": resolved.suffix.lower(),
        "language": detect_language(resolved),
        "size": file_size,
        "lines": text.count("\n") + (1 if text else 0),
        "truncated": truncated,
        "isBinary": False,
        "gitRoot": str(git_root) if git_root else None,
        "gitStatus": git_status,
        "content": text,
    }


def _synthesized_untracked_diff(file_path: Path, rel_path: str) -> str:
    try:
        raw = file_path.read_bytes()[: 256 * 1024]
    except OSError:
        return ""
    if b"\x00" in raw[:8192]:
        return f"--- /dev/null\n+++ b/{rel_path}\n@@ -0,0 +0,0 @@\n+Binary untracked file ({file_path.stat().st_size} bytes)\n"
    text = raw.decode("utf-8", errors="replace").replace("\r\n", "\n")
    lines = text.split("\n")
    if lines and lines[-1] == "":
        lines.pop()
    count = len(lines)
    header = [
        f"diff --git a/{rel_path} b/{rel_path}",
        "new file mode 100644",
        "--- /dev/null",
        f"+++ b/{rel_path}",
        f"@@ -0,0 +1,{count} @@",
    ]
    body = [f"+{ln}" for ln in lines]
    return "\n".join(header + body) + "\n"


def git_diff_file(
    path_str: str | None = None,
    staged: bool = False,
    context_lines: int = 3,
) -> dict[str, Any]:
    target = Path(path_str).expanduser() if path_str else Path(resolve_default_root())
    try:
        resolved = target.resolve()
    except OSError as exc:
        return {"error": f"Invalid path: {exc}", "diff": ""}

    if not resolved.exists():
        return {"error": f"Path does not exist: {resolved}", "diff": ""}

    git_root = find_git_root(resolved)
    if not git_root:
        return {
            "path": str(resolved),
            "isGitRepo": False,
            "error": "Path is not inside a git repository.",
            "diff": "",
            "changedFiles": [],
        }

    ctx = max(0, min(int(context_lines if context_lines is not None else 3), 20))
    status_map, changed_files = get_git_status(git_root)
    git_branch = get_git_branch(git_root)

    rel_target = "."
    try:
        rel = resolved.relative_to(git_root)
        rel_target = "." if str(rel) == "." else rel.as_posix()
    except ValueError:
        rel_target = "."

    cmd = ["diff", f"-U{ctx}", "--no-color"]
    if staged:
        cmd.append("--staged")
    if rel_target != ".":
        cmd.extend(["--", rel_target])

    rc, diff_out, err = _run_git(git_root, cmd)
    if rc != 0 and not diff_out:
        return {
            "path": str(resolved),
            "gitRoot": str(git_root),
            "gitBranch": git_branch,
            "isGitRepo": True,
            "staged": staged,
            "error": err.strip() or "git diff failed",
            "diff": "",
            "changedFiles": changed_files[:250],
        }

    if not diff_out.strip() and resolved.is_file() and not staged:
        status = status_map.get(os.path.normcase(str(resolved)))
        if status == "??":
            diff_out = _synthesized_untracked_diff(resolved, rel_target)

    diff_out = diff_out.replace("\r\n", "\n")
    truncated = False
    encoded = diff_out.encode("utf-8", errors="replace")
    if len(encoded) > MAX_DIFF_BYTES:
        diff_out = encoded[:MAX_DIFF_BYTES].decode("utf-8", errors="ignore")
        truncated = True

    return {
        "path": str(resolved),
        "name": resolved.name,
        "isDir": resolved.is_dir(),
        "gitRoot": str(git_root),
        "gitBranch": git_branch,
        "isGitRepo": True,
        "staged": staged,
        "clean": len(diff_out.strip()) == 0,
        "truncated": truncated,
        "diff": diff_out,
        "changedFiles": changed_files[:250],
    }


class CodeViewerServer:
    """Stdio JSON-RPC 2.0 MCP server with UI resources and app-only tools."""

    def __init__(self, app_html_path: Path, data_dir: Path) -> None:
        self.app_html_path = app_html_path
        self.data_dir = data_dir
        self.prefs_path = data_dir / "prefs.json"

    def load_app_html(self) -> str:
        env_override = os.environ.get("CODE_VIEWER_APP_HTML", "").strip()
        target = Path(env_override) if env_override else self.app_html_path
        return target.read_text(encoding="utf-8")

    def get_preferences(self) -> dict[str, Any]:
        prefs = dict(DEFAULT_PREFS)
        if self.prefs_path.exists():
            try:
                loaded = json.loads(self.prefs_path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    prefs.update(loaded)
            except (OSError, json.JSONDecodeError):
                pass
        return prefs

    def save_preferences(self, updates: dict[str, Any]) -> dict[str, Any]:
        prefs = self.get_preferences()
        allowed_keys = {
            "theme",
            "customThemes",
            "fontFamily",
            "customFont",
            "fontSize",
            "lineHeight",
            "showLineNumbers",
            "wordWrap",
            "showHidden",
            "lastRoot",
            "lastPath",
        }
        for key, val in updates.items():
            if key in allowed_keys:
                prefs[key] = val
        try:
            self.data_dir.mkdir(parents=True, exist_ok=True)
            self.prefs_path.write_text(
                json.dumps(prefs, indent=2), encoding="utf-8"
            )
        except OSError as exc:
            return {"preferences": prefs, "saved": False, "error": str(exc)}
        return {"preferences": prefs, "saved": True}

    def tool_definitions(self) -> list[dict[str, Any]]:
        return [
            {
                "name": "open_code_viewer",
                "title": "Code Viewer",
                "description": (
                    "Open the interactive Code Viewer to browse local repository files, "
                    "read syntax-highlighted source code, or inspect git diffs with "
                    "customizable themes, monospace fonts, and point sizes."
                ),
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "path": {
                            "type": "string",
                            "description": "Optional file or folder path to open immediately.",
                        },
                        "mode": {
                            "type": "string",
                            "enum": ["file", "diff"],
                            "description": "Optional view mode ('file' or 'diff').",
                        },
                        "root": {
                            "type": "string",
                            "description": "Optional root folder for the file tree.",
                        },
                    },
                    "additionalProperties": False,
                },
                "_meta": {
                    "ui": {"resourceUri": APP_URI},
                    "com.google.antigravity/ui": {
                        "entrypoints": [
                            {"type": "aux_pane", "title": "Code Viewer"},
                            {"type": "global", "title": "Code Viewer"},
                        ]
                    },
                },
            },
            {
                "name": "list_directory",
                "title": "List Directory",
                "description": "List files and folders with git status annotations.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "path": {"type": "string"},
                        "showHidden": {"type": "boolean"},
                    },
                    "additionalProperties": False,
                },
                "_meta": {"ui": {"visibility": ["app"]}},
            },
            {
                "name": "read_code_file",
                "title": "Read Code File",
                "description": "Read a source file for display in Code Viewer.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "path": {"type": "string"},
                        "maxBytes": {"type": "integer"},
                    },
                    "required": ["path"],
                    "additionalProperties": False,
                },
                "_meta": {"ui": {"visibility": ["app"]}},
            },
            {
                "name": "git_diff_file",
                "title": "Git Diff File",
                "description": "Get unified git diff for a file or repository folder.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "path": {"type": "string"},
                        "staged": {"type": "boolean"},
                        "contextLines": {"type": "integer"},
                    },
                    "additionalProperties": False,
                },
                "_meta": {"ui": {"visibility": ["app"]}},
            },
            {
                "name": "get_preferences",
                "title": "Get Preferences",
                "description": "Load saved Code Viewer theme, font, and layout preferences.",
                "inputSchema": {
                    "type": "object",
                    "properties": {},
                    "additionalProperties": False,
                },
                "_meta": {"ui": {"visibility": ["app"]}},
            },
            {
                "name": "save_preferences",
                "title": "Save Preferences",
                "description": "Persist Code Viewer theme, font, and layout preferences.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "theme": {"type": "string"},
                        "customThemes": {"type": "object"},
                        "fontFamily": {"type": "string"},
                        "customFont": {"type": "string"},
                        "fontSize": {"type": "number"},
                        "lineHeight": {"type": "number"},
                        "showLineNumbers": {"type": "boolean"},
                        "wordWrap": {"type": "boolean"},
                        "showHidden": {"type": "boolean"},
                        "lastRoot": {"type": "string"},
                        "lastPath": {"type": "string"},
                    },
                    "additionalProperties": True,
                },
                "_meta": {"ui": {"visibility": ["app"]}},
            },
        ]

    def handle_open_code_viewer(self, args: dict[str, Any]) -> dict[str, Any]:
        default_root = resolve_default_root()
        prefs = self.get_preferences()
        show_hidden = bool(prefs.get("showHidden", False))

        raw_path = (args.get("path") or "").strip()
        raw_root = (args.get("root") or "").strip()
        mode = args.get("mode")

        target_path = Path(raw_path).expanduser().resolve() if raw_path else None
        if raw_root:
            browse_root = str(Path(raw_root).expanduser().resolve())
        elif target_path and target_path.exists():
            browse_root = str(target_path if target_path.is_dir() else target_path.parent)
        else:
            browse_root = default_root

        listing = list_directory(browse_root, show_hidden=show_hidden)

        file_data = None
        diff_data = None
        active_mode = mode if mode in ("file", "diff") else "file"

        if target_path and target_path.exists():
            if target_path.is_file():
                if active_mode == "diff":
                    diff_data = git_diff_file(str(target_path))
                else:
                    file_data = read_code_file(str(target_path))
            elif active_mode == "diff":
                diff_data = git_diff_file(str(target_path))
        elif active_mode == "diff":
            diff_data = git_diff_file(browse_root)

        summary = f"Opened Code Viewer at {browse_root}"
        if target_path:
            summary = f"Opened Code Viewer for {target_path} (mode={active_mode})"

        return {
            "content": [{"type": "text", "text": summary}],
            "structuredContent": {
                "defaultRoot": default_root,
                "root": browse_root,
                "activeMode": active_mode,
                "listing": listing,
                "fileData": file_data,
                "diffData": diff_data,
                "preferences": prefs,
            },
            "isError": False,
        }

    def call_tool(self, name: str, arguments: dict[str, Any] | None) -> dict[str, Any]:
        args = arguments if isinstance(arguments, dict) else {}
        if name == "open_code_viewer":
            return self.handle_open_code_viewer(args)
        if name == "list_directory":
            result = list_directory(
                args.get("path"),
                show_hidden=bool(args.get("showHidden", False)),
            )
            return _wrap_structured(result, is_error="error" in result and not result.get("entries"))
        if name == "read_code_file":
            result = read_code_file(
                str(args.get("path", "")),
                max_bytes=int(args.get("maxBytes", MAX_FILE_BYTES)),
            )
            return _wrap_structured(result, is_error=bool(result.get("error") and not result.get("isBinary")))
        if name == "git_diff_file":
            result = git_diff_file(
                args.get("path"),
                staged=bool(args.get("staged", False)),
                context_lines=int(args.get("contextLines", 3)),
            )
            return _wrap_structured(result, is_error=bool(result.get("error") and result.get("isGitRepo") is not False))
        if name == "get_preferences":
            return _wrap_structured({"preferences": self.get_preferences()})
        if name == "save_preferences":
            return _wrap_structured(self.save_preferences(args))

        return {
            "content": [{"type": "text", "text": f"Unknown tool: {name}"}],
            "isError": True,
        }

    def handle_request(self, req: dict[str, Any]) -> dict[str, Any] | None:
        method = req.get("method")
        req_id = req.get("id")
        params = req.get("params") if isinstance(req.get("params"), dict) else {}

        # Notifications have no id and expect no response.
        if req_id is None:
            return None

        if method == "initialize":
            client_version = params.get("protocolVersion")
            version = (
                client_version
                if isinstance(client_version, str) and client_version
                else SUPPORTED_PROTOCOL_VERSIONS[0]
            )
            return _ok(
                req_id,
                {
                    "protocolVersion": version,
                    "capabilities": {
                        "tools": {"listChanged": False},
                        "resources": {"subscribe": False, "listChanged": False},
                    },
                    "serverInfo": {"name": "code-viewer", "version": "1.0.0"},
                },
            )

        if method == "ping":
            return _ok(req_id, {})

        if method == "tools/list":
            return _ok(req_id, {"tools": self.tool_definitions()})

        if method == "tools/call":
            tool_name = params.get("name", "")
            tool_args = params.get("arguments")
            return _ok(req_id, self.call_tool(tool_name, tool_args))

        if method == "resources/list":
            return _ok(
                req_id,
                {
                    "resources": [
                        {
                            "uri": APP_URI,
                            "name": "Code Viewer App",
                            "description": "Interactive source code and git diff viewer UI",
                            "mimeType": APP_MIME,
                            "_meta": {"ui": {"prefersBorder": False}},
                        }
                    ]
                },
            )

        if method == "resources/templates/list":
            return _ok(req_id, {"resourceTemplates": []})

        if method == "resources/read":
            uri = params.get("uri")
            if uri != APP_URI:
                return _err(req_id, -32602, f"Unknown resource URI: {uri}")
            try:
                html = self.load_app_html()
            except OSError as exc:
                return _err(req_id, -32603, f"Failed to read UI HTML: {exc}")
            return _ok(
                req_id,
                {
                    "contents": [
                        {
                            "uri": APP_URI,
                            "mimeType": APP_MIME,
                            "text": html,
                            "_meta": {"ui": {"prefersBorder": False}},
                        }
                    ]
                },
            )

        return _err(req_id, -32601, f"Method not found: {method}")


def _wrap_structured(data: dict[str, Any], is_error: bool = False) -> dict[str, Any]:
    return {
        "content": [{"type": "text", "text": json.dumps(data, ensure_ascii=False)}],
        "structuredContent": data,
        "isError": is_error,
    }


def _ok(req_id: Any, result: dict[str, Any]) -> dict[str, Any]:
    return {"jsonrpc": "2.0", "id": req_id, "result": result}


def _err(req_id: Any, code: int, message: str) -> dict[str, Any]:
    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": code, "message": message}}


def serve_stdio(server: CodeViewerServer) -> None:
    stdin = sys.stdin.buffer
    stdout = sys.stdout.buffer

    while True:
        raw_line = stdin.readline()
        if not raw_line:
            break
        line = raw_line.decode("utf-8", errors="replace").strip()
        if not line:
            continue

        try:
            msg = json.loads(line)
        except json.JSONDecodeError as exc:
            resp = _err(None, -32700, f"Parse error: {exc}")
            stdout.write(json.dumps(resp).encode("utf-8") + b"\n")
            stdout.flush()
            continue

        if not isinstance(msg, dict):
            continue

        try:
            resp = server.handle_request(msg)
        except Exception as exc:  # pragma: no cover - defensive stdio guard
            req_id = msg.get("id")
            if req_id is None:
                continue
            resp = _err(req_id, -32603, f"Internal error: {exc}")

        if resp is not None:
            stdout.write(json.dumps(resp, ensure_ascii=False).encode("utf-8") + b"\n")
            stdout.flush()


def main() -> None:
    plugin_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="Code Viewer MCP App server")
    parser.add_argument(
        "--data_dir",
        default=str(plugin_root / ".data"),
        help="Directory for persistent plugin data",
    )
    parser.add_argument(
        "--app_html",
        default=str(plugin_root / "dist" / "app.html"),
        help="Path to the bundled self-contained app HTML",
    )
    args = parser.parse_args()

    server = CodeViewerServer(
        app_html_path=Path(args.app_html),
        data_dir=Path(args.data_dir),
    )
    serve_stdio(server)


if __name__ == "__main__":
    main()
