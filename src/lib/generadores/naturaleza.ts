/**
 * Lo que la naturaleza de lo que se contrata ya decide, sin preguntar.
 *
 * César, reunión del 15/12/2026: «el sistema debería reconocer: ¿corresponde
 * preguntar? No corresponde. Y si no corresponde por la naturaleza,
 * simplemente dice no aplica y pasa a la siguiente». Sus ejemplos:
 *
 *   · Una camioneta no lleva embalaje ni rotulado; la leche de un programa
 *     social, sí («¿qué información tiene que ir? municipalidad, fecha de
 *     vencimiento…»).
 *   · Un medicamento se transporta en condiciones controladas; una
 *     camioneta «llega rodando».
 *   · La garantía de un vehículo «no es un año: es por kilometraje», que es
 *     como la da el mercado.
 *   · La mensajería clasifica el envío en local, regional o nacional, y
 *     notifica como manda la Ley N° 27444: primera visita, segunda visita,
 *     bajo puerta. «Esto no se inventa: está en una norma».
 *
 * El prototipo de César (v5) no lo resuelve —solo reconoce vehículos para
 * pedir datos de flota—, así que la regla es nuestra. Es determinista a
 * propósito: lo que aquí se decide no depende de cómo amanezca el modelo.
 * Todo es reversible: lo apagado se enciende con un clic desde el resumen
 * y lo propuesto se confirma o se cambia en su apartado.
 *
 * Solo decide lo EVIDENTE. Lo dudoso sigue yendo a la entrevista del
 * modelo, que pregunta.
 */
import type { PlantillaRequerimiento } from './plantilla-tipos';
import { CONCURSO, esEncargoDeConcurso, esFormatoDeConcurso, ID_CONCURSO_OBRA, PAUTAS_DEL_CONCURSO } from './concurso-arquitectonico';
import { ENCARGOS, type Encargo } from './consultoria-de-obra';
import { ENCARGOS_VIALES, esEncargoVial, type EncargoVial } from './encargo-vial';
import { ENCARGOS_DE_INSTALACIONES, esEncargoDeInstalaciones, esObraConOperacionFormato, OBRA_CON_OPERACION, type EncargoDeInstalaciones } from './operacion-y-mantenimiento';
import { opcionDelEncargo, type CualquierEncargo } from './encargo';
import { esEquipamientoMedico, NORMA_EQUIPAMIENTO_MEDICO } from './equipamiento-medico';
import { prestacionDe, prestacionPorId } from './prestaciones';

export interface PropuestaDeNaturaleza {
  /** Campo de la plantilla que se llena si está en blanco. */
  campo: string;
  texto: string;
  /** Por qué se propone, para el resumen. */
  motivo: string;
}

export interface Naturaleza {
  id: string;
  /** Cómo se le nombra al usuario: «vehículo», «mensajería». */
  nombre: string;
  /** Para qué objetos vale: una camioneta que se alquila no es un bien. */
  objetos: Array<PlantillaRequerimiento['objeto']>;
  detectar: RegExp;
  /** Interruptores que la naturaleza apaga, con su motivo. */
  noCorresponde?: Record<string, string>;
  /** Interruptores que la naturaleza enciende, con su motivo. */
  corresponde?: Record<string, string>;
  /** Valores que se proponen para confirmar (estado «propuesto»). */
  propuestas?: PropuestaDeNaturaleza[];
  /**
   * Criterios para redactar. Van al modelo como criterio de A-LexIA: son
   * los que permiten desarrollar una actividad sin inventarla.
   */
  pautas: string[];
  /** Datos que no se deducen y hay que preguntar. */
  preguntas: string[];
}

const SIN_ENVASE =
  'se entrega rodando por sus propios medios: no lleva envase, embalaje ni rotulado de producto';

