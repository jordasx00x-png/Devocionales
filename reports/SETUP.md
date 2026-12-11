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
