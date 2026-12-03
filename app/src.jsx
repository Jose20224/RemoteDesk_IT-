import {sessionCode} from './verification.js';

import {connectControl,pointer} from './control-view.js';

import Exchange from './Exchange.jsx';

import React,{useEffect,useRef,useState} from 'react';import{createRoot}from'react-dom/client';import './style.css';

function App(){const [code,setCode]=useState(""),[verified,verify]=useState(false);const videoSender=useRef(null);const ctrl=useRef(null),lastMove=useRef(0);const [controlled,setControlled]=useState(false);const [channel,setChannel]=useState(null);const [url,U]=useState(localStorage.server||'ws://127.0.0.1:8080'),[mode,M]=useState('host'),[status,S]=useState('Desconectado'),[credentials,C]=useState(null),[id,I]=useState(''),[pass,P]=useState(''),[name,N]=useState('Técnico'),[request,R]=useState(null),[active,A]=useState(false);const ws=useRef(null),pc=useRef(null),stream=useRef(null),video=useRef(null),pending=useRef([]);

function stop(notify=true){videoSender.current=null;setCode("");verify(false);ctrl.current?.close();ctrl.current=null;setChannel(null);if(notify&&ws.current?.readyState===1)ws.current.send(JSON.stringify({type:'disconnect'}));stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;pc.current?.close();pc.current=null;pending.current=[];A(false);R(null);if(video.current)video.current.srcObject=null;S('Sesión desconectada')}

useEffect(()=>{const f=()=>stop();const k=e=>{if(e.key==='Escape')stop()};window.addEventListener('remotedesk-stop',f);window.addEventListener('keydown',k);return()=>{window.removeEventListener('remotedesk-stop',f);window.removeEventListener('keydown',k);stop(false);ws.current?.close()}},[]);

function send(o){if(ws.current?.readyState!==1)throw Error('Servidor desconectado');ws.current.send(JSON.stringify(o))}

function setup(iceServers){const p=new RTCPeerConnection({iceServers});pc.current=p;p.onicecandidate=e=>{if(e.candidate)send({type:'signal',payload:{kind:'ice',candidate:JSON.stringify(e.candidate.toJSON())}})};p.ontrack=e=>{if(video.current)video.current.srcObject=e.streams[0]};p.onconnectionstatechange=()=>{if(['failed','closed','disconnected'].includes(p.connectionState)){stop();S('Conexión WebRTC interrumpida. Comprueba la red o revisa la configuración TURN del servidor.')}};return p}

async function incoming(m){try{if(m.type==='registered'){C(m);S('Listo para recibir solicitudes')}else if(m.type==='approval-request'){R(m);S('Solicitud pendiente de aprobación')}else if(m.type==='request-cancelled'){R(null);S('Solicitud cancelada')}else if(m.type==='connected'){A(true);S('Sesión aprobada: conectando vídeo');let p=setup(m.iceServers);

function attach(ch){if(ch.label!=='exchange-v1'){ch.close();return}ch.onopen=()=>{if(pc.current===p)setChannel(ch)};if(ch.readyState==='open')ch.onopen()}

const control=connectControl(p,m.role==='host',()=>pc.current===p,setControlled);ctrl.current=control;

if(m.role==='host')attach(p.createDataChannel('exchange-v1'));else p.ondatachannel=e=>e.channel.label==='control-v1'?control.attach(e.channel):attach(e.channel);if(m.role==='host'){if(!stream.current){stop();return}videoSender.current=p.addTransceiver("video",{direction:"sendonly",streams:[stream.current]}).sender;await p.setLocalDescription(await p.createOffer());send({type:'signal',payload:{kind:'offer',sdp:p.localDescription.sdp}})}}else if(m.type==='signal'){const p=pc.current;if(p?.remoteDescription&&m.payload.kind!=='ice')throw Error('Renegociación inesperada');if(!p)throw Error('Señal inesperada');if(m.payload.kind==='ice'){const c=JSON.parse(m.payload.candidate);if(p.remoteDescription)await p.addIceCandidate(c);else pending.current.push(c)}else{await p.setRemoteDescription({type:m.payload.kind,sdp:m.payload.sdp});for(const c of pending.current)await p.addIceCandidate(c);pending.current=[];if(m.payload.kind==='offer'){await p.setLocalDescription(await p.createAnswer());send({type:'signal',payload:{kind:'answer',sdp:p.localDescription.sdp}})}

const local=p.localDescription, remote=p.remoteDescription;

const sas=await sessionCode(local.type==='offer'?local.sdp:remote.sdp,local.type==='answer'?local.sdp:remote.sdp);

if(pc.current===p)setCode(sas)}}else if(m.type==='disconnected'||m.type==='rejected'||m.type==='expired'){stop(false);S('Conexión finalizada o caducada')}else if(m.type==='error'){stop(false);S('Error: '+m.code)}}catch(e){stop();S('Error de conexión: '+e.message)}}

function connect(){try{const u=new URL(url);const local=(/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(u.hostname)||u.hostname==='localhost')&&(u.hostname==='localhost'||u.hostname==='127.0.0.1'||/^10\./.test(u.hostname)||/^192\.168\./.test(u.hostname)||/^172\.(1[6-9]|2[0-9]|3[01])\./.test(u.hostname));if(!['ws:','wss:'].includes(u.protocol)||u.protocol==='ws:'&&!local)throw Error('Fuera de la red local se requiere wss://');localStorage.server=url;ws.current?.close();const w=new WebSocket(url);ws.current=w;w.onopen=()=>{S('Servidor conectado');if(mode==='host')w.send(JSON.stringify({type:'register'}))};w.onmessage=e=>{try{incoming(JSON.parse(e.data))}catch{stop();S('Mensaje inválido')}};w.onclose=()=>{stop(false);S('Servidor desconectado')};w.onerror=()=>S('No se pudo conectar al servidor')}catch(e){S(e.message)}}

async function approve(){try{stream.current=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});stream.current.getTracks().forEach(t=>t.onended=()=>stop());send({type:'approve',requestId:request.requestId,accept:true});R(null)}catch(e){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(request)send({type:'approve',requestId:request.requestId,accept:false});R(null);S('Captura cancelada o no disponible')}}

