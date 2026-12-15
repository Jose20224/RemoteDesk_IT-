export type ControlMode='partial'|'full';
export type Quality='low'|'normal'|'high';

export interface DisplayItem{
  id:string;
  index:number;
  primary:boolean;
  label:string;
  selected:boolean;
}

export interface SessionCredentials{
  id:string;
  password:string;
  expires:number;
}

export interface ApprovalRequest{
  requestId:string;
  name:string;
}

export interface SessionHistoryEntry{
  started:string;
  ended:string;
  id:string;
  events:string[];
}

export interface ControlDisplayEvent{
  type:'display-list'|'display-list-error'|'display-switch-request'|'display-switch-result'|'control-mode';
  displays?:DisplayItem[];
  requestId?:string;
  displayId?:string;
  accepted?:boolean;
  mode?:ControlMode;
}

export interface DeskControlApi{
  getVersion():Promise<string>;
  getDisplays():Promise<DisplayItem[]>;
  prepareDisplaySwitch(displayId:string):Promise<boolean>;
  completeDisplaySwitch(displayId:string):Promise<boolean>;
  cancelDisplaySwitch(displayId:string):Promise<boolean>;
  grant(mode:ControlMode):Promise<string|null>;
  revoke():void;
  input(token:string,event:unknown):void;
}

declare global{
  interface Window{
    deskControl:DeskControlApi;
  }
}
