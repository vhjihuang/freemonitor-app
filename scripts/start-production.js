#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Starting FreeMonitor backend in production mode...');

const apiProcess = spawn('node', ['--import', 'tsx', '--env-file=.env', 'src/index.ts'], {
  cwd: path.join(__dirname, '../apps/api'),
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'production' }
});

apiProcess.on('close', (code) => {
  console.log(`API process exited with code ${code}`);
  process.exit(code);
});
