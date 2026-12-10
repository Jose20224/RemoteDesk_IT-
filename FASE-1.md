# RemoteDesk IT — diseño inicial

## Arquitectura
Monorepo con app (Electron, React y TypeScript estricto), server (Node.js y ws) y shared (esquemas Zod). El servidor mantiene identificadores y sesiones en memoria y retransmite solo señalización. WebRTC transporta medios y datos cifrados.

## Conexión
1. El anfitrión registra un ID aleatorio y una contraseña temporal.
2. El técnico presenta sus credenciales; el servidor limita intentos y comprueba su vigencia.
3. El anfitrión acepta o rechaza. Solo tras aceptar se autorizan oferta, respuesta y candidatos ICE entre los dos participantes.
4. Se establece WebRTC. En una fase posterior ambos compararán por voz un SAS derivado de las huellas DTLS.
5. Al desconectar se invalidan las asociaciones y se borran los datos efímeros.

## Protocolo
Mensajes versionados y validados con Zod: registro, solicitud, aprobación, rechazo, señalización y desconexión. Se limitarán tamaño, frecuencia y conexiones por IP. Nunca se reenviará señalización antes de la aprobación.

## Amenazas
La contraseña temporal expira y solo permite una conexión. Los intentos fallidos se limitan por IP y por ID registrado: 15 en un minuto activan una pausa de un minuto para nuevos intentos incorrectos, lo que dificulta intentos distribuidos desde varias IP. Las credenciales correctas siguen permitidas durante esa pausa y la limitación no impide que el anfitrión reciba soporte. `MAX_CONNECTIONS_PER_IP` limita conexiones simultáneas; su valor debe contemplar usuarios que comparten una red o proxy. Si el servidor solo recibe tráfico desde un proxy confiable, `TRUST_PROXY=true` permite aplicar el límite usando el último `X-Forwarded-For`; no habilitarlo si clientes pueden acceder directamente al servidor y falsificar esa cabecera. TLS protege el canal con el servidor; el SAS es necesario para detectar sustitución de huellas por un servidor comprometido. La primera fase no protege contra ese ataque. En fases posteriores, las acciones se validarán y autorizarán en el anfitrión. Electron utilizará aislamiento, sandbox, CSP y una API IPC mínima. STUN no garantiza conectividad; TURN necesita configuración explícita.

## Criterios de la fase 1
Dos instancias conectan al servidor, el anfitrión aprueba o rechaza la solicitud, y únicamente los pares autorizados intercambian señalización. Se prueban credenciales incorrectas, expiración, límites, mensajes inválidos y desconexión. Esta fase no captura ni controla la pantalla.

## Límites
El control de ventanas elevadas y de la pantalla de inicio de sesión de Windows requiere diseño y privilegios adicionales y queda fuera de la primera versión.
