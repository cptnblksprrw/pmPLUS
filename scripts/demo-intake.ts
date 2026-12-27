import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { alternateFixture, salesFixture } from '../tests/support/intake-fixtures';

try { await access('.next/BUILD_ID'); }
catch {
  process.stderr.write('Run npm run build before starting the synthetic intake demo.\n');
  process.exit(1);
}

const directory = '.local/intake-demo-fixtures';
await mkdir(directory, { recursive: true });
await Promise.all([
  writeFile(`${directory}/juniper.pdf`, salesFixture),
  writeFile(`${directory}/simulated-failure.pdf`, alternateFixture),
]);

const env = {
  ...process.env,
  APP_ORIGIN: 'http://localhost:3100',
  SUPABASE_URL: 'http://127.0.0.1:54329',
  SUPABASE_PUBLISHABLE_KEY: 'synthetic-test-only',
  PMPLUS_SYNTHETIC_INTAKE: '1',
  PMPLUS_SYNTHETIC_VERIFIER_TOKEN: randomUUID(),
  PMPLUS_SYNTHETIC_DATA_DIR: 'intake-demo',
  PMPLUS_SYNTHETIC_EPHEMERAL: '0',
};

const processes: ChildProcess[] = [];
let stopping = false;
function stop(code: number) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of processes) if (child.exitCode === null) child.kill('SIGTERM');
}
function start(args: string[]) {
  const child = spawn(process.execPath, args, { env, stdio: ['ignore', 'inherit', 'inherit'] });
  processes.push(child);
  child.once('exit', code => stop(code || 1));
  child.once('error', () => stop(1));
}
process.once('SIGINT', () => stop(0));
process.once('SIGTERM', () => stop(0));
start(['--import', 'tsx', 'tests/support/provider.ts']);
start(['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3100']);
process.stdout.write(`Synthetic PDF intake: http://localhost:3100/intake\nFictional PDF files: ${directory}/\n`);
