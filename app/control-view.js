export function connectControl(peer, host, current, changed){
  let channel, token, live=true, granted=false, revision=0;
  function revoke(){
    ++revision;token=null;granted=false;changed(false);
    if(host){window.deskControl.revoke();if(channel?.readyState==='open')channel.send('off')}
  }
  function attach(c){
    channel=c;
    c.onmessage=({data})=>{
      if(!live||!current()||typeof data!=='string'||data.length>256)return;
      if(!host){granted=data==='on';changed(granted);return}
      if(token){try{window.deskControl.input(token,JSON.parse(data))}catch{}}
    };
    c.onclose=()=>{if(live)revoke()};
  }
  if(host)attach(peer.createDataChannel('control-v1'));
  return {
    attach, revoke, close(){live=false;revoke();channel?.close()},
    async grant(){const attempt=++revision;if(!host||!channel)return;
      if(channel.readyState==='connecting')await new Promise(resolve=>{channel.addEventListener('open',resolve,{once:true});channel.addEventListener('close',resolve,{once:true})});
      if(!live||!current()||revision!==attempt||channel.readyState!=='open')return;
      const value=await window.deskControl.grant();
      if(!live||!current()||revision!==attempt||!value||channel.readyState!=='open')return;
      token=value;channel.send('on');changed(true);
    },
    send(event){if(!host&&granted&&current()&&channel?.readyState==='open')channel.send(JSON.stringify(event))}
  };
}
export function pointer(video,event){
  const rect=video.getBoundingClientRect();
  if(!video.videoWidth||!rect.width)return null;
  const scale=Math.min(rect.width/video.videoWidth,rect.height/video.videoHeight);
  const w=video.videoWidth*scale,h=video.videoHeight*scale;
  const x=(event.clientX-rect.left-(rect.width-w)/2)/w,y=(event.clientY-rect.top-(rect.height-h)/2)/h;
  return x>=0&&x<=1&&y>=0&&y<=1?{type:'move',x,y}:null;
}
