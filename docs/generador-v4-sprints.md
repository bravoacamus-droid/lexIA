# Generador de requerimientos v4: sprints

Sale de la propuesta v4 de César y de su prototipo (14/12/2026).

| Sprint | Qué incluye | Estado |
| --- | --- | --- |
| 1. Diseño | Inicio nuevo, asistente de cinco pasos, borradores antes de pagar, duplicar, paso de revisión, móvil y modo oscuro | Hecho y probado con una cuenta temporal (14/12/2026) |
| 2. Verificación de fichas | Homologación y catálogo automáticos por ítem, ficha técnica y DIC a mano, historial, avisos R01, R03, R26, R33 a R36 y R38 a R40 | Hecho, falta automatizar ficha técnica y DIC |
| 3. Contenido | Hecho (14/12/2026): documento para catálogo, consultoría menor con condiciones de la consultoría en general, controles R07, R10, R16, R17 y R24 sobre el documento, aviso cuando falta la UIT del año, el DIC leído entero (15 de 16 rubros) con el control R09, la entrevista que pregunta solo lo que falta. Falta: la ficha técnica completa (SEACE, del OECE, sin permiso), el DIC de seguros (escaneado), la UIT de 2027 (aún no publicada) | Casi hecho |
| 4. Salidas | Resumen de decisiones para la DEC, registro de control, matriz de correspondencia, verificación de fichas en Evaluar, casos B01 a B28 como simulación | Pendiente |

## Respuestas de César (14/12/2026)

1. **Catálogo electrónico:** la estructura de bienes y servicios en general,
   ajustada: la garantía es la de la ficha-producto, el plazo corre desde la
   aceptación de la orden, no se ponen condiciones fuera de la ficha (a un
   aire acondicionado no se le pide instalación) y no hay experiencia ni
   requisitos de calificación. **Hecho:** `plantillas/catalogo.ts`, derivado
   de los formatos generales. Penalidades y controversias remiten a las
   reglas del acuerdo marco: falta que César lo valide en la app.
2. **Consultoría de hasta 8 UIT:** sí va con el Anexo 2, pero adecuado, y se
   pueden tomar condiciones del formato de procedimientos de selección.
   **Hecho:** `plantillas/consultoria-menor.ts` (tipo M04), derivada del
   Anexo 2: entregable que no se apaga, asistencia técnica y soporte
   metodológico como accesorias, conformidad por validaciones o revisiones
   de la consultoría y plazo para respuestas «de corresponder». Sigue
   siendo contrato menor (se cobra como tal).
3. **Obras de hasta 8 UIT:** no hay formato porque no ha visto casos. Si hace
   falta, se adapta el de obras de procedimientos con lo propio de los
   contratos menores. **Por ahora no:** sin casos reales, queda para después
   del sprint 4.
4. **Evaluación de requerimientos:** en un contrato menor valen los 15 años
   (10 en bienes) y el comprobante cancelado para privados. Ya aplicado
   (`evaluacion/criterios-validos.ts`).

## Controles de la propuesta v4

Los 40 controles están en la instrucción v4 de César, apartado 10. Solo
avisan: nunca bloquean ni corrigen.

| Dónde | Controles |
| --- | --- |
| Expediente, antes de generar (`fichas/reglas.ts`) | R01 (también cuando falta la UIT del año), R03, R09 (lo que exige el DIC va en la oferta), R26, R33 a R36, R38 a R40 |
| Documento armado (`controles-del-documento.ts`) | R07 marca, modelo u origen · R10 entregas que no suman lo pedido · R16 otra penalidad sin cálculo o sin procedimiento · R17 pagos que no suman 100 % · R24 datos por confirmar, marcas o instrucciones que quedaron |
| Sin hacer | Los que piden juicio o datos que el generador no tiene: R02, R04 a R06, R08, R11 a R15, R18 a R23, R25, R27 a R32, R37. Varios los ve la revisión con IA; otros son del flujo de la DEC (sprint 4) |

## El DIC leído entero (14/12/2026)

