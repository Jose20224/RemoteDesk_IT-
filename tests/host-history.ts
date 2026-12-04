import assert from "node:assert/strict";
import {
  formatHostHistoryDuration,
  hostHistoryPermission,
  interruptHostHistorySession,
  loadHostHistory,
  recordHostHistoryEvent,
  recordHostRequest,
  setHostRequestOutcome,
  startHostHistorySession,
  finishHostHistorySession
} from "../shared/host-history.js";

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

const storage = new MemoryStorage();
const request = {requestId: "request-1", name: "Carlos Mendoza"};

recordHostRequest(storage, request, "2026-12-04T10:00:00.000Z");
recordHostRequest(storage, request, "2026-12-04T10:01:00.000Z");
let [entry] = loadHostHistory(storage);
assert.equal(entry.requester, "Carlos Mendoza");
assert.equal(entry.receivedAt, "2026-12-04T10:00:00.000Z");
assert.equal(entry.outcome, "pending");

startHostHistorySession(storage, request.requestId, {
  control: true,
  clipboard: false,
  files: false,
  chat: false
}, "2026-12-04T10:02:00.000Z");
recordHostHistoryEvent(storage, request.requestId, "Control remoto habilitado");
finishHostHistorySession(storage, request.requestId, "2026-12-04T10:16:22.000Z");
entry = loadHostHistory(storage)[0];
assert.equal(entry.permission, "Control parcial");
assert.equal(entry.outcome, "completed");
assert.equal(formatHostHistoryDuration(entry), "14m 22s");
assert.equal(hostHistoryPermission(entry).tone, "partial");
assert.deepEqual(entry.events, ["Solicitud recibida", "Sesión iniciada", "Control remoto habilitado", "Sesión finalizada"]);

setHostRequestOutcome(storage, "request-2", "rejected", "Solicitud rechazada");
assert.equal(loadHostHistory(storage).length, 1);
recordHostRequest(storage, {requestId:"request-2",name:"Diego Navarro"});
setHostRequestOutcome(storage, "request-2", "rejected", "Solicitud rechazada", "2026-12-04T10:20:00.000Z");
entry = loadHostHistory(storage)[0];
assert.equal(hostHistoryPermission(entry).label, "Rechazado");
assert.equal(formatHostHistoryDuration(entry), "—");

recordHostRequest(storage, {requestId:"request-3",name:"Anfitrión"});
startHostHistorySession(storage, "request-3", {
  control: false,
  clipboard: false,
  files: false,
  chat: false
}, "2026-12-04T10:30:00.000Z");
interruptHostHistorySession(storage, "request-3", "2026-12-04T10:31:00.000Z");
entry = loadHostHistory(storage)[0];
assert.equal(entry.outcome, "interrupted");
assert.equal(hostHistoryPermission(entry).tone, "failed");
assert.equal(formatHostHistoryDuration(entry), "1m 0s");

console.log("Host history checks passed");
