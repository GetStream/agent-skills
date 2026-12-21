/**
 * Finds SDK code in a skill's inline code spans.
 *
 * A skill names what the docs and the CLI are addressed by: commands, doc ids,
 * pages, packages, files, environment variables, product values such as a
 * feed group, and literal text in double quotes: a section heading, a log line. A class, method, prop, type or payload field is SDK
 * code: it changes with an SDK release, so it lives in the docs.
 */

// A span that starts with one of these is a shell command, read as a whole.
const COMMANDS = [
  "getstream", "npm", "npx", "yarn", "pnpm", "bun", "bunx", "node", "pod", "brew", "flutter", "dart", "go",
  "pip", "uv", "python", "python3", "composer", "bundle", "gem", "dotnet", "cargo", "swift", "xcodebuild",
  "xcrun", "adb", "./gradlew", "git", "cat", "curl", "watchman", "expo", "cd", "ls", "grep", "rg", "export",
];

// Files a project holds, by name. Their names have capitals or dots that code has too.
const FILES = new Set([
  "AndroidManifest.xml", "Info.plist", "GoogleService-Info.plist", "Podfile", "Package.swift", "Gemfile",
  "Dockerfile", "Packages/manifest.json", "Package.resolved", "node_modules",
]);
const FILE_EXTENSIONS =
  "md|json|ya?ml|xml|plist|gradle|kts|toml|lock|mod|env|txt|css|js|mjs|ts|tsx|html|sh|unitypackage|xcconfig|properties|local";

// Packages whose names have underscores, as their registries spell them.
const PACKAGES = new Set([
  "stream_chat", "stream_chat_flutter", "stream_chat_flutter_core", "stream_chat_persistence",
  "stream_chat_flutter_ai", "stream_video", "stream_video_flutter", "stream_video_push_notification",
  "stream_feeds", "stream_feed", "stream_feed_flutter_core", "stream_agents", "stream_agents_core",
  "stream_agents_ui", "stream_agents_voice", "flutter_web_auth_2", "flutter_state_notifier", "stream_chat_ruby",
]);

// Package ids that are written with dots.
const PACKAGE_IDS = /\b(?:(?:io|com)\.getstream\.(?:video|chat)|com\.unity\.webrtc)\b(?!\.)/g;
const FLAG = /--[a-z][a-z-]*(?:\s+"[^"]*"|\s+[\w<>|./-]+)?/g;
const PLACEHOLDER = /<[a-z0-9][a-z0-9 _|.-]*>/g;
const FILE_NAME = new RegExp(String.raw`(^|[\s/"'(])[\w@*.<>-]*\.(${FILE_EXTENSIONS})(?=$|[\s"'),:#])`, "g");
const DOMAIN = /\b(?:[a-z0-9-]+\.)+(?:io|com|org|sh|dev|app)\b(?:\/[\w@.~/-]*)?/g;
const MAVEN = /\b[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)+:[a-z0-9][a-z0-9._-]*(?::[\w.+-]+)?/g;
const VERSION = /\bv?\d+(?:\.(?:\d+|x))+(?:[-+][a-z0-9.]+)?\+?/g;
const GITHUB_REPO = /\bGetStream\/[A-Za-z0-9._-]+/g;

/** The inline code spans of `text` that hold SDK code. */
export function codeSpans(text) {
  const prose = text.replace(/^\s*```[\s\S]*?^\s*```\s*$/gm, "");
  const found = new Set();
  for (const match of prose.matchAll(/`([^`\n]+)`/g)) {
    if (isCode(match[1].trim())) found.add(match[1]);
  }
  return [...found];
}

function isCode(span) {
  if (FILES.has(span) || /^"[^"]*"$/.test(span)) return false;
  const first = span.split(/\s/)[0];
  if (COMMANDS.includes(first)) return false;
  if (/^--?[a-z]/.test(span) && !span.includes("__")) return false;

  const rest = span
    .replace(FLAG, " ")
    .replace(PACKAGE_IDS, " ")
    .replace(GITHUB_REPO, " ")
    .replace(MAVEN, " ")
    .replace(DOMAIN, " ")
    .replace(FILE_NAME, "$1 ")
    .replace(PLACEHOLDER, " ")
    .replace(VERSION, " ");

  if (/[(){}[\]=;<>?!$]/.test(rest)) return true;
  if (/(^|[\w)])\.[A-Za-z_]|[A-Za-z_]\.$/.test(rest.trim())) return true;
  for (const word of rest.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []) {
    if (FILES.has(word) || PACKAGES.has(word)) continue;
    if (/[a-z]/.test(word) && /[A-Z]/.test(word)) return true;
    if (/[a-z]/.test(word) && word.includes("_")) return true;
  }
  return false;
}
