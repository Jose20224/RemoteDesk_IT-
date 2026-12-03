const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
if (!process.versions.electron) {
  const child = spawnSync(require('electron'), [__filename], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    stdio: 'inherit'
  });
  if (child.error) throw child.error;
  process.exit(child.status ?? 1);
}
const driver = require('@jitsi/robotjs');
for (const method of ['moveMouse', 'mouseToggle', 'keyToggle']) {
  assert.equal(typeof driver[method], 'function', method);
}
const { width, height } = driver.getScreenSize();
assert.ok(width > 0 && height > 0);
console.log('Electron', process.versions.electron, process.arch, '— controlador cargado');