Los 16 PDF de la lista de César se pasan a texto con
`scripts/generar-dic-texto.ts <carpeta>` y quedan en
`fichas/dic-texto.generado.ts`, con página y parte (requisitos del proveedor,
calidad del bien, otras condiciones). Los PDF no se guardan en el repositorio.
`fichas/dic-texto.ts` busca el bien y la pantalla muestra el pasaje con el
enlace a su página. La persona elige el de su bien («Es el de mi bien»).
No se asigna por código qué requisito es de qué fila: los cuadros cambian de
un rubro a otro y saldría mal. Si el pasaje elegido es de requisitos y exige
un documento, R09 avisa que va en la oferta. El de seguros (rubro 15) está
escaneado y se sigue cotejando a mano. Cuando salga una versión nueva: se
cambia en `rubros-dic.ts` y se vuelve a correr el script.

## La entrevista que pregunta solo lo que falta (14/12/2026)

Apartado 4 de la instrucción v4. En el borrador, la tarjeta «Lo que falta»
(`nuevo/entrevista-adaptativa.tsx`) hace de una a tres preguntas por turno.
Salen del mismo índice de pendientes (`entrevista-adaptativa.ts`), sin IA:

- Orden de César: qué se contrata, qué apartados «de corresponder» van,
  cantidades, lugar, plazos, responsabilidades, conformidad y pago.
- Un apartado «de corresponder» sin nada escrito se pregunta entero antes
  que sus datos. Si no corresponde, se quita y no se pregunta lo de dentro.
- Cerradas y mixtas con las alternativas del formato, abiertas con su
  casilla, documentales para los cuadros y de contraste para R10, R16 y R17
  (estas van solas en su turno).
- «Aún no lo sé» la aparta sin escribir «No corresponde». Lo aplazado y los
  apartados confirmados se recuerdan en el navegador para reanudar sin
  repetir.

## El generador que se arma solo (reunión con César, 15/12/2026)

César: «sigue siendo manual, uno a uno, igual que hacerlo en un papel». Su
prototipo v5 tampoco lo resuelve (no usa IA: solo reconoce rótulos «X:» y no
redacta), así que esto es nuestro:

- Al crear el requerimiento desde el asistente se genera solo, también si se
  adjuntó un proyecto: se reparte tal cual en el formato, lo que no cabe entra
  como apartado propio (la «clasificación del tipo de envío») y el resto se
  redacta con el proyecto como fuente (`generacion.ts`, `distribuidor.ts`).
- Reglas por la naturaleza de lo que se contrata (`naturaleza.ts`, sin IA):
  vehículo (sin embalaje, rotulado ni transporte; garantía propuesta por
  kilometraje), mensajería (envío local, regional y nacional; notificación del
  art. 21 del TUO de la Ley N° 27444), productos farmacéuticos, alimentos,
  limpieza y vigilancia. Apagan o encienden sin preguntar, con su motivo, y
  dan criterios a la redacción para desarrollar las actividades como
  procedimiento.
- Las decisiones de política de la Entidad (adelantos, confidencialidad,
  MYPE, consorcio) se muestran aparte y plegadas.
- Prueba: `scripts/pruebas/generador-automatico.ts` (sin IA) y `--ia` con un
  TDR viejo de mensajería y una camioneta inventados.

## El proyecto entero, tal cual (17/12/2026)

Con un TDR real de mensajería de César (cargado en su cuenta, ya con la
estructura nueva de «Servicios en general») se perdían 124 de 252 párrafos y
los cuadros llegaban como palabras sueltas. Ahora no se pierde nada:

- El Word se lee con sus cuadros (`documentos/word-con-cuadros.ts`) y en el
  Word de salida un cuadro es una tabla (`textoAPiezas`), también dentro de
  un apartado en lista.
- El modelo ya no reescribe: dice qué párrafos (por número) van a cada
  apartado y el código los copia completos (`parrafos-del-proyecto.ts`).
- Lo que el código decide solo: lo que el proyecto dice «No aplica» bajo el
  título de una sección (también para sus hijas), los cuadros que caben por
  el nombre de sus columnas y los apartados propios que repetían una sección
  del formato. El modelo, además, marca las alternativas del formato que el
  proyecto ya elegía (modalidad de pago, subcontratación…).
