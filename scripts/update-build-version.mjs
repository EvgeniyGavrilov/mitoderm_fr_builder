import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);

export function updateBuildVersion(frontend, { bump = true } = {}) {
  const packagePath = path.join(frontend, 'package.json');
  const lockPath = path.join(frontend, 'package-lock.json');
  const generatedPath = path.join(frontend, 'src/app/build-version.json');
  const manifest = JSON.parse(readFileSync(packagePath, 'utf8'));
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(manifest.version);
  if (!match) throw new Error('package.json.version must have the form X.Y.Z');
  const version = bump ? `${match[1]}.${match[2]}.${BigInt(match[3]) + 1n}` : manifest.version;

  // Validate both manifests before writing; dependency versions stay untouched.
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  if (!lock.packages?.[''] || typeof lock.packages[''] !== 'object') {
    throw new Error('package-lock.json must contain packages[""]');
  }
  mkdirSync(path.dirname(generatedPath), { recursive: true });
  const json = value => JSON.stringify(value, null, 2) + '\n';
  if (bump) {
    manifest.version = lock.version = lock.packages[''].version = version;
    writeFileSync(packagePath, json(manifest));
    writeFileSync(lockPath, json(lock));
  }
  writeFileSync(generatedPath, json({ version }));
  return version;
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.length === 1 && args[0] !== '--no-bump') {
    console.error('Usage: node scripts/update-build-version.mjs [--no-bump]');
    process.exitCode = 1;
  } else {
    try {
      const frontend = path.resolve(path.dirname(scriptPath), '../mitoderm_fr');
      const version = updateBuildVersion(frontend, { bump: args[0] !== '--no-bump' });
      console.log(`Footer build version: v${version}`);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
