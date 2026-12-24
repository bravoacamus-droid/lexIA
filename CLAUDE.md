# A-LexIA (LexIA · Contrataciones del Estado)

SaaS de IA para contrataciones públicas del Perú (Ley N° 32069 y su Reglamento).
Lo construye Promptive. El experto de dominio y cliente es **César**: sus
"documentos" de observaciones (doc 10, 13, 14, 15…) y sus respuestas son la
especificación. Cuando una regla viene de César, el código lo dice en un
comentario con la fecha (p. ej. `// César, 27/09/2026`). Respeta esas reglas
aunque parezcan raras: son criterio jurídico, no gusto.

## Stack

- Next.js 14 App Router · React 18 · TypeScript · Tailwind · shadcn/ui
- Supabase: Auth (Google/Facebook), Postgres + pgvector (1024d), Storage, RLS
- IA: Google Gemini. `@ai-sdk/google` (Vercel AI SDK v4) para chat y
  generadores, `@google/genai` para voz (Gemini Live). Los IDs de modelo viven
  en `src/lib/ai/gemini.ts` y `src/lib/ai/voice-config.ts`. No escribas un ID
  de modelo suelto en otra parte.
- Pagos: planes con **bolsa de créditos** (`src/lib/billing/creditos.ts`,
  migraciones 0086–0087). `subscriptions`, `feature_usage`, `feature-gate.ts`,
  `tiers.ts` y Culqi son el sistema **viejo**: no construyas encima.
- Hosting: Vercel (runtime Node) + Vercel Cron (`vercel.json`).

## Mapa del código

