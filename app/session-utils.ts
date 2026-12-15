import type {ControlMode,DisplayItem,Quality,SessionHistoryEntry} from './session-types.js';

export const qualityPresets:Record<Quality,{maxBitrate:number;maxFramerate:number}>={
  low:{maxBitrate:400000,maxFramerate:10},
  normal:{maxBitrate:1500000,maxFramerate:20},
  high:{maxBitrate:4000000,maxFramerate:30}
};

export function isLocalWebSocketUrl(value:string){
  try{
    const url=new URL(value);
    if(!['ws:','wss:'].includes(url.protocol))return false;
    if(url.protocol==='wss:')return true;
    return url.hostname==='localhost'||url.hostname==='127.0.0.1'||/^10\./.test(url.hostname)||/^192\.168\./.test(url.hostname)||/^172\.(1[6-9]|2\d|3[01])\./.test(url.hostname)||/^(?:\d{1,3}\.){3}\d{1,3}$/.test(url.hostname);
  }catch{
    return false;
  }
}

export function loadSessionHistory(storage:Storage){
  try{
    const value=JSON.parse(storage.getItem('technicianHistory')||'[]');
    return Array.isArray(value)?value.filter(isSessionHistoryEntry):[];
  }catch{
    return [];
  }
}

export function saveSessionHistory(storage:Storage,entries:SessionHistoryEntry[]){
  storage.setItem('technicianHistory',JSON.stringify(entries.slice(0,100)));
}

export function isDisplayItem(value:unknown):value is DisplayItem{
  if(!value||typeof value!=='object')return false;
  const item=value as Partial<DisplayItem>;
  return typeof item.id==='string'&&/^\d+$/.test(item.id)&&Number.isInteger(item.index)&&Number(item.index)>0&&typeof item.primary==='boolean'&&typeof item.label==='string'&&typeof item.selected==='boolean';
}

export function errorMessage(error:unknown,fallback='Error inesperado'){
  return error instanceof Error&&error.message.trim()?error.message:fallback;
}

function isSessionHistoryEntry(value:unknown):value is SessionHistoryEntry{
  if(!value||typeof value!=='object')return false;
  const entry=value as Partial<SessionHistoryEntry>;
  return typeof entry.started==='string'&&typeof entry.ended==='string'&&typeof entry.id==='string'&&Array.isArray(entry.events)&&entry.events.every(event=>typeof event==='string');
}
