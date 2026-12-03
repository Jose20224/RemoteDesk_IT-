import assert from "node:assert/strict";
import {authorizeControl,DEFAULT_PERMISSIONS} from "../shared/permissions.js";
const input={type:"move",x:0.5,y:0.5};
assert.equal(authorizeControl(input,true,DEFAULT_PERMISSIONS),null);
assert.equal(authorizeControl(input,false,{...DEFAULT_PERMISSIONS,control:true}),null);
assert.deepEqual(authorizeControl(input,true,{...DEFAULT_PERMISSIONS,control:true}),input);
assert.equal(authorizeControl({...input,x:2},true,{...DEFAULT_PERMISSIONS,control:true}),null);
assert.equal(authorizeControl({...input,extra:true},true,{...DEFAULT_PERMISSIONS,control:true}),null);
console.log("Permission checks passed");
