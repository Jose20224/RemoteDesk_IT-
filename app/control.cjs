const {ipcMain, dialog, screen} = require('electron');
const {randomUUID} = require('node:crypto');
const {z} = require('zod');
const move = z.object({type:z.literal('move'), x:z.number().min(0).max(1), y:z.number().min(0).max(1)}).strict();
const button = z.object({type:z.literal('button'), button:z.enum(['left','right','middle']), down:z.boolean()}).strict();
const key = z.object({type:z.literal('key'), code:z.string().max(20), down:z.boolean()}).strict();
const schema = z.discriminatedUnion('type',[move,button,key]);
const keys = {Enter:'enter', Backspace:'backspace', Space:'space', Tab:'tab', ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right'};
function bindControl(win){
  let display, token, fullControl=false, generation=0, driver, start=0, count=0, pendingDisplayId, capturingDisplayId, switchInProgress=false;
  const held=new Map();
  function releaseHeld(){
    for(const release of held.values()){try{release()}catch{}}
    held.clear();
  }
  function revoke(){
    token=null;fullControl=false;generation++;
    pendingDisplayId=undefined;capturingDisplayId=undefined;
    releaseHeld();
  }
  const local=e=>e.sender===win.webContents && e.senderFrame===win.webContents.mainFrame;
  const displays=()=>{
    const primary=screen.getPrimaryDisplay().id;
    return screen.getAllDisplays()
      .sort((a,b)=>a.id===primary?-1:b.id===primary?1:0)
      .map((item,index)=>({id:String(item.id),index:index+1,primary:item.id===primary,label:`Pantalla ${index+1}${item.id===primary?' (principal)':''}`}));
  };
  ipcMain.handle('control-displays',e=>{
    if(!local(e))throw Error('Solicitud de pantallas no autorizada');
    return displays().map(item=>({...item,selected:item.id===display}));
  });
  ipcMain.handle('control-prepare-display-switch',async(e,id)=>{
    if(!local(e)||typeof id!=='string'||!token||!display||switchInProgress||pendingDisplayId||capturingDisplayId)return false;
    const target=displays().find(item=>item.id===id);
    if(!target||target.id===display)return false;
    const attempt=generation;
    switchInProgress=true;
    releaseHeld();
    try{
      if(fullControl){
        if(!token||attempt!==generation||!displays().some(item=>item.id===id))return false;
        pendingDisplayId=id;
        return true;
      }
      const answer=await dialog.showMessageBox(win,{
        type:'question',
        title:'Cambiar pantalla compartida',
        message:`El técnico solicita cambiar a ${target.label}.`,
        detail:'La nueva pantalla solo se compartirá si confirmas. Al cambiar, el cursor se colocará en esa pantalla.',
        buttons:['Rechazar','Permitir cambio'],
        defaultId:0,
        cancelId:0,
        noLink:true
      });
      if(attempt!==generation||!token||answer.response!==1)return false;
      if(!displays().some(item=>item.id===id))return false;
      pendingDisplayId=id;
      return true;
    }finally{switchInProgress=false}
  });
  ipcMain.handle('control-complete-display-switch',(e,id)=>{
    if(!local(e)||!token||typeof id!=='string'||!capturingDisplayId||capturingDisplayId!==id)return false;
    const monitor=screen.getAllDisplays().find(item=>String(item.id)===id);
    if(!monitor)return false;
    releaseHeld();
    const bounds=monitor.bounds;
    const point=screen.dipToScreenPoint({x:bounds.x+Math.round(bounds.width/2),y:bounds.y+Math.round(bounds.height/2)});
    driver.moveMouse(point.x,point.y);
    display=capturingDisplayId;
    capturingDisplayId=undefined;
    return true;
  });
  ipcMain.handle('control-cancel-display-switch',(e,id)=>{
    if(!local(e)||typeof id!=='string')return false;
    if(pendingDisplayId===id)pendingDisplayId=undefined;
    if(capturingDisplayId===id)capturingDisplayId=undefined;
    return true;
  });
  ipcMain.on('control-revoke',e=>{if(local(e))revoke()});
  ipcMain.handle('control-grant',async(e,mode)=>{
    if(!local(e)||!display||!['partial','full'].includes(mode))return null;
    revoke(); const attempt=generation;
    const level=mode==='full'?'total':'parcial';
    const answer=await dialog.showMessageBox(win,{message:`¿Permitir al técnico usar tu mouse y teclado con control ${level}?`,detail:mode==='full'?'El técnico podrá cambiar entre las pantallas disponibles sin pedir confirmación adicional.':'Se pedirá tu confirmación cada vez que el técnico solicite cambiar de pantalla.',buttons:['Cancelar','Permitir control'],defaultId:0,cancelId:0});
    if(attempt!==generation||answer.response!==1)return null;
    driver=require('@jitsi/robotjs');fullControl=mode==='full';return token=randomUUID();
  });
  ipcMain.on('control-input',(e,credential,raw)=>{
    if(!local(e)||!token||credential!==token||switchInProgress||pendingDisplayId||capturingDisplayId)return;
    if(Date.now()-start>=1000){count=0;start=Date.now()}
    if(++count>240){revoke();return}
    const result=schema.safeParse(raw);if(!result.success)return;
    const m=result.data;
    const monitor=screen.getAllDisplays().find(d=>String(d.id)===display);
    if(!monitor){revoke();return}
    const b=monitor.bounds;
    try{
      if(m.type==='move'){
        const point=screen.dipToScreenPoint({x:b.x+Math.round(m.x*(b.width-1)),y:b.y+Math.round(m.y*(b.height-1))});
        driver.moveMouse(point.x,point.y);return;
      }
      const position=screen.getCursorScreenPoint();
      if(screen.getDisplayNearestPoint(position).id!==monitor.id){revoke();return}
      const name=m.type==='button'?m.button:keys[m.code]??(/^Key[A-Z]$/.test(m.code)?m.code.slice(3).toLowerCase():/^Digit[0-9]$/.test(m.code)?m.code.slice(5):null);
      if(!name)return;
      const id=m.type+name;
      const toggle=state=>m.type==='button'?driver.mouseToggle(state,name):driver.keyToggle(name,state);
      if(m.down&&!held.has(id)){toggle('down');held.set(id,()=>toggle('up'))}
      if(!m.down&&held.has(id)){toggle('up');held.delete(id)}
    }catch{revoke()}
  });
  win.on('close',revoke);win.webContents.on('render-process-gone',revoke);
  return {
    select(id){revoke();display=id},
    consumeDisplayRequest(){
      const id=pendingDisplayId;
      pendingDisplayId=undefined;
      capturingDisplayId=id;
      return id;
    },
    cancelDisplaySwitch(id){
      if(pendingDisplayId===id)pendingDisplayId=undefined;
      if(capturingDisplayId===id)capturingDisplayId=undefined;
    },
    revoke
  };
}
module.exports={bindControl};
