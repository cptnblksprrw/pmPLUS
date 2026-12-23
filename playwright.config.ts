import { randomUUID } from 'node:crypto';
import { defineConfig } from '@playwright/test';
const verifier = { PMPLUS_SYNTHETIC_INTAKE: '1', PMPLUS_SYNTHETIC_VERIFIER_TOKEN: randomUUID() };

export default defineConfig({
  testDir: './tests/browser',
  timeout: 90_000,
  workers: 1,
  fullyParallel: false,
  use: { baseURL:'http://localhost:3100', channel:'chrome', headless:true, screenshot:'only-on-failure', trace:'retain-on-failure' },
  webServer: [
    { command:'node node_modules/tsx/dist/cli.mjs tests/support/provider.ts', url:'http://127.0.0.1:54329/auth/v1/user', reuseExistingServer:false, timeout:120_000, env: { ...verifier, PMPLUS_SYNTHETIC_DATA_DIR: 'synthetic-browser' } },
    { command:'node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100', url:'http://localhost:3100/api/health', reuseExistingServer:false, timeout:120_000,
      env:{ ...verifier, SUPABASE_URL:'http://127.0.0.1:54329', SUPABASE_PUBLISHABLE_KEY:'synthetic-test-only', APP_ORIGIN:'http://localhost:3100' } },
  ],
});
