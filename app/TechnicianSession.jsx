import React,{useState} from 'react';
import Exchange from './Exchange.jsx';
import Icon from './Icon.jsx';
import {pointer} from './control-view.js';
import './session.css';

export default function TechnicianSession({id,controlled,quality,onQuality,channel,video,ctrl,lastMove,stop,status}){
  const [view,setView]=useState('files');
  const tools=[['files','file','Archivos'],['clipboard','clipboard','Portapapeles'],['chat','chat','Chat']];
  return <div className="session-shell">
    <header className="session-toolbar">
      <div className="session-identity"><span className="session-device"><Icon name="monitor" size={18}/></span><div><strong>Equipo remoto</strong><small>ID {id}</small></div><span className="session-permission"><i/> {controlled?'Control habilitado':'Solo vista'}</span></div>
      <nav aria-label="Herramientas de sesión" className="session-toolbar-actions">
        <div className="session-tool-group">{tools.map(([key,icon,label])=><button key={key} type="button" className={view===key?'selected':''} aria-pressed={view===key} onClick={()=>setView(key)}><Icon name={icon}/><span>{label}</span></button>)}</div>
        <label className="session-quality">Calidad <select aria-label="Calidad de imagen" value={quality} onChange={e=>onQuality(e.target.value)}><option value="low">Baja</option><option value="normal">Normal</option><option value="high">Alta</option></select></label>
        <button type="button" className="session-icon-button" aria-label="Pantalla completa" title="Pantalla completa" onClick={()=>video.current?.requestFullscreen?.()}><Icon name="expand"/></button>
        <button type="button" className="session-action-danger" onClick={()=>stop()}><Icon name="disconnect"/> Desconectar</button>
      </nav>
    </header>
    <div className="session-workspace">
      <main className="session-stage">
        <div className="session-screen">
          <video ref={video} autoPlay playsInline tabIndex={0} aria-label="Pantalla del asociado" onContextMenu={e=>e.preventDefault()}
            onPointerMove={e=>{if(performance.now()-lastMove.current<24)return;lastMove.current=performance.now();const pos=pointer(e.currentTarget,e);if(pos)ctrl.current?.send(pos)}}
            onPointerDown={e=>{const pos=pointer(e.currentTarget,e);if(!pos)return;e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);ctrl.current?.send(pos);ctrl.current?.send({type:'button',button:['left','middle','right'][e.button],down:true})}}
            onPointerUp={e=>ctrl.current?.send({type:'button',button:['left','middle','right'][e.button],down:false})}
            onKeyDown={e=>{if(controlled&&e.code!=='Escape'){e.preventDefault();if(!e.repeat)ctrl.current?.send({type:'key',code:e.code,down:true})}}}
            onKeyUp={e=>ctrl.current?.send({type:'key',code:e.code,down:false})}/>
          <span className="session-screen-label"><Icon name="shield" size={13}/> Conexión cifrada</span>
        </div><p role="status">{status}</p>
      </main>
      <aside className="session-panel"><div className="session-panel-heading"><div><h2>Herramientas</h2><p>Intercambio durante la sesión</p></div><span className="session-live-badge"><i/> En vivo</span></div>
        {channel?<Exchange channel={channel} host={false} view={view}/>:<p>Esperando al canal de intercambio…</p>}
      </aside>
    </div>
  </div>;
}
