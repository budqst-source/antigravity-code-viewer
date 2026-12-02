// Copyright 2026 budqst
// SPDX-License-Identifier: Apache-2.0

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(__dirname, "..");
const outDir = path.join(pluginRoot, "dist");

fs.mkdirSync(outDir, { recursive: true });

const jsResult = await esbuild.build({
  entryPoints: [path.join(__dirname, "src", "main.js")],
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  write: false,
});

const cssResult = await esbuild.build({
  entryPoints: [path.join(__dirname, "src", "styles.css")],
  bundle: true,
  minify: true,
  write: false,
});

const jsCode = jsResult.outputFiles[0].text.replace(/<\/script>/gi, "<\\/script>");
const cssCode = cssResult.outputFiles[0].text.replace(/<\/style>/gi, "<\\/style>");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Code Viewer</title>
  <style>${cssCode}</style>
</head>
<body>
  <div id="app"></div>
  <script>${jsCode}</script>
</body>
</html>
`;

const outPath = path.join(outDir, "app.html");
fs.writeFileSync(outPath, html, "utf-8");
console.log(`Built ${outPath} (${Buffer.byteLength(html, "utf-8")} bytes)`);
