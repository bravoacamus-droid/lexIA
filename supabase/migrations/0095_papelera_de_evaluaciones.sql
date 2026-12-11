-- ════════════════════════════════════════════════════════════════════
-- 0095 · Papelera de evaluaciones
--
-- POR QUÉ
--
-- Los prototipos de César (evaluación de requerimientos y de bases,
-- 27/11/2026) mueven la evaluación eliminada a una papelera de donde se
-- puede restaurar «con sus selecciones y propuestas editadas». Hasta ahora
-- eliminar borraba la fila y no había vuelta atrás.
--
-- `eliminada_en` con fecha = está en la papelera; nula = activa. La escribe
-- el servidor (src/lib/evaluacion/papelera.ts): el navegador no actualiza
-- evaluations desde la 0089, y las políticas de lectura y borrado del dueño
-- no cambian.
--
-- APLICAR ANTES DE DESPLEGAR el código que la acompaña: las listas filtran
-- por esta columna y sin ella saldrían vacías. Aditiva: el código anterior
-- sigue funcionando con la columna puesta.
-- ════════════════════════════════════════════════════════════════════

alter table public.evaluations
  add column if not exists eliminada_en timestamptz;

comment on column public.evaluations.eliminada_en is
  'Cuándo el dueño la movió a la papelera; nula si está activa (0095).';
