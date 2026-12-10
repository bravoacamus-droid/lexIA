# A-LexIA · preguntas sobre la evaluación de bases (doc 19)

07 de diciembre de 2026. Leímos los tres documentos que enviaste para la
**evaluación de bases**:

- el **18** (para evaluar el requerimiento),
- el **19** (para evaluar las bases),
- las **«Instrucciones del sistema… según tipo y objeto de contratación»**.

El 18 es el que ya está en la evaluación de requerimientos, con sus 60
controles. Ahora también se aplicará al Capítulo III de las bases.

Antes de programar el 19 y las Instrucciones, hay puntos donde los textos
se contradicen entre sí o con la bases estándar. Para cada punto decimos
qué haremos si no nos respondes antes.

> **Respuestas de César (10/12/2026)** — cada punto lleva la suya debajo.
> Pendiente: la serie 8666162 (punto 4) no nos llegó.

---

## 1 · ¿A-LexIA declara la nulidad o solo la advierte?

Las **Instrucciones** dicen que A-LexIA «debe declarar la NULIDAD
ABSOLUTA del borrador». Su dictamen tiene tres salidas: *Aprobado / Con
observaciones / Nulo*.

El **doc 19** dice lo contrario: «reserva la decisión sobre nulidad a la
autoridad competente» (art. 70 de la Ley N.º 32069). Es también lo que
acordamos en tus criterios del 01/12/2026: «posible vicio de nulidad».

> **Mientras tanto:** el dictamen será *Aprobado / Con observaciones /
> Con posible vicio de nulidad*. Nunca dirá «Nulo».

**César:** «A-LexIA solo debe advertir una posible nulidad». Ya es así.

## 2 · ¿Tres o cuatro niveles de gravedad?

El **doc 19, parte III**, usa tres niveles: **Alto** (causales de
nulidad), **Medio** y **Formal**.

El **doc 19, punto 4**, usa cuatro: **Crítico, Alto, Medio y Bajo**, cada
uno con su definición. Son los que ya muestra la pantalla.

> **Mientras tanto:** usamos los cuatro niveles del punto 4. Las causales
> de nulidad de la parte III salen como *Crítico* y lo formal (notas o
> corchetes sin eliminar) como *Bajo*.

**César:** cuatro niveles (Crítico, Alto, Medio y Bajo). Ya es así.

## 3 · Experiencia del postor: la bases estándar no dice lo mismo

Las **Instrucciones** (fase 2 y módulo 1) dicen dos cosas:

- la facturación exigida para calificar tiene un tope de **3 veces la
  cuantía** en todos los casos;
- en **bienes** se cuentan los **últimos 15 años**.

Las bases estándar vigentes dicen otra cosa:

| Bases estándar | Tope para calificar | Periodo |
|---|---|---|
| Bienes (LP) | 3 veces la cuantía | **diez años** |
| Servicios en general | 3 veces | quince años |
| Consultoría en general | **una vez** la cuantía | quince años |
| Obras | **una vez** la cuantía del componente | veinticinco años |

Las **3 veces** de consultoría y de obras son el tope del **factor**
«experiencia adicional». No son el tope del **requisito de calificación**.

> **Mientras tanto:** manda la bases estándar, como en el evaluador de
> requerimientos. ¿Lo confirmas?

**César:** manda la bases estándar: «la forma de acreditar y las
condiciones de acreditar no deben ser modificadas y estos ya fueron
establecidos por la DGA». Ya es así.

## 4 · Los «proyectos» de bases estándar (serie 8666162)

El 19 y las Instrucciones citan dos series:

- la **7614342-1 a -19**, que es la que tenemos completa;
- la **8666162-1 a -28**, que llaman «proyectos». El 19 los vincula a la
  **RM N.º 443-2026-EF/54**.

El 19 pide usarlos «solo como referencia comparativa» mientras no se
confirme que están aprobados.

La serie 8666162 trae nueve formatos que la vigente no tiene. Son los
números **20 a 28**:

- bienes especializados;
- precalificación;
- contratos estandarizados NEC/FIDIC;
- gestión de instalaciones (facility management).

> **¿Ya está aprobada la serie 8666162? ¿Nos pasas sus textos?** Sin
> ellos, esos nueve formatos salen como *No verificable*.

**César:** «Se te pasó todo». **No nos llegaron:** no están entre los
documentos recibidos. Hay que pedírselos de nuevo.