export const NATURALEZAS: Naturaleza[] = [
  {
    id: 'vehiculo',
    nombre: 'vehículo',
    objetos: ['bienes'],
    detectar:
      /\b(camionetas?|veh[ií]culos?|autom[oó]vil(es)?|minivan(es)?|motocicletas?|motos?\b|furgonetas?|furg[oó]n(es)?|patrulleros?|ambulancias?|microb[uú]s(es)?|omnibus|[oó]mnibus|camion(es)?|cami[oó]n|pick ?-?ups?|station wagon|cuatrimotos?|volquetes?)\b/i,
    noCorresponde: {
      requiere_envase: `Un vehículo ${SIN_ENVASE}.`,
      requiere_embalaje: `Un vehículo ${SIN_ENVASE}.`,
      // César: «la camioneta… no sé cómo me lo haces llegar, lo que quiero es
      // la camioneta nueva aquí». No hay transporte que regular.
      incluye_transporte:
        'Un vehículo llega al lugar de entrega por sus propios medios: no hay condiciones de transporte que fijar.',
    },
    corresponde: {
      requiere_repuestos:
        'Un vehículo necesita servicio técnico y repuestos durante su vida útil.',
    },
    propuestas: [
      {
        campo: 'garantia_periodo',
        texto:
          'treinta y seis (36) meses o cien mil (100 000) kilómetros de recorrido, lo que ocurra primero',
        motivo:
          'En vehículos el mercado da la garantía por kilometraje y tiempo, lo que ocurra primero, no por un año. Confírmala con lo que ofrecen los fabricantes.',
      },
    ],
    pautas: [
      'La garantía comercial de un vehículo se expresa por kilometraje recorrido y tiempo, lo que ocurra primero, como la otorga el mercado automotor; nunca solo como «un año».',
      'Cada característica (tracción, cilindrada, potencia, capacidad de carga o de pasajeros, dimensiones) se justifica por el uso que describe el área usuaria —tipo de vía, carga, pasajeros, zona—; sin marca ni modelo.',
      'Los mantenimientos preventivos que cubra la garantía se fijan por kilometraje, en talleres autorizados, dentro del ámbito que el área usuaria indique.',
      'Si el contratista entrega el vehículo inmatriculado, dilo así: placa de rodaje, tarjeta de identificación vehicular a nombre de la Entidad y SOAT vigente. No añadas otros trámites.',
    ],
    preguntas: [
      'Plazo de entrega del vehículo (por ejemplo, sesenta o noventa días calendario).',
      'Uso previsto: ciudad, carretera o trocha; cuántas personas y cuánta carga.',
    ],
  },
  {
    id: 'mensajeria',
    nombre: 'mensajería',
    objetos: ['servicios'],
    detectar:
      /\b(mensajer[ií]a|courier|correspondencia|notificaci[oó]n(es)? de (documentos|actos|resoluciones)|(entrega|distribuci[oó]n|env[ií]o|traslado)s? de (documentos|sobres|paquetes)|valija)\b/i,
    noCorresponde: {
      requiere_envase: 'Es un servicio de traslado de documentos: no entrega bienes envasados.',
      requiere_embalaje: 'Es un servicio de traslado de documentos: no entrega bienes embalados.',
    },
    pautas: [
      'Clasifica los envíos por ámbito: LOCAL (dentro de la provincia o jurisdicción de la sede que envía), REGIONAL (dentro del departamento o región) y NACIONAL (al resto del país); e internacional solo si el área usuaria lo menciona. Cada ámbito con su propio plazo de entrega, que lo fija el área usuaria.',
      'Desarrolla las actividades como procedimiento, en este orden: recojo en la sede (lugar, horario y cargo de recepción), clasificación por ámbito, traslado, entrega o notificación, devolución de cargos, y devolución de rezagos con el motivo de la no entrega.',
      'La notificación en el domicilio se redacta citando la norma: «conforme al artículo 21 del Texto Único Ordenado de la Ley N° 27444, Ley del Procedimiento Administrativo General»: se entrega al destinatario; si no se le encuentra, a la persona capaz que esté en el domicilio, dejando constancia de su nombre, documento de identidad y relación con el destinatario; si no hay nadie, se deja un aviso con la fecha de una segunda visita; y si en la segunda visita tampoco hay nadie, se deja bajo puerta con un acta que describe las características del inmueble. Persona natural y persona jurídica: el cargo identifica a quien recibe.',
      'El contratista responde por la integridad y la confidencialidad de la documentación desde el recojo hasta la devolución del cargo, y reporta el estado de cada envío.',
    ],
    preguntas: [
      'Plazo de entrega por ámbito: local, regional y nacional (por ejemplo, tres, cuatro y seis días calendario).',
      'Cuántos envíos se estiman al mes y en qué ámbitos.',
      'Plazo para devolver los cargos de entrega.',
    ],
  },
  {
    id: 'farmaceutico',
    nombre: 'productos farmacéuticos o dispositivos médicos',
    objetos: ['bienes'],
    detectar:
      /\b(medicament\w*|f[aá]rmac\w*|dispositivos? m[eé]dicos?|vacunas?|insumos? m[eé]dicos?|material m[eé]dico|reactivos?|productos? farmac[eé]uticos?|productos? sanitarios?)\b/i,
    corresponde: {
      incluye_transporte:
        'Los productos farmacéuticos y dispositivos médicos se trasladan en condiciones controladas hasta el almacén de destino.',
      tiene_vida_util: 'Un producto farmacéutico tiene fecha de vencimiento: se exige vida útil mínima a la entrega.',
    },
    pautas: [
      'Registro sanitario vigente otorgado por la autoridad (DIGEMID) para cada producto, y rotulado conforme a ese registro.',
      'Almacenamiento, distribución y transporte con las Buenas Prácticas que correspondan; si el producto requiere refrigeración, cadena de frío con el rango de temperatura del registro sanitario y su registro durante el traslado.',
      'Vida útil mínima al momento de la entrega, que la fija el área usuaria según su consumo.',
    ],
    preguntas: ['Vida útil mínima exigida a la entrega.', 'Lugar de entrega y si alguno requiere cadena de frío.'],
  },
  {
    id: 'alimentos',
    nombre: 'alimentos',
    objetos: ['bienes'],
    detectar:
      /\b(alimentos?|v[ií]veres|leche|hojuelas|avena|arroz|az[uú]car|aceite comestible|conservas?|menestras|harina|enriquecido l[aá]cteo|raciones?|desayunos?|panes?|carnes?|pollos?|frutas?|verduras?|abarrotes)\b/i,
    corresponde: {
      requiere_envase: 'Un alimento se entrega envasado y con su rotulado.',
      tiene_vida_util: 'Un alimento tiene fecha de vencimiento: se exige vida útil mínima a la entrega.',
    },
    pautas: [
      'Registro sanitario o autorización sanitaria vigente de la autoridad competente (DIGESA o SENASA, según el producto).',
      'El rotulado indica, como mínimo, nombre del producto, peso neto, lote, fecha de producción y de vencimiento; si es para un programa social, el nombre de la Entidad y la leyenda «Prohibida su venta».',
      'Envase que conserve la inocuidad durante el transporte y el almacenamiento, y transporte en condiciones higiénicas.',
    ],
    preguntas: ['Vida útil mínima exigida a la entrega.', 'Qué debe decir el rotulado además de lo mínimo.'],
  },
  {
    id: 'limpieza',
    nombre: 'limpieza',
    objetos: ['servicios'],
    detectar: /\b(limpieza|aseo|desinfecci[oó]n|fumigaci[oó]n)\b/i,
    noCorresponde: {
      requiere_envase: 'Es un servicio: no entrega bienes envasados.',
      requiere_embalaje: 'Es un servicio: no entrega bienes embalados.',
    },
    pautas: [
      'Las actividades se detallan por ambiente y frecuencia (diaria, semanal, mensual), con el horario de cada turno.',
      'Se precisa quién suministra los materiales, insumos y equipos de limpieza, y los equipos de protección personal del personal.',
    ],
    preguntas: ['¿Quién suministra los materiales de limpieza: el contratista o la Entidad?', 'Ambientes, turnos y horarios.'],
  },
  {
    id: 'vigilancia',
    nombre: 'vigilancia',
    objetos: ['servicios'],
    detectar: /\b(vigilancia|seguridad privada|resguardo|agentes? de seguridad)\b/i,
    noCorresponde: {
      requiere_envase: 'Es un servicio: no entrega bienes envasados.',
      requiere_embalaje: 'Es un servicio: no entrega bienes embalados.',
    },
    pautas: [
      'El contratista cuenta con la autorización vigente de la SUCAMEC para prestar el servicio de vigilancia privada.',
      'Las actividades se detallan por puesto y turno: horario, relevo, control de accesos, rondas, registro de ocurrencias y reporte de incidentes.',
    ],
    preguntas: ['Puestos de vigilancia, turnos y horarios.', '¿Algún puesto con arma?'],
  },
];

