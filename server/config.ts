import {z} from "zod";

const integerSetting=(fallback:number,min:number,max:number)=>z.preprocess(
  value=>value===undefined?String(fallback):value,
  z.string().regex(/^\d+$/,"debe ser un número entero").transform(Number).pipe(z.number().int().min(min).max(max))
);

const optionalString=z.preprocess(
  value=>value===""?undefined:value,
  z.string().trim().min(1).optional()
);

function normalizeOrigin(value:string){
  if(value==="null"||value==="file://")return value;
  try{
    const url=new URL(value);
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password||url.pathname!=="/"||url.search||url.hash)return null;
    return url.origin;
  }catch{return null}
}

const schema=z.object({
  HOST:z.preprocess(value=>value===undefined?"127.0.0.1":value,z.string().trim().min(1)),
  PORT:integerSetting(8080,1,65535),
  MAX_CONNECTIONS_PER_IP:integerSetting(25,1,1000),
  TRUST_PROXY:z.preprocess(
    value=>value===undefined?"false":typeof value==="string"?value.trim().toLowerCase():value,
    z.enum(["true","false"]).transform(value=>value==="true")
  ),
  ALLOWED_ORIGINS:z.preprocess(
    value=>value===undefined?["null","file://"]:typeof value==="string"?value.split(",").map(origin=>origin.trim()):value,
    z.array(z.string().min(1,"no puede contener orígenes vacíos")).min(1,"debe incluir al menos un origen")
      .transform(origins=>origins.map(origin=>normalizeOrigin(origin)??origin))
      .refine(origins=>origins.every(origin=>normalizeOrigin(origin)!==null),"incluye un origen inválido; usa null, file:// o un origen HTTP(S)")
  ),
  STUN_URLS:z.preprocess(
    value=>value===undefined?["stun:stun.l.google.com:19302"]:typeof value==="string"?value.split(",").map(url=>url.trim()).filter(Boolean):value,
    z.array(z.string().regex(/^stuns?:[^\s,]+$/i,"debe ser una URL stun: o stuns:"))
  ),
  TURN_URL:optionalString.refine(value=>value===undefined||/^turns?:[^\s,]+$/i.test(value),"debe ser una URL turn: o turns:"),
  TURN_SECRET:optionalString,
  TLS_CERT_PATH:optionalString,
  TLS_KEY_PATH:optionalString
}).superRefine((config,context)=>{
  if(Boolean(config.TURN_URL)!==Boolean(config.TURN_SECRET)){
    context.addIssue({code:"custom",path:[config.TURN_URL?"TURN_SECRET":"TURN_URL"],message:"Configura TURN_URL y TURN_SECRET juntos"});
  }
  if(Boolean(config.TLS_CERT_PATH)!==Boolean(config.TLS_KEY_PATH)){
    context.addIssue({code:"custom",path:[config.TLS_CERT_PATH?"TLS_KEY_PATH":"TLS_CERT_PATH"],message:"Configura certificado y clave TLS juntos"});
  }
});

export function loadConfig(env:NodeJS.ProcessEnv=process.env){
  const parsed=schema.safeParse(env);
  if(!parsed.success){
    const details=parsed.error.issues.map(issue=>`${issue.path.join(".")||"configuración"}: ${issue.message}`).join("\n");
    throw new Error(`Configuración inválida:\n${details}`);
  }
  return {
    host:parsed.data.HOST,
    port:parsed.data.PORT,
    maxConnectionsPerIp:parsed.data.MAX_CONNECTIONS_PER_IP,
    trustProxy:parsed.data.TRUST_PROXY,
    allowedOrigins:parsed.data.ALLOWED_ORIGINS,
    stunUrls:parsed.data.STUN_URLS,
    turnUrl:parsed.data.TURN_URL,
    turnSecret:parsed.data.TURN_SECRET,
    tlsCertPath:parsed.data.TLS_CERT_PATH,
    tlsKeyPath:parsed.data.TLS_KEY_PATH
  };
}
