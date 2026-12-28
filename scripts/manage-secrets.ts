import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createAwsSecretStore, readSecretManifest} from '../server/config/secrets.js';
import {initializeSecretFiles, readSecretFiles, syncSecretFiles} from './secrets/files.js';

async function main() {
  const [command, ...flags] = process.argv.slice(2);
  if (!['init', 'push'].includes(command) || flags.some(flag => !['--dry-run', '--restart'].includes(flag)) ||
      (flags.includes('--dry-run') && flags.includes('--restart')) || (command === 'init' && flags.length)) {
    throw new Error('Use secrets:init or secrets:push with optional --dry-run or --restart.');
  }
  const manifest = await readSecretManifest();
  const directory = fileURLToPath(new URL('../secrets/local/', import.meta.url));
  if (command === 'init') {
    const examples = fileURLToPath(new URL('../secrets/examples/', import.meta.url));
    const created = await initializeSecretFiles(manifest, examples, directory);
    console.log(created.length ? 'Created local secret files ' + created.join(', ') : 'Local secret files already exist. Their values were preserved.');
    return;
  }
  const files = await readSecretFiles(manifest, directory);
  const store = createAwsSecretStore(manifest.region);
  try {
    for (const result of await syncSecretFiles(files, store, flags.includes('--dry-run'))) {
      console.log(`${result.file} -> ${result.name} (${result.action})`);
      console.log('Keys ' + result.keys.join(', '));
      if (result.emptyKeys.length) console.log('Empty keys ' + result.emptyKeys.join(', '));
    }
  } finally {store.close?.();}
  if (flags.includes('--restart')) {
    const result = spawnSync('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', 'vedim', 'bash', '-s'], {
      input: 'set -euo pipefail\nsudo systemctl restart vedim\nfor attempt in {1..30}; do\n  if curl --fail --silent http://127.0.0.1:3001/api/health >/dev/null; then\n    echo "Vedim restarted and passed its health check."\n    exit 0\n  fi\n  sleep 1\ndone\necho "Vedim did not pass its health check after restart." >&2\nexit 1\n',
      encoding: 'utf8', timeout: 45000,
    });
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    if (result.status !== 0) throw new Error('Secrets were uploaded, but the Vedim restart failed.');
  }
}

main().catch(error => {
  // File and AWS parsing errors are sanitized before reaching this boundary.
  console.error(error instanceof Error ? error.message : 'Secrets management failed.');
  process.exitCode = 1;
});