/**
 * El encargo de una consultoría de obra se comporta como una naturaleza:
 * decide apartados, da criterios para redactar y dice qué preguntar.
 */
export function naturalezaDelEncargo(e: Encargo): Naturaleza {
  const criterios =
    e === 'expediente'
      ? { corresponde: { tiene_criterios_diseno: 'Se contrata el diseño: el formato pide sus criterios y principios.' } }
      : { noCorresponde: { tiene_criterios_diseno: 'El formato los reserva a las consultorías de solo diseño.' } };
  return {
    id: e,
    nombre: ENCARGOS[e].nombre,
    objetos: ['consultoria_obras'],
    detectar: /(?!)/,
    corresponde: criterios.corresponde,
    noCorresponde: {
      tiene_partidas: 'Es el cuadro de partidas del mantenimiento vial, que no se contrata aquí.',
      ...criterios.noCorresponde,
    },
    pautas: ENCARGOS[e].pautas,
    preguntas: [ENCARGOS[e].pregunta],
  };
}

/** Lo mismo en el mantenimiento vial: solo el plan, solo la ejecución o los dos. */
export function naturalezaDelEncargoVial(e: EncargoVial): Naturaleza {
  const ANEXOS = 'La vía se describe en sus anexos: inventario, diagnóstico y, si se ejecuta, el plan de gestión vial o el expediente del servicio.';
  return {
    id: e,
    nombre: ENCARGOS_VIALES[e].nombre,
    objetos: ['servicios'],
    detectar: /(?!)/,
    corresponde: {
      tiene_anexos: ANEXOS,
      ...(e === 'plan' ? {} : { tiene_gestion_calidad: 'Se contrata un estado de la vía: hay que decir qué nivel de servicio se exige y cómo se acepta cada partida.' }),
    },
    pautas: ENCARGOS_VIALES[e].pautas,
    preguntas: [ENCARGOS_VIALES[e].pregunta],
  };
}

