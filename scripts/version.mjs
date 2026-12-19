// Gives a release build its own, higher version: <major>.<minor>.<run number>. Usage: node scripts/version.mjs 7 (0 gives <major>.<minor>.0, the first release of a line)
import { readFileSync, writeFileSync } from 'node:fs';

const patch = Number(process.argv[2]);
if (!Number.isInteger(patch) || patch < 0) throw new Error('Falta el numero de compilacion');
const file = new URL('../src-tauri/tauri.conf.json', import.meta.url);
const text = readFileSync(file, 'utf8');
const [major, minor] = JSON.parse(text).version.split('.');
const version = `${major}.${minor}.${patch}`;
writeFileSync(file, text.replace(/"version": "[^"]*"/, `"version": "${version}"`));
console.log(version);
