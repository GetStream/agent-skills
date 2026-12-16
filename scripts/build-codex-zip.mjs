#!/usr/bin/env node
/**
 * Builds the ZIP that OpenAI's plugin directory takes (CONTRIBUTING.md >
 * Releasing).
 *
 *   node scripts/build-codex-zip.mjs vX.Y.Z    writes getstream-codex-X.Y.Z.zip
 *
 * The ZIP holds the tracked files at that ref that Codex reads, and adds the
 * .mcp.json that .codex-plugin/plugin.json points to. That file names the MCP
 * server from mcp.json and adds the OAuth block OpenAI requires
 * (extensions["com.openai"].auth). It is not committed: the schema mcp.json
 * follows allows no extra fields, and other tools read a root .mcp.json.
 */

import { execFileSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const FILES = [".codex-plugin", "brand-kit", "skills", "LICENSE", "README.md"];

function fail(message) {
  console.error(message);
  process.exit(1);
}

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
const show = (ref, rel) => JSON.parse(git("show", `${ref}:${rel}`));

const ref = process.argv[2];
if (!ref) {
  fail("Usage: node scripts/build-codex-zip.mjs vX.Y.Z");
}

const manifest = show(ref, ".codex-plugin/plugin.json");
if (manifest.mcpServers !== "./.mcp.json") {
  fail(`.codex-plugin/plugin.json: mcpServers must be "./.mcp.json" (got ${JSON.stringify(manifest.mcpServers)})`);
}

const url = show(ref, "mcp.json").mcpServers?.getstream?.url;
if (!url) {
  fail("mcp.json: no URL for the getstream server");
}

// The OAuth endpoints come from the server itself, so they can't drift from it.
const metadataUrl = new URL("/.well-known/oauth-authorization-server", url);
const response = await fetch(metadataUrl);
if (!response.ok) {
  fail(`${metadataUrl}: HTTP ${response.status}`);
}
const metadata = await response.json();
for (const key of ["authorization_endpoint", "token_endpoint", "registration_endpoint"]) {
  if (!metadata[key]?.startsWith("https://")) {
    fail(`${metadataUrl}: ${key} is missing or not HTTPS`);
  }
}

const mcp = {
  mcpServers: {
    getstream: {
      url,
      extensions: {
        "com.openai": {
          auth: {
            type: "oauth",
            authorizationUrl: metadata.authorization_endpoint,
            tokenUrl: metadata.token_endpoint,
            registrationUrl: metadata.registration_endpoint,
            client: { mode: "dcr" },
          },
        },
      },
    },
  },
};

const output = `getstream-codex-${manifest.version}.zip`;
git(
  "archive",
  "--format=zip",
  `--output=${output}`,
  `--add-virtual-file=.mcp.json:${JSON.stringify(mcp, null, 2)}\n`,
  ref,
  ...FILES,
);
console.log(`Wrote ${output} (${manifest.name} ${manifest.version} from ${ref}, MCP server ${url})`);