| Dónde | Qué |
| --- | --- |
| `src/app/api/chat/route.ts` | Chat RAG: recuperación (hybrid_search + rescates + capas), prompt, streaming, cobro |
| `src/lib/ai/` | Prompts, embeddings, reescritura de consulta, búsqueda de voz, OCR, Files API |
| `src/lib/normativa/` | Formateo de normas, auditor de citas (`citas.ts`) |
| `src/lib/generadores/` | Generador de requerimientos: `plantillas/*` (una por tipo de procedimiento), `ensamblador.ts` → Word |
| `src/lib/generadores/rutas.ts`, `clasificar.ts`, `fichas/` | La entrada del generador según la propuesta v4 de César (14/12/2026): vías, objetos y tipos (cada tipo con su plantilla; `topeDeContratoMenor`: **agrega ahí cada UIT nueva**), y la verificación de fichas por ítem. El catálogo electrónico usa los formatos generales adaptados (`plantillas/catalogo.ts`, César 14/12/2026). La consultoría menor (M04) es el Anexo 2 con condiciones de la consultoría en general (`plantillas/consultoria-menor.ts`). `controles-del-documento.ts` revisa el documento armado (R07, R10, R16, R17, R24): solo avisa. La tarjeta «Lo que falta» del borrador es la entrevista adaptativa de César (`entrevista-adaptativa.ts`): pregunta lo pendiente de a tres, sin IA. Al crear desde el asistente se genera solo, con el proyecto adjunto si lo hay: el Word se lee con sus cuadros (`documentos/word-con-cuadros.ts`), el modelo señala párrafos por número y el código los copia enteros; lo que dice «No aplica», los cuadros por columnas y lo que nadie ubicó («revisar») van por código (`parrafos-del-proyecto.ts`; prueba `scripts/pruebas/proyecto-completo.ts`); Al crearlo (y al generar) trae de los requerimientos anteriores de la persona los datos de la entidad —área usuaria, solicitante, conformidad, mesa de partes, árbitros— y la fecha de hoy, sin relleno ni lo que cambia por contrato (`datos-de-la-entidad.ts`; prueba `scripts/pruebas/datos-de-la-entidad.ts`). Lo escrito en el asistente (área, lugar, plazo, ítems) va directo a sus campos y el documento sigue sus cambios; y lo evidente —qué y cuántos, ítem único, sistema de entrega «No aplica», plazo y lugar contados de corrido— lo propone el código para confirmar (`lo-que-ya-se-sabe.ts`; ahí también cómo sale un plazo en días; prueba `scripts/pruebas/lo-que-ya-se-sabe.ts`). Al generar, lo que nadie menciona y no es contenido mínimo queda fuera con un botón «Incluir» (`repartirDecisiones`, César 17/12/2026; prueba `scripts/pruebas/contenido-minimo.ts`). Modalidad y forma de pago, subcontratación y vicios ocultos se proponen según lo que se contrata, con su motivo (`opciones-habituales.ts`, respuestas de César del 22/12/2026; prueba `scripts/pruebas/opciones-habituales.ts`); el plazo máximo de respuesta no se inventa: se trae del requerimiento anterior. En obras y consultoría de obra, `consultoria-de-obra.ts` reconoce por el nombre cuál de los seis encargos es (v5 de César, 15/12/2026) y de ahí salen el sistema de entrega, los incentivos, el pago y la responsabilidad, además del proyecto, el CUI, la ubicación y la especialidad de la RD N° 0016-2025-EF/54.01; vista previa `/dev/generador?ver=editor&de=obra`, prueba `scripts/pruebas/encargo-de-consultoria.ts`. En mantenimiento vial, `encargo-vial.ts` reconoce si se contrata solo el plan de gestión vial, solo la prestación o los dos (`encargo.ts` reúne ambos formatos): de ahí las partidas, el sistema de entrega, la valorización y el pago; vista previa `?ver=editor&de=vial` y `de=plan-vial`, prueba `scripts/pruebas/encargo-vial.ts`. `naturaleza.ts` decide lo evidente por lo que se contrata (vehículo, mensajería, medicamentos…; César, 15/12/2026): **agrega ahí cada naturaleza nueva**. Homologación y catálogos se consultan solos en las páginas públicas de Perú Compras (`homologacion.ts`, `catalogo.ts`); la ficha técnica se registra a mano y el DIC se busca en su texto (`fichas/dic-texto.ts`, regenerado desde los PDF con `scripts/generar-dic-texto.ts`; solo servidor), y la persona elige el pasaje de su bien. `reglas.ts` avisa y propone, nunca bloquea: la vía la confirma la DEC. Lo del asistente viaja en `respuestas.expediente` (sin migración) y, antes de generar, vive en el navegador (`borradores-locales.ts`). Pantallas: `components/app/requerimiento-plantilla/nuevo/`; vista previa: `/dev/generador` (`?ver=nuevo`, `?ver=editor`). Lo que falta, por sprints: `docs/generador-v4-sprints.md`. Prueba sin base ni IA: `scripts/pruebas/generador-v4.ts` (`--red` consulta los dos portales) |
| `src/lib/evaluacion/` | Evaluador de ofertas y de bases: `motor.ts`, etapas, `acta.ts`, `verificacion.ts`, factores. El acta sale en tres documentos (César, doc 27): el acta oficial (`acta.ts`), los anexos de evaluación detallada y el reporte interno de control, que no se publica (`acta-complementos.ts`; `/api/evaluations/[id]/acta?documento=anexos\|reporte`). Prueba sin red: `scripts/pruebas/doc27-tarjetas.ts` |
| `src/lib/consultas/` | Formulación y absolución de consultas y observaciones. El SEACE no tiene carga masiva ni API: `seace.ts` deja cada campo en texto plano dentro de sus límites para copiarlo, y el Excel con sus columnas (`excel.ts`, `/export?formato=excel`, `?numeros=` para lo marcado). `importar.ts` lee por código el Word de una formulación o de una absolución (tabla de 7 u 8 columnas, numeración del SEACE) y crea el pliego (`/api/consultas/pliegos/importar`). La absolución en lote va fila por fila desde el navegador, con el consumo a la vista. La entidad, la nomenclatura y la referencia de las bases se leen por código al crear el pliego desde la evaluación de bases (`datos-de-las-bases.ts`) y del Word importado; cada fila guarda si la persona ya la registró en el SEACE (`registrada_en_seace`, 0097). Vista previa: `/dev/consultas` (`?cara=absolucion`, `?ver=lista`). Pruebas sin red: `scripts/pruebas/consultas-seace.ts`, `importar-pliego.ts`, `consultas-datos-de-las-bases.ts` y `consultas-doc30.ts`. Documento 30 de César (22/12/2026): absolución con el informe del área usuaria y precisiones (0098), y Excel del SEACE en `.xls` (`documentos/hoja-xls.ts`). Pantallas como el prototipo de César (22/12/2026, migración 0099): la absolución empieza leyendo las bases (`leer-bases`), las consultas se cargan de Word o Excel o se traen de una formulación de A-LexIA sin duplicar (`incorporar.ts`), cada registro muestra lo que le falta (`diagnostico.ts`) y el numeral de las bases que cuestiona (`extremo-de-las-bases.ts`). Prueba sin red: `scripts/pruebas/consultas-prototipo.ts` |
| `src/lib/normativa/criterios-resueltos.ts` | Los puntos en que las salas se contradicen: `REGLA_DE_POSICIONES` (se muestran las dos, salvo que un acuerdo de Sala Plena lo haya unificado) y los que César ya resolvió (`CRITERIOS`: **agrega ahí cada punto nuevo**). La usan ofertas, consultas, ejecución y el desarrollo de las bases. En el chat y la voz, si un acuerdo unificó el punto, se trae por su número y va primero (`lib/ai/acuerdos-que-unifican.ts`). Prueba: `scripts/pruebas/doc30-ofertas.ts` |
| `src/lib/evaluacion/requerimiento/` | Evaluación del requerimiento con el índice maestro de César (doc 18): `indice-maestro.ts` (los 60 controles), `evaluar-indice.ts` (un juez por grupo y el estado de cada control), `calculos.ts` (topes por código), `segmentar.ts` (cláusulas con página). Con sus «Criterios para la evaluación de requerimientos» (01/12/2026): `exigibles.ts` (lo único que puede salir «Omitido», con su norma) y `confirmar-omisiones.ts`, `contratos-menores.ts` (reglas propias), `discrepancias.ts` (criterios que se contradicen), `normas.ts` (artículos que se pueden citar en cada régimen) y `cita-textual.ts`. `lectura-de-conjunto.ts` (César, 14/12/2026) lee el documento entero y compara cuadros, notas, anexos y costos con una lista cerrada de puntos (`PUNTOS`); `acreditacion-de-distribuidor.ts` (carta del fabricante, distribuidor o partner: consulta si es para el contrato o la ejecución, observación si es para la oferta), `referencias.ts` (anexos, numeración, ítems repetidos) y `remuneracion-minima.ts` (**agrega ahí cada RMV nueva**) van por código. `comprobaciones.ts` y `contrastar.ts` (por tema) siguen en la evaluación de bases; `contrastar.ts` también busca los precedentes. Documento 31 de César (22/12/2026): la lectura de conjunto suma una tercera parte (`proposito`: finalidad y condiciones, necesidad, ciclo de vida, software como bien o servicio, profesiones, cargos y requisitos mínimos), corre también sobre el Capítulo III de las bases (`enBases`), y lo que se contrata se busca en las fichas de homologación, los catálogos y los DIC (`fichas-del-objeto.ts`: consulta; observación solo si las dos frases existen, cada una en su texto). El procedimiento de las otras penalidades se exige también en el requerimiento, salvo en contratos menores. Prueba sin red: `scripts/pruebas/doc31-requerimiento-y-bases.ts`. Pruebas sin IA: `scripts/pruebas/indice-maestro.ts` y `requerimiento-en-conjunto.ts`; con IA y sin escribir en la base: `auditoria-requerimiento.ts`, `contrato-menor.ts` y `criterios-opuestos.ts` |
| `src/lib/evaluacion/proveedores-oece.ts` | Postores en el Buscador de Proveedores del OECE (sanciones, inhabilitaciones, impedimentos). La inhabilitación vigente del Tribunal deja al postor no admitido y rehace puntajes y prelación (`impedimento.ts`, reversible); lo demás informa y consta en el acta. No guarda datos de socios ni familiares. Pruebas sin red: `scripts/pruebas/proveedores-oece.ts` e `impedimento.ts` |
| `src/lib/evaluacion/limites-y-bonificaciones.ts` | Rangos de la oferta y bonificaciones del 5 % y 10 % (César, 11/12/2026): domicilio del RNP, colindancia con los límites del INEI (`colindancia.ts`) y REMYPE registrado por el comité (`/api/evaluations/[id]/remype`; el portal pide CAPTCHA). Cuadro del acta: `plataformas.ts`. Prueba sin red: `scripts/pruebas/bonificaciones-plataformas.ts` |
| `src/lib/evaluacion/matrices-doc22.ts` | Las matrices del documento 22 de César por requisito (55 capítulos, en `matrices-doc22.generado.ts`; se regeneran con `scripts/generar-matrices-doc22.ts`). Cada etapa recibe solo las de lo que piden las Bases. Lo que César respondió después va en `CORRECCIONES` y `LO_POSTERIOR`. Prueba sin IA: `scripts/pruebas/matrices-doc22.ts` |
| `src/lib/evaluacion/expediente.ts`, `actuaciones.ts`, `solicitudes.ts` | El expediente de ofertas según el prototipo de César (12/12/2026): datos del procedimiento y de quien evalúa, decisiones, subsanación, muestras físicas, corrección del postor, oferta baja, negociación (art. 132) y empate. Viaja en `progreso` al crear y queda en `result.expediente`; cada actuación (`/api/evaluations/[id]/actuaciones`) recalcula puntajes y prelación y consta en el acta. Pantallas: `components/app/evaluator/expediente/` (ocho pestañas), `asistente-de-ofertas.tsx`, `lista-de-ofertas.tsx` y `mapa-de-rutas.tsx` (`rutas-de-evaluacion.ts`). `evaluator-wizard.tsx` es solo para /revision-oferta. Vista previa: `/dev/ofertas`. Prueba sin red: `scripts/pruebas/actuaciones-ofertas.ts`. Documento 26 de César (18/12/2026): la calificación se ve por requisito y en obras no se califican equipamiento ni infraestructura (`calificacion-por-requisito.ts`); el Anexo N° 6 va a la admisión solo si la económica es simultánea (bienes), si no a la económica (`apartarPrecio`, `precioDeLaOferta`); el certificado emitido antes de terminar su período no se computa (`emitidoAntesDelFin`, `personal.ts`); el desempate por discapacidad muestra si la acredita (`discapacidad.ts`); en bases, el Capítulo II y el III en dos partes (`bases/secciones.ts`). Prueba sin red: `scripts/pruebas/doc26-ofertas-y-bases.ts`. Las firmas de los anexos de admisión se miran en la imagen, y el código decide quién debía firmar: en consorcio, el pacto lo firma cada integrante y la promesa va con firma digital o legalizada. El Anexo N° 1 se coteja con la vigencia de poder (`firmas-de-admision.ts`; prueba sin IA `scripts/pruebas/firmas-de-admision.ts`). En obras y consultoría de obras, cada contrato del postor y cada certificado del personal clave se comparan con la especialidad y subespecialidad de las Bases según la RD N° 0016-2025-EF/54.01 (`especialidades-de-obra.ts`: **agrega ahí cada tipología nueva**); si no coincide, decide el comité. Lo que no cuadra entre los documentos de un contrato (números y letras, montos distintos) va al comité; el porcentaje de un consorcio anterior es el del integrante del postor actual, leído por código (`participacionEnLasPaginas`). Prueba sin red: `scripts/pruebas/especialidades-de-obra.ts`. Cada contrato de la experiencia se ve en su propia tarjeta (César, 22/12/2026), también en evaluaciones antiguas o con decisión del comité: `experiencia-por-contrato.ts` las separa por código del texto guardado. Prueba sin red: `scripts/pruebas/experiencia-por-contrato.ts`. La ficha sigue la maqueta de César (22/12/2026): `experiencia-legible.ts` une cada contrato con su número, entidad y folios de la lista de documentos y acorta las observaciones solo en pantalla; el acta lleva el texto completo. Vista previa: `/dev/ofertas?caso=experiencia`. Prueba sin red: `scripts/pruebas/experiencia-legible.ts` |
| `src/lib/evaluacion/precalificacion.ts`, `ofertas-definitivas.ts` | La evaluación con precalificación (art. 70.3) va en dos evaluaciones enlazadas: la inicial (`expediente.subetapa: 'inicial'`) termina en la lista de precalificados (`finales.precalificacion`) y la final nace de ella (`precalificacion_de`) con la lista y las Bases ya leídas (`progreso.basesHeredadas`). La subetapa la pone el servidor, no el navegador. Prueba sin red: `scripts/pruebas/precalificacion-ofertas.ts` |
| `src/lib/evaluacion/precio.ts`, `bienes-de-la-oferta.ts`, `puntajes-por-cuenta.ts` | Lo que se cuadra por código en una oferta: el Anexo N° 6 (letras, filas, redondeo, modalidad de pago), los bienes del requerimiento que no lista, y los puntajes por tramos de monto, de tiempo o de porcentaje del personal, con la escala leída del texto de las Bases y no del resumen del modelo. Una sola lectura nunca descalifica: va al comité. Las hojas que el escáner dejó con un texto invisible roto se releen de la imagen (`quitarTextoInvisible`, `lib/ai/ocr-pdf.ts`). Pruebas sin red: `scripts/pruebas/bases-de-medicamentos.ts` y `evaluacion-de-obras.ts` |
| `src/lib/evaluacion/representacion.ts` | El certificado de vigencia de poder buscado por código en la oferta, del postor o de cada integrante del consorcio (matriz de César, doc 22). Si falta, va al comité con los datos para consultar la PIDE: ni «cumple» por la ficha RUC ni «no admitido» de plano. Si está y la evaluación dice que falta, señala la página. Prueba sin red: `scripts/pruebas/vigencia-de-poder.ts` |
| `src/lib/evaluacion/lo-que-dice-el-documento.ts` | Lo que un documento de la oferta dice de sí mismo: certificados emitidos fuera de la acreditación de INACAL (van al comité) y el Pacto de Integridad con el año errado (subsanable). Las ISO de otra empresa no puntúan (`certificadoAjeno`, en `certificaciones.ts`). Matrices de César (doc 22). Prueba sin red: `scripts/pruebas/lo-que-dice-el-documento.ts` |
| `src/lib/evaluacion/componentes-nacionales.ts` | Vaso de Leche: si las Bases piden constancia de siembra, cada insumo nacional necesita la suya y solo cuenta lo acreditado (César, 14/12/2026). Prueba: la misma de la fila anterior |
| `src/lib/evaluacion/bases/desarrollo.ts`, `analisis-en-bloques.ts`, `carta-del-fabricante.ts`, `otras-penalidades.ts` | Documento 25 de César (14/12/2026). Cada observación de las bases se explica al final por partes con subtítulo (el análisis es un solo texto editable: línea en blanco entre partes y primera línea corta = subtítulo), solo con normas y frases que estén en lo que trajo la biblioteca. La carta del fabricante y el procedimiento de las otras penalidades los detecta el código, con su análisis ya escrito. Prueba sin red: `scripts/pruebas/doc25-bases.ts`; del 23 y el 24, `doc23-ofertas.ts` y `doc24-requerimiento.ts` |
| `src/lib/evaluacion/criterios-validos.ts` | Lo que no se observa porque la biblioteca dice que es válido (César, 14/12/2026): las otras penalidades en % de la UIT (requerimiento y bases) y, en la experiencia del postor, el periodo y la forma de acreditar tal como los traen el formato ≤ 8 UIT y las bases estándar. Prueba sin red: `scripts/pruebas/doc24-adicional.ts` |
| `src/lib/evaluacion/papelera.ts` | Eliminar, restaurar y borrar para siempre una evaluación (`eliminada_en`, 0095). A los 30 días se borra sola (`/api/cron/papelera`, `plazo-papelera.ts`). Toda lista nueva de `evaluations` filtra `.is('eliminada_en', null)`. Prueba: `scripts/pruebas/papelera.ts`. Expedientes de ejecución y pliegos de consultas tienen la misma papelera (`eliminado_en`, 0096; `lib/papelera/registros.ts`, el mismo cron): toda lista nueva de `expedientes` o `pliegos_consultas` filtra `.is('eliminado_en', null)`. Prueba (escribe en la base): `scripts/pruebas/papelera-expedientes.ts` |
| `src/lib/ejecucion/` | Expedientes de ejecución contractual (ampliaciones, penalidades, liquidación…). Documento 28 de César (21/12/2026): quién emite qué en `documentoRecomendado` (`matriz.ts`): la DEC sustenta la suspensión con su informe y el acta la firman las partes; la penalidad se comunica al contratista (carta), no se resuelve; el complementario es un contrato nuevo (tipo `contrato`, `piezasDelContrato`). Redactar otra versión no pisa la anterior: queda guardada y se baja con `word?version=`. Las cuentas van en céntimos enteros (`centimos`, `calculos.ts`), las otras penalidades en % de la UIT usan la tabla de `generadores/rutas.ts`, y la auditoría detiene el documento si un monto en cifras y en letras no coincide (`montosQueNoCuadran`). Reducciones y adicionales se miden por el acumulado, en céntimos, con el margen que queda hasta el tope (`reduccionAcumulada`, pregunta `reducciones_previas`). Prueba sin red: `scripts/pruebas/doc28-ejecucion.ts`. Pantalla como el prototipo de César (21/12/2026): cuatro pestañas (`components/app/ejecucion/expediente.tsx`, `paso-datos.tsx`, `paso-resultado.tsx`) y la secuencia documental a la derecha (`secuencia-documental.tsx`); precisiones y destinatario van en `respuestas` (PATCH `/api/expedientes/[id]/actuaciones/[aid]`, sin cobro) y las instrucciones para mejorar el proyecto en el body de `redactar`. «Mis expedientes» como el prototipo (`lista-expedientes.tsx`; el número sale de la ficha leída con `numeroDelContrato`, `ficha.ts`). Vista previa: `/dev/ejecucion` (`ejemplo.ts`; `?ver=inicio`). Documento 30 de César (22/12/2026): el módulo se llama «Ejecución Contractual Inteligente»; siete figuras nuevas en `matriz.ts`, la finalidad del documento (real, simulación, preventivo: `finalidad.tsx`), el resultado en una sola tarjeta (`resultado-del-analisis.tsx`) y el Word con el diseño de A-LexIA (`word?diseno=a-lexia`). Prueba sin red: `scripts/pruebas/doc30-ejecucion.ts` |
| `src/lib/documentos/word.ts` | Salida .docx con la forma de los modelos de César |
| `src/lib/billing/` | Créditos, catálogo de planes, límites |
| `src/components/marca/robots.ts` | Qué robot va en cada módulo. Una página del servidor no puede leer una constante de un archivo `'use client'`: cae en producción y ni los tipos ni la compilación avisan. Antes de publicar pantallas: `scripts/pruebas/valores-de-modulos-cliente.ts` (sin base) |
| `src/lib/voice/live-client.ts` | Cliente de Gemini Live en el navegador |
| `supabase/migrations/` | SQL numerado `NNNN_nombre.sql` (no se aplica solo en el deploy) |
| `scripts/` | Ingesta, reparaciones, diagnósticos (`diagnosticar-pregunta.ts`, `medir-*.ts`) |
| `scripts/pruebas/` | Pruebas: scripts `tsx` contra la base real, con `ok()` y ✅/❌ |
| `docs/` | Especificaciones de César y preguntas pendientes |

