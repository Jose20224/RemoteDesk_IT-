const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('deskControl', {
  getVersion: () => ipcRenderer.invoke('app-version'),
  grant: mode => ipcRenderer.invoke('control-grant', mode),
  revoke: () => ipcRenderer.send('control-revoke'),
  input: (token, event) => ipcRenderer.send('control-input', token, event),
  getDisplays: () => ipcRenderer.invoke('control-displays'),
  prepareDisplaySwitch: displayId => ipcRenderer.invoke('control-prepare-display-switch', displayId),
  completeDisplaySwitch: displayId => ipcRenderer.invoke('control-complete-display-switch', displayId),
  cancelDisplaySwitch: displayId => ipcRenderer.invoke('control-cancel-display-switch', displayId)
});
