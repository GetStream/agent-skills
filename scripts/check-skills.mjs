#!/usr/bin/env node
/**
 * Fast zero-dependency CI contract check for Stream Agent Skills.
 * Guards against API drift, oversized skills, stale CLI docs paths, and
 * missing Agents CLI command coverage on every PR.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SKILLS_DIR = path.join(ROOT, "skills");

function read(rel) {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
}

function readAllMd(dir) {
  let out = "";
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out += "\n" + readAllMd(p);
    else if (entry.name.endsWith(".md")) out += "\n" + fs.readFileSync(p, "utf8");
  }
  return out;
}

const failures = [];
const assert = (name, ok, detail) => {
  if (!ok) failures.push(`${name}: ${detail}`);
};

const streamAgentsSkill = read("skills/stream-agents/SKILL.md");
const streamSkill = read("skills/stream/SKILL.md");
const agentsMap = read("skills/stream/agents-docs-map.md");
const reactAgents = read("skills/stream-react/stream-agents.md");
const rnAgents = read("skills/stream-react-native/stream-agents.md");
const swiftAgents = read("skills/stream-swift/stream-agents.md");
const swiftSkill = read("skills/stream-swift/SKILL.md");
const swiftDocsMap = read("skills/stream-swift/docs-map.md");
const flutterSkill = read("skills/stream-flutter/SKILL.md");
const flutterDocsMap = read("skills/stream-flutter/docs-map.md");
const claudePlugin = read(".claude-plugin/plugin.json");
const cursorPlugin = read(".cursor-plugin/plugin.json");

// 1. Dedicated stream-agents skill exists and stays lean (<= 12 KB)
const agentsSkillBytes = Buffer.byteLength(streamAgentsSkill, "utf8");
assert(
  "stream-agents-lean",
  agentsSkillBytes > 0 && agentsSkillBytes <= 12 * 1024,
  `skills/stream-agents/SKILL.md must exist and be <= 12 KB (got ${agentsSkillBytes} B)`,
);

// 2. Per-SDK CLI docs references & INDEX.md (never _index.md for agents archives)
assert(
  "per-sdk-cli-docs",
  !/agents\/swift.*does not exist|no per-SDK doc IDs/i.test(agentsMap) &&
    /getstream docs agents\//.test(agentsMap + streamSkill + streamAgentsSkill),
  "skills must route to per-SDK `getstream docs agents/<sdk>`",
);
assert(
  "agents-index-filename",
  !/_index\.md/.test(agentsMap + streamAgentsSkill),
  "Agents CLI docs archives use INDEX.md, not _index.md",
);

// 3. Cross-SDK API contracts
assert(
  "go-module",
  !/github\.com\/GetStream\/agents-go\b/.test(agentsMap + streamSkill + streamAgentsSkill),
  "Go module must be github.com/GetStream/stream-agents-go (not agents-go)",
);
assert(
  "swift-spm-repo",
  !/github\.com\/GetStream\/Agents\.git/.test(swiftAgents + swiftSkill) &&
    /stream-agents-swift\.git/.test(swiftAgents),
  "stream-swift must use stream-agents-swift.git (not GetStream/Agents.git)",
);
assert(
  "js-client-class",
  !/npm install @stream-io\/stream-agents @stream-io\/stream-agents-react stream-chat/.test(reactAgents) &&
    !/new Client\(\{/.test(rnAgents) &&
    /StreamAgents/.test(reactAgents),
  "React/RN skills must use new StreamAgents without installing stream-chat",
);
assert(
  "rn-voice-view",
  !/real-time call with the agent isn't documented for React Native/i.test(rnAgents) &&
    /VoiceView/.test(rnAgents),
  "stream-react-native must document real-time VoiceView",
);

// 4. Swift & Flutter skills stay CLI-first
assert(
  "swift-flutter-cli-first",
  /getstream docs agents\/swift/.test(swiftSkill) &&
    /getstream docs agents\/swift/.test(swiftDocsMap) &&
    /getstream docs agents\/flutter/.test(flutterSkill) &&
    /getstream docs agents\/flutter/.test(flutterDocsMap) &&
    !/Fetch the `\.md` page\(s\) with WebFetch/i.test(swiftSkill + flutterSkill),
  "stream-swift and stream-flutter must prefer `getstream docs` over WebFetch",
);

// 5. Plugin manifests advertise Stream Agents
assert(
  "plugin-manifests-agents",
  /Stream Agents/i.test(claudePlugin) && /Stream Agents/i.test(cursorPlugin),
  ".claude-plugin/plugin.json and .cursor-plugin/plugin.json must advertise Stream Agents",
);

// 6. All 24 tracked Agents CLI commands covered across skills
const ALL_CLI_CMDS = [
  "getstream status",
  "getstream login",
  "getstream claim",
  "getstream init",
  "getstream init --guest",
  "getstream init --new",
  "getstream env",
  "getstream token",
  "getstream docs",
  "getstream docs agents/",
  "getstream docs --feedback",
  "getstream agents init",
  "getstream agents sync",
  "getstream agents import",
  "getstream agents test",
  "getstream agents simulate",
  "getstream agents credit",
  "getstream agents tools",
  "getstream agents connectors",
  "getstream agents mcp",
  "getstream agents routers",
  "getstream agents api",
  "getstream api",
  "getstream skills",
];
const allSkillText = readAllMd(SKILLS_DIR);
const missingCmds = ALL_CLI_CMDS.filter((cmd) => !allSkillText.includes(cmd));
assert(
  "cli-command-coverage",
  missingCmds.length === 0,
  `missing CLI commands in skills/: ${missingCmds.join(", ")}`,
);

if (failures.length > 0) {
  console.error(`FAIL: ${failures.length} skill contract failure(s):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log(`OK: all skill contracts passed (stream-agents=${(agentsSkillBytes / 1024).toFixed(1)} KB, 24/24 CLI commands covered)`);
