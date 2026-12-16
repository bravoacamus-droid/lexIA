# Recuperar la contraseña por correo (pendiente: falta dominio y correo)

Hoy (16/12/2026) «¿Olvidaste tu contraseña?» solo avisa a los administradores
en el panel de usuarios, que restablecen la contraseña y se la pasan a la
persona. El enlace por correo ya está programado
(`src/lib/usuarios/recuperacion.ts`), pero está apagado hasta tener un
remitente propio: el servidor de correo que trae Supabase solo entrega a los
miembros del equipo de Supabase.

Cuando haya dominio:

1. Crear una cuenta en Resend (gratis hasta 3 000 correos al mes) y verificar
   el dominio con los registros DNS que pida.
2. Supabase → Authentication → SMTP Settings: host `smtp.resend.com`, puerto
   465, usuario `resend`, contraseña = la API key de Resend, remitente
   `no-responder@<dominio>` con nombre «A-LexIA».
3. Supabase → Authentication → URL Configuration → Redirect URLs: agregar
   `https://<dominio>/auth/recuperar`.
4. Supabase → Authentication → Email Templates → Reset Password: asunto y
   texto en español («Crea tu contraseña nueva de A-LexIA»), con el botón a
   `{{ .ConfirmationURL }}`.
5. Vercel → variables de entorno: `RECUPERACION_POR_CORREO=1` y volver a
   desplegar.
6. Probar con una cuenta propia: pedir el enlace, abrirlo en el celular y
   fijar la contraseña nueva. El aviso del panel sigue llegando igual.
