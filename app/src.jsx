import HostSession from './HostSession.jsx';
import HostHome from './HostHome.jsx';
import TechnicianSession from './TechnicianSession.jsx';
import TechnicianHome from './TechnicianHome.jsx';

import {connectControl,pointer} from './control-view.ts';

import Exchange from './Exchange.jsx';
import {errorMessage,isLocalWebSocketUrl,isDisplayItem,loadSessionHistory,qualityPresets,saveSessionHistory} from './session-utils.js';

import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';import{createRoot}from'react-dom/client';import './style.css';import './session-ui.css';

const LegacyApp=lazy(()=>import('./LegacyApp.jsx'));

function App(){const latestConnect=useRef(null);const selectedPermissions=useRef(null);const approvedControlMode=useRef('partial');const [hostPeer,setHostPeer]=useState('Técnico');const roleParam=new URLSearchParams(window.location.search).get("role");const technicianOnly=roleParam==="technician",hostOnly=roleParam==="host";const sessionLog=useRef(null);const [history,setHistory]=useState(()=>loadSessionHistory(localStorage));const [quality,setQuality]=useState(()=>localStorage.technicianQuality||'normal');const qualityChannel=useRef(null);const videoSender=useRef(null);const ctrl=useRef(null),lastMove=useRef(0);const [controlled,setControlled]=useState(false);const [channel,setChannel]=useState(null);const [url,U]=useState((technicianOnly?(localStorage.technicianServer||'wss://remotedesk-it.onrender.com'):(hostOnly?(localStorage.hostServer||'wss://remotedesk-it.onrender.com'):(localStorage.server||'ws://127.0.0.1:8080')))),[mode,M]=useState(technicianOnly?'tech':'host'),[status,S]=useState('Desconectado'),[credentials,C]=useState(null),[id,I]=useState(''),[pass,P]=useState(''),[name,N]=useState('Técnico'),[request,R]=useState(null),[active,A]=useState(false);const ws=useRef(null),pc=useRef(null),stream=useRef(null),video=useRef(null),pending=useRef([]);
const [appVersion,setAppVersion]=useState('');
const [remoteDisplays,setRemoteDisplays]=useState([]),[screenSwitchNotice,setScreenSwitchNotice]=useState(''),[remoteControlMode,setRemoteControlMode]=useState('partial'),[sharedDisplayLabel,setSharedDisplayLabel]=useState('');
const screenRequestInProgress=useRef(false);

function stop(notify=true){selectedPermissions.current=null;screenRequestInProgress.current=false;setRemoteDisplays([]);setScreenSwitchNotice('');setRemoteControlMode('partial');setSharedDisplayLabel('');if(sessionLog.current){const entry={...sessionLog.current,ended:new Date().toISOString()};sessionLog.current=null;setHistory(prev=>{const next=[entry,...prev].slice(0,100);saveSessionHistory(localStorage,next);return next})}qualityChannel.current?.close();qualityChannel.current=null;videoSender.current=null;ctrl.current?.close();ctrl.current=null;setChannel(null);if(notify&&ws.current?.readyState===1)ws.current.send(JSON.stringify({type:'disconnect'}));stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;pc.current?.close();pc.current=null;pending.current=[];A(false);R(null);if(video.current)video.current.srcObject=null;S('Sesión desconectada')}

useEffect(()=>{const f=()=>stop();const k=e=>{if(e.key==='Escape')stop()};window.addEventListener('remotedesk-stop',f);window.addEventListener('keydown',k);return()=>{window.removeEventListener('remotedesk-stop',f);window.removeEventListener('keydown',k);stop(false);ws.current?.close()}},[]);
useEffect(()=>{window.deskControl.getVersion().then(setAppVersion).catch(error=>console.warn('No se pudo obtener la versión de la aplicación:',error))},[]);

useEffect(()=>{if(sessionLog.current)sessionLog.current.events.push(controlled?'Control habilitado':'Control deshabilitado')},[controlled]);

function send(o){if(ws.current?.readyState!==1)throw Error('Servidor desconectado');ws.current.send(JSON.stringify(o))}

function setup(iceServers){const p=new RTCPeerConnection({iceServers});pc.current=p;p.onicecandidate=e=>{if(e.candidate)send({type:'signal',payload:{kind:'ice',candidate:JSON.stringify(e.candidate.toJSON())}})};p.ontrack=e=>{if(video.current)video.current.srcObject=e.streams[0]};p.onconnectionstatechange=()=>{if(['failed','closed','disconnected'].includes(p.connectionState)){stop();S('Conexión WebRTC interrumpida. Comprueba la red o revisa la configuración TURN del servidor.')}};return p}

async function handleScreenRequest({requestId,displayId}){
 const control=ctrl.current,peer=pc.current,sender=videoSender.current,currentStream=stream.current;
 const currentTrack=currentStream?.getVideoTracks()[0];
 if(screenRequestInProgress.current||!control?.isGranted()||!peer||!sender||!currentTrack){control?.replyDisplaySwitch(requestId,false,displayId);return}
 const fullControl=control.isFullControl();
 screenRequestInProgress.current=true;
 let nextStream,replaced=false;
 try{
  const approved=await window.deskControl.prepareDisplaySwitch(displayId);
  if(!approved){setScreenSwitchNotice('El asociado rechazó el cambio de pantalla.');control.replyDisplaySwitch(requestId,false,displayId);return}
  nextStream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
  const nextTrack=nextStream.getVideoTracks()[0];
  if(!nextTrack||pc.current!==peer||ctrl.current!==control||!control.isGranted())throw Error('La sesión o el permiso de control cambió.');
  await sender.replaceTrack(nextTrack);replaced=true;
  const committed=await window.deskControl.completeDisplaySwitch(displayId);
  if(!committed)throw Error('No se pudo confirmar el cambio de pantalla.');
  currentTrack.onended=null;
  currentTrack.stop();
  stream.current=nextStream;
  nextTrack.onended=()=>{if(stream.current===nextStream)stop()};
  nextStream=null;
  control.replyDisplaySwitch(requestId,true,displayId);
  control.refreshDisplays();
  setScreenSwitchNotice(fullControl?'Pantalla cambiada por el técnico con control total.':'Pantalla cambiada con aprobación del asociado.');
 }catch(error){
  if(replaced&&pc.current===peer&&currentTrack.readyState==='live'){
   try{await sender.replaceTrack(currentTrack)}catch(error){console.warn('No se pudo restaurar la pantalla anterior:',error)}
  }
  nextStream?.getTracks().forEach(track=>{track.onended=null;track.stop()});
  try{await window.deskControl.cancelDisplaySwitch(displayId)}catch(error){console.warn('No se pudo cancelar el cambio de pantalla:',error)}
  control.replyDisplaySwitch(requestId,false,displayId);
  setScreenSwitchNotice('No se pudo cambiar la pantalla. El asociado conserva el control.');
  S('No se pudo cambiar la pantalla compartida: '+errorMessage(error));
 }finally{screenRequestInProgress.current=false}
}

async function incoming(m){try{if(m.type==='registered'){C(m);S('Listo para recibir solicitudes')}else if(m.type==='approval-request'){R(m);S('Solicitud pendiente de aprobación')}else if(m.type==='request-cancelled'){R(null);S('Solicitud cancelada')}else if(m.type==='connected'){C(null);A(true);S('Sesión aprobada: conectando vídeo');let p=setup(m.iceServers);
if(m.role==='technician')sessionLog.current={started:new Date().toISOString(),id,events:['Sesión aprobada']};
function attachQuality(ch){qualityChannel.current=ch;if(m.role==='host')ch.onmessage=async e=>{if(typeof e.data!=='string'||e.data.length>32)return;const preset=qualityPresets[e.data];if(!preset||!videoSender.current)return;try{const params=videoSender.current.getParameters();if(!params.encodings?.length)params.encodings=[{}];Object.assign(params.encodings[0],preset);await videoSender.current.setParameters(params)}catch(error){console.warn('No se pudo ajustar la calidad del vídeo:',error)}};if(m.role==='technician')ch.onopen=()=>ch.send(quality)}
if(m.role==='host')attachQuality(p.createDataChannel('quality-v1'));


function attach(ch){if(ch.label!=='exchange-v1'){ch.close();return}ch.onopen=()=>{if(pc.current===p)setChannel(ch)};if(ch.readyState==='open')ch.onopen()}

const control=connectControl(p,m.role==='host',()=>pc.current===p,setControlled,event=>{
 if(m.role==='host'&&event.type==='display-switch-request')handleScreenRequest(event);
 else if(event.type==='display-list-error')setScreenSwitchNotice('No se pudo consultar la lista de pantallas.');
 else if(event.type==='display-list'){
  if(!event.displays?.every(isDisplayItem)){setScreenSwitchNotice('La lista de pantallas recibida no es válida.');return}
  if(m.role==='host')setSharedDisplayLabel(event.displays.find(display=>display.selected)?.label||'Pantalla no disponible');
  else setRemoteDisplays(event.displays);
 }
 else if(m.role==='technician'&&event.type==='control-mode')setRemoteControlMode(event.mode);
 else if(m.role==='technician'&&event.type==='display-switch-result'){
  if(event.accepted)setRemoteDisplays(displays=>displays.map(item=>({...item,selected:item.id===event.displayId})));
  setScreenSwitchNotice(event.accepted?'Pantalla cambiada.': 'El asociado no aprobó el cambio de pantalla.');
 }
});ctrl.current=control;

if(m.role==='host')attach(p.createDataChannel('exchange-v1'));else p.ondatachannel=e=>e.channel.label==='control-v1'?control.attach(e.channel):e.channel.label==='quality-v1'?attachQuality(e.channel):attach(e.channel);if(m.role==='host'){if(!stream.current){stop();return}videoSender.current=p.addTrack(stream.current.getVideoTracks()[0],stream.current);await p.setLocalDescription(await p.createOffer());send({type:'signal',payload:{kind:'offer',sdp:p.localDescription.sdp}})}}else if(m.type==='signal'){const p=pc.current;if(p?.remoteDescription&&m.payload.kind!=='ice')throw Error('Renegociación inesperada');if(!p)throw Error('Señal inesperada');if(m.payload.kind==='ice'){const c=JSON.parse(m.payload.candidate);if(p.remoteDescription)await p.addIceCandidate(c);else pending.current.push(c)}else{await p.setRemoteDescription({type:m.payload.kind,sdp:m.payload.sdp});for(const c of pending.current)await p.addIceCandidate(c);pending.current=[];if(m.payload.kind==='offer'){await p.setLocalDescription(await p.createAnswer());send({type:'signal',payload:{kind:'answer',sdp:p.localDescription.sdp}})}
}}else if(m.type==='disconnected'||m.type==='rejected'||m.type==='expired'){C(null);stop(false);S('Conexión finalizada o caducada');if(hostOnly&&ws.current?.readyState===WebSocket.OPEN){ws.current.send(JSON.stringify({type:'register'}));S('Generando credenciales…')}}else if(m.type==='error'){stop(false);S('Error: '+m.code)}}catch(error){stop();S('Error de conexión: '+errorMessage(error))}}

function connect(role=mode){try{if(!isLocalWebSocketUrl(url)&&!url.startsWith('wss://'))throw Error('Fuera de la red local se requiere wss://');if(technicianOnly)localStorage.technicianServer=url;else if(hostOnly)localStorage.hostServer=url;else localStorage.server=url;const previous=ws.current;ws.current=null;previous?.close();C(null);S('Conectando al servidor…');const w=new WebSocket(url);ws.current=w;w.onopen=()=>{if(ws.current!==w)return;S(role==='host'?'Servidor conectado. Generando ID y contraseña…':'Servidor conectado');if(role==='host')w.send(JSON.stringify({type:'register'}))};w.onmessage=e=>{if(ws.current!==w)return;try{incoming(JSON.parse(e.data))}catch(error){stop();S('Mensaje inválido: '+errorMessage(error))}};w.onclose=()=>{if(ws.current!==w)return;ws.current=null;C(null);stop(false);S('Servidor desconectado. Comprueba que esté iniciado y que la dirección sea correcta.')};w.onerror=()=>{if(ws.current===w)S('No se pudo conectar al servidor. Comprueba la dirección y que el servidor esté iniciado.')}}catch(error){S(errorMessage(error))}}

useEffect(()=>{if(!hostOnly)return;connect('host');const timer=setInterval(()=>{if(!ws.current || ws.current.readyState===WebSocket.CLOSED)connect('host')},10000);return()=>clearInterval(timer)},[]);
latestConnect.current=connect;
useEffect(()=>{if(!technicianOnly)return;latestConnect.current('tech');const retry=setInterval(()=>{if(!ws.current||ws.current.readyState===WebSocket.CLOSED)latestConnect.current('tech')},10000);return()=>clearInterval(retry)},[]);
useEffect(()=>{if(!technicianOnly&&!hostOnly)return;const timer=setInterval(()=>{if(ws.current?.readyState===WebSocket.OPEN)ws.current.send(JSON.stringify({type:'heartbeat'}))},30000);return()=>clearInterval(timer)},[]);
async function approve(permissions,controlMode='partial'){try{selectedPermissions.current=permissions||null;approvedControlMode.current=controlMode;setHostPeer(request.name);stream.current=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});stream.current.getTracks().forEach(t=>t.onended=()=>stop());send({type:'approve',requestId:request.requestId,accept:true});R(null)}catch(e){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(request)send({type:'approve',requestId:request.requestId,accept:false});R(null);S('Captura cancelada o no disponible')}}

