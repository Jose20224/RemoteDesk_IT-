import React,{useEffect,useState} from 'react';
import Exchange from './Exchange.jsx';
import Icon from './Icon.jsx';
import {pointer} from './control-view.js';
import './session.css';

export default function TechnicianSession({id,controlled,controlMode,quality,onQuality,channel,video,ctrl,lastMove,stop,status,displays,screenSwitchNotice}){
  const [view,setView]=useState('files');
  const [elapsed,setElapsed]=useState(0);
  const [selectedDisplay,setSelectedDisplay]=useState('');
  const [switchPending,setSwitchPending]=useState(false);
  const tools=[['files','file','Archivos'],['clipboard','clipboard','Portapapeles'],['chat','chat','Chat']];
  const hours=Math.floor(elapsed/3600);
  const duration=hours
    ?`${String(hours).padStart(2,'0')}:${String(Math.floor(elapsed/60)%60).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`
    :`${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;
  const panelTitle={files:'Archivos',clipboard:'Portapapeles',chat:'Chat'}[view];
  const panelDescription={files:'Intercambia archivos con el asociado',clipboard:'Comparte texto durante la sesión',chat:'Mensajes de esta sesión'}[view];
  useEffect(()=>{
    const startedAt=performance.now();
    const timer=setInterval(()=>setElapsed(Math.floor((performance.now()-startedAt)/1000)),1000);
    return ()=>clearInterval(timer);
  },[]);
  useEffect(()=>{
    const selected=displays.find(display=>display.selected);
    if(selected)setSelectedDisplay(selected.id);
    else if(!displays.some(display=>display.id===selectedDisplay))setSelectedDisplay(displays[0]?.id||'');
  },[displays]);
  useEffect(()=>{
    if(!controlled)setSwitchPending(false);
    if(screenSwitchNotice&&!screenSwitchNotice.startsWith('Esperando'))setSwitchPending(false);
    if(screenSwitchNotice.startsWith('El asociado no')||screenSwitchNotice.startsWith('No se pudo')){
      const selected=displays.find(display=>display.selected);
      if(selected)setSelectedDisplay(selected.id);
    }
  },[controlled,displays,screenSwitchNotice]);
  function requestDisplayChange(displayId){
    if(!controlled||switchPending||!displayId||displayId===selectedDisplay)return;
    const requestId=crypto.randomUUID();
    setSelectedDisplay(displayId);
    setSwitchPending(true);
    const sent=ctrl.current?.requestDisplaySwitch(requestId,displayId);
    if(!sent){
      setSwitchPending(false);
      setSelectedDisplay(displays.find(display=>display.selected)?.id||'');
    }
  }
  return <div className="session-shell technician-session">
    <header className="session-toolbar">
      <div className="session-identity"><span className="session-device"><Icon name="monitor" size={18}/></span><div><strong>Equipo remoto</strong><small>ID {id}</small></div><span className="session-permission"><i/> {controlled?(controlMode==='full'?'Control total':'Control parcial'):'Solo vista'}</span><span className="session-duration" aria-label="Duración de la sesión"><Icon name="clock" size={13}/>{duration}</span></div>
      <nav aria-label="Herramientas de sesión" className="session-toolbar-actions">
        <div className="session-tool-group">{tools.map(([key,icon,label])=><button key={key} type="button" className={view===key?'selected':''} aria-pressed={view===key} onClick={()=>setView(key)}><Icon name={icon}/><span>{label}</span></button>)}</div>
        {displays.length>1&&<label className="session-display-select">Pantalla <select aria-label="Cambiar pantalla compartida" value={selectedDisplay} disabled={!controlled||switchPending} title={!controlled?'Disponible cuando el asociado concede control':controlMode==='full'?'Control total permite cambiar sin confirmación adicional':'El asociado debe aprobar el cambio'} onChange={event=>requestDisplayChange(event.target.value)}>{displays.map(display=><option key={display.id} value={display.id}>{display.label}{display.selected?' (actual)':''}</option>)}</select></label>}
        {switchPending&&<span className="session-display-pending" role="status">{controlMode==='full'?'Cambiando pantalla…':'Esperando aprobación'}</span>}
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
        </div><p role="status">{status}</p>{screenSwitchNotice&&<p className="screen-switch-notice" role="status">{screenSwitchNotice}</p>}
      </main>
      <aside className="session-panel"><div className="session-panel-heading"><div><h2>{panelTitle}</h2><p>{panelDescription}</p></div><span className="session-live-badge"><i/> En vivo</span></div>
        {channel?<Exchange channel={channel} host={false} view={view}/>:<p>Esperando al canal de intercambio…</p>}
      </aside>
    </div>
  </div>;
}
