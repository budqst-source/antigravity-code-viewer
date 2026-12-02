// Copyright 2026 budqst
// SPDX-License-Identifier: Apache-2.0

// Escapes HTML metacharacters before emitting syntax-highlighted token spans.
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function span(cls, text) {
  return `<span class="tok-${cls}">${escapeHtml(text)}</span>`;
}

const CPP_KEYWORDS = new Set([
  "alignas", "alignof", "and", "and_eq", "asm", "auto", "bitand", "bitor",
  "break", "case", "catch", "class", "compl", "concept", "const", "consteval",
  "constexpr", "constinit", "const_cast", "continue", "co_await", "co_return",
  "co_yield", "decltype", "default", "delete", "do", "dynamic_cast", "else",
  "enum", "explicit", "export", "extern", "false", "final", "for", "friend",
  "goto", "if", "inline", "mutable", "namespace", "new", "noexcept", "not",
  "not_eq", "nullptr", "operator", "or", "or_eq", "override", "private",
  "protected", "public", "register", "reinterpret_cast", "requires", "return",
  "sizeof", "static", "static_assert", "static_cast", "struct", "switch",
  "template", "this", "thread_local", "throw", "true", "try", "typedef",
  "typeid", "typename", "union", "using", "virtual", "volatile", "while",
  "xor", "xor_eq", "import", "module"
]);

const CPP_TYPES = new Set([
  "bool", "char", "char8_t", "char16_t", "char32_t", "double", "float", "int",
  "long", "short", "signed", "unsigned", "void", "wchar_t", "size_t", "ssize_t",
  "ptrdiff_t", "intptr_t", "uintptr_t", "int8_t", "int16_t", "int32_t", "int64_t",
  "uint8_t", "uint16_t", "uint32_t", "uint64_t", "std", "string", "string_view",
  "vector", "array", "span", "optional", "expected", "variant", "unique_ptr",
  "shared_ptr", "weak_ptr", "map", "unordered_map", "set", "unordered_set",
  "pair", "tuple", "function", "mutex", "atomic", "filesystem", "path", "byte"
]);

const PY_KEYWORDS = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break",
  "class", "continue", "def", "del", "elif", "else", "except", "finally",
  "for", "from", "global", "if", "import", "in", "is", "lambda", "match",
  "case", "nonlocal", "not", "or", "pass", "raise", "return", "try", "while",
  "with", "yield"
]);

const PY_BUILTINS = new Set([
  "abs", "all", "any", "bool", "bytes", "callable", "dict", "dir", "enumerate",
  "eval", "filter", "float", "frozenset", "getattr", "hasattr", "hash", "int",
  "isinstance", "issubclass", "iter", "len", "list", "map", "max", "min",
  "next", "object", "open", "ord", "print", "property", "range", "repr",
  "reversed", "round", "set", "setattr", "slice", "sorted", "staticmethod",
  "str", "sum", "super", "tuple", "type", "vars", "zip", "Path", "Exception",
  "ValueError", "TypeError", "KeyError", "OSError", "RuntimeError"
]);

const FBS_KEYWORDS = new Set([
  "namespace", "table", "struct", "enum", "union", "root_type",
  "file_identifier", "file_extension", "attribute", "include", "rpc_service",
  "native_include", "true", "false", "null"
]);

const FBS_TYPES = new Set([
  "bool", "byte", "ubyte", "short", "ushort", "int", "uint", "float", "long",
  "ulong", "double", "int8", "uint8", "int16", "uint16", "int32", "uint32",
  "int64", "uint64", "float32", "float64", "string"
]);

const CMAKE_COMMANDS = new Set([
  "cmake_minimum_required", "project", "add_executable", "add_library",
  "add_subdirectory", "add_custom_command", "add_custom_target", "add_definitions",
  "add_compile_options", "add_compile_definitions", "target_link_libraries",
  "target_include_directories", "target_compile_features", "target_compile_options",
  "target_compile_definitions", "target_sources", "find_package", "find_path",
  "find_library", "find_program", "set", "unset", "option", "list", "string",
  "file", "message", "include", "include_directories", "link_directories",
  "if", "elseif", "else", "endif", "foreach", "endforeach", "while", "endwhile",
  "function", "endfunction", "macro", "endmacro", "return", "break", "continue",
  "install", "enable_testing", "add_test", "configure_file", "fetchcontent_declare",
  "fetchcontent_makeavailable", "set_target_properties", "get_target_property"
]);

