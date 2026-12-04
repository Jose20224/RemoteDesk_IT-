const {spawn} = require('node:child_process');
const child = spawn(require('electron'), ['app/main.cjs'], {stdio:'inherit', env:{...process.env, REMOTEDESK_ROLE:'technician'}});
child.on('error', error => {console.error(error); process.exitCode=1});
child.on('exit', code => {process.exitCode=code ?? 1});
