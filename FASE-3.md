# Fase 3 · Control durante una sesión
El visor y el anfitrión usan un canal WebRTC exclusivo de la sesión. Cada conexión comienza en solo vista. El anfitrión pulsa Permitir control y confirma en el diálogo de Windows de la aplicación. Puede revocar el permiso sin cortar el vídeo. Al cerrar la sesión se libera cualquier tecla o botón retenido.

El proceso principal valida el permiso y el mensaje antes de usar @jitsi/robotjs. Las coordenadas se calculan sobre el vídeo visible y el monitor elegido. El teclado inicial admite letras, números, espacio, tabulador, retroceso, flechas e Intro.

## Prueba entre dos equipos
1. Conectar dos instancias y aprobar la pantalla. Confirmar que pulsar el visor en solo vista no actúa sobre el anfitrión.
2. Conceder control. Abrir un editor vacío en el anfitrión y probar clic, arrastre y escritura desde el visor.
3. Revocar mientras se mantiene un botón pulsado. Verificar su liberación y que las siguientes entradas se ignoran.
4. Repetir en un monitor secundario con escala distinta y desconectar. Al volver a conectar debe aparecer Solo vista.

La comprobación física entre dos equipos queda pendiente.
