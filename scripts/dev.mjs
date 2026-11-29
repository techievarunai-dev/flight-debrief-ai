import { spawn } from 'node:child_process';

const processes = [];

function startProcess(cmd, args) {
  const child = spawn(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  processes.push(child);
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      shutdown(code);
    }
  });
  return child;
}

function shutdown(exitCode = 0) {
  for (const child of processes) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  process.exit(exitCode);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

startProcess('npx', ['tsx', 'server/devServer.ts']);
startProcess('npx', ['vite', '--port', '5173', '--host', 'localhost']);
