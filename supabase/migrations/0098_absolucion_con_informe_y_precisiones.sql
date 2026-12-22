-- ════════════════════════════════════════════════════════════════════
-- A-LexIA — Etapa 98: el informe del área usuaria, lo que solo define la
-- entidad y el término de la aclaración
-- ════════════════════════════════════════════════════════════════════
-- Documento 30 de César (22/12/2026), respuestas 7 y 9:
--
-- · «Cuando SÍ haya informe del área usuaria, A-LexIA debe contrastar o
--   evaluar la respuesta del área usuaria… y preparar la absolución
--   considerando la respuesta del área usuaria»: el texto del informe se
--   guarda en el pliego y sirve para todas sus filas.
--
-- · «Solo cuando identifique que debe precisarse por la entidad
--   contratante (lugar, plazo, colores, medidas…) A-LexIA DEBE preguntar»:
--   cada fila guarda sus preguntas y lo que respondió la persona.
--
-- · A una consulta se le responde «se aclara, se precisa o se confirma…
--   que se puede combinar»: el término se guarda aparte de la decisión,
--   que sigue siendo una de las cuatro.
--
-- RLS: las políticas «pliegos propios» y «entradas del pliego propio»
-- (0062) cubren las columnas nuevas. Son texto del propio documento de la
-- persona: ninguna es un dato en el que confíe el servidor.
--
-- Solo agrega columnas con valor por defecto: aplicar ANTES del deploy
-- (el código nuevo las lee).
-- ════════════════════════════════════════════════════════════════════

alter table public.pliegos_consultas
  add column if not exists informe_area_usuaria text not null default '',
  add column if not exists informe_nombre text not null default '';

alter table public.entradas_consulta
  add column if not exists termino text not null default '',
  add column if not exists precisiones jsonb not null default '[]'::jsonb;

comment on column public.pliegos_consultas.informe_area_usuaria is
  'Texto del informe del área usuaria con que se contrasta cada absolución. Vacío = no hay informe.';
comment on column public.entradas_consulta.termino is
  'Cómo empieza la respuesta a una consulta: «SE ACLARA», «SE PRECISA Y SE CONFIRMA»… Vacío = el de la decisión.';
comment on column public.entradas_consulta.precisiones is
  'Lo que solo define la entidad: [{"pregunta", "respuesta"}]. Sin respuesta, la absolución queda por revisar.';
