const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('deskControl', {
  grant: () => ipcRenderer.invoke('control-grant'),
  revoke: () => ipcRenderer.send('control-revoke'),
  input: (token, event) => ipcRenderer.send('control-input', token, event)
});