const CMAKE_CONSTANTS = new Set([
  "PUBLIC", "PRIVATE", "INTERFACE", "REQUIRED", "QUIET", "STATIC", "SHARED",
  "MODULE", "OBJECT", "HEADER_ONLY", "ALIAS", "IMPORTED", "GLOBAL", "ON", "OFF",
  "TRUE", "FALSE", "AND", "OR", "NOT", "STREQUAL", "MATCHES", "EXISTS", "TARGET",
  "DEFINED", "CACHE", "STRING", "BOOL", "PATH", "FILEPATH", "FORCE", "PARENT_SCOPE",
  "APPEND", "GLOB", "GLOB_RECURSE", "CONFIGURE_DEPENDS", "STATUS", "WARNING",
  "FATAL_ERROR", "AUTHOR_WARNING", "TARGETS", "FILES", "DIRECTORY", "DESTINATION"
]);

const JS_KEYWORDS = new Set([
  "async", "await", "break", "case", "catch", "class", "const", "continue",
  "debugger", "default", "delete", "do", "else", "export", "extends", "false",
  "finally", "for", "from", "function", "if", "import", "in", "instanceof",
  "let", "new", "null", "of", "return", "static", "super", "switch", "this",
  "throw", "true", "try", "typeof", "undefined", "var", "void", "while", "with",
  "yield", "interface", "type", "enum", "implements", "as", "readonly"
]);

// All 25 Go language keywords recognized by the offline Go highlighter.
const GO_KEYWORDS = new Set([
  "break", "case", "chan", "const", "continue", "default", "defer", "else",
  "fallthrough", "for", "func", "go", "goto", "if", "import", "interface",
  "map", "package", "range", "return", "select", "struct", "switch", "type",
  "var"
]);

// Predeclared Go primitive and interface types.
const GO_TYPES = new Set([
  "any", "bool", "byte", "comparable", "complex64", "complex128", "error",
  "float32", "float64", "int", "int8", "int16", "int32", "int64", "rune",
  "string", "uint", "uint8", "uint16", "uint32", "uint64", "uintptr"
]);

// Predeclared Go boolean, nil, and iota constants.
const GO_CONSTANTS = new Set(["true", "false", "iota", "nil"]);

// Predeclared Go built-in functions highlighted even when passed as values.
const GO_BUILTINS = new Set([
  "append", "cap", "clear", "close", "complex", "copy", "delete", "imag",
  "len", "make", "max", "min", "new", "panic", "print", "println", "real",
  "recover"
]);

// Directives used in go.mod and go.work module manifests.
const GOMOD_KEYWORDS = new Set([
  "module", "go", "toolchain", "require", "replace", "exclude", "retract", "use"
]);

