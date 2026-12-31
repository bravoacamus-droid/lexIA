/**
 * Lo que se cambió de la guía de ofertas de César al pasarla a la app
 * (`generar-fichas-de-ofertas.ts`), tras leer sus fuentes el 30/12/2026.
 */

/** Citadas en la guía y ausentes de la biblioteca: R resolución, P pronunciamiento, O opinión. Si se cargan, se leen, se quitan de aquí y se regenera. */
export const FUERA_DE_LA_BIBLIOTECA = new Set<string>([]);

export interface Ajuste {
  ficha: string;
  /** La frase de la guía, ya sin enlaces ni negritas. «⟨nombre⟩» es un lugar, una entidad o una marca que no se copia aquí. */
  dice: string;
  /** Lo que dice la fuente. Vacío: se quita. */
  ahora: string;
  /** Cambia el renglón entero, no solo la frase. */
  entera?: boolean;
}

export const AJUSTES: Ajuste[] = [
  { ficha: 'desafectacion_impedimento', dice: 'Hay una precisión importante respecto del análisis anterior: el criterio', ahora: 'El criterio' },
  { ficha: 'desafectacion_impedimento', dice: 'del mismo tipo de objeto y con la misma entidad. Comprueba', ahora: 'del mismo tipo de objeto y con la misma entidad (Opinión N° D000048-2026-OECE-DTN). Comprueba' },
  { ficha: 'desafectacion_impedimento', dice: 'interpreta que se requieren perfeccionamiento y ejecución. El Tribunal utilizó esa interpretación en la Res. N° 4245-2026-TCP-S5.', ahora: 'interpreta que se requieren perfeccionamiento y ejecución.' },
  { ficha: 'desafectacion_impedimento', dice: 'La Res. N° 4245-2026-TCP-S5 consideró insuficientes', ahora: '| Solo hay buena pro, contrato firmado u orden emitida → Verifica también la ejecución (Opinión N° D000057-2025-OECE-DTN). Hay un criterio menos estricto: en la Res. N° 4245-2026-TCP-S5, un procedimiento sancionador, la mayoría de la Sala dio por configurada la desafectación con los contratos menores registrados; que las órdenes no probaban la ejecución ni el período lo sostuvo solo el voto en discordia. Si el caso depende de esto, decide el comité.', entera: true },
  { ficha: 'desafectacion_impedimento', dice: 'Res. N° 4245-2026-TCP-S5 · Procedimiento sancionador', ahora: '| Res. N° 4245-2026-TCP-S5 · Procedimiento sancionador → La mayoría tuvo por configurada la desafectación con los contratos menores registrados y declaró no ha lugar a la sanción. La exigencia de probar la ejecución efectiva está en el voto en discordia: no se cita como criterio de la Sala.', entera: true },
  { ficha: 'desafectacion_impedimento', dice: ', y usa la Guía práctica de ⟨nombre⟩, apartado 1.6, para localizar casos y verificar sus fundamentos.', ahora: '.' },
  { ficha: 'dj_datos_postor', dice: ' Usa la Guía práctica de ⟨nombre⟩, apartado 1.1,', ahora: ' ' },
  { ficha: 'dj_datos_postor', dice: 'El tablero compartido se refiere a calificación y factores de evaluación. El documento de funcionalidades orienta la forma de reportar el hallazgo en el módulo EVALUAR.', ahora: '' },
  { ficha: 'certificado_planta', dice: 'La Guía práctica de ⟨nombre⟩, caso 058', ahora: 'Anotar «No aplica» en las operaciones de selección y clasificación no invalida el certificado si la lista de verificación lo explica por el proceso del producto: así lo resolvió, por mayoría, la Res. N° 2753-2026-TCP-S3. Comprueba la operación concreta y la justificación del organismo inspector.', entera: true },
  { ficha: 'certificado_planta', dice: 'Pronunciamiento N° 153-2025/OSCE-DGR', ahora: '', entera: true },
  { ficha: 'pacto_integridad', dice: 'La Guía práctica de ⟨nombre⟩, caso 010', ahora: '- Admisión confirmada. En la Res. N° 8116-2026-TCP-S1 la Sala entendió que esa expresión comprende la ejecución contractual y que no hacía falta subsanar. En el mismo sentido, la Res. N° 7024-2026-TCP-S4: la diferencia es terminológica.', entera: true },
  { ficha: 'pacto_integridad', dice: 'La guía también identifica la Res. N° 7259-2025-TCP-S3', ahora: 'Omitir las notas al pie del formato no invalida el Pacto (Res. N° 6485-2026-TCP-S1).', entera: true },
  { ficha: 'pacto_integridad', dice: 'incluida la no admisión si el defecto afecta ese control, y ordenar', ahora: 'incluida la no admisión, sin medir la incidencia del dato inexacto ni apartarlo para ver si se cumple con el resto, y ordenar' },
  { ficha: 'representacion', dice: ' Usa la Guía práctica de ⟨nombre⟩ para localizar casos y verifica sus fundamentos decisorios en la resolución original.', ahora: '' },
  { ficha: 'representacion', dice: 'Límite de la casuística.', ahora: 'La designación del representante común se hace en la promesa de consorcio: no se le pide un DNI o un poder adicional que las Bases no exigen (Res. N° 614-2026-TCP-S3). La gerencia general administra y representa a la empresa (Res. N° 8405-2026-TCP-S2). En la Res. N° 9976-2026-TCP-S5, lo de la antigüedad de la vigencia de poder es la posición de la Entidad, no un criterio de la Sala.', entera: true },
  { ficha: 'promesa_consorcio', dice: 'Casuística de la Guía práctica de ⟨nombre⟩.', ahora: 'El error en el nombre de la entidad se subsana por el numeral 78.1 (Res. N° 993-2026-TCP-S2). No es obligatorio precisar en la promesa quién aporta la experiencia (Res. N° 1078-2026-TCP-S2). La promesa subsanada con firmas digitales de otra fecha sigue siendo el mismo documento (Res. N° 7757-2025-TCP-S1), y la legalización de las firmas puede ser posterior a la presentación de ofertas si el acuerdo no cambia (Res. N° 7897-2026-TCP-S1).', entera: true },
  { ficha: 'acreditacion_tecnica_bien', dice: 'La Guía práctica de ⟨nombre⟩ identifica otros casos', ahora: '', entera: true },
  { ficha: 'acreditacion_tecnica_bien', dice: 'La Sala consideró sustancial el defecto y revocó la admisión de ofertas en el ítem.', ahora: 'La Sala consideró sustancial el defecto y tuvo por no admitida esa oferta. La otra del ítem quedó fuera por un motivo distinto: no precisaba el tipo de componente.' },
  { ficha: 'muestras', dice: 'La Guía práctica de ⟨nombre⟩, caso 087', ahora: 'Si la prueba usó una norma de ensayo que no correspondía a la que pedían las Bases, se repite con la metodología publicada (Res. N° 8725-2026-TCP-S1).', entera: true },
  { ficha: 'registro_sanitario', dice: 'La Guía práctica de ⟨nombre⟩ identifica', ahora: 'Que el registro diga «enriquecido» donde las Bases dicen «fortificado», o al revés, no convierte al producto en otro (Res. N° 1053-2026-TCP-S6).', entera: true },
  { ficha: 'haccp', dice: 'dispuso incorporar en la integración definitiva del caso el certificado vigente o la resolución que lo otorga, a nombre del fabricante. Esa alternativa debe', ahora: 'trata unas bases que admitían el certificado vigente o la resolución que lo otorga, a nombre del fabricante, y precisó que la línea de producción puede ser la del producto o una en la que esté comprendido. Esas alternativas deben' },
  { ficha: 'haccp', dice: 'Dispuso incorporar la alternativa certificado oficial vigente o resolución que lo otorga, a nombre del fabricante.', ahora: 'Dispuso precisar la línea de producción: la del producto o una en la que esté comprendido.' },
  { ficha: 'haccp', dice: 'La Guía práctica de ⟨nombre⟩ identifica además', ahora: 'La resolución que estaba vigente al presentar la oferta cumple, aunque venza después (Res. N° 2753-2026-TCP-S3).', entera: true },
  { ficha: 'saneamiento_ambiental', dice: 'Guía práctica aportada, caso 078', ahora: '| Resolución N° 7392-2026-TCP-S1 → Había dos reservorios operativos, de 300 m³ y 150 m³, y se acreditó solo uno. La Sala confirmó la no admisión: aceptar después el que faltaba sería completar la oferta fuera de plazo. → Sirve para detectar una cobertura parcial y no se trata como subsanable.', entera: true },
  { ficha: 'leche_cruda', dice: 'del apartado de admisión del caso revisado, la autorización SENASA de procesamiento primario.', ahora: 'la autorización SENASA de procesamiento primario para un ítem de hojuelas precocidas fortificadas, por ser un producto industrializado. No trató la leche cruda.' },
  { ficha: 'formacion_academica', dice: 'bienes con documentación académica del supervisor', ahora: 'bienes con documentación académica del capacitador' },
  { ficha: 'formacion_academica', dice: 'El Tribunal resolvió un procedimiento sancionador por incumplimiento de esa obligación contractual previa a la firma.', ahora: 'El Tribunal resolvió un procedimiento sancionador: no se perfeccionó el contrato porque no se acreditó el tiempo de experiencia del capacitador ni el pago del seguro, no por su formación.' },
  { ficha: 'calificaciones_adicionales_personal', dice: ' En la revisión de las bases verificó la necesidad de precisar el grado adicional por cargo, retirar la expresión abierta «otros relacionados al objeto de la contratación» y ajustar la asignación por profesional.', ahora: ' No acogió el pedido de retirar el factor y mantuvo el puntaje por profesional; de oficio dispuso precisar el grado por cargo y retirar la expresión abierta «otros relacionados al objeto de la contratación».' },
  { ficha: 'gestion_procura', dice: 'La Sala dejó sin resolver el petitorio de fondo tras declarar la nulidad.', ahora: 'El vicio se comprobó en otros factores con guía; la gestión de procura no se analizó.' },
  { ficha: 'capacitaciones_postor', dice: 'Examina un factor de capacitación ofertada al personal de la entidad, con horas, materia y condiciones de impartición.', ahora: 'Examina un factor de capacitación ofertada a los trabajadores que designa la entidad, con horas, materia y condiciones de impartición.' },
  { ficha: 'anexo_6_economica', dice: ' Distinguió el error de cálculo de una modificación del precio ofertado.', ahora: ' Precisó que corregir la operación puede variar el precio total, y que lo que no cambia son los precios parciales y unitarios.' },
  { ficha: 'anexo_6_economica', dice: 'Dispuso incorporar solo el formato de Anexo N° 6 correspondiente a la modalidad de pago y precisó su presentación en el módulo económico del procedimiento analizado.', ahora: 'Dispuso que el Anexo N° 6 se presente solo en el módulo económico; el formato es el de la modalidad de pago del procedimiento.' },
  { ficha: 'medicamentos_dispositivos', dice: 'Pronunciamientos N° 547-2024/OSCE-DGR y N° 169-2025/OSCE-DGR — registro', ahora: 'Pronunciamiento N° 169-2025/OSCE-DGR — registro' },
  { ficha: 'medicamentos_dispositivos', dice: 'Recogen la continuidad', ahora: 'Recoge la continuidad' },
  { ficha: 'medicamentos_dispositivos', dice: 'Los pronunciamientos N° 547-2024/OSCE-DGR y N° 169-2025/OSCE-DGR recogen', ahora: 'El Pronunciamiento N° 169-2025/OSCE-DGR recoge' },
  { ficha: 'experiencia_adicional_personal', dice: 'En ⟨nombre⟩, se discutió', ahora: 'Se discutió' },
  { ficha: 'experiencia_adicional_personal', dice: 'Las dos decisiones de ⟨nombre⟩ muestran', ahora: 'Las dos decisiones muestran' },
  { ficha: 'gestion_riesgos', dice: 'La posición de la entidad de ⟨nombre⟩', ahora: '', entera: true },
  { ficha: 'planificacion_detallada', dice: ', supervisión de obra en ⟨nombre⟩', ahora: ', supervisión de obra' },
  { ficha: 'planificacion_detallada', dice: 'En ⟨nombre⟩ sí se verificaron la posición de la entidad y el criterio de la Sala sobre el uso del factor por un comité. ', ahora: '' },
  { ficha: 'tecnologia_innovacion', dice: 'En ⟨nombre⟩, la entidad defendió', ahora: 'La entidad defendió' },
  { ficha: 'calificaciones_postor', dice: ', reseñada en un informe posterior del ⟨nombre⟩', ahora: '' },
  { ficha: 'calificaciones_postor', dice: ' Este criterio se pudo verificar a través del informe del ⟨nombre⟩.', ahora: '' },
  { ficha: 'pacto_integridad', dice: ' La primera lectura queda sujeta a verificación del fallo íntegro y a comparar el texto completo.', ahora: '' },
  { ficha: 'gestion_riesgos', dice: ', consultoría de obras en ⟨nombre⟩', ahora: ', consultoría de obras' },
  { ficha: 'servicios_repuestos', dice: 'si ⟨nombre⟩ vale 6 puntos y ⟨nombre⟩ vale 4, acreditar únicamente ⟨nombre⟩ da 6 de 10', ahora: 'si una localidad vale 6 puntos y otra vale 4, acreditar únicamente la primera da 6 de 10' },
  { ficha: 'sistema_gestion_calidad', dice: 'En una contratación del ⟨nombre⟩, el alcance exigido', ahora: 'El alcance exigido' },
  { ficha: 'sistema_gestion_calidad', dice: 'en el caso ⟨nombre⟩ fue entre', ahora: 'en ese caso fue entre' },
  { ficha: 'bonificacion_mype', dice: 'El punto resuelto concernía a la declaración de datos y el consorcio no había solicitado el 5 %.', ahora: 'El punto resuelto era la declaración de datos: la bonificación del 5 % no era materia de análisis, y la Sala dejó constancia de que se apartaba de otra resolución.' },
  // Tras leer las fuentes que se cargaron el 30/12/2026.
  { ficha: 'dj_datos_postor', dice: 'La Res. N° 3179-2022-TCE-S4, fundamentos 22 a 25, distinguió', ahora: 'La Res. N° 3179-2022-TCE-S4, fundamentos 18 a 25, distinguió' },
  { ficha: 'saneamiento_ambiental', dice: 'En el Pronunciamiento N° 042-2024/OSCE-DGR, la integración precisó la limpieza y desinfección de reservorios para un ítem específico.', ahora: 'En el Pronunciamiento N° 042-2024/OSCE-DGR, el OSCE consideró excesivo pedir el certificado con la oferta y lo pasó a los requisitos para perfeccionar el contrato.' },
  { ficha: 'saneamiento_ambiental', dice: 'Pronunciamientos N° 019-2022/OSCE-DGR y N° 042-2024/OSCE-DGR', ahora: '| Pronunciamientos N° 019-2022/OSCE-DGR y N° 042-2024/OSCE-DGR → En los dos, el OSCE suprimió el certificado de los documentos de admisión y lo pasó a los requisitos para perfeccionar el contrato. → Si las bases definitivas lo dejaron para el perfeccionamiento, que falte en la oferta no afecta la admisión.', entera: true },
  { ficha: 'medicamentos_dispositivos', dice: 'Resolución N° 00052-2022-TCE-S1 — compra corporativa', ahora: '| Resolución N° 00052-2022-TCE-S1 — compra corporativa de productos farmacéuticos → Declaró infundada la apelación y confirmó la buena pro del ítem. El análisis se hizo con el DIC y las bases de esa subasta. → Su resultado no autoriza a trasladar automáticamente un medio probatorio a un ítem con reglas distintas.', entera: true },
  { ficha: 'experiencia_postor', dice: 'Descalificó a una empresa La Sala consideró', ahora: 'Descalificó la oferta y revocó la buena pro. La Sala consideró' },
  { ficha: 'infraestructura', dice: 'transporte de bienes del ⟨nombre⟩ de la ⟨nombre⟩', ahora: 'transporte de bienes' },
  { ficha: 'componentes_nacionales', dice: 'Resolución N° 1868-2019-TCE-S3, régimen anterior', ahora: '| Resolución N° 1868-2019-TCE-S3, régimen anterior → El cuadro incluía puntos para el tramo de 90 % a 95 %, pero la Sala no se pronunció sobre ese tramo: declaró improcedente el recurso y puso los defectos de las bases en conocimiento del titular de la entidad. No sirve para autorizar puntos por el mínimo.', entera: true },
  { ficha: 'preferencia_consumidores', dice: 'Resolución N° 1868-2019-TCE-S3, régimen anterior', ahora: '| Resolución N° 1868-2019-TCE-S3, régimen anterior → Las bases omitieron la preferencia de los consumidores beneficiarios. La mayoría declaró improcedente el recurso, pero advirtió que ese criterio de la Ley N° 27470 es obligatorio y lo puso en conocimiento del titular de la entidad. La nulidad del ítem la propuso solo el voto en discordia: no se cita como decisión de la Sala.', entera: true },
  // Con las diez que faltaban, cargadas el mismo día.
  { ficha: 'servicios_repuestos', dice: ' en ⟨nombre⟩ o zonas colindantes', ahora: ' en la región de la entidad o en zonas colindantes' },
  { ficha: 'servicios_repuestos', dice: 'por un taller en ⟨nombre⟩ y', ahora: 'por un taller en el distrito y' },
  { ficha: 'garantia_comercial', dice: 'Según la distinción expresa que hizo después la Quinta Sala, el postor había modificado desde cuándo se computaba la garantía.', ahora: 'El postor contó la garantía desde la entrega y no desde la conformidad, como pedían las bases, y dejó fuera los vicios ocultos.' },
];
