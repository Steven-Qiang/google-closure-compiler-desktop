/**
 * Write the release version into the three manifests that carry one.
 *
 * semantic-release owns `package.json`, but Tauri reads the version from tauri.conf.json and Cargo
 * keeps its own, so a release has to keep all three in lockstep.
 *
 * Usage: node scripts/set-version.mjs 2.1.0
 */

import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const version = process.argv[2];

if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`Expected a semver version, got "${version ?? ''}".`);
  process.exit(1);
}

/**
 * Replace the first `version = "..."` line in a TOML manifest.
 * @param {string} path manifest path
 */
async function updateCargo(path) {
  const text = await readFile(path, 'utf8');
  const pattern = /^version = "[^"]*"/m;

  if (!pattern.test(text)) {
    throw new Error(`No version line found in ${path}`);
  }

  const next = text.replace(pattern, `version = "${version}"`);

  if (next === text) {
    console.log(`${path} already at ${version}`);
    return;
  }

  await writeFile(path, next);
  console.log(`updated ${path} -> ${version}`);
}

/**
 * Replace the version inside a JSON document, keeping its formatting.
 * @param {string} path manifest path
 */
async function updateJson(path) {
  const text = await readFile(path, 'utf8');
  const parsed = JSON.parse(text);

  if (parsed.version === version) {
    console.log(`${path} already at ${version}`);
    return;
  }

  parsed.version = version;

  // Two-space JSON with a trailing newline is what every file here already uses.
  await writeFile(path, `${JSON.stringify(parsed, null, 2)}\n`);
  console.log(`updated ${path} -> ${version}`);
}

const root = resolve(import.meta.dirname, '..');

await updateJson(resolve(root, 'package.json'));
await updateJson(resolve(root, 'src-tauri/tauri.conf.json'));
await updateCargo(resolve(root, 'src-tauri/Cargo.toml'));
