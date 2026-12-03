const {ipcMain, dialog, screen} = require('electron');
const {randomUUID} = require('node:crypto');
const {z} = require('zod');
const move = z.object({type:z.literal('move'), x:z.number().min(0).max(1), y:z.number().min(0).max(1)}).strict();
const button = z.object({type:z.literal('button'), button:z.enum(['left','right','middle']), down:z.boolean()}).strict();
const key = z.object({type:z.literal('key'), code:z.string().max(20), down:z.boolean()}).strict();
const schema = z.discriminatedUnion('type',[move,button,key]);
const keys = {Enter:'enter', Backspace:'backspace', Space:'space', Tab:'tab', ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right'};
function bindControl(win){
  let display, token, generation=0, driver, start=0, count=0;
  const held=new Map();
  function revoke(){
    token=null; generation++;
    for(const release of held.values()){try{release()}catch{}}
    held.clear();
  }
  const local=e=>e.sender===win.webContents && e.senderFrame===win.webContents.mainFrame;
  ipcMain.on('control-revoke',e=>{if(local(e))revoke()});
  ipcMain.handle('control-grant',async e=>{
    revoke(); const attempt=generation;
    if(!local(e)||!display)return null;
    const answer=await dialog.showMessageBox(win,{message:'¿Permitir al técnico usar tu mouse y teclado en esta sesión?',buttons:['Cancelar','Permitir control'],defaultId:0,cancelId:0});
    if(attempt!==generation||answer.response!==1)return null;
    driver=require('@jitsi/robotjs');return token=randomUUID();
  });
  ipcMain.on('control-input',(e,credential,raw)=>{
    if(!local(e)||!token||credential!==token)return;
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
  return {select(id){revoke();display=id},revoke};
}
module.exports={bindControl};
