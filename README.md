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
