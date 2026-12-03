# Fase 2: transmisión de pantalla

## Flujo propuesto
1. El anfitrión configura el servidor, registra el ID y recibe una contraseña temporal.
2. El técnico solicita conexión. El anfitrión ve el nombre recibido como texto no verificado, selecciona la pantalla y aprueba explícitamente.
3. Una vez aprobada la solicitud, los clientes intercambian oferta, respuesta y candidatos ICE; el anfitrión captura únicamente la pantalla seleccionada y el técnico la visualiza.
4. El anfitrión mantiene visible un indicador de sesión y puede desconectar inmediatamente. La desconexión detiene todas las pistas y cierra la conexión.

## Condiciones antes de implementar
- La fase 1 no tiene interfaz Electron, configuración persistente de servidor ni cobertura suficiente de seguridad. Hay que completarlas antes de probar con dos equipos.
- Mantener contextIsolation y sandbox, sin Node en el renderer; validar todas las llamadas IPC.
- La aprobación de una solicitud no autoriza control remoto, portapapeles ni archivos.
- Mostrar errores de señalización, captura y conectividad ICE; no afirmar conexión directa si se usa TURN.
- El nombre del técnico lo proporciona el cliente y no demuestra identidad. Sin SAS la señalización comprometida puede suplantar a un participante.
- Probar la revocación durante la captura, el cierre de ambas ventanas y el fin de las pistas de vídeo.