**César (10/12/2026):** los mandó (28 formatos). Son un **proyecto**: «seguramente
para el 2027 serán aprobadas con unos pequeños cambios», y con él trabajó el
doc 19. Medido: en los formatos 1 a 19 coinciden entre el 68 y el 89 % de los
párrafos con la serie vigente.

**Cómo queda** (`src/lib/evaluacion/bases/proyecto-2027.ts`):

- formatos 1 a 19: manda la serie vigente. Lo nuevo del proyecto se muestra
  aparte, solo como información;
- formatos 20 a 28: se cotejan con el proyecto cuando la portada los nombra,
  con el aviso de que no está aprobado.

## 5 · Documentos que no vienen con las bases

Muchos controles del 19 dependen de documentos que no forman parte de las
bases:

- la estrategia de contratación (por ejemplo, para sustentar un factor
  facultativo);
- la evidencia de mercado;
- el pliego absolutorio;
- los pronunciamientos;
- las bases integradas.

> **Mientras tanto:** esos controles salen *No verificable*, con el nombre
> del documento que falta. ¿Te sirve que, además, se puedan subir esos
> documentos junto con las bases?

**César:** al evaluar las bases no se van a subir la estrategia de
contratación, la evidencia de mercado ni el pliego absolutorio.
**Hecho:** los controles que solo se comprueban con ellos pasan a
*No aplica* y dicen con qué se comprueban; la revisión no los pide
(`contraste-de-las-bases.ts`, `evaluar-indice.ts`, `revision.ts`).

## 6 · Puntos sueltos

1. **Desempeño del proveedor (FUP).** El 19 lo da como factor obligatorio
   en obras y en consultoría de obras, pero no tiene sección propia.
   ¿Qué debemos revisar?
2. **120 horas de capacitación.** Las Instrucciones lo ponen como tope
   fijo en servicios en general. El 19 lo aplica solo «cuando la
   plantilla lo establece» y también lo menciona en mantenimiento vial.
   *Mientras tanto: solo donde lo diga la plantilla.*
3. **9 350 UIT.** El umbral aparece en tres factores. Solo uno dice
   «mayor a». *Mientras tanto: estrictamente mayor en los tres.*
4. **Monitoreo y control.** Aparece la cifra «25 puntos», pero no queda
   claro a qué corresponde.
5. **Plan de ejecución BIM.** Los tramos (100 %, ≥75 %, ≥50 %, <50 %) no
   tienen puntos asignados, salvo <50 % = 0. ¿Cuántos puntos tiene cada
   tramo?
6. **Mantenimiento vial: experiencia adicional del personal clave.** Las
   Instrucciones dicen «como mínimo 2 profesionales». El 19 da como
   opciones de plantilla «2 profesionales» o «la mitad del personal
   clave». ¿Cuál se exige?

**César:**

- a) Verificar sanciones, inhabilitaciones, penalidades y posibles
  impedimentos en el buscador de proveedores del OECE
  (https://apps.osce.gob.pe/perfilprov-ui/). Es del evaluador de
  ofertas, donde se conoce el RUC del postor: **pendiente**, ver si la
  página se puede consultar sin captcha.
- b) Las horas de capacitación, máximo en calificación y en factores,
  contra la bases estándar. **Hecho por código** (`capacitacion.ts`):
  servicios ≤ 120 horas en calificación; consultoría en general ≤ 360 en
  el factor; expertos ≥ 80 por capacitación; en los demás formatos, la
  capacitación del personal clave como requisito de calificación no está
  prevista.
- c) a f) Según la bases estándar y las resoluciones del Tribunal,
  opiniones y pronunciamientos. **Hecho:** quitamos los criterios
  propios (p. ej. «la cuantía igual queda fuera» en el umbral de 9 350
  UIT); el Capítulo IV se juzga con los corchetes del estándar y las
  fuentes de la biblioteca.

## 7 · Factores con «NO CORRESPONDE» en el cuadro resumen

El doc 19 pide que todo factor facultativo no elegido se **elimine** del
capítulo y del cuadro resumen. Pero la bases estándar vigente ofrece en
cada fila del cuadro «[…] puntos / **NO CORRESPONDE**», como si escribirlo
fuera una forma válida de no elegirlo.

Pasa en la práctica. En las bases integradas de obras que nos diste
(LP abreviada, segunda convocatoria), el cuadro tiene **10 factores** con
«NO CORRESPONDE».

> **Mientras tanto:** sale un solo hallazgo de prioridad *Media* por
> cuadro, con la lista de factores. ¿Lo dejamos así, lo bajamos a *Bajo*
> o no lo marcamos?

**César:** se deja así.