/** En la gestión de instalaciones, igual: el diseño, la prestación o los dos. */
function naturalezaDeInstalaciones(e: EncargoDeInstalaciones, texto: string): Naturaleza {
  const { nombre, pautas, pregunta } = ENCARGOS_DE_INSTALACIONES[e];
  return {
    id: e,
    nombre,
    objetos: ['servicios'],
    detectar: /(?!)/,
    corresponde: {
      tiene_anexos: 'La instalación se describe en sus anexos: inventario, diagnóstico, planos y, si ya existe, el diseño de la gestión.',
      exige_capacidad_economica: 'El volumen de ventas es requisito obligatorio en las bases de gestión de instalaciones.',
      ...(e === 'diseno_gestion' ? {} : { tiene_gestion_calidad: 'Se contrata un nivel de servicio: hay que decir cómo se asegura y se controla.' }),
    },
    // Encendido, el apartado afirma que se usa un NEC4: no se dice si nadie lo decidió.
    ...(/contrato estandarizado|\bnec ?4?\b/i.test(texto) ? {} : { noCorresponde: { usa_contrato_estandarizado: 'No mencionas un contrato estandarizado. Inclúyelo solo si lo determinó la estrategia de contratación.' } }),
    pautas,
    preguntas: [pregunta],
  };
}

