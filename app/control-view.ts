import type {ControlMode,ControlDisplayEvent,DisplayItem} from './session-types.js';
import {isDisplayItem} from './session-utils.js';

interface ControlApi{
  attach(channel:RTCDataChannel):void;
  revoke():void;
  close():void;
  isGranted():boolean;
  isFullControl():boolean;
  requestDisplaySwitch(requestId:string,displayId:string):boolean;
  replyDisplaySwitch(requestId:string,accepted:boolean,displayId:string):void;
  refreshDisplays():void;
  grant(mode?:ControlMode):Promise<void>;
  send(event:unknown):void;
}

export function connectControl(
  peer:RTCPeerConnection,
  host:boolean,
  current:()=>boolean,
  changed:(granted:boolean)=>void,
  displayEvent:(event:ControlDisplayEvent)=>void=()=>{}
):ControlApi{
  let channel:RTCDataChannel|undefined;
  let token:string|null=null;
  let live=true, granted=false, controlMode:ControlMode='partial', revision=0,lastDisplayRequest=0;
  const knownDisplays=new Set();
  function publishDisplays(c=channel){
    window.deskControl.getDisplays().then(displays=>{
      if(!live||channel!==c||c?.readyState!=='open'||!Array.isArray(displays))return;
      knownDisplays.clear();
      for(const item of displays)if(isDisplayItem(item))knownDisplays.add(item.id);
      c.send(JSON.stringify({type:'display-list',displays}));
      displayEvent({type:'display-list',displays});
    }).catch(()=>displayEvent({type:'display-list-error'}));
  }
  function revoke(){
    ++revision;token=null;granted=false;controlMode='partial';changed(false);
    if(host){window.deskControl.revoke();if(channel?.readyState==='open')channel.send('off')}
  }
  function attach(c:RTCDataChannel){
    channel=c;
    c.onopen=()=>{if(host)publishDisplays(c)};
    c.onmessage=({data})=>{
      if(!live||!current()||typeof data!=='string'||data.length>4096)return;
      if(!host){
        if(data==='off'){
          granted=false;changed(false);displayEvent({type:'control-mode',mode:'partial'});return;
        }
        if(data==='on'||data==='on:partial'||data==='on:full'){
          granted=true;controlMode=data==='on:full'?'full':'partial';changed(true);displayEvent({type:'control-mode',mode:controlMode});return;
        }
        try{
          const message=JSON.parse(data);
          if(message?.type==='display-list'&&Array.isArray(message.displays)&&message.displays.length<=32){
            const displays=message.displays.filter(isDisplayItem);
            knownDisplays.clear();
            for(const item of displays)knownDisplays.add(item.id);
            displayEvent({type:'display-list',displays});return;
          }
          if(message?.type==='display-switch-result'&&typeof message.requestId==='string'&&typeof message.accepted==='boolean'){
            displayEvent(message);return;
          }
        }catch(error){
          console.warn('Mensaje de control inválido:',error);
        }
        return;
      }
      if(!token)return;
      try{
        const message=JSON.parse(data);
        if(message?.type==='display-switch-request'&&typeof message.requestId==='string'&&/^[0-9a-f-]{36}$/i.test(message.requestId)&&typeof message.displayId==='string'&&knownDisplays.has(message.displayId)){
          if(Date.now()-lastDisplayRequest<5000){
            c.send(JSON.stringify({type:'display-switch-result',requestId:message.requestId,accepted:false,displayId:message.displayId}));
            return;
          }
          lastDisplayRequest=Date.now();
          displayEvent({type:'display-switch-request',requestId:message.requestId,displayId:message.displayId});
          return;
        }
        window.deskControl.input(token,message);
      }catch(error){
        console.warn('Solicitud de control inválida:',error);
      }
    };
    c.onclose=()=>{if(live)revoke()};
  }
  if(host)attach(peer.createDataChannel('control-v1'));
  return {
    attach, revoke, close(){live=false;revoke();channel?.close()},
    isGranted(){return !!token&&granted&&live&&current()},
    isFullControl(){return host&&!!token&&granted&&controlMode==='full'&&live&&current()},
    requestDisplaySwitch(requestId,displayId){
      const activeChannel=channel;
      if(host||!granted||!current()||activeChannel?.readyState!=='open'||!knownDisplays.has(displayId))return false;
      activeChannel.send(JSON.stringify({type:'display-switch-request',requestId,displayId}));return true;
    },
    replyDisplaySwitch(requestId,accepted,displayId){
      const activeChannel=channel;
      if(!host||activeChannel?.readyState!=='open')return;
      activeChannel.send(JSON.stringify({type:'display-switch-result',requestId,accepted,displayId}));
    },
    refreshDisplays(){if(host)publishDisplays()},
    async grant(mode:ControlMode='partial'){const attempt=++revision;const activeChannel=channel;if(!host||!activeChannel||!['partial','full'].includes(mode))return;
      if(activeChannel.readyState==='connecting')await new Promise(resolve=>{activeChannel.addEventListener('open',resolve,{once:true});activeChannel.addEventListener('close',resolve,{once:true})});
      if(!live||!current()||revision!==attempt||activeChannel.readyState!=='open')return;
      const value=await window.deskControl.grant(mode);
      if(!live||!current()||revision!==attempt||!value||activeChannel.readyState!=='open')return;
      token=value;granted=true;controlMode=mode;activeChannel.send('on:'+mode);changed(true);
    },
    send(event){if(!host&&granted&&current()&&channel?.readyState==='open')channel.send(JSON.stringify(event))}
  };
}
export function pointer(video:HTMLVideoElement,event:Pick<PointerEvent,'clientX'|'clientY'>){
  const rect=video.getBoundingClientRect();
  if(!video.videoWidth||!rect.width)return null;
  const scale=Math.min(rect.width/video.videoWidth,rect.height/video.videoHeight);
  const w=video.videoWidth*scale,h=video.videoHeight*scale;
  const x=(event.clientX-rect.left-(rect.width-w)/2)/w,y=(event.clientY-rect.top-(rect.height-h)/2)/h;
  return x>=0&&x<=1&&y>=0&&y<=1?{type:'move',x,y}:null;
}
