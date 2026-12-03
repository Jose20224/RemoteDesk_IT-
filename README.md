# RemoteDesk IT
Cliente de asistencia remota para Windows x64 con consentimiento por sesión. El anfitrión selecciona la pantalla, compara el código de verificación con el técnico y habilita los permisos necesarios.

## Instalación y conexión
1. Instalar el ejecutable de release en los dos equipos.
2. En el equipo de señalización instalar Node 24, ejecutar npm ci, copiar .env.example a .env y ejecutar npm run build y npm start.
3. Para una prueba LAN configurar HOST=0.0.0.0 y permitir el puerto 8080 solo en la red privada. En ambos clientes introducir ws://IP-PRIVADA:8080. Para Internet configurar WSS según FASE-5.md.
4. Elegir Recibir ayuda en el anfitrión y Dar ayuda en el técnico. Compartir ID y contraseña temporal, aceptar la solicitud y comparar por voz todos los grupos del código. Desconectar si difieren.
5. Conceder control, chat, archivos o portapapeles según necesidad. Desconectar ahora termina la sesión.

## Desarrollo y pruebas
npm run app abre el cliente desde fuentes. npm test comprueba señalización y permisos. npm run test:driver verifica la carga del módulo nativo. npm run installer genera el instalador x64.

## Documentación
- FASE-1.md: señalización.
- FASE-2.md: pantalla compartida.
- FASE-3.md: control y revocación.
- FASE-4.md: intercambio de datos.
- FASE-5.md: verificación, TLS y despliegue.
- FASE-6.md: empaquetado y coturn opcional.

Para la compilación actual, extraer release/RemoteDesk-IT-0.1.0-win-x64.zip completo y abrir RemoteDesk IT.exe. El instalador NSIS queda pendiente.
