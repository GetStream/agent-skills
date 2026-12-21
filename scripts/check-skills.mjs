#!/usr/bin/env node
/**
 * Fast zero-dependency CI contract check for Stream Agent Skills.
 * Enforces the uniform product-skill layout, 4-section SKILL.md template,
 * the docs-first rule (no SDK code blocks, no SDK names in code spans), size
 * budgets, ASCII hygiene, link integrity, zero orphan files, SDK/doc-ID
 * contracts, and CLI coverage.
 */

import fs from "node:fs";
import path from "node:path";

import { codeSpans } from "./code-spans.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SKILLS_DIR = path.join(ROOT, "skills");

const PRODUCT_SKILLS = [
  "stream-chat",
  "stream-video",
  "stream-feeds",
  "stream-moderation",
  "stream-agents",
];
const CORE_SKILLS = ["stream", ...PRODUCT_SKILLS];

const REQUIRED_PRODUCT_H2 = [
  "## 1. Quickstart & Docs Lookup",
  "## 2. Non-Negotiable Rules",
  "## 3. CLI & Debugging",
  "## 4. Specialized Workflows",
];

// Allowed fenced code block languages in skills (CLI commands + small structural contracts only).
// SDK code snippets (ts, tsx, js, swift, kotlin, dart, go, python, java, ruby, php, cs, cpp)
// are forbidden because they drift out of sync with live docs.
const ALLOWED_FENCE_LANGS = new Set(["", "bash", "sh", "shell", "zsh", "text", "yaml", "yml", "json"]);

function read(rel) {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
}

function listMdFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listMdFiles(p));
    else if (entry.name.endsWith(".md")) out.push(p);
  }
  return out;
}

const failures = [];
const assert = (name, ok, detail) => {
  if (!ok) failures.push(`${name}: ${detail}`);
};

// 1. Uniform 4-section template, size budgets, code-fence policy, ASCII, links & orphans
let coreTotalBytes = 0;
let coreFileCount = 0;

for (const skill of CORE_SKILLS) {
  const skillDir = path.join(SKILLS_DIR, skill);
  const skillMdPath = path.join(skillDir, "SKILL.md");
  assert(
    `exists:${skill}`,
    fs.existsSync(skillMdPath),
    `skills/${skill}/SKILL.md is missing`,
  );
  if (!fs.existsSync(skillMdPath)) continue;

  const content = fs.readFileSync(skillMdPath, "utf8");
  const bytes = Buffer.byteLength(content, "utf8");
  assert(
    `size:${skill}/SKILL.md`,
    bytes <= 8 * 1024,
    `skills/${skill}/SKILL.md must be <= 8 KB (got ${(bytes / 1024).toFixed(1)} KB)`,
  );

  // Enforce exact 4-section template on all 5 product SKILL.md files
  if (PRODUCT_SKILLS.includes(skill)) {
    const h2s = content
      .split(/\r?\n/)
      .filter((line) => line.startsWith("## "));
    const matchesTemplate =
      h2s.length === REQUIRED_PRODUCT_H2.length &&
      REQUIRED_PRODUCT_H2.every((heading, i) => h2s[i] === heading);
    assert(
      `template:${skill}`,
      matchesTemplate,
      `skills/${skill}/SKILL.md H2 headings must match [${REQUIRED_PRODUCT_H2.join(" | ")}], got [${h2s.join(" | ")}]`,
    );
  }

  // Enforce flat sdks/*.md guides (<= 5 KB each, no nested subdirs)
  const sdksDir = path.join(skillDir, "sdks");
  if (fs.existsSync(sdksDir)) {
    for (const entry of fs.readdirSync(sdksDir, { withFileTypes: true })) {
      assert(
        `flat-sdks:${skill}/${entry.name}`,
        !entry.isDirectory() && entry.name.endsWith(".md"),
        `skills/${skill}/sdks/ must contain flat *.md files only (found ${entry.name})`,
      );
      if (!entry.isDirectory() && entry.name.endsWith(".md")) {
        const sdkBytes = fs.statSync(path.join(sdksDir, entry.name)).size;
        assert(
          `size:${skill}/sdks/${entry.name}`,
          sdkBytes <= 5 * 1024,
          `skills/${skill}/sdks/${entry.name} must be <= 5 KB (got ${(sdkBytes / 1024).toFixed(1)} KB)`,
        );
      }
    }
  }

  // Per-file checks: max size, ASCII, no SDK code fences, links, orphans
  const mdFiles = listMdFiles(skillDir);
  coreFileCount += mdFiles.length;
  const graph = new Map();

  for (const filePath of mdFiles) {
    const rel = path.relative(ROOT, filePath);
    const text = fs.readFileSync(filePath, "utf8");
    const fileBytes = Buffer.byteLength(text, "utf8");
    coreTotalBytes += fileBytes;

    assert(
      `max-file-size:${rel}`,
      fileBytes <= 15 * 1024,
      `${rel} must be <= 15 KB (got ${(fileBytes / 1024).toFixed(1)} KB)`,
    );

    const nonAscii = text.match(/[^\x00-\x7F]/);
    assert(
      `ascii:${rel}`,
      !nonAscii,
      `${rel} contains non-ASCII character ${nonAscii ? JSON.stringify(nonAscii[0]) : ""}`,
    );

    // Enforce docs-first / no-SDK-code-examples rule (including indented fences)
    const fenceRe = /^\s*```([a-zA-Z0-9_+#.-]*)\s*$/gm;
    let inFence = false;
    let fm;
    const badLangs = [];
    while ((fm = fenceRe.exec(text)) !== null) {
      if (!inFence) {
        inFence = true;
        const lang = (fm[1] || "").toLowerCase();
        if (!ALLOWED_FENCE_LANGS.has(lang)) {
          badLangs.push(lang);
        }
      } else {
        inFence = false;
      }
    }
    assert(
      `no-sdk-code-blocks:${rel}`,
      badLangs.length === 0,
      `${rel} contains disallowed SDK code fence(s) [${[...new Set(badLangs)].join(", ")}] - move examples to getstream.io docs and reference via getstream docs`,
    );

    const sdkNames = codeSpans(text);
    assert(
      `no-sdk-names:${rel}`,
      sdkNames.length === 0,
      `${rel} has SDK code in ${sdkNames.length} code span(s) [${sdkNames.slice(0, 5).join(", ")}] - say the rule in prose and point at the docs page that has the code`,
    );

    // Strip fenced code blocks and inline code spans before checking markdown links
    const stripped = text
      .replace(/```[\s\S]*?```/g, "")
      .replace(/`[^`\n]+`/g, "");
    const linkRe = /\[[^\]]*\]\(([^)]+)\)/g;
    const edges = [];
    let m;
    while ((m = linkRe.exec(stripped)) !== null) {
      const target = m[1].trim().split("#")[0];
      if (
        !target ||
        target.startsWith("http://") ||
        target.startsWith("https://") ||
        target.startsWith("mailto:")
      ) {
        continue;
      }
      const resolved = path.resolve(path.dirname(filePath), target);
      assert(
        `link:${rel}`,
        fs.existsSync(resolved),
        `${rel} has broken relative link -> ${m[1]}`,
      );
      if (fs.existsSync(resolved) && resolved.endsWith(".md")) {
        edges.push(resolved);
      }
    }
    graph.set(filePath, edges);
  }

  // BFS reachability from SKILL.md to catch orphaned files
  const visited = new Set([skillMdPath]);
  const queue = [skillMdPath];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const next of graph.get(cur) || []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  const orphans = mdFiles
    .filter((f) => !visited.has(f))
    .map((f) => path.relative(ROOT, f));
  assert(
    `orphans:${skill}`,
    orphans.length === 0,
    `orphaned file(s) not linked from skills/${skill}/SKILL.md: ${orphans.join(", ")}`,
  );
}

