import React,{useState} from 'react';
import Exchange from './Exchange.jsx';
import {pointer} from './control-view.js';
import './session.css';

export default function TechnicianSession({id,controlled,quality,onQuality,channel,video,ctrl,lastMove,stop,status}){
  const [view,setView]=useState('files');
  return <div className="session-shell">
    <header className="session-toolbar">
      <div className="session-identity"><span className="session-device">▣</span><div><strong>Equipo remoto</strong><small>{id}</small></div><span className="session-permission">{controlled?'Control habilitado':'Solo vista'}</span></div>
      <nav aria-label="Herramientas de sesión">
        <button className={view==='files'?'selected':''} onClick={()=>setView('files')}>▣ Archivos</button>
        <button className={view==='clipboard'?'selected':''} onClick={()=>setView('clipboard')}>▤ Portapapeles</button>
        <button className={view==='chat'?'selected':''} onClick={()=>setView('chat')}>▧ Chat</button>
        <label>Calidad <select value={quality} onChange={e=>onQuality(e.target.value)}><option value="low">Baja</option><option value="normal">Normal</option><option value="high">Alta</option></select></label>
        <button onClick={()=>video.current?.requestFullscreen?.()}>⛶ Pantalla completa</button>
        <button className="session-disconnect" onClick={()=>stop()}>Desconectar</button>
      </nav>
    </header>
    <div className="session-workspace">
      <main className="session-stage">
        <div className="session-screen">
          <video ref={video} autoPlay playsInline tabIndex={0} aria-label="Pantalla del anfitrión" onContextMenu={e=>e.preventDefault()}
            onPointerMove={e=>{if(performance.now()-lastMove.current<24)return;lastMove.current=performance.now();const pos=pointer(e.currentTarget,e);if(pos)ctrl.current?.send(pos)}}
            onPointerDown={e=>{const pos=pointer(e.currentTarget,e);if(!pos)return;e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);ctrl.current?.send(pos);ctrl.current?.send({type:'button',button:['left','middle','right'][e.button],down:true})}}
            onPointerUp={e=>ctrl.current?.send({type:'button',button:['left','middle','right'][e.button],down:false})}
            onKeyDown={e=>{if(controlled&&e.code!=='Escape'){e.preventDefault();if(!e.repeat)ctrl.current?.send({type:'key',code:e.code,down:true})}}}
            onKeyUp={e=>ctrl.current?.send({type:'key',code:e.code,down:false})}/>
          <span className="session-screen-label">Pantalla remota</span>
        </div><p role="status">{status}</p>
      </main>
      <aside className="session-panel"><div className="session-tabs">{[['files','Archivos'],['chat','Chat'],['clipboard','Portapapeles']].map(([key,label])=><button key={key} className={view===key?'selected':''} onClick={()=>setView(key)}>{label}</button>)}</div>
        {channel?<Exchange channel={channel} host={false} view={view}/>:<p>Esperando al canal de intercambio…</p>}
      </aside>
    </div>
  </div>;
}
