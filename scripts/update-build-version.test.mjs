import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { updateBuildVersion } from './update-build-version.mjs';

function fixture(t, version = '1.2.9') {
  const root = mkdtempSync(path.join(tmpdir(), 'mitoderm-version-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const manifest = { name: 'site', version, scripts: { build: 'vite build' } };
  const lock = { name: 'site', version, lockfileVersion: 3, packages: { '': { name: 'site', version }, 'node_modules/example': { version: '8.0.0', integrity: 'unchanged' } } };
  writeFileSync(path.join(root, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(path.join(root, 'package-lock.json'), JSON.stringify(lock, null, 2) + '\n');
  return root;
}
const read = (root, file) => JSON.parse(readFileSync(path.join(root, file), 'utf8'));

test('increments only the last version number, synchronizes the lock and generates the footer version', t => {
  const root = fixture(t);
  const dependency = read(root, 'package-lock.json').packages['node_modules/example'];
  assert.equal(updateBuildVersion(root), '1.2.10');
  assert.equal(read(root, 'package.json').version, '1.2.10');
  assert.deepEqual(read(root, 'package.json').scripts, { build: 'vite build' });
  assert.equal(read(root, 'package-lock.json').version, '1.2.10');
  assert.equal(read(root, 'package-lock.json').packages[''].version, '1.2.10');
  assert.deepEqual(read(root, 'package-lock.json').packages['node_modules/example'], dependency);
  assert.deepEqual(read(root, 'src/app/build-version.json'), { version: '1.2.10' });
  assert.equal(updateBuildVersion(root), '1.2.11');
  assert.equal(read(root, 'src/app/build-version.json').version, '1.2.11');
});

test('check mode refreshes the footer version without rewriting either manifest', t => {
  const root = fixture(t), before = ['package.json', 'package-lock.json'].map(file => readFileSync(path.join(root, file), 'utf8'));
  mkdirSync(path.join(root, 'src/app'), { recursive: true });
  writeFileSync(path.join(root, 'src/app/build-version.json'), '{"version":"old"}');
  assert.equal(updateBuildVersion(root, { bump: false }), '1.2.9');
  assert.deepEqual(['package.json', 'package-lock.json'].map(file => readFileSync(path.join(root, file), 'utf8')), before);
  assert.equal(read(root, 'src/app/build-version.json').version, '1.2.9');
});

test('rejects an invalid version or lock before changing files', t => {
  const root = fixture(t, 'not-a-version');
  const original = readFileSync(path.join(root, 'package.json'), 'utf8');
  assert.throws(() => updateBuildVersion(root), /version/);
  assert.equal(readFileSync(path.join(root, 'package.json'), 'utf8'), original);
  assert.equal(existsSync(path.join(root, 'src/app/build-version.json')), false);
  writeFileSync(path.join(root, 'package.json'), original.replace('not-a-version', '1.2.3'));
  writeFileSync(path.join(root, 'package-lock.json'), '{');
  assert.throws(() => updateBuildVersion(root));
  assert.equal(read(root, 'package.json').version, '1.2.3');
});