`*.generado.ts` (p. ej. `casos-tribunal.generado.ts`, `criterios.generado.ts`)
se generan con scripts desde documentos fuente: no los edites a mano.

## Comandos

```bash
npm run dev                 # http://localhost:3000
npm run typecheck           # tsc --noEmit (app)
npm run typecheck:scripts   # tsc de scripts/
npm run lint
npx tsx scripts/pruebas/<nombre>.ts            # una prueba
npx tsx scripts/apply-migration.ts supabase/migrations/NNNN_x.sql
npx tsx scripts/diagnosticar-pregunta.ts "pregunta"   # qué recupera el chat, sin modelo
npx tsx scripts/medir-respuestas-chat.ts --vueltas 10 --guardar tmp/antes.json
```

No hay test runner ni CI: las pruebas son scripts que imprimen ✅/❌ y usan
`.env.local` (con `override: true`, por Windows). Muchas tocan la base real y
crean usuarios temporales que borran al final.

**Nunca** ejecutes `scripts/db-push.ts` (ya no está en `package.json` y exige un
flag): reaplica todas las migraciones, incluida `0005_reset_data_v2.sql`, que
hace TRUNCATE de datos de producción.

Seguridad (migraciones 0088 y 0089): el navegador ya no escribe en `evaluations`,
`voice_calls` ni `user_surveys`, y en `profiles` solo los datos personales.
Esas escrituras van con `createAdminClient()` después de comprobar el dueño.
Prueba: `npx tsx scripts/pruebas/seguridad-rls.ts`.

