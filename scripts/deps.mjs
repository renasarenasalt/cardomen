// Installs what package.json asks for and this copy does not have yet, so an update just runs.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const at = path => new URL(`../${path}`, import.meta.url);
const read = path => JSON.parse(readFileSync(at(path), 'utf8'));
const { dependencies = {}, devDependencies = {} } = read('package.json');
const missing = Object.keys({ ...dependencies, ...devDependencies }).filter(name => !existsSync(at(`node_modules/${name}/package.json`)));
if (missing.length) {
  console.log(`Instalando lo que falta: ${missing.join(', ')}`);
  execSync('npm install', { cwd: at('.'), stdio: 'inherit' });
}