- Lo que nadie ubicó pasa por un segundo reparto y, si aun así no tiene
  sitio, queda en «Otras disposiciones del proyecto (revisar)» con su
  subtítulo. Una comprobación final lo asegura.
- Prueba sin IA: `scripts/pruebas/proyecto-completo.ts`.

## Contenido mínimo y datos de la entidad (17/12/2026)

César puso de ejemplo un requerimiento con 57 apartados sin completar y
respondió que «Generar» debe armar el requerimiento «considerando el
contenido mínimo de la estructura». Al generar, lo que ni el relato ni el
proyecto mencionan y no es contenido mínimo queda fuera, con un botón
«Incluir» (`repartirDecisiones` en `generacion.ts`); no se apaga lo escrito a
mano ni nada si el modelo no respondió. Al crear o abrir un requerimiento se
traen de los anteriores de la persona los datos de la entidad y la fecha
(`datos-de-la-entidad.ts`). Pruebas: `contenido-minimo.ts` y
`datos-de-la-entidad.ts`.

## El encargo de la consultoría de obra (23/12/2026)

De la v5 de César (15/12/2026): su primera decisión es qué se encarga. El
formato ya tenía los seis servicios, pero había que elegirlo siempre a mano.
Ahora se reconoce por la denominación o el relato (`consultoria-de-obra.ts`),
sin IA, y se propone para confirmar, con su pregunta y sus cuidados de la v5.
Con 131 denominaciones reales de pronunciamientos se reconoció bien en 117; casi todas las
demás eran obras con diseño, una compra o no lo decían. La subespecialidad de un camino
vecinal no se decide: depende del tráfico.

## El encargo del mantenimiento vial (23/12/2026)

Las bases separan tres casos: solo el plan de gestión vial, solo la prestación,
o los dos (rutas VPL, VEJ y VMI de la v5). El documento salía siempre como
prestación. Ahora se reconoce por el nombre o el relato (`encargo-vial.ts`), sin
IA, y se propone para confirmar. Al formato le faltaban el cuadro de tipo,
longitud y ubicación, el sistema de entrega y el periodo de valorización.
Medido con nombres reales de la biblioteca; dos que salían mal (el expediente de un
mantenimiento y su responsable técnico) quedaron como prueba. «Gestión y
conservación por niveles de servicio» no se decide: el nombre no dice si
incluye el plan.

Por preguntar a César: el formato consigna «No aplica» en el sistema de entrega
y las bases piden elegir entre diseño de la operación y mantenimiento o gestión
de instalaciones. Mientras tanto: el plan lleva el primero (129.d), la prestación
«No aplica», y con los dos juntos lo elige la Entidad.

## El concurso arquitectónico (24/12/2026)

Rutas ARQSD, ARQFD y ARQDC de la v5. César no da un formato propio: manda usar
el de consultoría de obra para solo diseño y para formulación y diseño, y el de
diseño y construcción para lo demás, con lineamientos, programa de necesidades,
restricciones del predio y desempeño. Son dos tipos nuevos en el asistente (P13
y P14) con plantillas derivadas (`plantillas/concurso-arquitectonico.ts`). Del
Reglamento se suman el sustento del área usuaria, el límite a obras urbanas,
edificaciones y afines cuando se construye, y las innovaciones del artículo 174.

Por preguntar a César, en el diseño: (1) las bases del concurso acreditan la
experiencia del consultor con actas de recepción y liquidaciones de obra, y su
formato de consultoría, con conformidades y comprobantes; (2) una nota de las
bases pide también residente de obra y otra solo el jefe del expediente.
Mientras tanto: lo de su formato, y el residente se avisa.

(Hecho el 24/12/2026, ver al final; el borrador por secciones no.) Faltaba: las pantallas como las del prototipo (portada, cinco objetos, 37
tipos, preguntas por tipo, borrador corto con los seis estados) y las rutas de
la v5 que siguen pendientes.

