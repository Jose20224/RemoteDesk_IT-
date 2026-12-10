# Despliegue de señalización en Render

El cliente de escritorio y el servidor son aplicaciones separadas. Esta configuración despliega únicamente el servidor y no configura TURN.

1. Sube al repositorio los cambios del proyecto, incluidos Dockerfile, .dockerignore, render.yaml, server, shared, package.json, package-lock.json y tsconfig.json.
2. En Render, crea un Web Service desde el repositorio existente. En Language selecciona Docker y el plan Free. Si el repositorio contiene el proyecto en una subcarpeta, indica esa ruta como Root Directory.
3. En Environment configura HOST=0.0.0.0, MAX_CONNECTIONS_PER_IP=25, TRUST_PROXY=true, ALLOWED_ORIGINS=null,file:// y STUN_URLS=stun:stun.l.google.com:19302. Deja TURN_URL y TURN_SECRET sin definir. Render proporciona PORT. En Health Check Path escribe /health.
4. Despliega y espera al estado Live. Abre https://NOMBRE.onrender.com/health para confirmar que devuelve {"ok":true}.
5. En ambas aplicaciones de escritorio usa wss://NOMBRE.onrender.com como servidor. El anfitrión selecciona Recibir ayuda y comparte el ID y la contraseña temporal. El técnico selecciona Dar ayuda y solicita la conexión. El anfitrión debe aprobar.

Alternativamente, crea un Blueprint desde render.yaml y revisa sus opciones antes del despliegue.

El plan Free puede suspenderse tras 15 minutos sin mensajes entrantes y tardar alrededor de un minuto en despertar. Las credenciales en memoria se pierden al reiniciar. Una sesión WebRTC directa puede continuar sin señalización, pero la aplicación actual termina la sesión cuando se cierra el WebSocket; esto se debe tener presente durante las pruebas.

Render termina las conexiones detrás de su proxy; `TRUST_PROXY=true` permite aplicar límites por la IP cliente de `X-Forwarded-For`. No habilites esta opción en una instalación donde usuarios puedan acceder directamente al servidor y falsificar la cabecera. Los intentos fallidos se limitan por IP y por ID registrado para dificultar intentos distribuidos; la pausa solo afecta intentos incorrectos, por lo que las credenciales correctas siguen funcionando. La verificación SAS está deshabilitada por decisión temporal del proyecto.

Sin TURN, la conexión directa no está garantizada. STUN consulta un servicio externo para ayudar a determinar la conectividad. QR sin servidor aún no está implementado.
