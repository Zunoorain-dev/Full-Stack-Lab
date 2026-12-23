const { spawnSync } = require('node:child_process');
const result = spawnSync(process.execPath, [
  require.resolve('jest/bin/jest'), '--config', './test/jest-e2e.json', '--runInBand', ...process.argv.slice(2)
], { stdio: 'inherit', env: { ...process.env, DB_NAME: process.env.FIXFLOW_TEST_DB || 'fixflow_test' } });
if (result.error) console.error(result.error);
process.exitCode = result.status ?? 1;
