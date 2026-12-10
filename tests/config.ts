import assert from "node:assert/strict";
import {loadConfig} from "../server/config.js";

const defaults=loadConfig({});
assert.equal(defaults.host,"127.0.0.1");
assert.equal(defaults.port,8080);
assert.equal(defaults.maxConnectionsPerIp,25);
assert.equal(defaults.trustProxy,false);
assert.deepEqual(defaults.allowedOrigins,["null","file://"]);
assert.deepEqual(defaults.stunUrls,["stun:stun.l.google.com:19302"]);

const normalized=loadConfig({
  ALLOWED_ORIGINS:"null, file://, https://example.com/",
  TRUST_PROXY:" TRUE ",
  STUN_URLS:"stun:one.example:3478, stuns:two.example:5349",
  TURN_URL:"turn:relay.example:3478",
  TURN_SECRET:"secret"
});
assert.deepEqual(normalized.allowedOrigins,["null","file://","https://example.com"]);
assert.equal(normalized.trustProxy,true);
assert.equal(normalized.turnUrl,"turn:relay.example:3478");

assert.throws(()=>loadConfig({PORT:"invalid"}),/PORT/);
assert.throws(()=>loadConfig({PORT:"65536"}),/PORT/);
assert.throws(()=>loadConfig({MAX_CONNECTIONS_PER_IP:"0"}),/MAX_CONNECTIONS_PER_IP/);
assert.throws(()=>loadConfig({TRUST_PROXY:"sometimes"}),/TRUST_PROXY/);
assert.throws(()=>loadConfig({ALLOWED_ORIGINS:"https://example.com/path"}),/ALLOWED_ORIGINS/);
assert.throws(()=>loadConfig({ALLOWED_ORIGINS:"null,"}),/ALLOWED_ORIGINS/);
assert.throws(()=>loadConfig({STUN_URLS:"not-a-stun-url"}),/STUN_URLS/);
assert.throws(()=>loadConfig({TURN_URL:"turn:relay.example:3478"}),/TURN_SECRET/);
assert.throws(()=>loadConfig({TLS_CERT_PATH:"cert.pem"}),/TLS_KEY_PATH/);

console.log("Configuration checks passed");
