import React, {useState} from 'react';
import Icon from './Icon.jsx';
import './technician.css';

function formatConnectionId(value) {
  const digits=String(value||'').replace(/\D/g,'');
  return digits.length===9?digits.replace(/(\d{3})(?=\d)/g,'$1 '):String(value||'');
}

function formatSessionDuration(entry) {
  const start=Date.parse(entry.started);
  const end=Date.parse(entry.ended);
  if(!Number.isFinite(start)||!Number.isFinite(end))return '';
  const seconds=Math.max(0,Math.floor((end-start)/1000));
  return `${Math.floor(seconds/60)}m ${seconds%60}s`;
}

function formatSessionStart(value) {
  const timestamp=Date.parse(value);
  return Number.isFinite(timestamp)?new Date(timestamp).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'}):'Fecha no disponible';
}

export default function TechnicianHome({appVersion,url,setUrl,status,onServer,id,setId,password,setPassword,name,setName,onConnect,history,quality,onQuality}) {
  const [showPassword,setShowPassword]=useState(false);
  const [theme,setTheme]=useState(()=>localStorage.technicianTheme||'dark');
  const [saved,setSaved]=useState('');
  const effectiveTheme=theme==='system'?(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):theme;
  const [page,setPage]=useState('help'), [search,setSearch]=useState(''), [filter,setFilter]=useState('all');
  const query=search.trim().toLocaleLowerCase();
  const searchDigits=search.replace(/\D/g,'');
  const filtered=history.filter(entry=>{
    const events=Array.isArray(entry.events)?entry.events:[];
    const hadControl=events.includes('Control habilitado');
    const searchable=[entry.id,formatConnectionId(entry.id),entry.started,formatSessionStart(entry.started),events.join(' ')].join(' ').toLocaleLowerCase();
    const match=!query||searchable.includes(query)||(searchDigits.length>0&&String(entry.id||'').replace(/\D/g,'').includes(searchDigits));
    return match && (filter==='all'||(filter==='control'&&hadControl)||(filter==='view'&&!hadControl));
  });
  const recent=history.slice(0,3);
  const connected=status==='Servidor conectado';
  function saveSettings(){
    try{
      const address=new URL(url);
      if(!['ws:','wss:'].includes(address.protocol)||address.username||address.password)throw Error();
      localStorage.technicianServer=url;
      localStorage.technicianQuality=quality;
      localStorage.technicianTheme=theme;
      setSaved('Cambios guardados');
    }catch{
      setSaved('Introduce una URL ws:// o wss:// válida');
    }
  }
  return <div className={"tech-shell theme-"+effectiveTheme}>
    <aside className="tech-sidebar">
      <div><div className="tech-brand"><span className="tech-brand-icon"><Icon name="monitor" size={20}/></span><div><strong>RemoteDesk IT</strong><small>Soporte remoto seguro</small></div></div>
        <nav aria-label="Navegación principal"><button className={'tech-nav '+(page==='help'?'selected':'')} onClick={()=>setPage('help')}><Icon name="monitor"/>Dar ayuda</button><button className={'tech-nav '+(page==='history'?'selected':'')} onClick={()=>setPage('history')}><Icon name="history"/>Historial</button><button className={'tech-nav '+(page==='settings'?'selected':'')} onClick={()=>setPage('settings')}><Icon name="settings"/>Ajustes</button></nav>
      </div><div className="tech-sidebar-footer"><span className="tech-sidebar-status"><i className={connected?'online':''}/>{connected?'Conectado':'Sin conexión'}</span><small>Cliente de soporte remoto</small>{appVersion&&<small className="tech-app-version">Versión v{appVersion}</small>}</div>
    </aside>
    <main className="tech-main">
       {page==='settings'?<><header className="tech-header settings-header"><div><h1>Ajustes de soporte</h1><p>Configura el servidor, la conectividad y la apariencia de la sesión.</p></div><button className="settings-save" onClick={saveSettings}><Icon name="check"/>Guardar cambios</button></header>
<section className="settings-card settings-server-card"><div className="settings-heading"><div className="settings-heading-title"><span className="settings-icon"><Icon name="server"/></span><div><h2>Servidor de señalización</h2><p>Conecta el técnico con el equipo del asociado.</p></div></div><span className={connected?'tech-badge online':'tech-badge'}><i/> {connected?'Conectado':'Sin conexión'}</span></div><label htmlFor="technician-server-url">URL del servidor WebSocket</label><div className="settings-url"><input id="technician-server-url" aria-label="URL del servidor WebSocket" value={url} onChange={e=>{setUrl(e.target.value);setSaved('')}}/><button type="button" onClick={onServer}><Icon name="server"/>Probar conexión</button></div><p className="settings-feedback" role="status">{saved||status}</p><p className="settings-notice"><Icon name="warning" size={14}/>Fuera de la red local, usa <code>wss://</code> para proteger la conexión.</p></section>
<section className="settings-card settings-network-card"><div className="settings-heading"><div className="settings-heading-title"><span className="settings-icon"><Icon name="server"/></span><div><h2>Conectividad STUN / TURN</h2><p>Los servidores de conexión se administran desde el servidor de señalización.</p></div></div><span className="settings-managed">Administrado por servidor</span></div><div className="settings-network-grid"><div className="settings-network-item"><div><strong>STUN</strong><small>Se entrega automáticamente al iniciar una sesión.</small></div><span className="settings-network-state">Automático</span></div><div className="settings-network-item"><div><strong>TURN</strong><small>Opcional; disponible si está configurado en el servidor.</small></div><span className="settings-network-state">Opcional</span></div></div><p className="settings-network-note"><Icon name="warning" size={14}/>Las credenciales TURN no se guardan en este equipo.</p></section>
<div className="settings-grid"><section className="settings-card"><div className="settings-heading-title"><span className="settings-icon"><Icon name="tools"/></span><div><h2>Calidad de imagen</h2><p>Predeterminada para las próximas conexiones.</p></div></div><label htmlFor="technician-quality">Calidad remota</label><select id="technician-quality" value={quality} onChange={e=>{onQuality(e.target.value);setSaved('')}}><option value="low">Baja · 10 FPS</option><option value="normal">Normal · 20 FPS</option><option value="high">Alta · 30 FPS</option></select></section><section className="settings-card"><div className="settings-heading-title"><span className="settings-icon"><Icon name="sun"/></span><div><h2>Apariencia</h2><p>Elige el tema de la consola de soporte.</p></div></div><div className="settings-themes">{[['light','sun','Claro'],['dark','moon','Oscuro'],['system','monitor','Sistema']].map(([value,icon,label])=><button key={value} type="button" className={theme===value?'selected':''} aria-pressed={theme===value} onClick={()=>{setTheme(value);setSaved('')}}><Icon name={icon} size={14}/>{label}</button>)}</div></section></div></>:<>{page==='history'?<><header className="tech-header history-header"><div><h1>Historial de soporte</h1><p>Registro local de equipos asistidos, duración y acciones realizadas.</p></div><span className={connected?'tech-badge online':'tech-badge'} role="status"><i/> {connected?'Conectado al servidor':'Servidor sin conectar'}</span></header>
      <div className="history-filters">
        <label className="history-search"><Icon name="search" size={15}/><input type="search" aria-label="Buscar por equipo, evento o ID" placeholder="Buscar por equipo, evento o ID..." value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <select aria-label="Filtrar por control" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todos los permisos</option><option value="view">Solo vista</option><option value="control">Control habilitado</option></select>
      </div>
      <div className="history-table-wrap"><table className="history-table"><thead><tr><th>Equipo asistido / Fecha</th><th>Duración</th><th>Nivel de control</th><th>Acciones realizadas</th></tr></thead><tbody>{filtered.map((entry,index)=>{
        const events=Array.isArray(entry.events)?entry.events:[];
        const permission=events.includes('Control habilitado')?'Control habilitado':events.includes('Sesión aprobada')?'Solo vista':'No registrado';
        const permissionTone=permission==='Control habilitado'?'control':permission==='Solo vista'?'view':'unknown';
        const duration=formatSessionDuration(entry);
        const entryId=formatConnectionId(entry.id);
        return <tr key={`${entry.id}-${entry.started}-${index}`}><td><strong>Equipo {entryId}</strong><small>{formatSessionStart(entry.started)} · ID {entryId}</small></td><td>{duration||'—'}</td><td><span className={`history-permission ${permissionTone}`}>{permission}</span></td><td className="history-actions">{events.length?events.join(', '):'Sin acciones registradas'}</td></tr>;
      })}{filtered.length===0&&<tr><td colSpan="4"><div className="history-empty" role="status">{history.length?'No hay sesiones que coincidan con la búsqueda.':'Todavía no hay sesiones registradas en este equipo.'}</div></td></tr>}</tbody></table></div></>:<><header className="tech-header"><div><h1>Dar ayuda</h1><p>Conéctate con el ID temporal del asociado. La conexión por QR estará disponible en una versión posterior.</p></div><span className={connected?'tech-badge online':'tech-badge'} role="status"><i/> {connected?'Conectado al servidor':'Servidor sin conectar'}</span></header>
      <div className="tech-grid">
        <section className="tech-card"><div><div className="tech-title"><span className="tech-icon"><Icon name="monitor" size={19}/></span><div><h2>Conectar con ID</h2><p>Ingresa el ID y la contraseña temporal del asociado.</p></div></div>
          <label>ID del equipo <span>(9 dígitos)</span><input aria-label="ID del equipo (9 dígitos)" inputMode="numeric" maxLength={9} placeholder="482 915 307" value={id} onChange={e=>setId(e.target.value.replace(/\D/g,'').slice(0,9))}/></label>
          <label>Contraseña de un solo uso<div className="tech-password"><input aria-label="Contraseña de un solo uso" type={showPassword?'text':'password'} placeholder="Contraseña temporal" value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword?'Ocultar contraseña':'Mostrar contraseña'} title={showPassword?'Ocultar contraseña':'Mostrar contraseña'}><Icon name="eye"/></button></div></label>
          <label>Tu nombre<input aria-label="Tu nombre" value={name} onChange={e=>setName(e.target.value)} maxLength={64}/></label>
        </div><footer><span>El asociado debe aprobar la conexión</span><button className="tech-primary" onClick={onConnect}><Icon name="send"/>Conectar</button></footer></section>
        <section className="tech-card tech-qr-card"><div><div className="tech-title"><span className="tech-icon"><Icon name="qr" size={19}/></span><div><h2>Conectar con imagen QR</h2><p>La lectura de imágenes QR estará disponible en una versión posterior.</p></div></div><div className="tech-drop"><span className="tech-drop-icon"><Icon name="upload" size={21}/></span><strong>Función no disponible</strong><p>Por ahora, conecta con el ID y la contraseña temporal.</p><button type="button" disabled><Icon name="qr"/>Buscar imagen QR</button></div></div><footer><span>Disponible en una versión posterior</span><button type="button" disabled>Conectar</button></footer></section>
      </div>
      <section className="tech-recent" id="recent">
        <div className="tech-section-heading"><div><h2>Conexiones recientes</h2><p>Equipos asistidos desde este dispositivo</p></div><span>Últimas {recent.length} sesiones</span></div>
        {recent.length===0?<p className="tech-empty">Tus equipos asistidos aparecerán aquí después de una sesión.</p>:<div className="tech-recent-list">{recent.map((entry,index)=>{
          const duration=formatSessionDuration(entry);
          return <div className="tech-row" key={`${entry.id}-${entry.started}-${index}`}>
            <span className="tech-icon"><Icon name="monitor"/></span>
            <div><strong>Equipo {formatConnectionId(entry.id)}</strong><small>Última sesión: {new Date(entry.started).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'})}{duration?` · ${duration}`:''}</small></div>
            <button type="button" onClick={()=>setId(String(entry.id||'').replace(/\D/g,'').slice(0,9))}><Icon name="monitor"/>Usar ID</button>
          </div>;
        })}</div>}
      </section>
    </>}</>}</main></div>;
}
