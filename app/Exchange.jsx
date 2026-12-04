import React, {useEffect, useRef, useState} from 'react';
import {z} from 'zod';
import {createPortal} from 'react-dom';

const features = ['clipboard','files','chat'];
const disabled = () => ({chat:false, clipboard:false, files:false});
const limit = 8 * 1024 * 1024;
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
export default function Exchange({channel, host, view, initialPermissions, peerName}) {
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
        save({name:t.name,blob:new Blob([t.bytes])});send({type:'done'});transfer.current=null;return;
      }
      if(typeof data!=='string'||data.length>32000)return;
      const m=envelope.parse(JSON.parse(data));
      if(m.type==='permissions'){if(!host)apply({chat:m.chat,clipboard:m.clipboard,files:m.files});return}
      if(m.type==='chat'&&p.chat){log(old=>[...old.slice(-99),'Otra persona: '+m.text]);return}
      if(m.type==='clipboard'&&p.clipboard){preview(m.text);return}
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
      if(m.type==='done'&&t?.file&&t.offset===t.size){reset();report('El receptor verificó el archivo')}
    }
    channel.onmessage=e=>receive(e).catch(()=>{if(channel.readyState==='open')cancel()});
    channel.onclose=()=>{apply(disabled());report('Canal cerrado')};
    return ()=>{channel.onmessage=null;channel.onclose=null;transfer.current=null};
  },[channel,host]);
  async function choose(file){
    if(!file||transfer.current||!permissions.current.files)return;
    if(!file.size||file.size>limit){report('Elige un archivo de hasta 8 MiB con contenido');return}
    const t={file,size:file.size,offset:0};transfer.current=t;save(null);
    try{const hash=await digest(await file.arrayBuffer());if(transfer.current===t){send({type:'offer',name:file.name.slice(0,200),size:file.size,hash});report('Esperando aceptación')}}catch{cancel()}
  }
  return <section className={host?'host-exchange':''}>{!host&&<h2>Intercambio de sesión</h2>}{host&&features.map((key,i)=><label className="live-permission" key={key}><span><span aria-hidden="true">{['▣','▧','▤'][i]}</span> &nbsp; {['Portapapeles','Archivos','Chat'][i]}</span><input type="checkbox" checked={allowed[key]} onChange={e=>{const p={...allowed,[key]:e.target.checked};apply(p);send({type:'permissions',...p})}}/></label>)}
  {allowed.chat&&<div hidden={!!view&&view!=='chat'}><p>{lines.map((line,i)=><React.Fragment key={i}>{line}<br/></React.Fragment>)}</p><input aria-label="Mensaje" maxLength={4000} value={draft} onChange={e=>edit(e.target.value)}/><button onClick={()=>{if(draft.trim()){send({type:'chat',text:draft});log(old=>[...old.slice(-99),'Tú: '+draft]);edit('')}}}>Enviar mensaje</button></div>}
  {allowed.clipboard&&<div hidden={!!view&&view!=='clipboard'}><button onClick={async()=>{try{const text=await navigator.clipboard.readText();if(text.length>4000){report('Máximo 4000 caracteres');return}if(permissions.current.clipboard)send({type:'clipboard',text})}catch{report('No se pudo leer el portapapeles')}}}>Compartir texto copiado</button>{clip&&<><pre>{clip}</pre><button onClick={()=>navigator.clipboard.writeText(clip).catch(()=>report('No se pudo copiar'))}>Copiar texto recibido</button></>}</div>}
  {allowed.files&&<div hidden={!!view&&view!=='files'}><label>Enviar archivo<input type="file" onChange={e=>{choose(e.target.files[0]);e.target.value=''}}/></label>{offer&&(host?createPortal(<div className="incoming-file" role="dialog" aria-modal="true" aria-labelledby="incoming-title"><header><span className="incoming-icon">⇩</span><div><h2 id="incoming-title">Confirmar archivo entrante</h2><p>{peerName||'El técnico'} desea enviarte un archivo.</p></div></header><div className="incoming-body"><div className="incoming-details"><strong>▣ &nbsp; {offer}</strong><span>{(transfer.current?.size/1024/1024).toFixed(2)} MB</span></div><p className="incoming-warning">⚠ Acepta únicamente archivos que el técnico te haya confirmado. Los archivos ejecutables pueden modificar tu sistema.</p></div><footer><button className="incoming-reject" onClick={cancel}>Rechazar</button><button className="incoming-accept" onClick={()=>{const t=transfer.current;if(!t||!permissions.current.files)return;t.bytes=new Uint8Array(t.size);t.accepted=true;showOffer(null);send({type:'next'})}}>Aceptar archivo</button></footer></div>,document.body):<p>{offer} · {transfer.current?.size} bytes. Acepta solo archivos esperados. <button onClick={cancel}>Rechazar</button><button onClick={()=>{const t=transfer.current;if(!t||!permissions.current.files)return;t.bytes=new Uint8Array(t.size);t.accepted=true;showOffer(null);send({type:'next'})}}>Aceptar archivo</button></p>)}{transfer.current&&<button onClick={cancel}>Cancelar transferencia</button>}{ready&&<button onClick={()=>{const url=URL.createObjectURL(ready.blob);const a=document.createElement('a');a.href=url;a.download='recibido-'+ready.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);save(null)}}>Guardar {ready.name}</button>}</div>}
  {view&&!allowed[view]&&<p>El anfitrión aún no ha habilitado esta función.</p>}
  <p role="status">{status}</p></section>
}
