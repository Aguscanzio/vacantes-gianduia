# VACANTES · Gianduia

Versión web de la aplicación de selección y organigrama. Comparte la base entre usuarios autorizados mediante Supabase y se publica como sitio estático en Vercel.

## Preparación

Requiere Node.js 22 o posterior y una cuenta de Supabase.

1. Crear un proyecto dedicado en Supabase y ejecutar `supabase/schema.sql` en el editor SQL.
2. Crear los usuarios de Recursos Humanos en Authentication. Agregar sus UUID a `public.vacantes_members` desde el editor SQL. Desactivar el registro público si se desea.
3. Configurar `PUBLIC_SUPABASE_URL` y `PUBLIC_SUPABASE_KEY` con la URL y la clave publicable del proyecto. No usar la clave de servicio en estas variables.
4. Ejecutar `npm ci` y `npm run build`. En Vercel importar el repositorio y usar `npm run build` como comando de compilación y `dist` como salida.
5. Importar la base local siguiendo `HANDOFF.md`. La aplicación requiere una fila inicial en `vacantes_state`.

Para desarrollo local, servir `dist` con cualquier servidor HTTP local después de compilar. El acceso a la base requiere las variables y un usuario autorizado.

## Uso

Ingresar con correo y contraseña. El botón Subir CV permite seleccionar varios archivos. Los PDF y DOCX se leen en el navegador. Las imágenes PNG y JPG y los PDF escaneados se procesan con reconocimiento de texto en el navegador. Convertir los archivos DOC antiguos a DOCX o PDF. Los resultados con lectura incompleta se marcan para revisión.

Las modificaciones de búsquedas, nómina, dependencias, criterios y seguimiento se guardan en la base compartida. Si otra persona guardó cambios antes, la aplicación pide recargar para evitar sobrescribirlos.

En la modalidad actual los originales de CV permanecen en la PC. Usá «Vincular carpeta CV» para abrirlos desde el navegador de la computadora que tiene esa carpeta. «Revisar carpeta CV» incorpora los perfiles nuevos y evita duplicados por contenido. Los perfiles y el texto extraído se comparten entre miembros autorizados. Para abrir un original desde otra PC, esa PC necesita una copia autorizada de la carpeta y vincularla. Si el navegador no permite recordar la carpeta, se vuelve a seleccionar en cada sesión.

## Datos y acceso

Este repositorio contiene código y recursos visuales. Los CV, la nómina y las claves de servicio se mantienen fuera de GitHub. El acceso a la base requiere una cuenta activa en `vacantes_members`. Cada integrante autorizado tiene acceso completo al sistema.

Ver `HANDOFF.md` para la migración y los pendientes de publicación.