if(hostOnly&&!active)return <HostHome appVersion={appVersion} serverUrl={url} status={status} credentials={credentials} request={request} approve={approve} reject={()=>{send({type:'approve',requestId:request.requestId,accept:false});R(null)}} reconnect={()=>connect('host')} regenerate={()=>{try{send({type:'register'});C(null);S('Generando credenciales…')}catch(e){S(e.message)}}}/>;
if(hostOnly&&active)return <HostSession name={hostPeer} controlled={controlled} ctrl={ctrl} channel={channel} permissions={selectedPermissions.current} stop={stop} status={status} onControlError={()=>S('No se pudo activar el control remoto')} initialControlMode={approvedControlMode.current} sharedDisplayLabel={sharedDisplayLabel}/>;
if(technicianOnly&&active)return <TechnicianSession id={id} controlled={controlled} controlMode={remoteControlMode} quality={quality} onQuality={q=>{setQuality(q);if(qualityChannel.current?.readyState==='open')qualityChannel.current.send(q);sessionLog.current?.events.push('Calidad: '+q)}} channel={channel} video={video} ctrl={ctrl} lastMove={lastMove} stop={stop} status={status} displays={remoteDisplays} screenSwitchNotice={screenSwitchNotice}/>;
if(technicianOnly&&!active)return <TechnicianHome appVersion={appVersion} url={url} setUrl={U} status={status} onServer={()=>connect('tech')} id={id} setId={I} password={pass} setPassword={P} name={name} setName={N} history={history} quality={quality} onQuality={setQuality} onConnect={()=>{try{send({type:'connect',id,password:pass,name});S('Solicitud enviada')}catch(e){S(e.message)}}}/>;
return <Suspense fallback={<main><p>Preparando interfaz…</p></main>}><LegacyApp mode={mode} setMode={M} status={status} url={url} setUrl={U} credentials={credentials} id={id} setId={I} password={pass} setPassword={P} name={name} setName={N} request={request} approve={approve} reject={()=>{send({type:'approve',requestId:request.requestId,accept:false});R(null)}} connect={connect} requestConnection={()=>{try{send({type:'connect',id,password:pass,name});S('Solicitud enviada')}catch(error){S(errorMessage(error))}}} stop={stop} controlled={controlled} ctrl={ctrl} channel={channel} quality={quality} setQuality={setQuality} history={history} setHistory={setHistory} video={video} sessionLog={sessionLog} qualityChannel={qualityChannel}/></Suspense>}

createRoot(document.getElementById('root')).render(<App/>);