Roles y permisos (migración 0092): el acceso al panel lo decide el rol de
`permisos_de_usuario` (`src/lib/auth/permisos.ts`: usuario, soporte,
bibliotecario, administrador, superadmin), no `profiles.is_admin` (que solo
refleja superadmin). En rutas: `usuarioConPermiso('usuarios')` o
`tienePermiso(db, userId, permiso)`. Las herramientas de cada cuenta son las de
su plan más/menos sus ajustes (`herramientasEfectivas`). Las cuentas las crea el
equipo en `/admin/usuarios` (correo + contraseña temporal). «¿Olvidaste tu
contraseña?» (`/auth/recuperar`, `lib/usuarios/recuperacion.ts`) avisa a los
administradores en el panel y, con `RECUPERACION_POR_CORREO=1` y SMTP propio en
Supabase, manda un enlace por correo (`scripts/pruebas/recuperar-clave.ts`). Prueba:
`npx tsx scripts/pruebas/usuarios-y-roles.ts`.

## Convenciones

- Todo en español: nombres de funciones y archivos nuevos (`usarHerramienta`,
  `leerBases`), comentarios, mensajes, commits. Hay código viejo en inglés:
  no lo renombres por renombrar.
- Los comentarios explican **por qué**, con el caso que lo motivó. Escribe así.
- Commits: `feat(área): …` / `fix(área): …` en español, describiendo lo que
  nota el usuario; el cuerpo agrupa por módulo y cita el documento de César.
- Rutas API: `runtime = 'nodejs'`, `dynamic = 'force-dynamic'`, `maxDuration`
  según el trabajo, zod para el body, `supabase.auth.getUser()` al inicio.
  Ver la skill `ruta-api`.
- Cobro: `usarHerramienta(userId, herramienta, …)`; si rechaza,
  `respuestaDeRechazo(r)`. Ver la skill `ruta-api` para no cobrar mal.
- Migraciones: siguiente número libre, RLS en toda tabla nueva. Ver la skill
  `migracion-supabase`.
- Si cambias la recuperación del chat, `scripts/lib/banco-chat.ts` replica esa
  recuperación: actualízala también o las mediciones mentirán.

## Skills del proyecto (`.claude/skills/`)

Propias: `levantar-observaciones`, `migracion-supabase`, `ruta-api`,
`cambio-en-el-chat`, `prueba-de-script`.
Externas (oficiales): `supabase`, `supabase-postgres-best-practices`,
`vercel-react-best-practices`, `web-design-guidelines`. Si una skill externa
contradice este archivo (p. ej. `supabase migration new`), manda este archivo.