// Tokenizes one Go source line while tracking multi-line comments and backtick strings.
function tokenizeGoLine(line, state) {
  let out = "";
  let i = 0;
  const n = line.length;

  while (i < n) {
    if (state.inBlockComment) {
      const end = line.indexOf("*/", i);
      if (end === -1) {
        out += span("comment", line.slice(i));
        break;
      }
      out += span("comment", line.slice(i, end + 2));
      i = end + 2;
      state.inBlockComment = false;
      continue;
    }

    if (state.inRawString) {
      const end = line.indexOf("`", i);
      if (end === -1) {
        out += span("string", line.slice(i));
        break;
      }
      out += span("string", line.slice(i, end + 1));
      i = end + 1;
      state.inRawString = false;
      continue;
    }

    const ch = line[i];

    // Whitespace
    if (ch === " " || ch === "\t") {
      let j = i + 1;
      while (j < n && (line[j] === " " || line[j] === "\t")) j++;
      out += line.slice(i, j);
      i = j;
      continue;
    }

    // Compiler directives (//go:build, //go:embed, //+build) and line comments
    if (ch === "/" && line[i + 1] === "/") {
      const rest = line.slice(i);
      const cls = /^\/\/(?:go:[a-zA-Z0-9_]+|\+build\b)/.test(rest) ? "preproc" : "comment";
      out += span(cls, rest);
      break;
    }

    // Block comments
    if (ch === "/" && line[i + 1] === "*") {
      const end = line.indexOf("*/", i + 2);
      if (end === -1) {
        state.inBlockComment = true;
        out += span("comment", line.slice(i));
        break;
      }
      out += span("comment", line.slice(i, end + 2));
      i = end + 2;
      continue;
    }

    // Raw backtick string literals (no backslash escapes; may span lines)
    if (ch === "`") {
      const end = line.indexOf("`", i + 1);
      if (end === -1) {
        state.inRawString = true;
        out += span("string", line.slice(i));
        break;
      }
      out += span("string", line.slice(i, end + 1));
      i = end + 1;
      continue;
    }

    // Interpreted strings and rune literals
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (line[j] === "\\") {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      out += span("string", line.slice(i, j));
      i = j;
      continue;
    }

    // Numeric literals (hex/octal/binary/float/imaginary, with underscore separators)
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(line[i + 1] || ""))) {
      const numMatch = /^(?:0[xX][0-9a-fA-F_]+(?:\.[0-9a-fA-F_]*)?(?:[pP][+-]?[0-9_]+)?i?|0[bB][01_]+i?|0[oO][0-7_]+i?|[0-9][0-9_]*(?:\.[0-9_]*)?(?:[eE][+-]?[0-9_]+)?i?|\.[0-9_]+(?:[eE][+-]?[0-9_]+)?i?)/.exec(
        line.slice(i)
      );
      if (numMatch) {
        out += span("number", numMatch[0]);
        i += numMatch[0].length;
        continue;
      }
    }

    // Identifiers, keywords, built-in types, constants, and function names
    if (/[a-zA-Z_]/.test(ch)) {
      const idMatch = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(line.slice(i));
      const word = idMatch[0];
      const nextIdx = i + word.length;
      const after = line.slice(nextIdx);

      if (GO_KEYWORDS.has(word)) {
        out += span("keyword", word);
      } else if (GO_TYPES.has(word)) {
        out += span("type", word);
      } else if (GO_CONSTANTS.has(word) || /^[A-Z][A-Z0-9_]{2,}$/.test(word)) {
        out += span("constant", word);
      } else if (GO_BUILTINS.has(word) || /^\s*(?:\[[^\]]+\])?\s*\(/.test(after)) {
        out += span("func", word);
      } else {
        out += escapeHtml(word);
      }
      i = nextIdx;
      continue;
    }

    // Multi-character Go operators (short var decl, channel send/recv, variadic, bit-clear)
    const opMatch = /^(?::=|<-|\.\.\.|&\^=?|<<=?|>>=?|&&|\|\||\+\+|--|[+\-*/%&|^!<>=]=?)/.exec(
      line.slice(i)
    );
    if (opMatch) {
      out += span("operator", opMatch[0]);
      i += opMatch[0].length;
      continue;
    }

    out += escapeHtml(ch);
    i++;
  }

  return out;
}

