# Handoff de VACANTES

## Estado

- Repositorio privado https://github.com/Aguscanzio/vacantes-gianduia
- Web https://vacantes-gianduia.vercel.app
- Proyecto Vercel https://vercel.com/agustin-canzio/vacantes-gianduia
- Supabase tiene la base compartida, las políticas de acceso y 3.645 perfiles de texto migrados desde la PC, junto con el estado de las búsquedas y el organigrama.
- Se creó una cuenta inicial de Recursos Humanos, pendiente de confirmar por correo. Las otras dos cuentas se agregan cuando se disponga de sus correos.
- Por decisión del usuario se conserva el plan gratuito y los originales permanecen en la carpeta CV de la PC. La web permite vincular una carpeta local y abrir archivos por nombre y huella digital. Desde otra PC se necesita una copia autorizada de esa carpeta para abrir los originales.

## Continuación

1. Confirmar la cuenta inicial por correo e ingresar a la web. Cambiar la contraseña desde el menú.
2. Vincular la carpeta CV desde el navegador de la PC que contiene los originales. Revisar apertura de un archivo, una búsqueda y el organigrama.
3. Para sumar compañeros, crear cada usuario en Supabase Auth y agregar su UUID a public.vacantes_members. Solo los miembros activos pueden leer y modificar la base.
4. Dar acceso al repositorio a la integración de GitHub de Vercel para habilitar publicaciones automáticas. La publicación actual se hizo desde archivos.
5. Conservar una copia de seguridad local de los originales y de la aplicación de escritorio hasta verificar el uso compartido.

## Archivos

- src/local-ui.js conserva las vistas y reglas del sistema.
- src/bridge.js conecta la aplicación con Supabase y permite vincular carpetas locales.
- scripts/build.cjs construye la web. Requiere PUBLIC_SUPABASE_URL y PUBLIC_SUPABASE_KEY.
- supabase/schema.sql define tablas y permisos.
- scripts/importar_local.py es el importador inicial. Su opción --apply sube originales al depósito privado. No ejecutarla para la modalidad local actual sin revisar el espacio disponible.

## Límites

Las imágenes escaneadas dependen de la calidad de lectura. Los DOC antiguos requieren conversión a DOCX o PDF para nuevas lecturas web. Los originales locales no se sincronizan entre computadoras. Nunca subir claves de servicio, nómina ni CV al repositorio.
