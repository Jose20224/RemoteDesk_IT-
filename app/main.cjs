const {app,BrowserWindow,desktopCapturer,dialog,session,globalShortcut}=require('electron');
const {autoUpdater}=require('electron-updater');
const path=require('path');
const role=process.env.REMOTEDESK_ROLE;
const isHost=role==='host';
const isTechnician=role==='technician';
const appId=isHost?'it.remotedesk.host':isTechnician?'it.remotedesk.technician':null;
const channel=isHost?'asociado':isTechnician?'tecnico':null;
const iconFile='remotedesk3.ico';
const iconPath=app.isPackaged
 ?path.join(process.resourcesPath,iconFile)
 :path.join(__dirname,'..','assets',iconFile);
if(appId)app.setAppUserModelId(appId);
app.whenReady().then(()=>{
 const win=new BrowserWindow({width:1050,height:760,icon:iconPath,webPreferences:{preload:path.join(__dirname,"preload.cjs"),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 const control=require("./control.cjs").bindControl(win);
 win.setMenuBarVisibility(false);
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
 win.on('close',e=>{if(!win.webContents.isDestroyed())win.webContents.executeJavaScript("window.dispatchEvent(new Event('remotedesk-stop'))").catch(()=>{});});
 session.defaultSession.setDisplayMediaRequestHandler(async (request,callback)=>{
  if(request.frame!==win.webContents.mainFrame){callback({});return}
  const sources=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:0,height:0}});
  if(!sources.length){callback({});return}
  const result=await dialog.showMessageBox(win,{type:'question',title:'Compartir pantalla',message:'Selecciona la pantalla que deseas compartir',detail:'Solo se compartirá después de aceptar la solicitud. Puedes desconectar en cualquier momento.',buttons:[...sources.map(s=>s.name),'Cancelar'],cancelId:sources.length,noLink:true});
  control.select(sources[result.response]?.display_id);
  callback(result.response<sources.length?{video:sources[result.response]}:{});
 });
 globalShortcut.register('CommandOrControl+Shift+Escape',()=>{control.revoke();win.webContents.executeJavaScript("window.dispatchEvent(new Event('remotedesk-stop'))").catch(()=>{})});
 win.loadFile(path.join(__dirname,'dist','index.html'), ['technician','host'].includes(process.env.REMOTEDESK_ROLE) ? {query:{role:process.env.REMOTEDESK_ROLE}} : {});
 if(app.isPackaged&&channel){
  autoUpdater.channel=channel;
  autoUpdater.allowPrerelease=true;
  autoUpdater.autoDownload=true;
  autoUpdater.autoInstallOnAppQuit=true;
  autoUpdater.on('error',error=>console.error('Error al buscar actualizaciones:',error));
  autoUpdater.checkForUpdatesAndNotify().catch(error=>console.error('No se pudo iniciar la búsqueda de actualizaciones:',error));
 }
});
app.on('window-all-closed',()=>app.quit());app.on('will-quit',()=>globalShortcut.unregisterAll());