function tokenizeCStyleLine(line, state, opts) {
  const { keywords, types, allowPreproc, allowHashComment } = opts;
  let out = "";
  let i = 0;
  const n = line.length;

  if (state.inBlockComment) {
    const end = line.indexOf("*/", i);
    if (end === -1) {
      return span("comment", line);
    }
    out += span("comment", line.slice(0, end + 2));
    i = end + 2;
    state.inBlockComment = false;
  }

  // Preprocessor line in C/C++
  if (allowPreproc && i === 0) {
    const m = /^(\s*)(#\s*[a-zA-Z_]\w*)(.*)$/.exec(line);
    if (m) {
      out += escapeHtml(m[1]) + span("preproc", m[2]);
      i = m[1].length + m[2].length;
    }
  }

  while (i < n) {
    const ch = line[i];

    // Whitespace
    if (ch === " " || ch === "\t") {
      let j = i + 1;
      while (j < n && (line[j] === " " || line[j] === "\t")) j++;
      out += line.slice(i, j);
      i = j;
      continue;
    }

    // Line comments
    if (ch === "/" && line[i + 1] === "/") {
      out += span("comment", line.slice(i));
      break;
    }
    if (allowHashComment && ch === "#") {
      out += span("comment", line.slice(i));
      break;
    }

    // Block comment start
    if (ch === "/" && line[i + 1] === "*") {
      const end = line.indexOf("*/", i + 2);
      if (end === -1) {
        state.inBlockComment = true;
        out += span("comment", line.slice(i));
        break;
      }
      out += span("comment", line.slice(i, end + 2));
      i = end + 2;
      continue;
    }

    // Strings / chars
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (line[j] === "\\") {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      const token = line.slice(i, j);
      // JSON property detection: followed by ':'
      let rest = line.slice(j);
      if (opts.detectJsonKeys && /^\s*:/.test(rest)) {
        out += span("property", token);
      } else {
        out += span("string", token);
      }
      i = j;
      continue;
    }

    // Angle-bracket include header <vector>
    if (allowPreproc && ch === "<" && /^\s*#\s*include\b/.test(line)) {
      const end = line.indexOf(">", i + 1);
      if (end !== -1) {
        out += span("string", line.slice(i, end + 1));
        i = end + 1;
        continue;
      }
    }

    // Numbers
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(line[i + 1] || ""))) {
      const numMatch = /^(?:0[xX][0-9a-fA-F'_]+|0[bB][01'_]+|[0-9][0-9'_]*(?:\.[0-9'_]*)?(?:[eE][+-]?[0-9'_]+)?[uUlLfF]*)/.exec(
        line.slice(i)
      );
      if (numMatch) {
        out += span("number", numMatch[0]);
        i += numMatch[0].length;
        continue;
      }
    }

    // Identifiers / keywords / types / functions
    if (/[a-zA-Z_]/.test(ch)) {
      const idMatch = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(line.slice(i));
      const word = idMatch[0];
      const nextIdx = i + word.length;
      const after = line.slice(nextIdx);

      if (keywords.has(word)) {
        out += span("keyword", word);
      } else if (types.has(word)) {
        out += span("type", word);
      } else if (opts.detectJsonKeys && /^\s*:/.test(after)) {
        out += span("property", word);
      } else if (/^\s*\(/.test(after)) {
        out += span("func", word);
      } else if (/^[A-Z][A-Z0-9_]{2,}$/.test(word)) {
        out += span("constant", word);
      } else {
        out += escapeHtml(word);
      }
      i = nextIdx;
      continue;
    }

    // Operators / punctuation
    if ("+-*/%=!<>&|^~?:".includes(ch)) {
      out += span("operator", ch);
      i++;
      continue;
    }

    out += escapeHtml(ch);
    i++;
  }

  return out;
}

function tokenizePythonLine(line, state) {
  let out = "";
  let i = 0;
  const n = line.length;

  while (i < n) {
    if (state.pyTriple) {
      const end = line.indexOf(state.pyTriple, i);
      if (end === -1) {
        out += span("string", line.slice(i));
        return out;
      }
      out += span("string", line.slice(i, end + 3));
      i = end + 3;
      state.pyTriple = null;
      continue;
    }

    const ch = line[i];

    if (ch === " " || ch === "\t") {
      let j = i + 1;
      while (j < n && (line[j] === " " || line[j] === "\t")) j++;
      out += line.slice(i, j);
      i = j;
      continue;
    }

    if (ch === "#") {
      out += span("comment", line.slice(i));
      break;
    }

    // Decorators
    if (ch === "@" && /^\s*$/.test(line.slice(0, i))) {
      const m = /^@[a-zA-Z_][\w.]*/.exec(line.slice(i));
      if (m) {
        out += span("preproc", m[0]);
        i += m[0].length;
        continue;
      }
    }

    // String prefix (f, r, b, u, fr, rf, etc.) + quote
    const strPrefix = /^[fFrRbBuU]{0,2}(?:"""|'''|"|')/.exec(line.slice(i));
    if (strPrefix) {
      const full = strPrefix[0];
      const q = full.endsWith('"""')
        ? '"""'
        : full.endsWith("'''")
        ? "'''"
        : full[full.length - 1];
      if (q.length === 3) {
        const end = line.indexOf(q, i + full.length);
        if (end === -1) {
          state.pyTriple = q;
          out += span("string", line.slice(i));
          return out;
        }
        out += span("string", line.slice(i, end + 3));
        i = end + 3;
        continue;
      } else {
        let j = i + full.length;
        while (j < n) {
          if (line[j] === "\\") {
            j += 2;
            continue;
          }
          if (line[j] === q) {
            j++;
            break;
          }
          j++;
        }
        out += span("string", line.slice(i, j));
        i = j;
        continue;
      }
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      const m = /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|[0-9][0-9_]*(?:\.[0-9_]*)?(?:[eE][+-]?[0-9_]+)?j?)/.exec(
        line.slice(i)
      );
      if (m) {
        out += span("number", m[0]);
        i += m[0].length;
        continue;
      }
    }

    // Identifiers
    if (/[a-zA-Z_]/.test(ch)) {
      const m = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(line.slice(i));
      const word = m[0];
      const nextIdx = i + word.length;
      const after = line.slice(nextIdx);
      if (PY_KEYWORDS.has(word)) {
        out += span("keyword", word);
      } else if (PY_BUILTINS.has(word)) {
        out += span("type", word);
      } else if (/^\s*\(/.test(after)) {
        out += span("func", word);
      } else if (/^[A-Z][A-Z0-9_]{2,}$/.test(word)) {
        out += span("constant", word);
      } else {
        out += escapeHtml(word);
      }
      i = nextIdx;
      continue;
    }

    if ("+-*/%=!<>&|^~@:".includes(ch)) {
      out += span("operator", ch);
      i++;
      continue;
    }

    out += escapeHtml(ch);
    i++;
  }
  return out;
}

function tokenizeCMakeLine(line) {
  let out = "";
  let i = 0;
  const n = line.length;

  while (i < n) {
    const ch = line[i];
    if (ch === " " || ch === "\t") {
      let j = i + 1;
      while (j < n && (line[j] === " " || line[j] === "\t")) j++;
      out += line.slice(i, j);
      i = j;
      continue;
    }
    if (ch === "#") {
      out += span("comment", line.slice(i));
      break;
    }
    if (ch === '"') {
      let j = i + 1;
      while (j < n) {
        if (line[j] === "\\") {
          j += 2;
          continue;
        }
        if (line[j] === '"') {
          j++;
          break;
        }
        j++;
      }
      out += span("string", line.slice(i, j));
      i = j;
      continue;
    }
    if (ch === "$") {
      const m = /^\$(?:ENV|CACHE)?\{[^}]+\}|^\$<[^>]+>/.exec(line.slice(i));
      if (m) {
        out += span("property", m[0]);
        i += m[0].length;
        continue;
      }
    }
    if (/[a-zA-Z_]/.test(ch)) {
      const m = /^[a-zA-Z_][a-zA-Z0-9_\-.]*/.exec(line.slice(i));
      const word = m[0];
      const low = word.toLowerCase();
      const after = line.slice(i + word.length);
      if (CMAKE_COMMANDS.has(low) && /^\s*\(/.test(after)) {
        out += span("func", word);
      } else if (CMAKE_CONSTANTS.has(word)) {
        out += span("keyword", word);
      } else if (/^\s*\(/.test(after)) {
        out += span("func", word);
      } else if (/^[A-Z][A-Z0-9_]{2,}$/.test(word)) {
        out += span("constant", word);
      } else {
        out += escapeHtml(word);
      }
      i += word.length;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      const m = /^[0-9]+(?:\.[0-9]+)*/.exec(line.slice(i));
      if (m) {
        out += span("number", m[0]);
        i += m[0].length;
        continue;
      }
    }
    out += escapeHtml(ch);
    i++;
  }
  return out;
}

function tokenizeMarkdownLine(line, state) {
  const fenceMatch = /^(\s*```+)([a-zA-Z0-9_-]*)/.exec(line);
  if (fenceMatch) {
    state.inMdFence = !state.inMdFence;
    return span("comment", line);
  }
  if (state.inMdFence) {
    return span("string", line);
  }
  if (/^\s{0,3}#{1,6}\s/.test(line)) {
    return span("heading", line);
  }
  if (/^\s{0,3}>\s?/.test(line)) {
    return span("comment", line);
  }
  if (/^\s{0,3}(?:[-*+]|(?:\d+\.))\s/.test(line)) {
    const m = /^(\s*(?:[-*+]|\d+\.)\s+)(.*)$/.exec(line);
    if (m) {
      return span("keyword", m[1]) + tokenizeMarkdownInline(m[2]);
    }
  }
  return tokenizeMarkdownInline(line);
}

function tokenizeMarkdownInline(text) {
  let out = "";
  let i = 0;
  const n = text.length;
  while (i < n) {
    if (text[i] === "`") {
      const end = text.indexOf("`", i + 1);
      if (end !== -1) {
        out += span("string", text.slice(i, end + 1));
        i = end + 1;
        continue;
      }
    }
    if (text.startsWith("**", i)) {
      const end = text.indexOf("**", i + 2);
      if (end !== -1) {
        out += span("keyword", text.slice(i, end + 2));
        i = end + 2;
        continue;
      }
    }
    if (text[i] === "[") {
      const m = /^\[([^\]]+)\]\(([^)]+)\)/.exec(text.slice(i));
      if (m) {
        out += span("func", `[${m[1]}]`) + span("property", `(${m[2]})`);
        i += m[0].length;
        continue;
      }
    }
    out += escapeHtml(text[i]);
    i++;
  }
  return out;
}

