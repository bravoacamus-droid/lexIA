# Generador de requerimientos v4: sprints

Sale de la propuesta v4 de César y de su prototipo (14/12/2026).

| Sprint | Qué incluye | Estado |
| --- | --- | --- |
| 1. Diseño | Inicio nuevo, asistente de cinco pasos, borradores antes de pagar, duplicar, paso de revisión, móvil y modo oscuro | Hecho y probado con una cuenta temporal (14/12/2026) |
| 2. Verificación de fichas | Homologación y catálogo automáticos por ítem, ficha técnica y DIC a mano, historial, avisos R01, R03, R26, R33 a R36 y R38 a R40 | Hecho, falta automatizar ficha técnica y DIC |
| 3. Contenido | Documento para catálogo (hecho, 14/12/2026), consultoría menor con condiciones de la consultoría en general, leer la ficha completa y el DIC, entrevista que pregunta solo lo que falta, el resto de controles, montos de 2027 | Pendiente |
| 4. Salidas | Resumen de decisiones para la DEC, registro de control, matriz de correspondencia, ## Respuestas de César (14/12/2026)

1. **Catálogo electrónico:** la estructura de bienes y servicios en general,
   ajustada: la garantía es la de la ficha-producto, el plazo corre desde la
   aceptación de la orden, no se ponen condiciones fuera de la ficha (a un
   aire acondicionado no se le pide instalación) y no hay experiencia ni
   requisitos de calificación. **Hecho:** `plantillas/catalogo.ts`, derivado
   de los formatos generales. Penalidades y controversias remiten a las
   reglas del acuerdo marco: falta que César lo valide en la app.
2. **Consultoría de hasta 8 UIT:** sí va con el Anexo 2, pero adecuado, y se
   pueden tomar condiciones del formato de procedimientos de selección.
   **Pendiente (sprint 3):** sumar al Anexo 2, como «de corresponder», las
   secciones propias de la consultoría en general.
3. **Obras de hasta 8 UIT:** no hay formato porque no ha visto casos. Si hace
   falta, se adapta el de obras de procedimientos con lo propio de los
   contratos menores. **Por ahora no:** sin casos reales, queda para después
   del sprint 4.
4. **Evaluación de requerimientos:** en un contrato menor valen los 15 años
   (10 en bienes) y el comprobante cancelado para privados. Ya aplicado
   (`evaluacion/criterios-validos.ts`).
