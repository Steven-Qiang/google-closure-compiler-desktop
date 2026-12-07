/**
 * Copy the Closure Compiler native binary out of its npm package into the Tauri sidecar location.
 *
 * Tauri expects `binaries/<name>-<target-triple>` next to tauri.conf.json, and the compiler ships as
 * a plain executable, so this is a copy plus a rename.
 */

import { copyFile, mkdir, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);

/**
 * Platform table: npm package, executable name inside it, and the Rust target triple.
 */
const PLATFORMS = {
  'win32-x64': {
    pkg: 'google-closure-compiler-windows',
    exe: 'compiler.exe',
    triple: 'x86_64-pc-windows-msvc',
  },
  'linux-x64': {
    pkg: 'google-closure-compiler-linux',
    exe: 'compiler',
    triple: 'x86_64-unknown-linux-gnu',
  },
  'darwin-arm64': {
    pkg: 'google-closure-compiler-macos',
    exe: 'compiler',
    triple: 'aarch64-apple-darwin',
  },
  'darwin-x64': {
    pkg: 'google-closure-compiler-macos',
    exe: 'compiler',
    triple: 'x86_64-apple-darwin',
  },
};

const key = `${process.platform}-${process.arch}`;
const platform = PLATFORMS[key];

if (!platform) {
  console.error(`No Closure Compiler binary is known for ${key}.`);
  process.exit(1);
}

let packageJson;

try {
  packageJson = require.resolve(`${platform.pkg}/package.json`);
}
catch {
  console.error(`Missing ${platform.pkg}. Run "pnpm install" first.`);
  process.exit(1);
}

const source = resolve(dirname(packageJson), platform.exe);
const suffix = process.platform === 'win32' ? '.exe' : '';
const target = resolve('src-tauri/binaries', `closure-compiler-${platform.triple}${suffix}`);

await mkdir(dirname(target), { recursive: true });
await copyFile(source, target);

const { size } = await stat(target);
console.log(`sidecar: ${target} (${(size / 1024 / 1024).toFixed(1)} MB)`);
