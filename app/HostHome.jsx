import React,{useEffect,useState} from 'react';
import Icon from './Icon.jsx';
import {
  formatHostHistoryDuration,
  hostHistoryPermission,
  interruptHostHistorySession,
  loadHostHistory,
  recordHostRequest,
  setHostRequestOutcome
} from '../shared/host-history.js';
import './host.css';

export default function HostHome({appVersion,status,credentials,request,approve,reject,reconnect,regenerate,serverUrl}){
  const [qrPanel,setQrPanel]=useState(false);
  const [page,setPage]=useState('help');
  const [theme,setTheme]=useState(()=>localStorage.hostTheme||'dark');
  const [history,setHistory]=useState(()=>loadHostHistory(localStorage));
  const [historySearch,setHistorySearch]=useState('');
  const [historyFilter,setHistoryFilter]=useState('all');
  const [qrLifetime,setQrLifetime]=useState(()=>localStorage.hostQrLifetime||'5');
  const [qrGracePeriod,setQrGracePeriod]=useState(()=>localStorage.hostQrGracePeriod||'30');
  const [saved,setSaved]=useState('');
  const [feedback,setFeedback]=useState('');
  const [folderFeedback,setFolderFeedback]=useState('');
  const [selectedLevel,setSelectedLevel]=useState('view');
  const [controlMode,setControlMode]=useState('partial');
  const effectiveTheme=theme==='system'?(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):theme;
  const online=!!credentials;
  const [permissions,setPermissions]=useState({control:false,clipboard:false,files:false,chat:true});

  useEffect(()=>{
    let entries=loadHostHistory(localStorage);
    const activeId=localStorage.getItem('hostActiveRequestId');
    const pendingId=localStorage.getItem('hostPendingRequestId');
    if(activeId){
      entries=interruptHostHistorySession(localStorage,activeId);
      localStorage.removeItem('hostActiveRequestId');
    }
    if(pendingId){
      entries=setHostRequestOutcome(localStorage,pendingId,'interrupted','Solicitud interrumpida al cerrar la aplicación');
      localStorage.removeItem('hostPendingRequestId');
    }
    setHistory(entries);
  },[]);

  useEffect(()=>{
    if(request){
      setPage('help');
      setQrPanel(false);
      setSelectedLevel('view');
      setControlMode('partial');
      setPermissions({control:false,clipboard:false,files:false,chat:true});
      localStorage.setItem('hostPendingRequestId',request.requestId);
      setHistory(recordHostRequest(localStorage,request));
    }
  },[request?.requestId]);

  useEffect(()=>{
    if(request)return;
    const pendingId=localStorage.getItem('hostPendingRequestId');
    const activeId=localStorage.getItem('hostActiveRequestId');
    if(status==='Solicitud cancelada'&&pendingId){
      setHistory(setHostRequestOutcome(localStorage,pendingId,'cancelled','Solicitud cancelada antes de iniciar'));
      localStorage.removeItem('hostPendingRequestId');
    }else if(status.startsWith('Captura cancelada')&&activeId){
      setHistory(setHostRequestOutcome(localStorage,activeId,'failed','No se compartió la pantalla'));
      localStorage.removeItem('hostActiveRequestId');
    }else if(status.startsWith('Error')&&activeId){
      setHistory(setHostRequestOutcome(localStorage,activeId,'failed','La conexión no pudo iniciar'));
      localStorage.removeItem('hostActiveRequestId');
    }
  },[request?.requestId,status]);

  const setLevel=level=>{
    setSelectedLevel(level);
    setControlMode(level==='full'?'full':'partial');
    setPermissions({control:level!=='view',clipboard:level==='full',files:level==='full',chat:true});
  };
  const setPermission=(key,value)=>{
    setSelectedLevel(null);
    setPermissions(current=>({...current,[key]:value}));
  };
  const copy=async text=>{
    try{
      await navigator.clipboard.writeText(text);
      setFeedback('Copiado al portapapeles');
    }catch{
      setFeedback('No se pudo copiar. Revisa los permisos del portapapeles.');
    }
  };
  const toggleTheme=()=>{
    const next=effectiveTheme==='dark'?'light':'dark';
    setTheme(next);
    localStorage.hostTheme=next;
  };
  const saveTheme=()=>{
    localStorage.hostTheme=theme;
    localStorage.hostQrLifetime=qrLifetime;
    localStorage.hostQrGracePeriod=qrGracePeriod;
    setSaved('Preferencias de vista guardadas. La conexión por QR estará disponible en una versión posterior.');
  };
  const rejectRequest=()=>{
    if(request){
      setHistory(setHostRequestOutcome(localStorage,request.requestId,'rejected','Solicitud rechazada'));
      localStorage.removeItem('hostPendingRequestId');
    }
    reject();
  };
  const approveRequest=()=>{
    if(!request)return;
    localStorage.setItem('hostActiveRequestId',request.requestId);
    localStorage.removeItem('hostPendingRequestId');
    approve(permissions,controlMode);
  };
  const filteredHistory=history.filter(entry=>{
    const search=historySearch.trim().toLocaleLowerCase();
    const permission=hostHistoryPermission(entry);
    const searchable=[entry.requester,entry.requestId,permission.label,...entry.events].join(' ').toLocaleLowerCase();
    const matchesSearch=!search||searchable.includes(search);
    const matchesFilter=historyFilter==='all'||
      (historyFilter==='rejected'&&entry.outcome==='rejected')||
      (historyFilter==='view'&&entry.permission==='Solo vista')||
      (historyFilter==='partial'&&entry.permission==='Control parcial')||
      (historyFilter==='full'&&entry.permission==='Control total');
    return matchesSearch&&matchesFilter;
  });
  const navTo=next=>{
    setPage(next);
    setQrPanel(false);
  };

  return <div className={`host-shell theme-${effectiveTheme}`}>
    <aside className="host-sidebar">
      <div>
        <div className="host-brand">
          <span className="host-brand-icon"><Icon name="monitor" size={20}/></span>
          <div><strong>RemoteDesk IT</strong><small>Soporte remoto seguro</small></div>
        </div>
        <nav aria-label="Navegación principal">
          <button className={`host-nav ${page==='help'?'selected':''}`} aria-current={page==='help'?'page':undefined} onClick={()=>navTo('help')}><Icon name="monitor"/>Recibir ayuda</button>
          <button className={`host-nav ${page==='history'?'selected':''}`} aria-current={page==='history'?'page':undefined} onClick={()=>navTo('history')}><Icon name="history"/>Historial</button>
          <button className={`host-nav ${page==='settings'?'selected':''}`} aria-current={page==='settings'?'page':undefined} onClick={()=>navTo('settings')}><Icon name="settings"/>Ajustes</button>
        </nav>
      </div>
      <div className="host-sidebar-footer">
        <div className="host-device-summary"><Icon name="monitor" size={15}/><div><strong>Este equipo</strong><small>Asociado</small></div></div>
        {appVersion&&<small className="host-app-version">Versión v{appVersion}</small>}
        <button className="host-theme-quick" type="button" onClick={toggleTheme}><Icon name={effectiveTheme==='dark'?'sun':'moon'} size={14}/>{effectiveTheme==='dark'?'Cambiar a modo claro':'Cambiar a modo oscuro'}</button>
      </div>
    </aside>

    <main className="host-main">
      {page==='settings'?<>
        <header className="host-header">
          <div><h1>Ajustes</h1><p>Personaliza la carpeta de descargas y el tema visual. La conexión por QR estará disponible en una versión posterior.</p></div>
          <button className="host-settings-save" onClick={saveTheme}><Icon name="check"/>Guardar cambios</button>
        </header>
        <section className="host-settings-card">
          <div className="host-settings-title"><Icon name="qr"/><h2>Vigencia y periodo de gracia del QR</h2></div>
          <p>Esta configuración se activará cuando la conexión por QR esté disponible en una versión posterior.</p>
          <div className="host-settings-grid">
            <label>Tiempo de vigencia del QR<select value={qrLifetime} onChange={event=>{setQrLifetime(event.target.value);setSaved('')}}><option value="5">5 minutos (recomendado)</option><option value="10">10 minutos</option><option value="15">15 minutos</option><option value="30">30 minutos</option></select></label>
            <label>Periodo de gracia tras vencer<select value={qrGracePeriod} onChange={event=>{setQrGracePeriod(event.target.value);setSaved('')}}><option value="30">30 segundos</option><option value="60">1 minuto</option><option value="120">2 minutos</option></select></label>
          </div>
          <p className="host-settings-preview-note">La generación y lectura de códigos QR todavía no están disponibles.</p>
        </section>
        <section className="host-settings-card">
          <div className="host-settings-title"><Icon name="file"/><h2>Carpeta de descargas</h2></div>
          <p>Ubicación donde se guardan los archivos que aceptes recibir durante una sesión de soporte.</p>
          <div className="host-settings-url"><input aria-label="Ubicación de descargas" value="Descargas de Windows" readOnly/><button onClick={()=>setFolderFeedback('El selector de carpetas aún no está conectado.')}><Icon name="settings"/>Cambiar carpeta</button></div>
          {folderFeedback&&<p className="host-settings-folder-feedback" role="status">{folderFeedback}</p>}
        </section>
        <section className="host-settings-card">
          <div className="host-settings-title"><Icon name="monitor"/><h2>Apariencia</h2></div>
          <p>Elige el tema visual de la aplicación en Windows.</p>
          <div className="host-settings-themes">{[['light','sun','Claro'],['dark','moon','Oscuro'],['system','monitor','Sistema']].map(([value,icon,label])=><button key={value} className={theme===value?'selected':''} aria-pressed={theme===value} onClick={()=>{setTheme(value);setSaved('')}}><Icon name={icon}/>{label}</button>)}</div>
          {saved&&<p className="host-settings-save-feedback" role="status">{saved}</p>}
        </section>
      </>:page==='history'?<>
        <header className="host-header">
          <div><h1>Historial de asistencia</h1><p>Registro local de solicitudes, sesiones y acciones de soporte.</p></div>
          <span className={`host-badge ${online?'online':''}`} role="status"><i/>{online?'Conectado al servidor':'Sin conexión al servidor'}</span>
        </header>
        <div className="host-history-filters">
          <label className="host-history-search"><Icon name="search"/><input type="search" aria-label="Buscar por técnico o acción" placeholder="Buscar por técnico o acción..." value={historySearch} onChange={event=>setHistorySearch(event.target.value)}/></label>
          <select aria-label="Filtrar por permiso" value={historyFilter} onChange={event=>setHistoryFilter(event.target.value)}>
            <option value="all">Todos los permisos</option>
            <option value="view">Solo vista</option>
            <option value="partial">Control parcial</option>
            <option value="full">Control total</option>
            <option value="rejected">Rechazados</option>
          </select>
        </div>
        <div className="host-history-table-wrap">
          <table className="host-history-table">
            <thead><tr><th>Fecha y técnico</th><th>Duración</th><th>Permiso otorgado</th><th>Acciones realizadas</th></tr></thead>
            <tbody>{filteredHistory.map(entry=>{
              const permission=hostHistoryPermission(entry);
              const receivedAt=new Date(entry.receivedAt);
              return <tr key={entry.requestId}>
                <td><strong>{entry.requester} · Identidad no verificada</strong><small>Solicitud {entry.requestId.slice(0,8).toUpperCase()} · {Number.isNaN(receivedAt.valueOf())?'—':receivedAt.toLocaleString()}</small></td>
                <td>{formatHostHistoryDuration(entry)}</td>
                <td><span className={`host-history-permission ${permission.tone}`}>{permission.label}</span></td>
                <td>{entry.events.join(', ')}</td>
              </tr>;
            })}</tbody>
          </table>
          {filteredHistory.length===0&&<p className="host-history-empty">{history.length?'No hay registros que coincidan con la búsqueda.':'Todavía no hay solicitudes registradas en este equipo.'}</p>}
        </div>
      </>:qrPanel?<>
        <header className="host-header host-qr-header">
          <div className="host-qr-title">
            <button className="host-back-button" onClick={()=>setQrPanel(false)} aria-label="Volver a recibir ayuda"><Icon name="back"/></button>
            <div><h1>Estado del código QR</h1><p>La conexión por QR estará disponible en una versión posterior.</p></div>
          </div>
          <span className="host-qr-header-status" role="status"><i/>Función pendiente</span>
        </header>
        <section className="host-qr-card">
          <div className="host-qr-info">
            <div><small>ID del equipo</small><strong>{credentials?.id?.replace(/(\d{3})(?=\d)/g,'$1 ')||'No disponible'}</strong></div>
            <div><small>Servidor</small><strong>{serverUrl}</strong></div>
            <span className="host-qr-pending"><i/>No disponible</span>
          </div>
          <div className="host-qr-center">
            <div className="host-qr-placeholder" aria-label="Código QR no disponible">
              <span className="host-qr-icon"><Icon name="qr" size={38}/></span>
              <strong>QR no generado</strong>
              <small>Disponible en una versión posterior</small>
            </div>
            <div className="host-qr-timer">
              <span className="host-qr-clock"><Icon name="history" size={18}/></span>
              <strong>--:--</strong>
              <small>Vigencia no disponible</small>
            </div>
          </div>
          <p className="host-qr-notice"><Icon name="shield"/>La conexión por QR aún no está disponible. Estará incluida en una versión posterior; por ahora comparte el ID y la contraseña temporal desde la pantalla anterior.</p>
          <footer>
            <div>
              <button disabled title="Disponible cuando se implemente la generación de QR"><Icon name="download"/>Guardar como imagen</button>
              <button disabled title="Disponible cuando se implemente la generación de QR"><Icon name="clipboard"/>Copiar imagen</button>
              <button disabled title="Disponible cuando se implemente la generación de QR"><Icon name="history"/>Generar nuevo</button>
            </div>
            <button className="host-qr-revoke" disabled title="Disponible cuando se implemente la revocación del QR"><Icon name="disconnect"/>Revocar</button>
          </footer>
        </section>
      </>:<>
        <header className="host-header">
          <div><h1>Recibir ayuda</h1><p>Comparte tus credenciales temporales para que un técnico de TI pueda asistirte.</p></div>
          <span className={`host-badge ${online?'online':''}`} role="status"><i/>{online?'Conectado al servidor':status.startsWith('Conectando')||status.startsWith('Generando')?'Conectando al servidor…':'Esperando reconexión'}</span>
        </header>
        <section className="host-card">
          <label className="host-credential-label"><span><Icon name="monitor"/>Tu ID de acceso remoto</span><small>Este equipo (Asociado)</small></label>
          <div className="host-credential">
            <strong className="host-id">{credentials?.id?.replace(/(\d{3})(?=\d)/g,'$1 ')||'Esperando conexión…'}</strong>
            <button disabled={!credentials} onClick={()=>copy(credentials.id)}><Icon name="clipboard"/>Copiar</button>
          </div>
          <hr/>
          <label className="host-credential-label"><span><Icon name="shield"/>Contraseña de un solo uso</span></label>
          <div className="host-credential">
            <strong className="host-password">{credentials?.password||'—'}</strong>
            <div className="host-credential-actions">
              <button disabled={!credentials} onClick={()=>copy(credentials.password)}><Icon name="clipboard"/>Copiar</button>
              <button disabled={!credentials||!!request} onClick={regenerate}><Icon name="history"/>Regenerar</button>
            </div>
          </div>
          {feedback&&<p className="host-feedback" role="status">{feedback}</p>}
          <hr/>
          <footer>
            <span><Icon name="shield"/>Comparte el ID y la contraseña solo con la persona que te dará soporte.</span>
            <button className="host-qr-button" onClick={()=>setQrPanel(true)}><Icon name="qr"/>Ver estado del código QR</button>
          </footer>
          {!online&&<div className="host-reconnect"><p className="host-status" role="status">{status}</p><button onClick={reconnect}><Icon name="server"/>Reintentar ahora</button></div>}
        </section>
        <div className="host-info">
          <section><h2><Icon name="check"/>Aprobación explícita obligatoria</h2><p>Deberás aceptar manualmente cada solicitud antes de que el técnico vea tu pantalla.</p></section>
          <section><h2><Icon name="shield"/>Conexión WebRTC cifrada</h2><p>Puedes pausar permisos o desconectar la sesión en cualquier instante.</p></section>
        </div>
      </>}

      {request&&<div className="host-approval-overlay">
        <section className="host-approval-dialog" role="dialog" aria-modal="true" aria-labelledby="approval-title">
          <header className="host-approval-heading">
            <span className="host-approval-icon"><Icon name="shield"/></span>
            <div><h2 id="approval-title">Alguien solicita conectarse a tu equipo</h2><p>Revisa la solicitud y elige qué podrá hacer el técnico.</p></div>
          </header>
          <div className="host-request-identity">
            <span className="host-request-user"><Icon name="monitor"/><strong>{request.name}</strong><small>Nombre indicado por el técnico</small></span>
            <span className="host-request-id">Solicitud {request.requestId.slice(0,8).toUpperCase()}</span>
            <span className="host-identity-unverified"><Icon name="warning"/>No verificada</span>
          </div>
          <h3>Nivel de permiso</h3>
          <div className="host-approval-levels" role="group" aria-label="Nivel de permiso">
            {[
              ['view','eye','Solo vista','Puede ver tu pantalla, sin control.'],
              ['partial','keyboard','Control parcial','Usa mouse y teclado; cambiar de pantalla requiere tu aprobación.'],
              ['full','shield','Control total','Incluye archivos y portapapeles; puede cambiar de pantalla sin otra confirmación.']
            ].map(([key,icon,label,description])=><button type="button" aria-pressed={selectedLevel===key} className={`host-approval-level ${selectedLevel===key?'selected':''}`} key={key} onClick={()=>setLevel(key)}>
              <span className="host-approval-level-title"><Icon name={icon}/><strong>{label}</strong>{selectedLevel===key&&<Icon name="check" className="host-level-check"/>}</span>
              <small>{description}</small>
            </button>)}
          </div>
          <h3>Permisos individuales</h3>
          <div className="host-approval-permissions">
            {[
              ['control','keyboard','Control de mouse y teclado','Permite mover el cursor y escribir en tu equipo.'],
              ['clipboard','clipboard','Portapapeles compartido','Permite copiar y pegar texto entre equipos.'],
              ['files','file','Transferencia de archivos','Habilita el envío de archivos (con tu confirmación).'],
              ['chat','chat','Chat de soporte','Permite intercambiar mensajes durante la sesión.']
            ].map(([key,icon,label,description])=><label className="host-permission-toggle" key={key}>
              <span className="host-permission-icon"><Icon name={icon}/></span>
              <span className="host-permission-copy"><strong>{label}</strong><small>{description}</small></span>
              <input type="checkbox" checked={permissions[key]} onChange={e=>setPermission(key,e.target.checked)}/>
              <span className="host-permission-switch" aria-hidden="true"/>
            </label>)}
          </div>
          <p className="host-approval-note">En control total, el anfitrión siempre verá qué pantalla está compartida y podrá revocar el control. Chat aparece activado por defecto; puedes cambiar los permisos o desconectar en cualquier momento.</p>
          <footer className="host-approval-actions"><button type="button" className="host-reject" onClick={rejectRequest}><Icon name="disconnect"/>Rechazar</button><button type="button" className="host-accept" onClick={approveRequest}><Icon name="check"/>Elegir pantalla y aceptar</button></footer>
        </section>
      </div>}
    </main>
  </div>;
}
