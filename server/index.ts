import { createServer } from "node:http";
import { randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { message } from "../shared/messages.js";
const port=Number(process.env.PORT ?? 8080), host=process.env.HOST ?? "127.0.0.1";
const ttl=5*60_000, maxIp=10;
type Client={ws:WebSocket; ip:string; id?:string; password?:string; expires?:number; peer?:Client; pending?:string; times:number[]};
const ids=new Map<string,Client>(), requests=new Map<string,{host:Client; tech:Client; expires:number}>(), attempts=new Map<string,{count:number; until:number}>(), clients=new Set<Client>();
const send=(c:Client, o:object)=>{if(c.ws.readyState===WebSocket.OPEN)c.ws.send(JSON.stringify(o))};
function unlink(c:Client){if(c.peer){const p=c.peer;c.peer=undefined;p.peer=undefined;send(p,{type:"disconnected"})} for(const [k,v] of requests){if(v.host===c||v.tech===c){requests.delete(k);v.host.pending=undefined;v.tech.pending=undefined;if(v.host!==c)send(v.host,{type:"request-cancelled",requestId:k});if(v.tech!==c)send(v.tech,{type:"error",code:"request-cancelled"})}}}
function cleanup(c:Client){unlink(c);if(c.id)ids.delete(c.id);clients.delete(c)}
const http=createServer((req,res)=>{if(req.url==="/health"){res.writeHead(200,{"content-type":"application/json"});res.end('{"ok":true}')}else{res.writeHead(404);res.end()}});
const wss=new WebSocketServer({server:http,maxPayload:65536});
wss.on("connection",(ws,req)=>{const ip=req.socket.remoteAddress ?? "unknown";if([...clients].filter(c=>c.ip===ip).length>=maxIp){ws.close(1008,"connection limit");return}const c:Client={ws,ip,times:[]};clients.add(c);
 ws.on("close",()=>cleanup(c));ws.on("error",()=>{});
 ws.on("message",data=>{const now=Date.now();c.times=c.times.filter(t=>now-t<10000);if(c.times.length>=100){ws.close(1008,"rate limit");return}c.times.push(now);
 let raw:unknown;try{raw=JSON.parse(data.toString())}catch{send(c,{type:"error",code:"invalid-message"});return}const parsed=message.safeParse(raw);if(!parsed.success){send(c,{type:"error",code:"invalid-message"});return}const m=parsed.data;
 if(m.type==="register"){if(c.peer||c.pending){send(c,{type:"error",code:"busy"});return}if(c.id)ids.delete(c.id);let id:string;do{id=String(randomInt(0,1_000_000_000)).padStart(9,"0")}while(ids.has(id));c.id=id;c.password=String(randomInt(0,1_000_000)).padStart(6,"0");c.expires=now+ttl;ids.set(id,c);send(c,{type:"registered",id,password:c.password,expires:c.expires});return}
 if(m.type==="connect"){if(c.peer||c.pending||c.id){send(c,{type:"error",code:"busy"});return}const key=ip+":"+m.id;let a=attempts.get(key);if(a&&a.until>now&&a.count>=5){send(c,{type:"error",code:"temporarily-blocked"});return}if(!a||a.until<=now){a={count:0,until:now+60000};attempts.set(key,a)}const h=ids.get(m.id);const valid=h?.password && h.expires && h.expires>now && timingSafeEqual(Buffer.from(h.password),Buffer.from(m.password));if(!valid||!h||h.peer||h.pending||h===c){a.count++;send(c,{type:"error",code:"unavailable"});return}attempts.delete(key);const requestId=randomUUID();requests.set(requestId,{host:h,tech:c,expires:now+60000});h.pending=requestId;c.pending=requestId;send(h,{type:"approval-request",requestId,name:m.name});send(c,{type:"waiting"});return}
 if(m.type==="approve"){const r=requests.get(m.requestId);if(!r||r.host!==c||r.expires<now){send(c,{type:"error",code:"invalid-request"});return}requests.delete(m.requestId);c.pending=undefined;r.tech.pending=undefined;if(!m.accept){send(r.tech,{type:"rejected"});return}if(c.expires!<=now){send(r.tech,{type:"error",code:"expired"});return}if(c.id)ids.delete(c.id);c.id=undefined;c.password=undefined;c.peer=r.tech;r.tech.peer=c;send(c,{type:"connected",role:"host"});send(r.tech,{type:"connected",role:"technician"});return}
 if(m.type==="signal"){if(!c.peer){send(c,{type:"error",code:"not-connected"});return}send(c.peer,{type:"signal",payload:m.payload});return}unlink(c);
 });
});
setInterval(()=>{const now=Date.now();for(const [id,c] of ids)if(c.expires!<=now){ids.delete(id);c.id=undefined;c.password=undefined;send(c,{type:"expired"})}for(const [id,r] of requests)if(r.expires<=now){requests.delete(id);r.host.pending=undefined;r.tech.pending=undefined;send(r.host,{type:"request-cancelled",requestId:id});send(r.tech,{type:"error",code:"expired"})}for(const [key,a] of attempts)if(a.until<=now)attempts.delete(key)},1000).unref();
http.listen(port,host,()=>console.log(`RemoteDesk signaling listening on ${host}:${port}`));
