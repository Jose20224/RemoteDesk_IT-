# RemoteDesk IT
Cliente de asistencia remota para Windows x64 con consentimiento por sesión. El anfitrión selecciona la pantalla, aprueba la solicitud y habilita los permisos necesarios.

## Instalación y conexión
1. Instalar el ejecutable de release en los dos equipos.
2. En el equipo de señalización instalar Node 24, ejecutar npm ci, copiar .env.example a .env y ejecutar npm run build y npm start.
3. Para una prueba LAN configurar HOST=0.0.0.0 y permitir el puerto 8080 solo en la red privada. En ambos clientes introducir ws://IP-PRIVADA:8080. Para Internet configurar WSS según FASE-5.md.
4. Elegir Recibir ayuda en el anfitrión y Dar ayuda en el técnico. Compartir ID y contraseña temporal, aceptar la solicitud.
5. Conceder control, chat, archivos o portapapeles según necesidad. Desconectar ahora termina la sesión.

## Desarrollo y pruebas
npm run app abre el cliente desde fuentes. npm test comprueba señalización, permisos y tipos críticos de la interfaz. npm run test:driver verifica la carga del módulo nativo. npm run installer genera el instalador x64.

El workflow **CI** se ejecuta automáticamente en pushes y pull requests hacia `main`. Instala dependencias con `npm ci`, compila el servidor y la interfaz, y verifica el controlador nativo en Windows. El workflow de publicación repite estas comprobaciones antes de construir los instaladores.

## Actualizaciones automáticas
Las aplicaciones Windows comprueban GitHub Releases al iniciar, descargan las actualizaciones en segundo plano y las instalan al cerrar la aplicación. El asociado y el técnico usan canales separados. Las versiones existentes anteriores a la primera release con actualizador deben instalar esa versión manualmente una vez; las siguientes se actualizan automáticamente.

Para publicar una versión estable para ambas aplicaciones:
1. Actualizar la versión estable en `package.json` y `package-lock.json`. Por ejemplo, `npm version 0.2.10 --no-git-tag-version` actualiza ambos archivos.
2. Confirmar los cambios y subirlos a la rama principal.
3. Crear una etiqueta que coincida exactamente con la versión y subirla: `git tag v0.2.10` y `git push origin v0.2.10`.
4. En GitHub, revisar la ejecución de **Actions → Build and publish Windows updates**. El workflow publica dos releases estables separados: `v0.2.10-asociado` y `v0.2.10-tecnico`. El actualizador de cada aplicación solo acepta releases estables.

Para publicar solo una aplicación:
1. Actualizar la versión en `package.json` y `package-lock.json` (por ejemplo, `npm version 0.2.10 --no-git-tag-version`), confirmar y subir los cambios a GitHub. No crear ni subir una etiqueta `v*`.
2. En GitHub, abrir **Actions → Build and publish Windows updates → Run workflow**, seleccionar la rama que contiene los cambios y elegir `asociado` o `tecnico` en **Aplicación que se actualizará**. El valor `ambas` publica las dos.
3. Revisar la ejecución en Actions y confirmar que la release correspondiente se creó correctamente.

Cada publicación de una aplicación necesita una versión que no se haya publicado ya para ese canal. Por ejemplo, si `0.2.10` ya se publicó para Técnico, aumenta la versión antes de volver a publicar Técnico. La aplicación que no se seleccionó no recibe esa actualización y conservará su versión hasta que se publique una actualización para su canal. No ejecutar dos veces una publicación con la misma versión y aplicación: la etiqueta de release ya existirá.

El workflow usa el `GITHUB_TOKEN` integrado y necesita permiso de escritura de contenidos para crear releases. Si falla por permisos, revisar **Settings → Actions → General → Workflow permissions** y permitir escritura. No se requiere crear un token personal ni agregar secretos.

## Documentación
- FASE-1.md: señalización.
- FASE-2.md: pantalla compartida.
- FASE-3.md: control y revocación.
- FASE-4.md: intercambio de datos.
- FASE-5.md: verificación, TLS y despliegue.
- FASE-6.md: empaquetado y coturn opcional.

Los instaladores NSIS separados para asociado y técnico se generan mediante GitHub Actions al subir una etiqueta de versión; consulta la sección de actualizaciones automáticas.
