import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import WebSocket from "ws";

const server = spawn(process.execPath, ["dist/server/index.js"], {
  env: {...process.env, HOST:"127.0.0.1", PORT:"18937", TRUST_PROXY:"true", MAX_CONNECTIONS_PER_IP:"10"},
  stdio: "pipe"
});

const connect = (origin="file://", ip="192.0.2.1") => new Promise<WebSocket>((resolve, reject) => {
  const ws = new WebSocket("ws://127.0.0.1:18937", {origin,headers:{"x-forwarded-for":ip}});
  ws.once("open", () => resolve(ws));
  ws.once("error", reject);
});

function reader(ws: WebSocket) {
  const queue: unknown[] = [];
  let wake: (() => void) | undefined;
  ws.on("message", data => {
    queue.push(JSON.parse(data.toString()));
    wake?.();
  });
  return async () => {
    while (!queue.length) await new Promise<void>(resolve => { wake = resolve; });
    return queue.shift() as {type?:string; code?:string; requestId?:string; password?:string; id?:string; payload?:{sdp?:string}};
  };
}

async function close(ws:WebSocket){
  if(ws.readyState===WebSocket.CLOSED)return;
  await new Promise<void>(resolve=>{
    ws.once("close",()=>resolve());
    ws.close();
  });
}

try {
  await new Promise<void>((resolve, reject) => {
    server.stdout.once("data", () => resolve());
    server.once("exit", () => reject(Error("server failed")));
    setTimeout(() => reject(Error("server timeout")), 5000).unref();
  });

  await assert.rejects(connect("https://example.invalid"));
  const host = await connect("file://","192.0.2.1");
  const hostRead = reader(host);

  host.send(JSON.stringify({type:"heartbeat"}));
  assert.equal((await hostRead()).type, "heartbeat-ack");
  host.send(JSON.stringify({type:"register"}));
  const registration = await hostRead();
  assert.equal(registration.type, "registered");

  const wrongPassword = registration.password === "000000" ? "000001" : "000000";
  const badClient = await connect("null","198.51.100.2");
  const badRead = reader(badClient);
  badClient.send(JSON.stringify({type:"signal",payload:{kind:"ice",candidate:"x"}}));
  assert.equal((await badRead()).code, "not-connected");
  for (let attempt = 1; attempt <= 15; attempt++) {
    badClient.send(JSON.stringify({
      type:"connect",
      id:registration.id,
      password:wrongPassword,
      name:"Tecnico"
    }));
    const result = await badRead();
    assert.equal(result.code, attempt === 15 ? "temporarily-blocked" : "unavailable");
  }
  await close(badClient);

  const technician = await connect("null","198.51.100.2");
  const technicianRead = reader(technician);
  technician.send(JSON.stringify({
    type:"connect",
    id:registration.id,
    password:registration.password,
    name:"Tecnico"
  }));
  const request = await hostRead();
  assert.equal(request.type, "approval-request");
  assert.equal((await technicianRead()).type, "waiting");

  host.send(JSON.stringify({type:"approve",requestId:request.requestId,accept:true}));
  assert.equal((await hostRead()).type, "connected");
  assert.equal((await technicianRead()).type, "connected");

  technician.send(JSON.stringify({type:"signal",payload:{kind:"offer",sdp:"test"}}));
  assert.equal((await hostRead()).payload?.sdp, "test");
  host.close();
  assert.equal((await technicianRead()).type, "disconnected");

  const secondHost = await connect("file://","192.0.2.2");
  const secondHostRead = reader(secondHost);
  secondHost.send(JSON.stringify({type:"register"}));
  const secondRegistration = await secondHostRead();
  assert.equal(secondRegistration.type, "registered");
  const distributedWrongPassword = secondRegistration.password === "000000" ? "000001" : "000000";
  for (let attempt = 1; attempt <= 15; attempt++) {
    const attacker = await connect("null",`203.0.113.${attempt}`);
    const attackerRead = reader(attacker);
    attacker.send(JSON.stringify({
      type:"connect",
      id:secondRegistration.id,
      password:distributedWrongPassword,
      name:"Tecnico"
    }));
    const result = await attackerRead();
    assert.equal(result.code, attempt === 15 ? "temporarily-blocked" : "unavailable");
    await close(attacker);
  }
  const secondTechnician = await connect("null","203.0.113.50");
  const secondTechnicianRead = reader(secondTechnician);
  secondTechnician.send(JSON.stringify({
    type:"connect",
    id:secondRegistration.id,
    password:secondRegistration.password,
    name:"Tecnico"
  }));
  const secondRequest = await secondHostRead();
  assert.equal(secondRequest.type, "approval-request");
  assert.equal((await secondTechnicianRead()).type, "waiting");
  secondHost.send(JSON.stringify({type:"approve",requestId:secondRequest.requestId,accept:false}));
  assert.equal((await secondTechnicianRead()).type, "rejected");

  await close(host);
  await close(technician);
  await close(secondHost);
  await close(secondTechnician);
  console.log("Integration test passed");
} finally {
  server.kill();
  await delay(100);
}