const NATURALEZA_OBRA_CON_OPERACION: Naturaleza = {
  id: 'obra_con_operacion',
  nombre: 'obra con operación y mantenimiento',
  objetos: ['obras'],
  detectar: /(?!)/,
  corresponde: {
    exige_capacidad_economica: 'El volumen de ventas es requisito obligatorio en las bases que recogen este sistema de entrega.',
    usa_contrato_estandarizado: 'De las bases estándar de obras, solo las del contrato estandarizado recogen este sistema de entrega. Confírmalo con la DEC.',
  },
  pautas: OBRA_CON_OPERACION.pautas,
  preguntas: [OBRA_CON_OPERACION.pregunta],
};

/** El concurso arquitectónico: se describe lo que debe lograr el proyecto, no su forma. */
function naturalezaDelConcurso(p: PlantillaRequerimiento, encargo: CualquierEncargo | null): Naturaleza {
  const variante = p.id === ID_CONCURSO_OBRA ? CONCURSO.diseno_construccion : esEncargoDeConcurso(encargo) ? CONCURSO[encargo] : null;
  return {
    id: 'concurso_arquitectonico',
    nombre: 'concurso arquitectónico',
    objetos: [p.objeto],
    detectar: /(?!)/,
    pautas: [...PAUTAS_DEL_CONCURSO, ...(variante?.pautas ?? [])],
    preguntas: variante ? [variante.pregunta] : [],
  };
}

/** Pauta que vale para cualquier servicio: César no quiere títulos sueltos. */
export const PAUTA_ACTIVIDADES =
  'Las actividades se desarrollan como procedimiento —qué se hace, quién, cuándo, cómo y con qué constancia o entregable—, no como una lista de títulos («recoger», «distribuir»). Lo que no se deduce del relato (un plazo, una cantidad) va como [Pendiente: …].';

export interface DecisionDeNaturaleza {
  /** Las naturalezas reconocidas, por si hay varias (un vehículo ambulancia). */
  naturalezas: Naturaleza[];
  /** id de condición → { valor, razón }. Solo las que existen en la plantilla. */
  condiciones: Record<string, { valor: boolean; razon: string }>;
  propuestas: PropuestaDeNaturaleza[];
  pautas: string[];
  preguntas: string[];
}

/** Un equipo médico se compra instalado, probado y con su mantenimiento (artículo 129.b del Reglamento). */
const EQUIPAMIENTO_MEDICO: Naturaleza = {
  id: 'equipamiento_medico',
  nombre: 'equipamiento médico',
  objetos: ['bienes'],
  detectar: /(?!)/,
  corresponde: {
    sistema_entrega_especial: `El equipamiento médico se compra llave en mano con mantenimiento (${NORMA_EQUIPAMIENTO_MEDICO}): hay que detallar qué comprende.`,
  },
  pautas: [
    'Se compra llave en mano con mantenimiento: se describen por separado la entrega, la instalación, las pruebas y puesta en funcionamiento, y el mantenimiento, con su periodo, frecuencia y repuestos.',
    'El mantenimiento que cubre la garantía no se paga otra vez: se dice qué va en la garantía y qué va en el mantenimiento.',
  ],
  preguntas: ['Ambiente donde se instalará el equipo y sus condiciones (energía, espacio, blindaje si corresponde).', 'Periodo y frecuencia del mantenimiento.'],
};

/** Interruptores que declara la plantilla. */
function condicionesDe(plantilla: PlantillaRequerimiento): Set<string> {
  const ids = new Set<string>();
  const recorrer = (ss: PlantillaRequerimiento['secciones']) => {
    for (const s of ss) {
      if (s.condicion) ids.add(s.condicion);
      for (const b of s.bloques) {
        const c = 'visibleSi' in b ? b.visibleSi?.condicion : undefined;
        if (c) ids.add(c);
      }
      if (s.subsecciones) recorrer(s.subsecciones);
    }
  };
  recorrer(plantilla.secciones);
  return ids;
}

