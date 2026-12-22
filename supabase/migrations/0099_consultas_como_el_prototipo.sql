-- ════════════════════════════════════════════════════════════════════
-- A-LexIA — Etapa 99: consultas y observaciones como el prototipo de César
-- ════════════════════════════════════════════════════════════════════
-- Documento 29 (21/12/2026), su prototipo alexia-consultas-observaciones y
-- su reclamo del 22/12/2026: faltaba cargar las solicitudes dentro de la
-- absolución, traer las formuladas con A-LexIA y dejar cada una revisada.
--
-- · `bases_texto`: el texto de las bases con que se contrasta cada
--   respuesta. Hasta ahora había que pegar el numeral a mano en cada fila.
--   El nombre del archivo ya tenía columna (`bases_nombre`, 0062).
-- · `organo_evaluador`: comité, jurado, oficial de compra o DEC.
-- · `revisada_en`: cuándo la persona dio por revisado el registro. Cualquier
--   cambio posterior la borra: lo revisado es ese texto y no otro.
-- · `ruc` y `capitulo`: vienen en el Excel del SEACE y en la evaluación de
--   bases, y se perdían al importar.
--
-- RLS: las políticas «pliegos propios» y «entradas del pliego propio»
-- (0062) cubren las columnas nuevas. Son datos del propio documento de la
-- persona: ninguno es un dato en el que confíe el servidor.
--
-- Solo agrega columnas con valor por defecto: aplicar ANTES del deploy
-- (el código nuevo las lee) y no toca los datos existentes.
-- ════════════════════════════════════════════════════════════════════

alter table public.pliegos_consultas
  add column if not exists bases_texto text not null default '',
  add column if not exists organo_evaluador text not null default '';

alter table public.entradas_consulta
  add column if not exists revisada_en timestamptz,
  add column if not exists ruc text not null default '',
  add column if not exists capitulo text not null default '';

comment on column public.pliegos_consultas.bases_texto is
  'Texto de las bases con que se contrasta cada respuesta. Vacío = no se cargaron.';
comment on column public.pliegos_consultas.organo_evaluador is
  'Quién absuelve: comité de selección, jurado, oficial de compra o DEC.';
comment on column public.entradas_consulta.revisada_en is
  'Cuándo la persona dio por revisado el registro. Null = por revisar. Un cambio en el escrito la borra.';
