-- ════════════════════════════════════════════════════════════════════
-- A-LexIA — Etapa 97: la entidad del pliego y la marca «registrada en el SEACE»
-- ════════════════════════════════════════════════════════════════════
-- Documento 29 de César (21/12/2026), consultas y observaciones:
--
-- · «La nomenclatura, entidad contratante y referencia de las bases debe
--   ser llenado automáticamente una vez adjuntada las bases» o traerse
--   del análisis de A-LexIA. La nomenclatura ya tenía columna
--   (`numero_procedimiento`); la entidad y la referencia de las bases no.
--   El servidor las llena al crear el pliego desde la evaluación de bases
--   y al importar el Word; la persona las corrige en «Datos del
--   procedimiento».
--
-- · El SEACE no tiene carga masiva ni API: cada solicitud se pega a mano
--   con la sesión de la persona («modo SEACE»). `registrada_en_seace`
--   guarda cuándo la persona marcó que ya la registró, para saber cuáles
--   faltan. Es una marca suya: A-LexIA no entra al SEACE ni lo comprueba.
--
-- RLS: las políticas «pliegos propios» y «entradas del pliego propio»
-- (0062) cubren las columnas nuevas. Ninguna es un dato en el que confíe
-- el servidor (ni montos, ni rutas, ni estado de cobro): que el dueño las
-- cambie desde el navegador solo cambia su propio documento, así que no
-- hace falta un grant por columna.
--
-- Solo agrega columnas con valor por defecto: aplicar ANTES del deploy
-- (el código nuevo las lee) y no toca los datos existentes.
-- ════════════════════════════════════════════════════════════════════

alter table public.pliegos_consultas
  add column if not exists entidad text not null default '',
  add column if not exists referencia_bases text not null default '';

alter table public.entradas_consulta
  add column if not exists registrada_en_seace timestamptz;

comment on column public.pliegos_consultas.entidad is
  'Entidad contratante. Se lee de las bases o del Word importado; la persona la corrige.';
comment on column public.pliegos_consultas.referencia_bases is
  'Qué bases se cuestionan o absuelven: tipo y archivo («Bases administrativas · archivo.pdf»).';
comment on column public.entradas_consulta.registrada_en_seace is
  'Cuándo la persona marcó la solicitud como registrada en el SEACE. Null = falta registrarla.';
