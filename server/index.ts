import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer as createTLS} from 'node:https';
import type {RequestListener} from 'node:http';
import { createServer } from "node:http";
import {isIP} from "node:net";
import { randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { message } from "../shared/messages.js";
import {loadConfig} from "./config.js";
const config=loadConfig();
function iceServers(){
 const servers: {urls:string[],username?:string,credential?:string}[]=config.stunUrls.length?[{urls:config.stunUrls}]:[];
 const url=config.turnUrl, secret=config.turnSecret;
 if(url&&secret){
   const username=String(Math.floor(Date.now()/1000)+3600)+':'+randomUUID();
   servers.push({urls:[url],username,credential:createHmac('sha1',secret).update(username).digest('base64')});
 }
 return servers;
}
const {port,host,maxConnectionsPerIp:maxIp,trustProxy,allowedOrigins}=config;
const ttl=5*60_000, authFailureLimit=15, authWindow=60_000, authBlock=60_000;
type Client={ws:WebSocket; ip:string; id?:string; password?:string; expires?:number; peer?:Client; pending?:string; times:number[]};
type AuthAttempt={count:number; windowEnds:number; blockedUntil:number};
const ids=new Map<string,Client>(), requests=new Map<string,{host:Client; tech:Client; expires:number}>(), attempts=new Map<string,AuthAttempt>(), clientsByIp=new Map<string,number>();
const send=(c:Client, o:object)=>{if(c.ws.readyState===WebSocket.OPEN)c.ws.send(JSON.stringify(o))};
function normalizeIp(value:string|undefined){if(!value)return undefined;const ip=value.trim();if(ip.startsWith('::ffff:')&&isIP(ip.slice(7))===4)return ip.slice(7);return isIP(ip)?ip:undefined}
function clientIp(req:import('node:http').IncomingMessage){
 const remote=normalizeIp(req.socket.remoteAddress);
 if(trustProxy){
  const forwarded=req.headers['x-forwarded-for'];
  const candidates=(Array.isArray(forwarded)?forwarded.join(','):forwarded??'').split(',').map(value=>value.trim()).filter(Boolean);
  const proxyIp=normalizeIp(candidates[candidates.length-1]);
  if(proxyIp)return proxyIp;
 }
 return remote??'unknown';
}
function blocked(key:string,now:number){return (attempts.get(key)?.blockedUntil??0)>now}
function recordAuthFailure(key:string,now:number){
 const previous=attempts.get(key);
 if(previous&&previous.blockedUntil>now)return true;
 const current=previous&&previous.windowEnds>now?previous:{count:0,windowEnds:now+authWindow,blockedUntil:0};
 current.count++;
 if(current.count>=authFailureLimit)current.blockedUntil=now+authBlock;
 attempts.set(key,current);
 return current.blockedUntil>now;
}
function unlink(c:Client){if(c.peer){const p=c.peer;c.peer=undefined;p.peer=undefined;send(p,{type:"disconnected"})} for(const [k,v] of requests){if(v.host===c||v.tech===c){requests.delete(k);v.host.pending=undefined;v.tech.pending=undefined;if(v.host!==c)send(v.host,{type:"request-cancelled",requestId:k});if(v.tech!==c)send(v.tech,{type:"error",code:"request-cancelled"})}}}
function cleanup(c:Client){unlink(c);if(c.id)ids.delete(c.id);const active=clientsByIp.get(c.ip)??0;if(active<=1)clientsByIp.delete(c.ip);else clientsByIp.set(c.ip,active-1)}
const health:RequestListener=(req,res)=>{if(req.url==="/health"){res.writeHead(200,{"content-type":"application/json"});res.end('{"ok":true}')}else{res.writeHead(404);res.end()}};
const cert=config.tlsCertPath, key=config.tlsKeyPath;
const http=cert&&key?createTLS({cert:readFileSync(cert),key:readFileSync(key),minVersion:'TLSv1.2'},health):createServer(health);
const origins=new Set(allowedOrigins);
const wss=new WebSocketServer({server:http,verifyClient:({origin}:{origin:string})=>!origin||origins.has(origin),maxPayload:65536});
wss.on("connection",(ws,req)=>{const ip=clientIp(req),active=clientsByIp.get(ip)??0;if(active>=maxIp){ws.close(1008,"connection limit");return}clientsByIp.set(ip,active+1);const c:Client={ws,ip,times:[]};
 ws.on("close",()=>cleanup(c));ws.on("error",()=>{});
 ws.on("message",data=>{const now=Date.now();c.times=c.times.filter(t=>now-t<10000);if(c.times.length>=100){ws.close(1008,"rate limit");return}c.times.push(now);
 let raw:unknown;try{raw=JSON.parse(data.toString())}catch{send(c,{type:"error",code:"invalid-message"});return}const parsed=message.safeParse(raw);if(!parsed.success){send(c,{type:"error",code:"invalid-message"});return}const m=parsed.data;
 if(m.type==="heartbeat"){send(c,{type:"heartbeat-ack"});return}
 if(m.type==="register"){if(c.peer||c.pending){send(c,{type:"error",code:"busy"});return}if(c.id)ids.delete(c.id);let id:string;do{id=String(randomInt(0,1_000_000_000)).padStart(9,"0")}while(ids.has(id));c.id=id;c.password=String(randomInt(0,1_000_000)).padStart(6,"0");c.expires=now+ttl;ids.set(id,c);send(c,{type:"registered",id,password:c.password,expires:c.expires});return}
 if(m.type==="connect"){
  if(c.peer||c.pending||c.id){send(c,{type:"error",code:"busy"});return}
  const h=ids.get(m.id);
  if(!h||typeof h.password!=="string"||typeof h.expires!=="number"||h.expires<=now||!timingSafeEqual(Buffer.from(h.password),Buffer.from(m.password))){
   const rateKeys=[`ip:${ip}`];
   if(h)rateKeys.push(`id:${m.id}`);
   let rateLimited=rateKeys.some(key=>blocked(key,now));
   if(!rateLimited)for(const key of rateKeys)if(recordAuthFailure(key,now))rateLimited=true;
   send(c,{type:"error",code:rateLimited?"temporarily-blocked":"unavailable"});return;
  }
  attempts.delete(`ip:${ip}`);
  attempts.delete(`id:${m.id}`);
  if(h.peer||h.pending||h===c){send(c,{type:"error",code:"unavailable"});return}
  const requestId=randomUUID();requests.set(requestId,{host:h,tech:c,expires:now+60000});h.pending=requestId;c.pending=requestId;send(h,{type:"approval-request",requestId,name:m.name});send(c,{type:"waiting"});return;
 }
 if(m.type==="approve"){const r=requests.get(m.requestId);if(!r||r.host!==c||r.expires<now){send(c,{type:"error",code:"invalid-request"});return}requests.delete(m.requestId);c.pending=undefined;r.tech.pending=undefined;if(!m.accept){send(r.tech,{type:"rejected"});return}if(c.expires!<=now){send(r.tech,{type:"error",code:"expired"});return}if(c.id)ids.delete(c.id);c.id=undefined;c.password=undefined;c.peer=r.tech;r.tech.peer=c;send(c,{type:"connected",role:"host",iceServers:iceServers()});send(r.tech,{type:"connected",role:"technician",iceServers:iceServers()});return}
 if(m.type==="signal"){if(!c.peer){send(c,{type:"error",code:"not-connected"});return}send(c.peer,{type:"signal",payload:m.payload});return}unlink(c);
 });
});
setInterval(()=>{const now=Date.now();for(const [id,c] of ids)if(c.expires!<=now){ids.delete(id);c.id=undefined;c.password=undefined;send(c,{type:"expired"})}for(const [id,r] of requests)if(r.expires<=now){requests.delete(id);r.host.pending=undefined;r.tech.pending=undefined;send(r.host,{type:"request-cancelled",requestId:id});send(r.tech,{type:"error",code:"expired"})}for(const [ip,a] of attempts)if(a.windowEnds<=now&&a.blockedUntil<=now)attempts.delete(ip)},1000).unref();
http.listen(port,host,()=>console.log(`RemoteDesk signaling listening on ${host}:${port}`));