return <main><h1>RemoteDesk IT</h1><p>Soporte remoto con consentimiento </p><p className="warning">Prototipo para pruebas en una red de confianza. La identidad no está verificada y aún no existe código SAS.</p><button onClick={()=>{stop();ws.current?.close();C(null);M('host')}}>Recibir ayuda</button><button onClick={()=>{stop();ws.current?.close();C(null);M('tech')}}>Dar ayuda</button><section><label>Servidor de señalización<input value={url} onChange={e=>U(e.target.value)}/></label><button onClick={connect}>Conectar servidor</button><p className="status">{status}</p></section>{mode==='host'?<section><h2>Recibir ayuda</h2>{credentials&&<p>ID: <strong>{credentials.id}</strong><br/>Contraseña temporal: <strong>{credentials.password}</strong></p>}{request&&<div><p>Solicitud de {request.name} (identidad no verificada). ¿Permitir ver la pantalla?</p><button onClick={approve}>Elegir pantalla y aceptar</button><button onClick={()=>{send({type:'approve',requestId:request.requestId,accept:false});R(null)}}>Rechazar</button></div>}</section>:<section><h2>Dar ayuda</h2><input placeholder="ID de 9 dígitos" value={id} onChange={e=>I(e.target.value)}/><input placeholder="Contraseña" value={pass} onChange={e=>P(e.target.value)}/><input aria-label="Tu nombre" value={name} onChange={e=>N(e.target.value)}/><button onClick={()=>{try{send({type:'connect',id,password:pass,name});S('Solicitud enviada')}catch(e){S(e.message)}}}>Solicitar conexión</button><video tabIndex={0} aria-label="Pantalla del anfitrión" onContextMenu={e=>e.preventDefault()}

onPointerMove={e=>{if(performance.now()-lastMove.current<24)return;lastMove.current=performance.now();const pos=pointer(e.currentTarget,e);if(pos)ctrl.current?.send(pos)}}

onPointerDown={e=>{const pos=pointer(e.currentTarget,e);if(!pos)return;e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);ctrl.current?.send(pos);ctrl.current?.send({type:'button',button:['left','middle','right'][e.button],down:true})}}

onPointerUp={e=>ctrl.current?.send({type:'button',button:['left','middle','right'][e.button],down:false})}

onKeyDown={e=>{if(controlled&&e.code!=='Escape'){e.preventDefault();if(!e.repeat)ctrl.current?.send({type:'key',code:e.code,down:true})}}}

onKeyUp={e=>ctrl.current?.send({type:'key',code:e.code,down:false})} ref={video} autoPlay playsInline /></section>}{active&&!verified&&<section><h2>Verificar sesión</h2><p>Comparen todos los grupos por voz usando un canal conocido. Si algún grupo difiere, desconecta.</p><strong>{code||'Negociando…'}</strong><button disabled={!code} onClick={async()=>{const peer=pc.current;try{if(mode==='host'){const track=stream.current?.getVideoTracks()[0];if(!track||!videoSender.current)throw Error();await videoSender.current.replaceTrack(track)}if(peer===pc.current)verify(true)}catch{stop()}}}>Confirmé que coinciden</button></section>}{active&&verified&&<section><p>{controlled?'Control de mouse y teclado habilitado':'Solo vista'}</p>{mode==='host'&&<button onClick={()=>controlled?ctrl.current?.revoke():ctrl.current?.grant().catch(()=>S('No se pudo activar el controlador'))}>{controlled?'Revocar control':'Permitir control'}</button>}</section>}{active&&verified&&channel&&<Exchange channel={channel} host={mode==='host'}/>} {active&&<section className="warning"><strong>SESIÓN ACTIVA {mode==='host'?'— pantalla compartida':''}</strong><br/><button onClick={()=>stop()}>Desconectar ahora (Esc)</button></section>}</main>}

createRoot(document.getElementById('root')).render(<App/>);