function tokenizeDiffLine(line) {
  if (line.startsWith("diff --git") || line.startsWith("index ") || line.startsWith("new file") || line.startsWith("deleted file")) {
    return span("heading", line);
  }
  if (line.startsWith("--- ") || line.startsWith("+++ ")) {
    return span("property", line);
  }
  if (line.startsWith("@@")) {
    return span("preproc", line);
  }
  if (line.startsWith("+")) {
    return `<span class="diff-tok-add">${escapeHtml(line)}</span>`;
  }
  if (line.startsWith("-")) {
    return `<span class="diff-tok-del">${escapeHtml(line)}</span>`;
  }
  return escapeHtml(line);
}

// Highlights every source line into HTML spans according to the detected language.
export function highlightLines(text, language) {
  const lines = text.split("\n");
  const state = { inBlockComment: false, inRawString: false, pyTriple: null, inMdFence: false };

  return lines.map((line) => {
    if (!line) return "";
    switch (language) {
      case "go":
      case "golang":
        return tokenizeGoLine(line, state);
      case "gomod":
        return tokenizeCStyleLine(line, state, {
          keywords: GOMOD_KEYWORDS,
          types: new Set(),
          allowPreproc: false,
          allowHashComment: false,
          detectJsonKeys: false
        });
      case "c":
      case "cpp":
        return tokenizeCStyleLine(line, state, {
          keywords: CPP_KEYWORDS,
          types: CPP_TYPES,
          allowPreproc: true,
          allowHashComment: false,
          detectJsonKeys: false
        });
      case "fbs":
        return tokenizeCStyleLine(line, state, {
          keywords: FBS_KEYWORDS,
          types: FBS_TYPES,
          allowPreproc: false,
          allowHashComment: false,
          detectJsonKeys: false
        });
      case "json":
      case "json5":
        return tokenizeCStyleLine(line, state, {
          keywords: new Set(["true", "false", "null", "Infinity", "NaN"]),
          types: new Set(),
          allowPreproc: false,
          allowHashComment: false,
          detectJsonKeys: true
        });
      case "javascript":
      case "typescript":
        return tokenizeCStyleLine(line, state, {
          keywords: JS_KEYWORDS,
          types: new Set(["string", "number", "boolean", "Promise", "Array", "Record", "Map", "Set", "HTMLElement"]),
          allowPreproc: false,
          allowHashComment: false,
          detectJsonKeys: false
        });
      case "python":
        return tokenizePythonLine(line, state);
      case "cmake":
        return tokenizeCMakeLine(line);
      case "markdown":
        return tokenizeMarkdownLine(line, state);
      case "diff":
        return tokenizeDiffLine(line);
      case "bash":
      case "powershell":
      case "yaml":
      case "toml":
      case "ini":
        return tokenizeCStyleLine(line, state, {
          keywords: new Set(["if", "then", "else", "elif", "fi", "for", "in", "do", "done", "true", "false", "null", "function", "return", "export", "local"]),
          types: new Set(),
          allowPreproc: false,
          allowHashComment: true,
          detectJsonKeys: language === "yaml"
        });
      default:
        return escapeHtml(line);
    }
  });
}

