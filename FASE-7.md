# Fase 7 · Herramientas para el técnico

La vista Dar ayuda muestra un historial local de hasta 100 sesiones finalizadas, con fecha, ID, duración y eventos básicos. Se puede borrar desde la misma vista. Se guarda en el almacenamiento local del cliente del técnico y no incluye contraseñas ni contenido de la sesión. Un cierre inesperado puede impedir que se registre el final.

El técnico selecciona calidad baja, normal o alta durante la conexión. La solicitud viaja por WebRTC al anfitrión, que aplica límites de bitrate y FPS al emisor cuando el navegador lo permite. Los valores son objetivos, no garantías. Falta confirmar en una sesión real el efecto de cada ajuste.

Pendiente: auditoría completa de operaciones de archivos y portapapeles, registro de acciones rechazadas y pruebas integrales. No se registran pulsaciones ni contenido.
