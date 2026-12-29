/**
 * Qué decirle a quien responde «Aún no lo sé» (guía maestra de César,
 * 28/12/2026, apartados 4.3 y 4.4): una forma sencilla de conseguir el dato,
 * qué cambia según la respuesta y, si se puede, por dónde empezar. Antes la
 * pregunta solo se apartaba y la persona se quedaba igual.
 *
 * Es orientación práctica, no norma: no cita artículos ni da cifras. Lo que
 * se propone con motivo sigue en `opciones-habituales.ts`. **Agrega aquí cada
 * dato que la gente no sepa dónde buscar.**
 *
 * Prueba sin red: `scripts/pruebas/demanda-y-orientacion.ts`.
 */
import type { Pregunta, Tema } from './entrevista-adaptativa';

export interface Orientacion {
  /** Cómo conseguir el dato. */
  averigua: string;
  /** Qué cambia en el documento según lo que se responda. */
  cambia: string;
}

/** Por el dato que se pide (su id, sin el prefijo). Manda la primera que coincide. */
const POR_DATO: Array<[RegExp, Orientacion]> = [
  [/^numero_cmn$/, { averigua: 'Pídelo a la oficina de abastecimiento o logística: es el número con que tu necesidad está en el Cuadro Multianual de Necesidades.', cambia: 'Si tu necesidad no figura, primero hay que incluirla; el documento se puede seguir preparando mientras tanto.' }],
  [/^actividad_poi$/, { averigua: 'Está en el Plan Operativo Institucional de tu área. Lo tiene la oficina de planeamiento.', cambia: 'Vincula la contratación con lo que tu área tiene programado. Una actividad equivocada se observa.' }],
  [/^cui$/, { averigua: 'Búscalo en la ficha del proyecto o pídelo a la unidad formuladora o ejecutora de inversiones.', cambia: 'Identifica la inversión. Si todavía no lo hay, confirma en qué fase está el proyecto.' }],
  [/^denominacion$/, { averigua: 'Escribe la acción y lo que recibes: «Adquisición de…», «Servicio de…». Sin marcas ni cantidades.', cambia: 'Es el nombre con que se buscará la contratación, y de él salen varios apartados.' }],
  [/^(plazo_entrega|plazo_servicio|plazo_ejecucion)$/, { averigua: 'Cuenta hacia atrás desde la fecha en que lo necesitas y pregunta a dos o tres proveedores cuánto demoran.', cambia: 'Un plazo muy corto deja fuera a proveedores; uno largo puede llegar tarde a la necesidad. De él dependen el calendario y la penalidad por mora.' }],
  [/^plazo_respuestas?$/, { averigua: 'Pregunta a quien administrará el contrato cuánto tarda en revisar y contestar un pedido del contratista.', cambia: 'Obliga también a la Entidad: no pongas un plazo que tu área no pueda cumplir.' }],
  [/^(hito_inicio|inicio_computo)$/, { averigua: 'Piensa qué tiene que haber ocurrido para que el contratista pueda empezar: la firma, la entrega del local, de los planos o de los equipos.', cambia: 'Desde ese día corren el plazo y la mora. Si depende de algo que entrega la Entidad, dilo.' }],
  [/^lugar_(entrega|servicio)$/, { averigua: 'Pide al almacén o a cada sede su dirección exacta, el horario de recepción y cómo es el acceso.', cambia: 'Cambia el costo del transporte. Con varias sedes hace falta un cuadro con la cantidad de cada una.' }],
  [/^(items|descripcion_items)$/, { averigua: 'Cuenta usuarios o puestos, lo que necesita cada uno y lo que ya hay en almacén. En «Verificación», «Calcular cuánto necesito» hace la cuenta.', cambia: 'De las cantidades salen el monto, las entregas y los pagos.' }],
  [/^cronograma_entregas$/, { averigua: 'Pide a tu almacén cuánto puede guardar y calcula cuánto se consume al mes.', cambia: 'Si el almacén no puede recibir todo junto, van varias entregas; si puede y se usa pronto, basta una. Las cantidades tienen que sumar el total.' }],
  [/^(area_conformidad|area_responsable_conformidad|conformidad)$/, { averigua: 'Es el área que puede comprobar que lo recibido sirve: casi siempre la que lo pidió, y el almacén si es un bien.', cambia: 'Sin su conformidad no se paga. Nombra al área, no a una persona.' }],
  [/^conformidad_detalle$/, { averigua: 'Imagina el día de la entrega: qué contarías, qué probarías y qué documento pedirías.', cambia: 'Solo se puede rechazar por lo que esté escrito aquí o en las características.' }],
  [/^(garantia_|vicios_ocultos|plazo_responsabilidad|responsabilidad_alcance)/, { averigua: 'Mira qué garantía se ofrece normalmente para ese bien y cuánto tarda en aparecer una falla.', cambia: 'Pedir más de lo habitual sube el precio y puede dejar fuera a proveedores: hay que sustentarlo.' }],
  [/^entregables/, { averigua: 'Haz la lista de lo que te llevarías si el contrato terminara hoy: informes, actas, planos, manuales.', cambia: 'Cada pago parcial se apoya en un entregable. Sin entregables, el pago suele ser único o por periodo.' }],
  [/^(modalidad_pago|modalidad_pago_principal)$/, { averigua: 'Pregúntate si la cantidad se conoce con exactitud antes de empezar.', cambia: 'Si se conoce, se paga un total por todo. Si solo se puede estimar, se paga por lo que de verdad se ejecute.' }],
  [/^(pago_canal|pago_canal_medio)$/, { averigua: 'Pregunta en trámite documentario la dirección de la mesa de partes virtual y si reciben los expedientes de pago por ahí.', cambia: 'Es adonde el contratista enviará sus documentos: un dato errado retrasa el pago.' }],
  [/^forma_pago$/, { averigua: 'Mira si el resultado se recibe de una vez, por partes o cada mes.', cambia: 'De una vez, un solo pago; por partes, un porcentaje por entregable que sume 100 %; continuo, un pago por periodo.' }],
  [/^otras_penalidades$/, { averigua: 'Piensa qué incumplimientos, distintos del retraso, te causarían un problema real y cómo los comprobarías.', cambia: 'Cada una necesita el supuesto, el monto y cómo se verifica. Si no hay ninguna clara, es mejor no poner.' }],
  [/^sistema_entrega$/, { averigua: 'Pregúntate en qué estado debe quedar: solo entregado, o instalado, probado y funcionando.', cambia: 'Si debe quedar funcionando, el contratista también instala, prueba y capacita, y eso cambia el precio y la recepción.' }],
  [/^forma_contratacion$/, { averigua: 'Mira si un mismo proveedor puede dar todo o si son cosas de rubros distintos.', cambia: 'Separar en ítems deja participar a más proveedores; juntar solo conviene si las partes dependen una de otra.' }],
  [/^(experiencia_monto|objeto_experiencia|bienes_similares|servicios_similares)/, { averigua: 'Parte del monto estimado y pregunta qué trabajos parecidos demostrarían que el postor sabe hacerlo.', cambia: 'Si pides mucho o defines «similar» muy estrecho, participan menos. Lo tiene que poder cumplir más de un proveedor.' }],
  [/^(personal_clave|formacion_academica|experiencia_personal_clave)/, { averigua: 'Escribe primero las tareas difíciles y luego quién tendría que hacerlas.', cambia: 'Solo es clave quien decide el resultado. Cada perfil que se añade reduce los postores.' }],
  [/^subcontratacion$/, { averigua: 'Pregunta si hay partes que normalmente hace otra empresa, como el transporte o la instalación.', cambia: 'Si se permite, participan más proveedores; si se prohíbe, el contratista tiene que hacerlo todo.' }],
  [/^(recursos_|responsabilidades_)/, { averigua: 'Haz dos columnas: lo que pone la Entidad (local, energía, accesos, datos) y lo que pone el contratista.', cambia: 'Lo que no se asigne a nadie se discutirá durante la ejecución.' }],
  [/^instituciones_arbitrales$/, { averigua: 'Pídelas a la oficina de asesoría jurídica o de contrataciones: suelen tener una lista aprobada.', cambia: 'Es donde se resolverían las controversias. Consigna su nombre y RUC tal como están registrados.' }],
  [/^(antecedentes|finalidad|objetivo_general|objetivos_especificos)$/, { averigua: 'Responde tres cosas: qué no se puede hacer hoy, a quién afecta y qué cambiará cuando lo tengas.', cambia: 'De aquí sale el sustento de todo lo demás que pidas.' }],
  [/^caracteristicas_tecnicas$/, { averigua: 'Describe para qué se usará, cuánto y en qué condiciones, y pide ayuda al área técnica con las medidas. Una ficha del equipo actual sirve como punto de partida.', cambia: 'Se pide lo que debe hacer, sin marca ni modelo. Cada medida exacta que no haga falta deja fuera a alguien.' }],
  [/^(especialidad|subespecialidad|tipologia|especialidades)$/, { averigua: 'Depende de la obra principal del proyecto. La unidad ejecutora la conoce por el expediente o el perfil.', cambia: 'Decide qué experiencia vale para el postor y el personal.' }],
  [/^seguros$/, { averigua: 'Piensa qué daño podría causar el trabajo a personas, al local o a terceros, y consulta qué seguros exige la ley a esa actividad.', cambia: 'Cada seguro se paga dentro del precio. Pide solo los que responden a un riesgo real.' }],
  // Los apartados «de corresponder»: cuándo van y qué traen consigo.
  [/^tiene_prestaciones_accesorias$/, { averigua: 'Va si, después de recibir lo principal, necesitas algo más del mismo contratista: mantenimiento, soporte, capacitación.', cambia: 'Se paga y se garantiza aparte de lo principal. Si nada continúa después de la entrega, no va.' }],
  [/^(?:incluye_transporte|requiere_embalaje|requiere_envase|requiere_documentacion_eett)$/, { averigua: 'Va si el bien se daña, se vence o se contamina al moverlo o guardarlo.', cambia: 'Si basta el empaque de fábrica, no hace falta: cada exigencia de más sube el precio.' }],
  [/^requiere_seguros$/, { averigua: 'Va si el trabajo puede dañar a personas, al local o a terceros. Mira también si la ley exige un seguro para esa actividad.', cambia: 'Se paga dentro del precio. Para una entrega simple normalmente no hace falta.' }],
  [/^requiere_repuestos$/, { averigua: 'Va si el equipo debe seguir funcionando años y tu área depende de encontrar sus piezas.', cambia: 'Obliga a mantener repuestos disponibles. Para bienes que se consumen no aplica.' }],
  [/^requiere_muestras$/, { averigua: 'Va solo si hay algo que no se puede comprobar con documentos y sabes cómo se probará la muestra.', cambia: 'Exige decir qué se evalúa, cómo, dónde y quién. Sin método de prueba, es mejor no pedirla.' }],
  [/^(?:requiere_muestreo|requiere_ensayos|requiere_verificaciones|requiere_verificacion_calidad|requiere_certificados)$/, { averigua: 'Va si a simple vista no se puede saber si lo recibido cumple. Pregunta al área técnica qué prueba lo demuestra.', cambia: 'Hay que decir qué prueba, con qué resultado se acepta y quién la paga.' }],
  [/^(?:tiene_entregables|exige_informes_avance)$/, { averigua: 'Va si, además del bien o del trabajo, recibes documentos: informes, manuales, actas.', cambia: 'Cada entregable lleva su contenido y su plazo, y puede dar lugar a un pago.' }],
  [/^otorga_adelanto$/, { averigua: 'Pregunta a la oficina de contrataciones. Ayuda cuando el contratista tiene que gastar mucho antes de entregar.', cambia: 'Si se da, hay que decir cuánto, cuándo se pide y con qué garantía.' }],
  [/^tiene_reajuste$/, { averigua: 'Mira si el contrato dura tanto que los precios podrían moverse mucho.', cambia: 'En compras de una sola entrega normalmente no hace falta.' }],
  [/^entidad_provee_recursos$/, { averigua: 'Va si la Entidad pondrá algo: local, energía, equipos, accesos, información.', cambia: 'Lo que prometa la Entidad y no cumpla a tiempo puede dar derecho a más plazo.' }],
  [/^(?:exige_personal_clave|requiere_personal_clave)$/, { averigua: 'Va si el resultado depende de quién lo hace. Escribe la tarea difícil y quién la haría.', cambia: 'Reduce los postores. En una compra simple no suele corresponder.' }],
  [/^exige_personal_no_clave$/, { averigua: 'Va si necesitas operarios u otro personal y te importa cuántos son o qué saben hacer.', cambia: 'Se pide para ejecutar el contrato, no para calificar la oferta.' }],
  [/^(?:exige_experiencia|exige_experiencia_postor)$/, { averigua: 'Va si un proveedor sin trabajos parecidos sería un riesgo real para lo que necesitas.', cambia: 'Si se pide, define qué es «similar» de forma que lo cumplan varios.' }],
  [/^(?:exige_habilitacion|exige_documentacion_contrato|requiere_documentacion_suscripcion)$/, { averigua: 'Pregunta si para vender o prestar eso hace falta un permiso, registro o autorización.', cambia: 'Solo se pide lo que una norma exige a esa actividad. Si no hay, no va.' }],
  [/^(?:exige_capacidad_tecnica|exige_equipamiento|exige_equipamiento_estrategico|exige_infraestructura)$/, { averigua: 'Va si sin cierto equipo o local el trabajo no se puede hacer.', cambia: 'Pide la capacidad que hace falta y acepta alternativas; que no tenga que ser propio.' }],
  [/^exige_capacitacion$/, { averigua: 'Va si quien hará el trabajo necesita saber algo específico que su profesión no asegura.', cambia: 'Pide el tema y las horas que de verdad hacen falta.' }],
  [/^exige_capacidad_economica$/, { averigua: 'Va si un contratista sin respaldo económico pondría en riesgo un contrato grande.', cambia: 'Puede dejar fuera a empresas pequeñas.' }],
  [/^(?:exige_consorcio|exige_requisitos_consorcio)$/, { averigua: 'Va si te preocupa que un integrante sin experiencia haga la parte principal.', cambia: 'Limita cómo se juntan los proveedores. Si no hay un riesgo concreto, no lo pongas.' }],
  [/^requiere_plan_trabajo$/, { averigua: 'Va si hay varias actividades, turnos o áreas que coordinar antes de empezar.', cambia: 'Añade un documento y un plazo de revisión. En una entrega simple no aporta.' }],
  [/^requiere_plan_contingencia$/, { averigua: 'Va si un corte del servicio afectaría la atención o la seguridad.', cambia: 'El contratista tiene que decir cómo sigue el servicio si algo falla.' }],
  [/^preve_visita$/, { averigua: 'Va si el lugar influye en el precio y no basta describirlo: accesos, medidas, estado actual.', cambia: 'Hay que decir cuándo y con quién se coordina.' }],
  [/^tiene_actividades$/, { averigua: 'Va si puedes describir el trabajo paso a paso.', cambia: 'Sirve para medir el avance y para la conformidad.' }],
  [/^tiene_vida_util$/, { averigua: 'Va si el bien vence o pierde calidad con el tiempo.', cambia: 'Calcula cuánto tardarás en consumirlo y pide que llegue con ese margen.' }],
  [/^tiene_compatibilizacion$/, { averigua: 'Va solo si la Entidad ya aprobó la estandarización por un equipo que ya tiene. Pide ese documento a la oficina de contrataciones.', cambia: 'Es lo único que permite nombrar una marca. Sin ese documento aprobado, no va.' }],
  [/^(?:tiene_condiciones_operacion|sistema_entrega_especial)$/, { averigua: 'Piensa en qué estado debe quedar: solo entregado, o instalado, probado y funcionando.', cambia: 'Si debe quedar funcionando, hay que describir el lugar, la energía y las pruebas.' }],
  [/^tiene_garantia_prestacion$/, { averigua: 'Va si una falla posterior del trabajo tendría que corregirla el contratista.', cambia: 'Di cuánto dura, desde cuándo y en cuánto tiempo debe atender.' }],
  [/^tiene_otras_penalidades$/, { averigua: 'Piensa qué incumplimientos, distintos del retraso, te causarían un problema real y cómo los comprobarías.', cambia: 'Cada una necesita el supuesto, el monto y cómo se verifica.' }],
  [/^aplica_incentivos$/, { averigua: 'Va si terminar antes o mejor de lo pedido le da a la Entidad un beneficio que puedes demostrar.', cambia: 'Compromete presupuesto: consúltalo antes con la oficina de contrataciones.' }],
  [/^tiene_anexos$/, { averigua: 'Va si tienes planos, cuadros, fotos o formatos que ayudan a entender lo que pides.', cambia: 'Lo que diga el anexo también obliga: que no contradiga el texto.' }],
];