export function parseUnifiedDiff(diffText) {
  const rawLines = diffText.split("\n");
  const rows = [];
  let oldLn = 0;
  let newLn = 0;

  for (const line of rawLines) {
    if (
      line.startsWith("diff --git") ||
      line.startsWith("index ") ||
      line.startsWith("new file") ||
      line.startsWith("deleted file") ||
      line.startsWith("--- ") ||
      line.startsWith("+++ ")
    ) {
      rows.push({ kind: "meta", oldNum: "", newNum: "", text: line });
      continue;
    }

    const hunk = /^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@(.*)$/.exec(line);
    if (hunk) {
      oldLn = parseInt(hunk[1], 10);
      newLn = parseInt(hunk[2], 10);
      rows.push({ kind: "hunk", oldNum: "@@", newNum: "@@", text: line });
      continue;
    }

    if (line.startsWith("+")) {
      rows.push({ kind: "add", oldNum: "", newNum: String(newLn++), text: line });
    } else if (line.startsWith("-")) {
      rows.push({ kind: "del", oldNum: String(oldLn++), newNum: "", text: line });
    } else if (line.startsWith("\\")) {
      rows.push({ kind: "meta", oldNum: "", newNum: "", text: line });
    } else {
      const showNums = oldLn > 0 || newLn > 0;
      rows.push({
        kind: "ctx",
        oldNum: showNums ? String(oldLn++) : "",
        newNum: showNums ? String(newLn++) : "",
        text: line
      });
    }
  }
  return rows;
}