/** Campos que declara la plantilla. */
function camposDe(plantilla: PlantillaRequerimiento): Set<string> {
  const ids = new Set<string>();
  const recorrer = (ss: PlantillaRequerimiento['secciones']) => {
    for (const s of ss) {
      for (const b of s.bloques) {
        if (b.clase === 'campo') ids.add(b.id);
        if (b.clase === 'parrafo') for (const c of b.campos) ids.add(c.id);
      }
      if (s.subsecciones) recorrer(s.subsecciones);
    }
  };
  recorrer(plantilla.secciones);
  return ids;
}

/**
 * Qué decide la naturaleza de esta contratación en esta plantilla.
 *
 * Se mira la DENOMINACIÓN primero y el relato después: «servicio de
 * mantenimiento de camionetas» nombra un vehículo pero no compra uno, y
 * por eso cada naturaleza dice para qué objetos vale.
 */
export function decidirPorNaturaleza(
  plantilla: PlantillaRequerimiento,
  texto: string,
  encargo: CualquierEncargo | null = null,
  /** El tipo elegido en el asistente (`prestaciones.ts`): manda sobre el nombre. */
  prestacion: string | null = null,
): DecisionDeNaturaleza {
  const existentes = condicionesDe(plantilla);
  const campos = camposDe(plantilla);
  const naturalezas = NATURALEZAS.filter((n) => n.objetos.includes(plantilla.objeto) && n.detectar.test(texto));
  if (encargo && opcionDelEncargo(plantilla)) {
    naturalezas.push(esEncargoVial(encargo) ? naturalezaDelEncargoVial(encargo) : esEncargoDeInstalaciones(encargo) ? naturalezaDeInstalaciones(encargo, texto) : naturalezaDelEncargo(encargo));
  }
  // Como contrato menor el sistema lo decide la Entidad: el artículo 129 es de los procedimientos de selección.
  if (plantilla.objeto === 'bienes' && existentes.has('sistema_entrega_especial') && esEquipamientoMedico(texto)) naturalezas.push(EQUIPAMIENTO_MEDICO);
  if (esObraConOperacionFormato(plantilla)) naturalezas.push(NATURALEZA_OBRA_CON_OPERACION);
  if (esFormatoDeConcurso(plantilla)) naturalezas.push(naturalezaDelConcurso(plantilla, encargo));

  const condiciones: DecisionDeNaturaleza['condiciones'] = {};
  for (const n of naturalezas) {
    // Lo que una naturaleza exige gana a lo que otra excluye: un vehículo
    // que transporta alimentos no deja de necesitar rotulado para ellos…
    // pero eso no lo decide la naturaleza del vehículo. Encender pesa más.
    for (const [id, razon] of Object.entries(n.noCorresponde ?? {})) {
      if (existentes.has(id) && !condiciones[id]) condiciones[id] = { valor: false, razon };
    }
  }
  for (const n of naturalezas) {
    for (const [id, razon] of Object.entries(n.corresponde ?? {})) {
      if (existentes.has(id)) condiciones[id] = { valor: true, razon };
    }
  }

  // Lo que ya dice el tipo elegido. El formato de expertos y gerentes trae un
  // cuadro para cada uno, y salían los dos (24/12/2026).
  const tipo = prestacionPorId(prestacion ?? (existentes.has('es_experto') ? prestacionDe(texto, 'P08') : null));
  for (const [id, d] of Object.entries(tipo?.apartados ?? {})) if (existentes.has(id)) condiciones[id] = d;

  const propuestas = naturalezas.flatMap((n) => (n.propuestas ?? []).filter((p) => campos.has(p.campo)));
  const pautas = naturalezas.flatMap((n) => n.pautas);
  if (plantilla.objeto !== 'bienes') pautas.push(PAUTA_ACTIVIDADES);
  return {
    naturalezas,
    condiciones,
    propuestas,
    pautas,
    preguntas: naturalezas.flatMap((n) => n.preguntas),
  };
}
