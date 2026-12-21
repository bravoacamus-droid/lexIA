-- ════════════════════════════════════════════════════════════════════
-- 0096 · Papelera de expedientes de ejecución y de pliegos de consultas
--
-- POR QUÉ
--
-- Los prototipos de César de ejecución contractual y de consultas y
-- observaciones (21/12/2026) mueven lo eliminado a una papelera: «Se
-- ocultará… Podrás restaurarlo desde la papelera, incluidos sus
-- documentos». Es lo mismo que la 0095 hizo con las evaluaciones: con
-- fecha = en la papelera; nula = activo. A los 30 días lo borra el cron
-- de la papelera (/api/cron/papelera), con sus archivos.
--
-- Las escribe el servidor (src/lib/ejecucion/papelera.ts y
-- src/lib/consultas/papelera.ts). Estas dos tablas ya tienen política de
-- UPDATE y DELETE para el dueño, así que el dueño podría cambiar la
-- columna desde el navegador: solo puede esconder, restaurar o adelantar el
-- borrado de lo suyo, que ya podía borrar. No se restringe por columna.
--
-- APLICAR ANTES DE DESPLEGAR el código que la acompaña: las listas filtran
-- por estas columnas y sin ellas la consulta falla. Aditiva: el código
-- anterior sigue funcionando con las columnas puestas.
-- ════════════════════════════════════════════════════════════════════

alter table public.expedientes
  add column if not exists eliminado_en timestamptz;

comment on column public.expedientes.eliminado_en is
  'Cuándo el dueño lo movió a la papelera; nula si está activo (0096).';

alter table public.pliegos_consultas
  add column if not exists eliminado_en timestamptz;

comment on column public.pliegos_consultas.eliminado_en is
  'Cuándo el dueño lo movió a la papelera; nula si está activo (0096).';
