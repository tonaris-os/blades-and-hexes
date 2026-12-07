import { spawnSync } from 'node:child_process';

function run(command, args, { capture = false, allowed = [0] } = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
  if (result.error || !allowed.includes(result.status)) {
    const reason = result.error?.message ?? (result.signal
      ? `terminated by ${result.signal}`
      : `exit code ${result.status}`);
    console.error(`Deployment stopped at ${command} ${args.join(' ')} (${reason}).`);
    process.exit(result.status || 1);
  }
  return result;
}

const npmCli = process.env.npm_execpath;
if (!npmCli) {
  console.error('Run this script with npm run deploy.');
  process.exit(1);
}
run(process.execPath, [npmCli, 'run', 'build']);

const branch = run('git', ['branch', '--show-current'], { capture: true }).stdout.trim();
if (branch !== 'main') {
  console.error('Deployment stopped. Run npm run deploy from the main branch.');
  process.exit(1);
}
run('git', ['remote', 'get-url', '--push', 'origin'], { capture: true });
run('git', ['add', '.']);

const staged = run('git', ['diff', '--cached', '--quiet', '--'], { allowed: [0, 1] });
if (staged.status === 1) {
  run('git', ['commit', '-m', 'chore: auto update blades-and-hexes']);
} else {
  console.log('No changes to commit.');
}

run('git', ['push', 'origin', 'main']);
