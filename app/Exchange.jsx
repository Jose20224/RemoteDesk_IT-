import React, {useEffect, useRef, useState} from 'react';
import {z} from 'zod';
import {createPortal} from 'react-dom';
import Icon from './Icon.jsx';

const features = ['clipboard','files','chat'];
const disabled = () => ({chat:false, clipboard:false, files:false});
const limit = 20 * 1024 * 1024;
const chunk = 8192;
const envelope = z.discriminatedUnion('type', [
  z.object({type:z.literal('permissions'), chat:z.boolean(), clipboard:z.boolean(), files:z.boolean()}).strict(),
  ...['chat','clipboard'].map(type => z.object({type:z.literal(type), text:z.string().max(4000)}).strict()),
  z.object({type:z.literal('offer'), name:z.string().min(1).max(200), size:z.number().int().min(1).max(limit), hash:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),
  ...['next','cancel','done'].map(type => z.object({type:z.literal(type)}).strict())
]);
async function digest(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), b=>b.toString(16).padStart(2,'0')).join('');
}
export default function Exchange({channel, host, view, initialPermissions, peerName, showHostTools = false, onHostEvent}) {
  const permissions=useRef(disabled()), transfer=useRef(null);
  const [allowed,update]=useState(disabled), [lines,log]=useState([]), [draft,edit]=useState(''), [clip,preview]=useState('');
  const [status,report]=useState(''), [offer,showOffer]=useState(null), [ready,save]=useState(null);
  const send=m=>channel.send(JSON.stringify(m));
  function reset(){transfer.current=null;showOffer(null);save(null)}
  function cancel(){reset();if(channel.readyState==='open')send({type:'cancel'});report('Transferencia cancelada')}
  function apply(p){permissions.current=p;update(p);if(!p.files)reset();if(!p.clipboard)preview('');if(!p.chat)log([])}
  useEffect(()=>{
    channel.binaryType='arraybuffer';
    if(host && initialPermissions){
      const p={chat:!!initialPermissions.chat,clipboard:!!initialPermissions.clipboard,files:!!initialPermissions.files};
      apply(p);
      if(channel.readyState==='open')send({type:'permissions',...p});
    }
    let count=0, since=performance.now();
    async function receive({data}){
      if(performance.now()-since>1000){count=0;since=performance.now()}
      if(++count>1500){channel.close();return}
      const p=permissions.current, t=transfer.current;
      if(data instanceof ArrayBuffer){
        if(!p.files||!t?.bytes||!t.accepted||data.byteLength!==Math.min(chunk,t.size-t.offset)||!data.byteLength)return;
        t.bytes.set(new Uint8Array(data),t.offset);t.offset+=data.byteLength;
        report('Recibido '+Math.round(100*t.offset/t.size)+' %');
        if(t.offset<t.size){send({type:'next'});return}
        const hash=await digest(t.bytes);
        if(transfer.current!==t)return;
        if(hash!==t.hash){cancel();report('Archivo descartado: SHA-256 incorrecto');return}
        save({name:t.name,blob:new Blob([t.bytes])});if(host)onHostEvent?.(`Archivo recibido (${t.size} bytes)`);send({type:'done'});transfer.current=null;return;
      }
      if(typeof data!=='string'||data.length>32000)return;
      const m=envelope.parse(JSON.parse(data));
      if(m.type==='permissions'){if(!host)apply({chat:m.chat,clipboard:m.clipboard,files:m.files});return}
      if(m.type==='chat'&&p.chat){if(host)onHostEvent?.('Mensaje recibido por chat');log(old=>[...old.slice(-99),'Otra persona: '+m.text]);return}
      if(m.type==='clipboard'&&p.clipboard){
        if(!m.text.length){if(host)report('El texto recibido está vacío; no se modificó el portapapeles');return}
        preview(m.text);
        if(host){
          onHostEvent?.('Texto recibido por portapapeles');
          try{await navigator.clipboard.writeText(m.text);report('Texto copiado al portapapeles. Usa Ctrl+V con el control remoto habilitado')}
          catch{report('El texto llegó, pero no se pudo copiar automáticamente. Abre las herramientas de sesión y pulsa “Copiar texto recibido”.')}
        }
        return;
      }
      if(!p.files)return;
      if(m.type==='cancel'){reset();report('Transferencia cancelada');return}
      if(m.type==='offer'){
        if(t){cancel();return}
        const name=m.name.replace(/[^a-zA-Z0-9._ -]/g,'_').replace(/^[. ]+|[. ]+$/g,'').slice(0,120)||'archivo';
        transfer.current={...m,name,offset:0};save(null);showOffer(name);return;
      }
      if(m.type==='next'&&t?.file&&!t.busy&&t.offset<t.size){
        t.busy=true;const bytes=await t.file.slice(t.offset,t.offset+chunk).arrayBuffer();
        if(transfer.current!==t)return;
        channel.send(bytes);t.offset+=bytes.byteLength;t.busy=false;report('Enviado '+Math.round(100*t.offset/t.size)+' %');
      }
      if(m.type==='done'&&t?.file&&t.offset===t.size){if(host)onHostEvent?.(`Archivo enviado (${t.size} bytes)`);reset();report('El receptor verificó el archivo')}
    }
    channel.onmessage=e=>receive(e).catch(()=>{if(channel.readyState==='open')cancel()});
    channel.onclose=()=>{apply(disabled());report('Canal cerrado')};
    return ()=>{channel.onmessage=null;channel.onclose=null;transfer.current=null};
  },[channel,host]);
  async function choose(file){
    if(!file||transfer.current||!permissions.current.files)return;
    if(!file.size||file.size>limit){report('Elige un archivo de hasta 20 MiB con contenido');return}
    const t={file,size:file.size,offset:0};transfer.current=t;save(null);
    try{const hash=await digest(await file.arrayBuffer());if(transfer.current===t){send({type:'offer',name:file.name.slice(0,200),size:file.size,hash});report('Esperando aceptación')}}catch{cancel()}
  }
  const saveReceived=()=>{const url=URL.createObjectURL(ready.blob);const a=document.createElement('a');a.href=url;a.download='recibido-'+ready.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);save(null)};
  const incomingDialog=host&&offer?createPortal(<div className="incoming-file" role="dialog" aria-modal="true" aria-labelledby="incoming-title"><header><span className="incoming-icon"><Icon name="download" size={19}/></span><div><h2 id="incoming-title">Confirmar archivo entrante</h2><p>{peerName||'El técnico'} desea enviarte un archivo.</p></div></header><div className="incoming-body"><div className="incoming-details"><strong><Icon name="file" size={15}/>{offer}</strong><span>{(transfer.current?.size/1024/1024).toFixed(1)} MB</span></div><p className="incoming-warning"><Icon name="warning" size={15}/>Acepta únicamente archivos que el técnico te haya confirmado. Los archivos ejecutables pueden modificar tu sistema.</p></div><footer><button className="incoming-reject" onClick={cancel}><Icon name="disconnect" size={14}/> Rechazar</button><button className="incoming-accept" onClick={()=>{const t=transfer.current;if(!t||!permissions.current.files)return;t.bytes=new Uint8Array(t.size);t.accepted=true;showOffer(null);send({type:'next'})}}><Icon name="check" size={14}/> Aceptar archivo</button></footer></div>,document.body):null;
  const showActions=!host||showHostTools;
  return <section className={host?'host-exchange':'exchange-content'}>
    {!host&&<h2>Intercambio de sesión</h2>}
    {host&&features.map((key,i)=><label className="live-permission" key={key}><span><Icon name={['clipboard','file','chat'][i]}/>{['Portapapeles','Archivos','Chat'][i]}</span><input type="checkbox" checked={allowed[key]} onChange={e=>{const p={...allowed,[key]:e.target.checked};apply(p);onHostEvent?.(`${['Portapapeles','Transferencia de archivos','Chat de soporte'][i]} ${p[key]?'habilitado':'deshabilitado'}`);send({type:'permissions',...p})}}/></label>)}
    {showActions&&allowed.chat&&<div className="exchange-chat" hidden={!!view&&view!=='chat'}><div className="exchange-chat-history" role="log" aria-live="polite">{lines.map((line,i)=><p key={i}>{line}</p>)}</div><form className="exchange-chat-compose" onSubmit={e=>{e.preventDefault();if(draft.trim()){send({type:'chat',text:draft});if(host)onHostEvent?.('Mensaje enviado por chat');log(old=>[...old.slice(-99),'Tú: '+draft]);edit('')}}}><input aria-label="Mensaje" placeholder="Escribe un mensaje…" maxLength={4000} value={draft} onChange={e=>edit(e.target.value)}/><button type="submit" aria-label="Enviar mensaje" title="Enviar mensaje"><Icon name="send"/></button></form></div>}
    {showActions&&allowed.clipboard&&<div className="exchange-clipboard" hidden={!!view&&view!=='clipboard'}><button type="button" onClick={async()=>{try{const text=await navigator.clipboard.readText();if(!text.length){report('El portapapeles no contiene texto');return}if(text.length>4000){report('Máximo 4000 caracteres');return}if(permissions.current.clipboard){send({type:'clipboard',text});if(host)onHostEvent?.('Texto compartido por portapapeles')}}catch{report('No se pudo leer el portapapeles')}}}><Icon name="clipboard"/>Compartir texto copiado</button>{clip&&<div className="exchange-clipboard-preview"><pre>{clip}</pre><button type="button" onClick={()=>navigator.clipboard.writeText(clip).catch(()=>report('No se pudo copiar'))}><Icon name="check"/>Copiar texto recibido</button></div>}</div>}
    {showActions&&allowed.files&&<div className="exchange-files" hidden={!!view&&view!=='files'}><label className="exchange-file-picker"><span><Icon name="upload"/> Enviar archivo</span><input type="file" onChange={e=>{choose(e.target.files[0]);e.target.value=''}}/></label>{offer&&!host&&<div className="incoming-inline"><p>{offer} · {transfer.current?.size} bytes. Acepta solo archivos esperados.</p><button onClick={cancel}>Rechazar</button><button onClick={()=>{const t=transfer.current;if(!t||!permissions.current.files)return;t.bytes=new Uint8Array(t.size);t.accepted=true;showOffer(null);send({type:'next'})}}>Aceptar archivo</button></div>}{transfer.current?.file&&<button className="exchange-cancel" onClick={cancel}><Icon name="disconnect"/>Cancelar transferencia</button>}{ready&&!host&&<button className="exchange-save" onClick={saveReceived}><Icon name="download"/>Guardar {ready.name}</button>}</div>}
    {host&&transfer.current?.file&&<button className="exchange-cancel host-transfer-cancel" onClick={cancel}><Icon name="disconnect"/>Cancelar transferencia</button>}
    {host&&ready&&<button className="exchange-save host-transfer-save" onClick={saveReceived}><Icon name="download"/>Guardar {ready.name}</button>}
    {incomingDialog}
    {view&&!allowed[view]&&<p className="exchange-disabled">El asociado aún no ha habilitado esta función.</p>}
    <p className="exchange-status" role="status">{status}</p>
  </section>;
}
