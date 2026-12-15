# Configuración de reportes semanales

El sitio permite descargar el PDF sin configurar correo. Para activar los correos automáticos:

1. En Google Cloud del proyecto `gen-lang-client-0096772784`, crea una cuenta de servicio con permiso de lectura de Firestore (por ejemplo, el rol predefinido Datastore Viewer) y genera su clave JSON.
2. En GitHub abre **Settings → Secrets and variables → Actions** y añade estos secretos del repositorio:
   - `FIREBASE_SERVICE_ACCOUNT_JSON`: contenido JSON de la cuenta de servicio de lectura.
   - `REPORT_SMTP_HOST`: servidor SMTP del proveedor de correo.
   - `REPORT_SMTP_PORT`: puerto SMTP, normalmente 465 o 587.
   - `REPORT_SMTP_USER`: usuario SMTP.
   - `REPORT_SMTP_PASSWORD`: contraseña SMTP o contraseña de aplicación del proveedor.
   - `REPORT_FROM_EMAIL`: dirección que aparecerá como remitente.
   - `ADMIN_REPORT_EMAILS` (opcional): correos adicionales de administradores separados por coma. El correo administrador principal se incluye automáticamente.
3. Usa **Actions → Enviar reportes semanales de devocionales → Run workflow** para el primer envío. Después se ejecutará cada lunes a las 8:00 a. m. de Ciudad de México.

El correo del encargado se toma del documento `users/{uid}.email`, actualizado cuando inicia sesión con Google. La función de envío solo lee los datos de avance compartidos: finalización, fechas y respuestas de comprensión. No abre `privateReflections`, por lo que nunca adjunta texto de meditación. Los informes se envían a cada encargado solo para su área; el administrador recibe un informe general. Las fechas de actividad comienzan a registrarse después de activar esta actualización; los avances antiguos sin fecha no se atribuyen a una semana concreta.

Guarda todas las credenciales exclusivamente como secretos. No las publiques en el repositorio ni las pegues en una conversación.


## Notificaciones en el teléfono con la pantalla bloqueada

El servicio push envía recordatorios semanales a dispositivos que aceptaron el permiso. El horario programado es a las 9:00 a. m. de Ciudad de México: jueves para administrador/pastores, viernes para encargados y lunes para miembros.

1. En Firebase Console, abre la configuración del proyecto `gen-lang-client-0096772784`, ve a **Cloud Messaging → Web Push certificates** y genera el par de claves VAPID.
2. En GitHub, añade el valor de la clave **pública** como secreto `FIREBASE_WEB_VAPID_KEY`. Pages la usa para que los dispositivos puedan registrarse; la clave pública no debe confundirse con la clave privada.
3. Crea una cuenta de servicio dedicada para envíos push y guarda su JSON como secreto `FIREBASE_PUSH_SERVICE_ACCOUNT_JSON`. Necesita acceso de lectura y escritura a Firestore para guardar entregas y retirar tokens vencidos (por ejemplo `roles/datastore.user`) y permiso de envío de Firebase Cloud Messaging (por ejemplo `roles/firebasecloudmessaging.admin`). No reutilices una clave con permisos de propietario.
4. Publica las reglas de `firestore.rules` en la base de datos Firebase principal `ai-studio-3e8e22b2-dbda-4097-8ffd-fcc2588f6abf`. Cada token queda en una subcolección privada del propio usuario.
5. Cada persona debe abrir **Recordatorios**, activar notificaciones y permitirlas en el teléfono. En iPhone/iPad primero añade Fuego Nuevo a la pantalla de inicio desde Safari y luego acepta el permiso. Si el sistema operativo bloquea Fuego Nuevo, habilítala en Ajustes de notificaciones.

El flujo de GitHub Actions se ejecuta lunes, jueves y viernes a las 9:00 a. m. hora de Ciudad de México. Sin los secretos y reglas indicados, la página no registrará dispositivos y el flujo omitirá los envíos.
