import React,{useEffect,useRef,useState} from 'react';
import Exchange from './Exchange.jsx';
import Icon from './Icon.jsx';
import {
  finishHostHistorySession,
  recordHostHistoryEvent,
  startHostHistorySession
} from '../shared/host-history.js';
export default function HostSession({name,controlled,ctrl,channel,permissions,stop,status,onControlError,initialControlMode,sharedDisplayLabel}){
  const attempted=useRef(false);
  const [elapsed,setElapsed]=useState(0);
  const [toolsOpen,setToolsOpen]=useState(false);
  const [controlMode,setControlMode]=useState(initialControlMode==='full'?'full':'partial');
  const [grantPending,setGrantPending]=useState(false);
  const historyRequestId=useRef(localStorage.getItem('hostActiveRequestId'));
  const previousControlled=useRef(controlled);
  const recordSessionEvent=event=>{
    if(historyRequestId.current)recordHostHistoryEvent(localStorage,historyRequestId.current,event);
  };
  useEffect(()=>{
    const requestId=historyRequestId.current;
    if(!requestId)return;
    startHostHistorySession(localStorage,requestId,permissions||{control:false,clipboard:false,files:false,chat:false});
    return ()=>{
      finishHostHistorySession(localStorage,requestId);
      localStorage.removeItem('hostActiveRequestId');
    };
  },[]);
  useEffect(()=>{
    if(previousControlled.current!==controlled){
      recordSessionEvent(controlled?'Control remoto habilitado':'Control remoto deshabilitado');
      previousControlled.current=controlled;
    }
  },[controlled]);
  useEffect(()=>{
    if(!channel||attempted.current)return;
    attempted.current=true;
    if(permissions?.control)grantControl();
  },[channel,ctrl,permissions,onControlError,controlMode]);
  useEffect(()=>{const timer=setInterval(()=>setElapsed(value=>value+1),1000);return()=>clearInterval(timer)},[]);
  async function grantControl(){
    setGrantPending(true);
    try{await ctrl.current?.grant(controlMode)}catch{onControlError?.()}
    finally{setGrantPending(false)}
  }
  function toggleControl(){
    if(controlled){ctrl.current?.revoke();return}
    grantControl();
  }
  const duration=`${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;
  return <div className="host-session">
    <header className="host-session-topbar">
      <div className="host-session-connection"><span className="host-session-status-dot"/><Icon name="monitor"/><div><strong>{name} está conectado a tu equipo</strong><small>{duration} · <Icon name="shield" size={12}/> Cifrado E2E</small></div></div>
      <div className="host-session-header-actions"><span><Icon name="keyboard" size={13}/> Ctrl + Shift + Esc</span><button className="session-action-danger" onClick={()=>stop()}><Icon name="disconnect"/> Desconectar</button></div>
    </header>
    <main className="host-session-workspace">
      <section className="host-session-panel">
        <div className="host-session-heading"><div><h2>Permisos en vivo</h2><p>Sesión con {name}</p></div><div className="host-session-heading-actions"><button className="host-session-tools-button" type="button" aria-label={toolsOpen?'Ocultar herramientas de sesión':'Mostrar herramientas de sesión'} aria-expanded={toolsOpen} title="Herramientas de chat, portapapeles y archivos" onClick={()=>setToolsOpen(value=>!value)}><Icon name="tools" size={14}/></button><span><i/> En vivo</span></div></div>
        <p className="host-current-screen" role="status"><Icon name="monitor" size={14}/> El técnico está viendo: <strong>{sharedDisplayLabel||'Detectando pantalla…'}</strong></p>
        <label className="host-control-toggle"><span><Icon name="keyboard"/> Mouse y teclado</span><input type="checkbox" checked={controlled} disabled={grantPending} onChange={toggleControl}/></label>
        <label className="host-control-mode"><span>Modo de control</span><select value={controlMode} disabled={controlled||grantPending} onChange={event=>{setControlMode(event.target.value);recordSessionEvent(`Modo de control seleccionado: ${event.target.value==='full'?'total':'parcial'}`)}}><option value="partial">Parcial · confirmar cambio de pantalla</option><option value="full">Total · cambio de pantalla libre</option></select></label>
        {channel?<Exchange channel={channel} host={true} initialPermissions={permissions} peerName={name} showHostTools={toolsOpen} onHostEvent={recordSessionEvent}/>:<p className="host-session-loading">Preparando permisos…</p>}
        <div className="host-session-footer">{(status.startsWith('No se pudo')||status.startsWith('Error'))&&<p role="status">{status}</p>}<small><Icon name="keyboard" size={13}/> Atajo de emergencia: Ctrl + Shift + Esc</small><button className="session-action-danger host-disconnect" onClick={()=>stop()}><Icon name="disconnect"/> Desconectar ahora</button></div>
      </section>
    </main>
  </div>;
}