## Obra con operación y gestión de instalaciones (24/12/2026)

Los dos formatos con operación y mantenimiento que faltaban de la v5.

- **Diseño, construcción, operación y mantenimiento** (P15): el formato de
  diseño y construcción, completado con el período, los niveles de servicio, el
  estado en que se devuelve el activo, el contrato estandarizado, la experiencia
  en operación y la capacidad económica. De las bases estándar de obras, solo
  las del contrato estandarizado (desde S/ 79 000 000) recogen este sistema.
- **Gestión de instalaciones** (P16): situación actual, inventario, niveles de
  servicio, accesos, custodia y transición. Reconoce si se contrata solo el
  diseño, solo la prestación o los dos, y de ahí salen el sistema de entrega, la
  valorización y el pago.

El contrato estandarizado queda fuera en instalaciones si nadie lo menciona. Un
mantenimiento aislado de equipos sigue en servicios en general.

Preguntas para César:

1. Obra con operación por menos de S/ 79 000 000: el Reglamento la admite, pero
   ninguna base estándar de obras por debajo de ese monto la recoge. Mientras
   tanto se avisa y se manda a confirmar con la DEC.
2. Experiencia en gestión de instalaciones: las bases dicen quince años en el
   requisito y veinticinco en los servicios periódicos. Mientras tanto, quince
   en los dos, como en servicios en general.

## Pantallas como el prototipo (24/12/2026)

- La página del generador es el paso 1: portada con «Describir mi necesidad» y
  «Adjuntar documento», tres vías, cinco objetos y el tipo en un desplegable;
  debajo, los requerimientos recientes.
- Los 38 tipos del prototipo en `prestaciones.ts`, más la consultoría menor. El
  tipo deja elegido en el formato lo que ya dice (llave en mano, plan vial,
  supervisión de obra…).
- Paso 2: insumos, pregunta y datos de cada tipo, y antecedentes, justificación
  y objetivos específicos. Lo escrito va al borrador con su nombre.
- Paso 3: validaciones de la prestación (pendiente, confirmado, observado) y su
  evidencia. No salen en el documento; la revisión avisa lo que falta.
- No se hizo: el borrador con una sección a la vez (consultado a César, sin
  respuesta) y el selector de «Modelo de referencia», que en el prototipo es
  «para simulación».

## El tipo elegido manda sobre el nombre (24/12/2026)

Se armó el documento de cada uno de los 39 tipos, sin IA, con nombres que no
dicen por sí solos de qué se trata. Lo que se corrigió:

- Gerente de proyecto y evaluador experto: cada uno con su cuadro; salían los
  dos. Al gerente ya no se le prohíbe subcontratar si el nombre no dice
  «gerente».
- Equipamiento médico: se propone «llave en mano con mantenimiento», que es
  obligatorio (Reglamento, art. 129.b), y se avisa si se elige otro sistema.
- Pago: un servicio de 365 días calendario ya propone pago mensual; el
  suministro periódico, por entrega; el servicio por resultado, no cada mes solo
  por durar. «Según demanda» son precios unitarios.
- La descripción libre reconoce gerentes, expertos, subasta inversa y
  comparación de precios si se nombran, y la supervisión de un proyecto de
  inversión, que salía como servicio.

Comprobado también con la fecha en enero de 2027: sin la UIT del año, la app
avisa que no pudo comprobar el tope de 8 UIT. **Falta cargar la UIT 2027** en
`rutas.ts` cuando salga el decreto (el 24/12/2026 no se encontró publicado).

## El borrador como documento (28/12/2026)

César: «a este módulo le falta mejorar bastante». Medido: el borrador era una página de
30 000 píxeles con 86 casillas y 537 botones, y el documento no se veía.

- [x] El borrador se lee como el Word, con lo que falta resaltado y editable en su sitio.
- [x] «Completar el siguiente»: escribe, Enter, y pasa al otro.
- [x] Lo que la redacción dejó por precisar se cuenta en el índice y en la revisión.
- [ ] Que César lo pruebe y diga qué más echa en falta.
