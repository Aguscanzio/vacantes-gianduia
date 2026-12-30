# Handoff de VACANTES

## Estado

Se preparó la versión web con la interfaz de VACANTES, acceso por contraseña, base compartida, archivos privados y lectura en el navegador. La versión de escritorio sigue disponible. Repositorio privado: https://github.com/Aguscanzio/vacantes-gianduia

Proyecto Vercel: https://vercel.com/agustin-canzio/vacantes-gianduia

La publicación desde archivos terminó correctamente en https://vacantes-gianduia.vercel.app . La página aún requiere configurar Supabase para funcionar. Falta configurar Supabase e importar la base. Vercel todavía no tiene acceso al repositorio GitHub para despliegues automáticos.

## Próximos pasos

1. Confirmar la organización de Supabase y crear un proyecto dedicado. Ejecutar `supabase/schema.sql`.
2. Crear las cuentas autorizadas y agregar cada UUID a `public.vacantes_members`. Cada miembro tiene acceso completo.
3. En la PC que conserva VACANTES, ejecutar el importador primero sin `--apply` para consultar cantidades. Para migrar, configurar `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en la sesión local y agregar `--apply --partner-name "Nombre del segundo socio gerente"`. El parámetro `--db` apunta a `outputs/MisVacantes/Datos/seleccion.sqlite` en el equipo original y `--folder` a la carpeta CV del escritorio. La clave de servicio se usa solo en esa PC.
4. Configurar las variables públicas en el proyecto Vercel existente y volver a publicar. Dar acceso al repositorio a la integración de GitHub de Vercel para activar publicaciones automáticas.
5. Ingresar con una cuenta autorizada y revisar una búsqueda, un ingreso futuro, el organigrama y la apertura de un CV original. Confirmar acceso desde las otras dos cuentas antes de dejar de usar la versión local.

## Archivos principales

- `src/local-ui.js` conserva las vistas y reglas de VACANTES.
- `src/bridge.js` conecta las acciones con Supabase y lee los archivos.
- `src/workbook.js` lee planillas XLSX.
- `scripts/build.cjs` prepara la salida web y los recursos de lectura.
- `scripts/importar_local.py` importa datos y originales desde la PC. Sin `--apply` solo informa cantidades.
- `supabase/schema.sql` define las tablas, permisos y depósito privado.

## Límites

Los archivos DOC antiguos y TIFF requieren conversión a un formato compatible para nuevas cargas web. La lectura de imágenes depende de la nitidez y del equipo. La migración conserva el texto ya extraído en la aplicación local. La descarga de respaldo contiene datos estructurados y texto, los originales se respaldan por separado. No subir respaldos ni claves al repositorio.