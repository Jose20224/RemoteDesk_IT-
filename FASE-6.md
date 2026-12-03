# Fase 6 · Distribución Windows x64
Con Node 24, ejecutar npm ci y npm run installer. El resultado aparece en release. El instalador incluye el cliente y su runtime. El servidor se inicia por separado. Para comprobar el instalador en dos equipos, instalar en cada perfil, conectar ambos al mismo servidor y completar la comparación por voz descrita en FASE-5.md.

## Relay TURN opcional
En una máquina con dirección pública y coturn, configurar listening-port=3478, fingerprint, use-auth-secret, static-auth-secret con un secreto aleatorio, realm con el dominio del relay, min-port=49160 y max-port=49200. Habilitar no-loopback-peers cuando esté disponible y no-multicast-peers. Restringir destinos internos mediante las reglas de red del relay. Abrir 3478 UDP/TCP y 49160–49200 UDP. Si existe NAT configurar external-ip siguiendo la topología. Reiniciar coturn.

En el .env del servidor de señalización configurar TURN_URL=turn:DOMINIO:3478 y TURN_SECRET con el mismo secreto de coturn. Reiniciar el servidor. Los pares reciben credenciales HMAC individuales de una hora tras la aprobación. Mantener los relojes sincronizados. Para desactivar el relay dejar ambas variables vacías. STUN_URLS acepta una lista separada por comas o un valor vacío para pruebas LAN. Mantener el secreto únicamente en los servidores.

Verificación en redes distintas: durante una llamada con conectividad directa bloqueada, comprobar en las estadísticas de WebRTC que el par ICE seleccionado utiliza un candidato relay y que se recibe vídeo. Esta prueba requiere un relay operativo.

Distribución disponible: release/RemoteDesk-IT-0.1.0-win-x64.zip. Extraer todo y abrir RemoteDesk IT.exe. En este entorno makensis.exe no arrancó y el instalador NSIS queda pendiente.
