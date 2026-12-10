# Fase 3 · Control durante una sesión
El visor y el anfitrión usan un canal WebRTC exclusivo de la sesión. Cada conexión comienza en solo vista. El anfitrión pulsa Permitir control y confirma en el diálogo de Windows de la aplicación. Puede revocar el permiso sin cortar el vídeo. Al cerrar la sesión se libera cualquier tecla o botón retenido.

El proceso principal valida el permiso y el mensaje antes de usar @jitsi/robotjs. Las coordenadas se calculan sobre el vídeo visible y el monitor elegido. El teclado inicial admite letras, números, espacio, tabulador, retroceso, flechas e Intro.

Al comenzar a compartir, la pantalla principal se ofrece como opción predeterminada, aunque el anfitrión confirma la pantalla en el selector de Windows. El anfitrión puede conceder control parcial o total. En ambos modos, el técnico solo puede cambiar de pantalla después de recibir control. En modo parcial, cada cambio requiere confirmación nativa y, si se rechaza, continúa la pantalla actual. En modo total, puede elegir cualquier pantalla disponible sin otra confirmación; el anfitrión ve en todo momento el nombre de la pantalla compartida. El técnico no puede conceder ni revocar permisos.

## Prueba entre dos equipos
1. Conectar dos instancias y aprobar la pantalla. Confirmar que pulsar el visor en solo vista no actúa sobre el anfitrión.
2. Conceder control. Abrir un editor vacío en el anfitrión y probar clic, arrastre y escritura desde el visor.
3. Revocar mientras se mantiene un botón pulsado. Verificar su liberación y que las siguientes entradas se ignoran.
4. Con varias pantallas, verificar que el selector está deshabilitado en Solo vista. En control parcial, rechazar un cambio debe conservar la pantalla actual; aprobarlo debe cambiar el vídeo y el monitor controlado.
5. Con control total, verificar que el técnico cambia de pantalla sin confirmación adicional y que el anfitrión ve cuál está compartida. Revocar el control y verificar que el selector vuelve a deshabilitarse.
6. Confirmar que el técnico no puede conceder ni revocar permisos.
7. Repetir en un monitor secundario con escala distinta y desconectar. Al volver a conectar debe aparecer Solo vista.

La comprobación física entre dos equipos queda pendiente.
