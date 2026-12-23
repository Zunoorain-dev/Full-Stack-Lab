// Run the existing Nest API and React development server together.
const { spawn } = require('node:child_process');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const children = [
  spawn(npm, ['run', 'start:dev'], { stdio: 'inherit', shell: process.platform === 'win32' }),
  spawn(npm, ['run', 'dev', '--prefix', 'frontend'], { stdio: 'inherit', shell: process.platform === 'win32' }),
];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  children.forEach(child => { if (!child.killed) child.kill(); });
  process.exitCode = code;
}
children.forEach(child => {
  child.on('error', error => { console.error(error); stop(1); });
  child.on('exit', code => stop(code ?? 0));
});
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
