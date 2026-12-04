import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer as createTLS} from 'node:https';
import type {RequestListener} from 'node:http';
import { createServer } from "node:http";
import { randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { message } from "../shared/messages.js";
function iceServers(){
 const stun=(process.env.STUN_URLS??'stun:stun.l.google.com:19302').split(',').map(s=>s.trim()).filter(Boolean);
 const servers: {urls:string[],username?:string,credential?:string}[]=stun.length?[{urls:stun}]:[];
 const url=process.env.TURN_URL, secret=process.env.TURN_SECRET;
 if(url&&secret){
   const username=String(Math.floor(Date.now()/1000)+3600)+':'+randomUUID();
   servers.push({urls:[url],username,credential:createHmac('sha1',secret).update(username).digest('base64')});
 }
 return servers;
}
if(Boolean(process.env.TURN_URL)!==Boolean(process.env.TURN_SECRET)) throw Error('Configurar TURN_URL y TURN_SECRET juntos');
const port=Number(process.env.PORT ?? 8080), host=process.env.HOST ?? "127.0.0.1";
const ttl=5*60_000, maxIp=Number(process.env.MAX_CONNECTIONS_PER_IP ?? 10);
type Client={ws:WebSocket; ip:string; id?:string; password?:string; expires?:number; peer?:Client; pending?:string; times:number[]};
const ids=new Map<string,Client>(), requests=new Map<string,{host:Client; tech:Client; expires:number}>(), attempts=new Map<string,{count:number; until:number}>(), clients=new Set<Client>();
const send=(c:Client, o:object)=>{if(c.ws.readyState===WebSocket.OPEN)c.ws.send(JSON.stringify(o))};
function unlink(c:Client){if(c.peer){const p=c.peer;c.peer=undefined;p.peer=undefined;send(p,{type:"disconnected"})} for(const [k,v] of requests){if(v.host===c||v.tech===c){requests.delete(k);v.host.pending=undefined;v.tech.pending=undefined;if(v.host!==c)send(v.host,{type:"request-cancelled",requestId:k});if(v.tech!==c)send(v.tech,{type:"error",code:"request-cancelled"})}}}
function cleanup(c:Client){unlink(c);if(c.id)ids.delete(c.id);clients.delete(c)}
const health:RequestListener=(req,res)=>{if(req.url==="/health"){res.writeHead(200,{"content-type":"application/json"});res.end('{"ok":true}')}else{res.writeHead(404);res.end()}};
const cert=process.env.TLS_CERT_PATH, key=process.env.TLS_KEY_PATH;
if(Boolean(cert)!==Boolean(key)) throw Error('Configurar certificado y clave juntos');
const http=cert&&key?createTLS({cert:readFileSync(cert),key:readFileSync(key),minVersion:'TLSv1.2'},health):createServer(health);
const origins=new Set((process.env.ALLOWED_ORIGINS??'null,file://').split(',').map(x=>x.trim()));
const wss=new WebSocketServer({server:http,verifyClient:({origin}:{origin:string})=>!origin||origins.has(origin),maxPayload:65536});
wss.on("connection",(ws,req)=>{const ip=req.socket.remoteAddress ?? "unknown";if([...clients].filter(c=>c.ip===ip).length>=maxIp){ws.close(1008,"connection limit");return}const c:Client={ws,ip,times:[]};clients.add(c);
 ws.on("close",()=>cleanup(c));ws.on("error",()=>{});
 ws.on("message",data=>{const now=Date.now();c.times=c.times.filter(t=>now-t<10000);if(c.times.length>=100){ws.close(1008,"rate limit");return}c.times.push(now);
 let raw:unknown;try{raw=JSON.parse(data.toString())}catch{send(c,{type:"error",code:"invalid-message"});return}const parsed=message.safeParse(raw);if(!parsed.success){send(c,{type:"error",code:"invalid-message"});return}const m=parsed.data;
 if(m.type==="heartbeat"){send(c,{type:"heartbeat-ack"});return}
 if(m.type==="register"){if(c.peer||c.pending){send(c,{type:"error",code:"busy"});return}if(c.id)ids.delete(c.id);let id:string;do{id=String(randomInt(0,1_000_000_000)).padStart(9,"0")}while(ids.has(id));c.id=id;c.password=String(randomInt(0,1_000_000)).padStart(6,"0");c.expires=now+ttl;ids.set(id,c);send(c,{type:"registered",id,password:c.password,expires:c.expires});return}
 if(m.type==="connect"){if(c.peer||c.pending||c.id){send(c,{type:"error",code:"busy"});return}const keys=['ip:'+ip,'id:'+m.id];if(keys.some(k=>{const a=attempts.get(k);return a&&a.until>now&&a.count>=5})){send(c,{type:"error",code:"temporarily-blocked"});return}const h=ids.get(m.id);const valid=h?.password && h.expires && h.expires>now && timingSafeEqual(Buffer.from(h.password),Buffer.from(m.password));if(!valid||!h||h.peer||h.pending||h===c){for(const k of keys){const a=attempts.get(k);attempts.set(k,a&&a.until>now?{...a,count:a.count+1}:{count:1,until:now+60000})}send(c,{type:"error",code:"unavailable"});return}const requestId=randomUUID();requests.set(requestId,{host:h,tech:c,expires:now+60000});h.pending=requestId;c.pending=requestId;send(h,{type:"approval-request",requestId,name:m.name});send(c,{type:"waiting"});return}
 if(m.type==="approve"){const r=requests.get(m.requestId);if(!r||r.host!==c||r.expires<now){send(c,{type:"error",code:"invalid-request"});return}requests.delete(m.requestId);c.pending=undefined;r.tech.pending=undefined;if(!m.accept){send(r.tech,{type:"rejected"});return}if(c.expires!<=now){send(r.tech,{type:"error",code:"expired"});return}if(c.id)ids.delete(c.id);c.id=undefined;c.password=undefined;c.peer=r.tech;r.tech.peer=c;send(c,{type:"connected",role:"host",iceServers:iceServers()});send(r.tech,{type:"connected",role:"technician",iceServers:iceServers()});return}
 if(m.type==="signal"){if(!c.peer){send(c,{type:"error",code:"not-connected"});return}send(c.peer,{type:"signal",payload:m.payload});return}unlink(c);
 });
});
setInterval(()=>{const now=Date.now();for(const [id,c] of ids)if(c.expires!<=now){ids.delete(id);c.id=undefined;c.password=undefined;send(c,{type:"expired"})}for(const [id,r] of requests)if(r.expires<=now){requests.delete(id);r.host.pending=undefined;r.tech.pending=undefined;send(r.host,{type:"request-cancelled",requestId:id});send(r.tech,{type:"error",code:"expired"})}for(const [key,a] of attempts)if(a.until<=now)attempts.delete(key)},1000).unref();
http.listen(port,host,()=>console.log(`RemoteDesk signaling listening on ${host}:${port}`));
