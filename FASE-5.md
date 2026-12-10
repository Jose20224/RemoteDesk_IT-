> Actualización: la verificación SAS está deshabilitada temporalmente. La información histórica siguiente describe el diseño anterior.

# Fase 5 · Verificación y despliegue
Las fases 3 y 4 fueron validadas por el usuario. En la fase 5, ambos participantes comparan por teléfono los seis grupos hexadecimales. Se calculan con SHA-256 sobre las huellas DTLS de oferta y respuesta en ese orden. La captura se selecciona antes, pero el emisor conecta la pista de vídeo únicamente después de la confirmación local. Ante diferencias, desconectar. El nombre escrito por el técnico no acredita identidad.

## Inicio local
Con Node 24, copiar .env.example a .env, ejecutar npm ci, npm run build y npm start. Al arrancar, el servidor valida puertos, límites, orígenes y pares de configuración TLS/TURN; si un valor es inválido, muestra el nombre de la variable y no inicia. Para TLS nativo configurar TLS_CERT_PATH con la cadena PEM y TLS_KEY_PATH con la clave privada. El cliente debe confiar en el certificado y usar el nombre DNS correspondiente. El servidor limita intentos fallidos por IP y por ID, y restringe los orígenes de navegador. El valor null admite el renderer local de Electron. Los clientes nativos pueden omitir Origin; esta cabecera no es autenticación.

## Docker y Oracle Cloud
1. Crear una VM Linux elegible para Always Free en la región principal y comprobar cuota y capacidad antes de confirmar. https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
2. Asignar el DNS de un dominio disponible a la IP pública. Permitir TCP 80 y 443 en las reglas de red y el firewall de la VM. Limitar SSH a la IP administrativa.
3. Instalar Docker Engine con Compose y Caddy en la VM. Copiar el proyecto, crear .env desde .env.example y ejecutar docker compose up --build -d. El servicio queda disponible en el loopback de la VM.
4. Configurar en el Caddyfile un bloque con el dominio y la directiva reverse_proxy 127.0.0.1:8080. Recargar Caddy. El proxy gestiona el certificado y permite WebSocket. Dejar vacías las rutas TLS del servidor en esta modalidad. Solo si el servicio es accesible exclusivamente detrás de Caddy, configurar `TRUST_PROXY=true` en `.env`; el proxy debe controlar las cabeceras `X-Forwarded-For`.
5. Consultar https://DOMINIO/health y configurar wss://DOMINIO en ambas aplicaciones. Usar una sola instancia porque las sesiones viven en memoria. El límite por IP admite 25 conexiones simultáneas por defecto; ajustar `MAX_CONNECTIONS_PER_IP` para redes compartidas o despliegues con varios usuarios.

## Fly.io
Fly.io cobra por uso. Para mantener coste cero, utilizar el equipo local o recursos gratuitos disponibles en Oracle.
1. Con flyctl autenticado, ejecutar fly launch --no-deploy desde el directorio del Dockerfile. Elegir región y nombre.
2. En fly.toml fijar internal_port = 8080 y force_https = true en http_service. Configurar HOST=0.0.0.0 y PORT=8080 en env.
3. Si se acepta el coste, ejecutar fly deploy --ha=false y verificar una única máquina con fly status.
4. Verificar https://NOMBRE.fly.dev/health y usar wss://NOMBRE.fly.dev. Fly termina TLS en el proxy.
Referencia: https://fly.io/docs/about/pricing/

## Aceptación en dos equipos
Comprobar que el visor permanece sin imagen antes de confirmar, comparar los grupos completos, confirmar y verificar vídeo y permisos. Repetir cancelando y reconectando: la nueva sesión debe exigir otra comparación. Verificar que un certificado no confiable impide la conexión.
