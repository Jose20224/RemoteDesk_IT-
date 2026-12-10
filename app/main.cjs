const {app,BrowserWindow,desktopCapturer,dialog,ipcMain,session,globalShortcut,screen}=require('electron');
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
ipcMain.handle('app-version',()=>app.getVersion());
app.whenReady().then(()=>{
 const win=new BrowserWindow({width:1050,height:760,icon:iconPath,webPreferences:{preload:path.join(__dirname,"preload.cjs"),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 const control=require("./control.cjs").bindControl(win);
 win.setMenuBarVisibility(false);
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
 win.on('close',e=>{if(!win.webContents.isDestroyed())win.webContents.executeJavaScript("window.dispatchEvent(new Event('remotedesk-stop'))").catch(()=>{});});
 session.defaultSession.setDisplayMediaRequestHandler(async (request,callback)=>{
  if(request.frame!==win.webContents.mainFrame){callback({});return}
  const primaryId=String(screen.getPrimaryDisplay().id);
  const sources=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:0,height:0}});
  if(!sources.length){callback({});return}
  const ordered=sources.slice().sort((a,b)=>a.display_id===primaryId?-1:b.display_id===primaryId?1:0);
  const approvedDisplayId=control.consumeDisplayRequest();
  if(approvedDisplayId){
   const source=ordered.find(item=>item.display_id===approvedDisplayId);
   if(!source){control.cancelDisplaySwitch(approvedDisplayId);callback({});return}
   callback({video:source});
   return;
  }
  const primaryIndex=ordered.findIndex(item=>item.display_id===primaryId);
  const labels=ordered.map((source,index)=>`Pantalla ${index+1}${index===primaryIndex?' (principal)':''} — ${source.name}`);
  const result=await dialog.showMessageBox(win,{type:'question',title:'Compartir pantalla',message:'Selecciona la pantalla que deseas compartir',detail:'Solo se compartirá después de aceptar la solicitud. Puedes desconectar en cualquier momento.',buttons:[...labels,'Cancelar'],defaultId:primaryIndex>=0?primaryIndex:0,cancelId:ordered.length,noLink:true});
  control.select(ordered[result.response]?.display_id);
  callback(result.response<ordered.length?{video:ordered[result.response]}:{});
 });
 globalShortcut.register('CommandOrControl+Shift+Escape',()=>{control.revoke();win.webContents.executeJavaScript("window.dispatchEvent(new Event('remotedesk-stop'))").catch(()=>{})});
 win.loadFile(path.join(__dirname,'dist','index.html'), ['technician','host'].includes(process.env.REMOTEDESK_ROLE) ? {query:{role:process.env.REMOTEDESK_ROLE}} : {});
 if(app.isPackaged&&channel){
  autoUpdater.channel=channel;
  autoUpdater.allowPrerelease=false;
  autoUpdater.autoDownload=true;
  autoUpdater.autoInstallOnAppQuit=true;
  autoUpdater.on('error',error=>console.error('Error al buscar actualizaciones:',error));
  autoUpdater.checkForUpdatesAndNotify().catch(error=>console.error('No se pudo iniciar la búsqueda de actualizaciones:',error));
 }
});
app.on('window-all-closed',()=>app.quit());app.on('will-quit',()=>globalShortcut.unregisterAll());
