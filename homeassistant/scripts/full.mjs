// Only the repository runner's bare "all" supplies an invocation ID. Use a
// separate Compose namespace and disk directory even across worktrees. A busy
// port may make setup fail, but cleanup cannot target a developer's instances.
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';

export function fullProject(id = process.env.ATTEST_EXAMPLE_INVOCATION) {
  if (id === undefined) return undefined;
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) throw new Error('invalid example invocation');
  return `ha-all-${id}`;
}

function preflight() {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') throw new Error('all needs Apple Silicon macOS');
  if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new Error('export ANTHROPIC_API_KEY for the browser executor');
  if (process.env.HA_SKIP_AI || process.env.BDD_SKIP_FINDINGS_RESET) {
    throw new Error('unset HA_SKIP_AI and BDD_SKIP_FINDINGS_RESET for all');
  }
  const check = spawnSync('bash', ['-ec', `
    test -x /opt/homebrew/bin/qemu-system-aarch64 || { echo 'install Homebrew QEMU' >&2; exit 1; }
    for tool in docker nc xz qemu-img; do
      command -v "$tool" >/dev/null || { echo "missing $tool" >&2; exit 1; }
    done
    docker info >/dev/null && docker compose version >/dev/null || { echo 'start Docker with Compose' >&2; exit 1; }
  `], { stdio: 'inherit' });
  if (check.status !== 0) throw new Error('Home Assistant prerequisites missing');
}

export function fixtures(action, project = fullProject(), check = preflight) {
  if (!project) throw new Error('use ./example homeassistant all from the repository root');
  const parts = ['ha', 'haos'];
  const marker = (part) => `.ha/.${project}.${part}`;
  const owned = (part) => existsSync(marker(part));
  if (action === 'up') {
    check();
    if (parts.some(owned) || existsSync(`.ha/${project}`) || existsSync(`.ha/haos/${project}`)) {
      throw new Error('refusing to reuse Home Assistant fixture state');
    }
    mkdirSync('.ha', { recursive: true, mode: 0o700 });
  } else if (action === 'down') {
    parts.reverse();
  } else if (action !== 'reset' || !parts.every(owned)) {
    throw new Error('full Home Assistant setup required');
  }
  const failed = [];
  for (const part of parts) {
    // Claim each part just before setup. A failed up may already own disks or
    // containers. Always attempt both cleanups, including after a failed reset.
    if (action === 'up') writeFileSync(marker(part), '', { flag: 'wx' });
    if (!owned(part)) continue;
    const { status } = spawnSync('bash', [`scripts/${part}.sh`, action], {
      env: { ...process.env, HA_PROJECT: project }, stdio: 'inherit',
    });
    if (status !== 0) {
      failed.push(part);
      if (action !== 'down') break;
    } else if (action === 'down') unlinkSync(marker(part));
  }
  if (failed.length) throw new Error(`${project}: ${failed.join(', ')} ${action} failed`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    fixtures(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
