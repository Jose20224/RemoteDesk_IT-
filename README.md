# RemoteDesk IT — fase 1

Prototipo de señalización, sin captura ni control remoto. Requiere Node.js 20 o superior.

```powershell
npm install
npm test
npm run build
npm start
```

El servidor escucha por defecto en 127.0.0.1:8080. Para una red privada: `$env:HOST="0.0.0.0"; $env:PORT="8080"; npm start`. Comprueba `/health` con HTTP. La prueba automatizada crea dos clientes, registra al anfitrión, solicita aprobación y comprueba la señalización.

**Limitaciones:** no hay aún aplicación Electron ni interfaz para probar entre equipos, TLS, configuración por archivo, validación de origen, SAS, TURN ni protección completa contra fuerza bruta distribuida. Este prototipo es solo para pruebas controladas y no debe exponerse a Internet ni usarse para datos sensibles.

## Fase 2 experimental: ver pantalla

En la carpeta del proyecto, ejecuta `npm run build` y después `npm start` para iniciar el servidor. En otras dos terminales ejecuta `npm run app` para abrir dos instancias. En ambas configura la dirección del servidor; selecciona Recibir ayuda en una y Dar ayuda en la otra. El anfitrión comparte el ID y la contraseña, revisa la solicitud y selecciona una pantalla. La ventana del anfitrión permanece visible y el botón Desconectar ahora detiene la captura.

Para usar dos equipos en la misma red, configura el servidor con HOST=0.0.0.0 y usa la dirección IPv4 privada del servidor en ambas aplicaciones; instala el proyecto y dependencias en ambos equipos y permite el puerto 8080 en el firewall de la red privada.

Esta fase es experimental: aún no se ha verificado la captura entre dos equipos, no hay SAS ni TURN ni instalador, y la validación del servidor y las medidas contra fuerza bruta no están completas. Úsala solo en una red de confianza, sin datos sensibles. La identidad introducida por el técnico no está verificada. El STUN predeterminado contacta con un servidor público de Google.