const POR_TEMA: Record<Tema, Orientacion> = {
  objeto: { averigua: 'Pregunta a quien lo va a usar qué problema tiene hoy y qué debería quedar resuelto.', cambia: 'Define qué se contrata y de ahí salen los demás apartados.' },
  formato: { averigua: 'Pregúntate si, sin este apartado, algo quedaría sin regular en esta contratación.', cambia: 'Si no corresponde, se quita entero. Si dudas, déjalo pendiente: quitarlo por no saber puede dejar un vacío.' },
  volumen: { averigua: 'Cuenta usuarios o puestos, lo que necesita cada uno y lo que ya hay en almacén.', cambia: 'De la cantidad salen el monto, las entregas y los pagos.' },
  lugar: { averigua: 'Pide a cada sede su dirección exacta y quién recibe.', cambia: 'Cambia el costo y la forma de entregar.' },
  plazo: { averigua: 'Parte de la fecha en que lo necesitas y pregunta a los proveedores cuánto demoran.', cambia: 'De los plazos dependen el calendario y las penalidades.' },
  responsabilidades: { averigua: 'Piensa quién tiene hoy los medios para hacerlo: la Entidad o el contratista.', cambia: 'Cada exigencia al contratista sube el precio o reduce los postores.' },
  aceptacion: { averigua: 'Piensa qué revisarías el día de la entrega para decir que está bien.', cambia: 'Solo se puede rechazar por lo que esté escrito.' },
  pago: { averigua: 'Consulta a tesorería o a abastecimiento cómo pagan contrataciones parecidas.', cambia: 'El pago se apoya en la conformidad de lo que se recibe.' },
  otros: { averigua: 'Pregunta a la oficina de contrataciones o revisa un requerimiento anterior de tu área.', cambia: 'Queda señalado como pendiente hasta que lo tengas.' },
};

export function orientar(p: Pregunta): Orientacion {
  const dato = p.id.replace(/^[^:]+:/, '');
  return POR_DATO.find(([re]) => re.test(dato))?.[1] ?? POR_TEMA[p.tema];
}
