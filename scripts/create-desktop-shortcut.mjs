#!/usr/bin/env node
/**
 * Install the packaged Windows build for the current user and create an
 * "Albums Collector Studio" shortcut on the desktop.
 *
 * Run through `npm run shortcut` (which packages the app first), or directly
 * after `npm run package:dir`:
 *
 *   node scripts/create-desktop-shortcut.mjs
 *
 * The app is copied to %LOCALAPPDATA%\Programs\Albums Collector Studio so the
 * shortcut keeps working after build folders and caches are cleaned.
 */
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fail(message) {
  console.error(`\nDesktop shortcut: ${message}`);
  process.exit(1);
}

function runPowerShell(command, env = {}) {
  const result = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command],
    { encoding: 'utf8', env: { ...process.env, ...env } },
  );
  if (result.error) fail(`PowerShell could not be started (${result.error.message}).`);
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim();
    fail(`PowerShell command failed${detail ? `: ${detail}` : '.'}`);
  }
  return (result.stdout || '').trim();
}

if (process.platform !== 'win32') {
  fail(
    'automatic desktop shortcuts are only implemented for Windows. ' +
      'On macOS copy the packaged .app into Applications and keep it in the Dock; ' +
      'on Linux add the packaged AppImage to your applications menu.',
  );
}

const packageJson = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const productName = packageJson.productName || 'Albums Collector Studio';
const exeName = `${productName}.exe`;

const sourceDir = path.join(root, 'release', 'win-unpacked');
if (!existsSync(path.join(sourceDir, exeName))) {
  fail(`Packaged app not found at ${sourceDir}. Run "npm run package:dir" first.`);
}

const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
const installDir = path.join(localAppData, 'Programs', productName);
const installedExe = path.join(installDir, exeName);
const desktopDir = runPowerShell("[Console]::Out.Write([Environment]::GetFolderPath('Desktop'))");
if (!desktopDir || !existsSync(desktopDir)) {
  fail('Could not find the Windows desktop folder.');
}
const shortcutPath = path.join(desktopDir, `${productName}.lnk`);

console.log(`Installing ${productName} to ${installDir} ...`);
try {
  rmSync(installDir, { recursive: true, force: true });
  mkdirSync(path.dirname(installDir), { recursive: true });
  cpSync(sourceDir, installDir, { recursive: true });
} catch (error) {
  fail(
    `Could not update ${installDir} (${error.message}). ` +
      'Close any running Albums Collector Studio window and try again.',
  );
}
if (!existsSync(installedExe)) fail(`Installed executable is missing at ${installedExe}.`);

runPowerShell(
  `
$ErrorActionPreference = 'Stop'
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($env:ACS_SHORTCUT_PATH)
$shortcut.TargetPath = $env:ACS_TARGET_PATH
$shortcut.WorkingDirectory = $env:ACS_WORKING_DIR
$shortcut.IconLocation = "$env:ACS_TARGET_PATH,0"
$shortcut.Description = 'Albums Collector Studio - editorial album carousel slide designer'
$shortcut.Save()
`,
  {
    ACS_SHORTCUT_PATH: shortcutPath,
    ACS_TARGET_PATH: installedExe,
    ACS_WORKING_DIR: installDir,
  },
);

const verified = runPowerShell(
  `
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($env:ACS_SHORTCUT_PATH)
[Console]::Out.Write($shortcut.TargetPath)
`,
  { ACS_SHORTCUT_PATH: shortcutPath },
);
if (path.resolve(verified) !== path.resolve(installedExe)) {
  fail(`Shortcut verification failed: target is "${verified}" instead of "${installedExe}".`);
}

console.log(`Desktop shortcut created: ${shortcutPath}`);
console.log(`Target: ${installedExe}`);
