#!/usr/bin/env node
/**
 * Keeps the plugin manifests in step. Each tool reads its own manifest (see
 * CONTRIBUTING.md > Manifests), so the version and the MCP server URL are
 * repeated across files.
 *
 *   node scripts/check-manifests.mjs          check they agree (CI runs this)
 *   node scripts/check-manifests.mjs 0.3.5    set the version in every manifest
 *
 * A new manifest goes in the lists below.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

// Every manifest that carries the plugin version.
const VERSIONED = [
  ".claude-plugin/plugin.json",
  ".cursor-plugin/plugin.json",
  "gemini-extension.json",
  "plugin.json",
  ".antigravity-plugin/plugin.json",
  ".codex-plugin/plugin.json",
];

// Every file that names the MCP server, and where its URL sits in that file.
const MCP_URLS = [
  [".claude-plugin/plugin.json", (m) => m.mcpServers?.getstream?.url],
  [".cursor-plugin/plugin.json", (m) => m.mcpServers?.getstream?.url],
  ["gemini-extension.json", (m) => m.mcpServers?.getstream?.httpUrl],
  ["mcp.json", (m) => m.mcpServers?.getstream?.url],
  ["mcp_config.json", (m) => m.mcpServers?.getstream?.url],
];

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const format = (manifest) => JSON.stringify(manifest, null, 2) + "\n";

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parse(rel) {
  try {
    return JSON.parse(read(rel));
  } catch (error) {
    return fail(`${rel}: ${error.code === "ENOENT" ? "missing" : `not valid JSON (${error.message})`}`);
  }
}

// Bump: check every manifest can be rewritten before writing any of them.
const newVersion = process.argv[2];
if (newVersion !== undefined) {
  if (!/^\d+\.\d+\.\d+$/.test(newVersion)) {
    fail(`Usage: node scripts/check-manifests.mjs [X.Y.Z] (got "${newVersion}")`);
  }
  const manifests = VERSIONED.map((rel) => [rel, parse(rel)]);
  for (const [rel, manifest] of manifests) {
    if (format(manifest) !== read(rel)) {
      fail(`${rel} is not formatted as 2-space JSON, so it was not rewritten. Nothing was changed.`);
    }
  }
  for (const [rel, manifest] of manifests) {
    manifest.version = newVersion;
    fs.writeFileSync(path.join(ROOT, rel), format(manifest));
  }
  console.log(`Set version ${newVersion} in ${manifests.length} manifests.`);
}

// Check: one version, one MCP server URL.
const failures = [];
function expectOneValue(what, entries, fix) {
  const values = new Set(entries.map(([, value]) => value));
  if (values.size !== 1 || values.has(undefined)) {
    const lines = entries.map(([rel, value]) => `  ${rel}: ${value ?? "(missing)"}`);
    failures.push(`${what} disagree:\n${lines.join("\n")}\n${fix}`);
  }
}

const versions = VERSIONED.map((rel) => [rel, parse(rel).version]);
const urls = MCP_URLS.map(([rel, get]) => [rel, get(parse(rel))]);
expectOneValue("Versions", versions, "To set the version everywhere: node scripts/check-manifests.mjs X.Y.Z");
expectOneValue("MCP server URLs", urls, "Change the URL in each file listed.");

if (failures.length > 0) {
  fail(failures.join("\n\n"));
}
console.log(
  `OK: ${versions.length} manifests at version ${versions[0][1]}, MCP server ${urls[0][1]} in ${urls.length} files`,
);