assert(
  "core-pack-budget",
  coreTotalBytes <= 175 * 1024,
  `total core skills size must be <= 175 KB (got ${(coreTotalBytes / 1024).toFixed(1)} KB across ${coreFileCount} files)`,
);

// 2. Cross-SDK API & CLI doc-ID contracts
const streamSkill = read("skills/stream/SKILL.md");
const streamChatSkill = read("skills/stream-chat/SKILL.md");
const streamAgentsSkill = read("skills/stream-agents/SKILL.md");
const reactAgents = read("skills/stream-agents/sdks/react.md");
const rnAgents = read("skills/stream-agents/sdks/react-native.md");
const swiftAgents = read("skills/stream-agents/sdks/swift.md");
const flutterAgents = read("skills/stream-agents/sdks/flutter.md");
const claudePlugin = read(".claude-plugin/plugin.json");
const cursorPlugin = read(".cursor-plugin/plugin.json");

assert(
  "per-sdk-cli-docs",
  !/agents\/swift.*does not exist|no per-SDK doc IDs/i.test(streamAgentsSkill) &&
    /getstream docs agents\//.test(streamSkill + streamAgentsSkill),
  "skills must route to per-SDK `getstream docs agents/<sdk>`",
);
assert(
  "agents-index-filename",
  !/_index\.md/.test(streamAgentsSkill),
  "Agents CLI docs archives use INDEX.md, not _index.md",
);
assert(
  "chat-game-doc-ids",
  !/chat-sdk\/(unity|unreal)/.test(streamSkill + streamChatSkill) &&
    streamChatSkill.includes("chat/unity") &&
    streamChatSkill.includes("chat/unreal"),
  "Unity/Unreal Chat doc IDs must be chat/unity and chat/unreal (never chat-sdk/*)",
);
assert(
  "go-module",
  !/github\.com\/GetStream\/agents-go\b/.test(streamSkill + streamAgentsSkill) &&
    streamAgentsSkill.includes("github.com/GetStream/stream-agents-go"),
  "Go module must be github.com/GetStream/stream-agents-go (not agents-go)",
);
assert(
  "swift-spm-repo",
  !/GetStream\/Agents\b/.test(swiftAgents) &&
    /GetStream\/stream-agents-swift\b/.test(swiftAgents),
  "stream-agents/sdks/swift.md must use the GetStream/stream-agents-swift package",
);
assert(
  "js-agents-packages",
  !/npm install @stream-io\/stream-agents @stream-io\/stream-agents-react stream-chat/.test(
    reactAgents,
  ) &&
    /@stream-io\/stream-agents-react\b/.test(reactAgents) &&
    /@stream-io\/stream-agents-react-native\b/.test(rnAgents),
  "React/RN Agents guides must install the Stream Agents packages, without stream-chat",
);
assert(
  "rn-voice",
  !/real-time call with the agent isn't documented for React Native/i.test(
    rnAgents,
  ) && /--section "Switch between chat and voice mode"/.test(rnAgents),
  "stream-agents/sdks/react-native.md must point at the voice section of the hub page",
);
assert(
  "swift-flutter-cli-first",
  /getstream docs agents\/swift/.test(swiftAgents) &&
    /getstream docs agents\/flutter/.test(flutterAgents),
  "Swift and Flutter Agents guides must route to `getstream docs agents/<sdk>`",
);

