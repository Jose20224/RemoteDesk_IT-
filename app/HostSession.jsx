import React,{useEffect,useRef} from 'react';
import Exchange from './Exchange.jsx';
import './host.css';
export default function HostSession({name,controlled,ctrl,channel,permissions,stop,status}){
  const attempted=useRef(false);
  useEffect(()=>{if(!channel||attempted.current)return;attempted.current=true;if(permissions?.control)ctrl.current?.grant().catch(()=>{})},[channel,ctrl,permissions]);
  return <div className="host-session"><header><span>● &nbsp; {name} está conectado a tu equipo</span><button onClick={()=>stop()}>Desconectar</button></header><main><section className="host-session-panel"><div className="host-session-heading"><div><h2>Permisos en vivo</h2><p>Sesión con {name}</p></div><span>En vivo</span></div><label className="host-control-toggle"><span><span aria-hidden="true">⌨</span> &nbsp; Mouse y teclado</span><input type="checkbox" checked={controlled} onChange={()=>controlled?ctrl.current?.revoke():ctrl.current?.grant().catch(()=>{})}/></label>{channel?<Exchange channel={channel} host={true} initialPermissions={permissions} peerName={name}/>:<p>Preparando permisos…</p>}<button className="host-disconnect" onClick={()=>stop()}>Desconectar ahora</button><p role="status">{status}</p><small>Atajo de emergencia: Ctrl + Shift + Esc</small></section></main></div>;
}
