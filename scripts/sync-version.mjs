#!/usr/bin/env node
// Single source of truth for the plugin version: package.json.
//
//   node scripts/sync-version.mjs          sync VERSION in src/core.mjs, gui/plugin.toml and VERSION.txt from package.json
//   node scripts/sync-version.mjs --check  validate only (used by `npm test` and `prepublishOnly`)
//
// Must agree with package.json "version":
//   - src/core.mjs      export const VERSION = "X.Y.Z"
//   - gui/plugin.toml   version = "X.Y.Z"
//   - VERSION.txt       first line
//   - CHANGELOG.md      first "## X.Y.Z — YYYY-MM-DD" section
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const CHECK = process.argv.includes("--check")
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/

function fail(message) {
  console.error("version: " + message)
  process.exit(1)
}

const version = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version
if (!SEMVER.test(version)) fail(`package.json version "${version}" is not X.Y.Z`)

const paths = {
  core: join(ROOT, "src", "core.mjs"),
  toml: join(ROOT, "gui", "plugin.toml"),
  txt: join(ROOT, "VERSION.txt"),
  changelog: join(ROOT, "CHANGELOG.md"),
}

const core = readFileSync(paths.core, "utf8")
const coreVersion = /^export const VERSION = "([^"]+)"$/m.exec(core)
if (!coreVersion) fail("src/core.mjs has no `export const VERSION = \"...\"` line")
const toml = readFileSync(paths.toml, "utf8")
const tomlVersion = /^version = "([^"]+)"\s*$/m.exec(toml)
if (!tomlVersion) fail("gui/plugin.toml has no `version = \"...\"` line")
const txt = existsSync(paths.txt) ? readFileSync(paths.txt, "utf8").trim() : null

const nextCore = core.replace(/^export const VERSION = "[^"]+"$/m, `export const VERSION = "${version}"`)
const nextToml = toml.replace(/^version = "[^"]+"\s*$/m, `version = "${version}"`)

if (CHECK) {
  const problems = []
  if (coreVersion[1] !== version) problems.push(`src/core.mjs VERSION is ${coreVersion[1]}, package.json is ${version}`)
  if (tomlVersion[1] !== version) problems.push(`gui/plugin.toml version is ${tomlVersion[1]}, package.json is ${version}`)
  if (txt !== null && txt !== version) problems.push(`VERSION.txt is ${txt}, package.json is ${version}`)
  const changelog = readFileSync(paths.changelog, "utf8")
  const first = /^##\s+\[?(\d+\.\d+\.\d+)\]?\s+[—-]\s+\d{4}-\d{2}-\d{2}/m.exec(changelog)
  if (!first) problems.push("CHANGELOG.md has no `## X.Y.Z — YYYY-MM-DD` section")
  else if (first[1] !== version) problems.push(`CHANGELOG.md top section is ${first[1]}, package.json is ${version}`)
  if (problems.length) fail(problems.join("; "))
  console.log("version: OK " + version)
  process.exit(0)
}

writeFileSync(paths.core, nextCore)
writeFileSync(paths.toml, nextToml)
if (txt !== null) writeFileSync(paths.txt, version + "\n")
console.log("version: synced " + version)