// 3. Plugin manifests advertise Stream Agents
assert(
  "plugin-manifests-agents",
  /Stream Agents/i.test(claudePlugin) && /Stream Agents/i.test(cursorPlugin),
  ".claude-plugin/plugin.json and .cursor-plugin/plugin.json must advertise Stream Agents",
);

// 4. All 24 tracked CLI commands covered across skills/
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
const allSkillText = listMdFiles(SKILLS_DIR)
  .map((f) => fs.readFileSync(f, "utf8"))
  .join("\n");
const missingCmds = ALL_CLI_CMDS.filter((cmd) => !allSkillText.includes(cmd));
assert(
  "cli-command-coverage",
  missingCmds.length === 0,
  `missing CLI commands in skills/: ${missingCmds.join(", ")}`,
);

// 5. Verify top-level repo docs stay ASCII-only
for (const doc of ["AGENTS.md", "CONTRIBUTING.md", "README.md"]) {
  const txt = read(doc);
  const nonAscii = txt.match(/[^\x00-\x7F]/);
  assert(
    `ascii:${doc}`,
    !nonAscii,
    `${doc} contains non-ASCII character ${nonAscii ? JSON.stringify(nonAscii[0]) : ""}`,
  );
}

// 6. Verify every explicit `getstream docs [search] <id>` slug in core skills is canonical
const CANONICAL_DOC_IDS = new Set([
  "platform",
  "cli",
  "agents",
  "chat-sdk/react",
  "chat-sdk/react-native",
  "chat-sdk/ios",
  "chat-sdk/android",
  "chat-sdk/flutter",
  "chat/unity",
  "chat/unreal",
  "chat/javascript",
  "chat/node",
  "chat/go-golang",
  "chat/python",
  "chat/java",
  "chat/ruby",
  "chat/php",
  "chat/dotnet-csharp",
  "video/react",
  "video/react-native",
  "video/ios",
  "video/android",
  "video/flutter",
  "video/unity",
  "video/api",
  "activity-feeds/react",
  "activity-feeds/react-native",
  "activity-feeds/ios",
  "activity-feeds/android",
  "activity-feeds/flutter",
  "activity-feeds/node",
  "activity-feeds/go",
  "activity-feeds/python",
  "activity-feeds/java",
  "activity-feeds/ruby",
  "activity-feeds/php",
  "activity-feeds/dotnet",
  "moderation/node",
  "moderation/go-golang",
  "moderation/python",
  "moderation/java",
  "moderation/ruby",
  "moderation/php",
  "moderation/dotnet-csharp",
  "agents/react",
  "agents/react-native",
  "agents/swift",
  "agents/kotlin",
  "agents/flutter",
  "agents/typescript",
  "agents/python",
  "agents/go",
  "agents/ruby",
  "agents/php",
  "agents/dotnet",
  "agents/rust",
]);
const badDocIds = new Set();
for (const skill of CORE_SKILLS) {
  for (const filePath of listMdFiles(path.join(SKILLS_DIR, skill))) {
    const txt = fs.readFileSync(filePath, "utf8");
    const re = /getstream docs(?:\s+search)?\s+([a-z0-9-]+(?:\/[a-z0-9-]+)?)(?=[\s`"')])/g;
    let m;
    while ((m = re.exec(txt)) !== null) {
      const slug = m[1];
      if (slug === "list" || slug === "search" || slug.startsWith("--")) continue;
      if (!CANONICAL_DOC_IDS.has(slug)) {
        badDocIds.add(`${path.relative(ROOT, filePath)} -> ${slug}`);
      }
    }
  }
}
assert(
  "canonical-doc-ids",
  badDocIds.size === 0,
  `unknown/non-canonical getstream docs id(s): ${[...badDocIds].join(", ")}`,
);

if (failures.length > 0) {
  console.error(`FAIL: ${failures.length} skill contract failure(s):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log(
  `OK: all skill contracts passed (${CORE_SKILLS.length} core skills, ${coreFileCount} files, ${(coreTotalBytes / 1024).toFixed(1)} KB total, 0 SDK code blocks, 0 SDK names, 24/24 CLI commands covered)`,
);
