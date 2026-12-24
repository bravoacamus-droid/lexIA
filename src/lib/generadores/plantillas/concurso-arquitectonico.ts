/**
 * Plantillas: REQUERIMIENTO PARA UN CONCURSO DE PROYECTOS ARQUITECTÓNICOS Y
 * URBANÍSTICOS (diseño, y diseño con construcción).
 *
 * POR QUÉ (César, propuesta v5, 15/12/2026)
 *
 * No hay un formato propio: César manda usar el de consultoría de obra para
 * solo diseño y para formulación y diseño, y el de diseño y construcción para
 * lo demás, e «incorporar lineamientos de diseño del concurso, programa de
 * necesidades, restricciones del predio y desempeño esperado». Y advierte que
 * «cada condición concreta necesita sustento propio».
 *
 * Se derivan de esos dos formatos en vez de copiarlos: lo que César corrija en
 * ellos llega también aquí. Lo que cambia sale del Capítulo III de las bases
 * estándar del concurso:
 *   · los lineamientos de diseño, con los seis de referencia;
 *   · en el diseño, solo los dos sistemas de entrega que admite el numeral
 *     135.1 del Reglamento: sin supervisiones ni solo formulación;
 *   · la forma de pago y los números de los anexos (11, 15 y 19), que en la
 *     consultoría de obra son otros;
 *   · sin infraestructura estratégica, que estas bases no traen.
 * Y del Reglamento: el sustento del área usuaria para ir a concurso y las
 * innovaciones que puede proponer el contratista (artículo 174).
 */
import type { Bloque, PlantillaRequerimiento, Seccion } from '../plantilla-tipos';
import { ID_CONCURSO_DISENO, ID_CONCURSO_OBRA } from '../concurso-arquitectonico';
import { PLANTILLA_CONSULTORIA_OBRAS } from './consultoria-obras';
import { PLANTILLA_OBRAS_DISENO_CONSTRUCCION } from './obras-diseno-construccion';

const copia = <T>(x: T): T => structuredClone(x);

/** La lista donde vive un apartado y su lugar en ella. Si el formato base cambia, que se note. */
function donde(ss: Seccion[], id: string): { lista: Seccion[]; i: number } {
  const buscar = (lista: Seccion[]): { lista: Seccion[]; i: number } | null => {
    const i = lista.findIndex((s) => s.id === id);
    if (i >= 0) return { lista, i };
    for (const s of lista) {
      const h = s.subsecciones && buscar(s.subsecciones);
      if (h) return h;
    }
    return null;
  };
  const h = buscar(ss);
  if (!h) throw new Error(`concurso-arquitectonico: falta el apartado «${id}»`);
  return h;
}
const seccion = (ss: Seccion[], id: string) => ((h) => h.lista[h.i])(donde(ss, id));
const quitar = (ss: Seccion[], ...ids: string[]) => ids.forEach((id) => ((h) => h.lista.splice(h.i, 1))(donde(ss, id)));
const ponerDespues = (ss: Seccion[], id: string, ...nuevas: Seccion[]) => ((h) => h.lista.splice(h.i + 1, 0, ...nuevas))(donde(ss, id));
function opcion(s: Seccion, id: string) {
  const b = s.bloques.find((x) => x.clase === 'opcion' && x.id === id);
  if (b?.clase !== 'opcion') throw new Error(`concurso-arquitectonico: falta la opción «${id}»`);
  return b;
}

const SUSTENTO: Bloque = {
  clase: 'redactado',
  id: 'sustento_concurso',
  etiqueta: 'Por qué se convoca a concurso',
  instruccion:
    'Sustentar por qué conviene elegir el proyecto por su propuesta arquitectónica. El Reglamento permite este concurso «previo sustento del área usuaria»',
  metodo:
    ' Explica qué tiene este proyecto que hace determinante la calidad de la propuesta: su uso público, su lugar en la ciudad, la complejidad de su programa o su valor cultural. Usa solo lo que se te ha dado; si no alcanza, escribe [Pendiente: …] con lo que falta. No hables de rapidez ni de preferencias.',
  extension: 'parrafo',
};

/** Los lineamientos de referencia de las bases estándar, sin sus frases «se valorará»: eso lo hace el jurado. */
const LINEAMIENTOS = [
  'Funcionalidad y Adaptabilidad: El diseño garantiza una distribución eficiente de los espacios, respondiendo a las necesidades del programa arquitectónico y permitiendo su adaptación a futuros cambios de uso.',
  'Innovación y Creatividad: El diseño fomenta el uso de soluciones innovadoras de materiales, tecnologías, entre otros, que aporten valor al proyecto, tanto en términos estéticos como técnicos, promoviendo nuevas formas de habitar y experimentar los espacios.',
  'Viabilidad Técnica y Constructiva: El diseño considera principios de factibilidad técnica y económica, asegurando su posible ejecución dentro de los parámetros establecidos en las bases del concurso.',
  'Accesibilidad Universal e Inclusión: El diseño garantiza la accesibilidad para todas las personas, cumpliendo con normativas nacionales e internacionales de accesibilidad universal.',
  'Integración con el Territorio: El diseño articula armónicamente con su entorno, promoviendo la accesibilidad, la conectividad con la infraestructura existente y el respeto por el tejido urbano y social.',
  'Sostenibilidad y Eficiencia Energética: El diseño emplea estrategias pasivas y activas para reducir el impacto ambiental del proyecto, priorizando la eficiencia energética, el uso responsable de los recursos y la aplicación de certificaciones de construcción sostenible cuando corresponda (LEED, EDGE, etc.).',
].join('\n');

const lineamientos = (): Seccion[] => [
  {
    id: 'lineamientos_diseno',
    titulo: 'Lineamientos de diseño',
    bloques: [
      {
        clase: 'nota',
        texto:
          'La entidad contratante puede emplear los lineamientos que considere pertinentes. De preferencia, se sugiere que sean coordinados con los evaluadores desde la estrategia de contratación. La propuesta la califica el jurado: aquí no van puntajes ni criterios de evaluación.',
      },
      {
        clase: 'redactado',
        id: 'lineamientos_diseno',
        etiqueta: 'Lineamientos de diseño',
        instruccion:
          'Establecer los conceptos, criterios y principios que deben guiar el diseño del proyecto, asegurando su coherencia con los objetivos del concurso',
        metodo:
          ' Parte de los seis lineamientos de referencia de las bases (funcionalidad, innovación, viabilidad técnica, accesibilidad, integración con el territorio y sostenibilidad) y di en cada uno qué significa en ESTE proyecto: sus usuarios, su lugar, su clima, su uso. Quita el que no aporte. No impongas una solución de diseño, un estilo, un material ni una marca, y no escribas «se valorará» ni puntajes: eso es del jurado. Una exigencia concreta (una certificación, un porcentaje, un área) solo va si está en lo que se te ha dado.',
        ejemplo: LINEAMIENTOS,
        extension: 'lista',
      },
      {
        clase: 'fijo',
        texto:
          'Durante la elaboración del expediente técnico, el contratista puede proponer a la entidad contratante oportunidades de mejora en calidad y modernidad tecnológica que no estén contempladas en los parámetros técnicos nacionales vigentes, conforme al artículo 174 del Reglamento.',
        fundamento: 'Reglamento, art. 174',
      },
    ],
  },
  {
    id: 'programa_necesidades',
    titulo: 'Programa de necesidades y restricciones del predio',
    bloques: [
      {
        clase: 'tabla',
        id: 'programa_necesidades',
        etiqueta: 'Programa de necesidades',
        instruccion: 'Listar los ambientes o espacios que debe resolver el proyecto, para quién son y el área o la capacidad que necesitan',
        metodo:
          ' Usa solo los ambientes que consten en lo que se te ha dado (la ficha técnica, el estudio de preinversión o el relato). No inventes ambientes, áreas ni aforos: lo que falte va como [Pendiente: …].',
        columnas: ['Ambiente o espacio', 'Uso y usuarios', 'Área o capacidad requerida'],
        minimo: 1,
      },
      {
        clase: 'redactado',
        id: 'restricciones_diseno',
        etiqueta: 'Restricciones obligatorias y decisiones abiertas',
        instruccion:
          'Precisar qué es obligatorio para el proyectista, con su sustento (parámetros urbanísticos y edificatorios, linderos, patrimonio, redes, accesos, normas del sector), y qué queda a su decisión',
        metodo:
          ' Separa dos listas: lo obligatorio, cada cosa con el documento que la impone, y lo que decide el proyectista. No presentes una preferencia como obligación. Si no consta el certificado de parámetros o el plano del predio, escribe [Pendiente: …].',
        extension: 'varios_parrafos',
      },
    ],
  },
];

// ── Diseño: solo diseño, o formulación y diseño ───────────────────────

/**
 * Los anexos de estas bases: la experiencia del postor es el 11 (no el 10), la
 * reorganización societaria el 15 (no el 11) y el personal clave el 19 (no el 15).
 */
const ANEXOS: Record<string, string> = { '10': '11', '11': '15', '15': '19' };
const conSusAnexos = (ss: Seccion[]): Seccion[] =>
  JSON.parse(JSON.stringify(ss).replace(/(Anexo N[°º] )(10|11|15)\b/g, (_, a: string, n: string) => `${a}${ANEXOS[n]}`));

function paraDiseno(): Seccion[] {
  const ss = conSusAnexos(copia(PLANTILLA_CONSULTORIA_OBRAS.secciones));
  seccion(ss, 'justificacion').bloques.push(copia(SUSTENTO));

  // Solo los dos encargos que admite el concurso.
  const servicio = opcion(seccion(ss, 'descripcion_general'), 'tipo_consultoria');
  servicio.etiqueta = 'Qué se encarga';
  servicio.instruccion = 'Precisar si se contrata solo el diseño o la formulación y el diseño: son los dos sistemas de entrega que admite el concurso para una consultoría de obra';
  servicio.opciones = servicio.opciones.filter((o) => o.valor === 'expediente' || o.valor === 'formulacion_diseno');
  quitar(ss, 'descripcion_solo_formulacion', 'descripcion_supervision_expediente', 'descripcion_supervision_obra', 'descripcion_supervision_diseno', 'incentivo_respuesta');

  const sistema = seccion(ss, 'sistema_entrega');
  sistema.bloques = sistema.bloques.filter((b) => b.clase !== 'nota');
  const entrega = opcion(sistema, 'sistema_entrega');
  entrega.instruccion = 'Consignar el sistema de entrega determinado en la estrategia de contratación, de conformidad con el numeral 135.1 del artículo 135 del Reglamento';
  // El valor es el del formato base, que junta solo formulación y solo diseño.
  entrega.opciones = [
    { valor: 'solo_formulacion', texto: 'El contrato se rige por el sistema de entrega de solo diseño, de conformidad con el numeral 135.1 del artículo 135 del Reglamento.' },
    { valor: 'formulacion_diseno', texto: 'El contrato se rige por el sistema de entrega de formulación y diseño, de conformidad con el numeral 135.1 del artículo 135 del Reglamento.' },
  ];

  // Los criterios de diseño del formato base son estos lineamientos.
  quitar(ss, 'criterios_diseno', 'partidas', 'infraestructura_estrategica');
  ponerDespues(ss, 'metas_fisicas', ...lineamientos());

  ponerDespues(ss, 'plazo_prestacion', {
    id: 'etapas_formulacion_diseno',
    titulo: 'Plazos de la formulación y del diseño',
    visibleSi: { opcion: 'tipo_consultoria', valor: 'formulacion_diseno' },
    bloques: [
      {
        clase: 'parrafo',
        texto: 'La formulación y evaluación se realiza en {{plazo_formulacion}} días calendario y el diseño, en {{plazo_diseno}} días calendario.',
        campos: [
          { clase: 'campo', id: 'plazo_formulacion', etiqueta: 'Plazo de la formulación y evaluación', ayuda: 'Consignar los días calendario', tipo: 'dias', obligatorio: true },
          { clase: 'campo', id: 'plazo_diseno', etiqueta: 'Plazo del diseño', ayuda: 'Consignar los días calendario', tipo: 'dias', obligatorio: true },
        ],
      },
      {
        clase: 'parrafo',
        texto: 'El diseño se inicia únicamente cuando la inversión cuenta con la viabilidad, declarada por {{unidad_viabilidad}}.',
        campos: [{ clase: 'campo', id: 'unidad_viabilidad', etiqueta: 'Quién declara la viabilidad', ayuda: 'Consignar la Unidad Formuladora responsable de la inversión', tipo: 'texto', obligatorio: true }],
      },
    ],
  });

  // La del formato base mezcla los anexos de una supervisión.
  const anexos = seccion(ss, 'anexos_tecnicos').bloques[0];
  if (anexos.clase === 'redactado') {
    anexos.instruccion =
      'Listar los anexos necesarios para el diseño que se adjuntan a las bases: términos de referencia del estudio de mecánica de suelos, evaluación de riesgos de desastres, topografía, evaluación estructural, mobiliario y equipamiento, requisitos de intercambio de información (EIR), condiciones del plan de contingencia y guía para elaborar el expediente técnico, entre otros';
  }

  const pago = seccion(ss, 'forma_pago');
  delete pago.subsecciones;
  pago.bloques = [
    {
      clase: 'fijo',
      texto:
        'El pago se realiza de conformidad con lo establecido en el artículo 67 de la Ley, y conforme lo regulado en el respectivo objeto contractual y sistema de entrega que corresponda. Sumado a lo anterior, para efectos del pago se debe tener presente lo previsto en el artículo 365 del Reglamento, respecto a las retenciones de pago motivadas por multas impagas que no se encuentren en procedimiento coactivo.',
    },
    {
      clase: 'fijo',
      texto:
        'La entidad contratante paga las contraprestaciones pactadas a favor del contratista dentro de los diez días hábiles siguientes de otorgada la conformidad por parte del área usuaria, y es prorrogable, previa justificación de la demora, por cinco días hábiles.',
    },
  ];

  // Las bases se contradicen: una nota pide también residente de obra y otra
  // solo al jefe del expediente. César: mostrar las dos y no trasladar a un
  // encargo de diseño funciones de la obra sin sustento.
  seccion(ss, 'personal_clave').bloques.unshift({
    clase: 'nota',
    texto:
      'Como mínimo va el jefe de elaboración del expediente técnico, con los requisitos del artículo 172 del Reglamento. Una nota de las bases estándar menciona además al residente de obra y otra no: aquí solo se contrata el diseño, así que no se pide residente sin un sustento propio.',
  });
  return ss;
}

export const PLANTILLA_CONCURSO_DISENO: PlantillaRequerimiento = {
  ...PLANTILLA_CONSULTORIA_OBRAS,
  id: ID_CONCURSO_DISENO,
  subtitulo: 'CONCURSO DE PROYECTOS ARQUITECTÓNICOS Y URBANÍSTICOS — DISEÑO',
  origen: `${PLANTILLA_CONSULTORIA_OBRAS.origen} (adaptado al concurso según César, 15/12/2026)`,
  validaciones: PLANTILLA_CONSULTORIA_OBRAS.validaciones.map((v) =>
    v.id === 'responsabilidad_min' ? { ...v, descripcion: 'El plazo de responsabilidad del consultor no puede ser menor de tres (3) años.' } : v,
  ),
  secciones: paraDiseno(),
};

// ── Diseño y construcción ─────────────────────────────────────────────

function paraObra(): Seccion[] {
  const ss = copia(PLANTILLA_OBRAS_DISENO_CONSTRUCCION.secciones);
  const antecedentes = ss.find((s) => s.bloques.some((b) => 'id' in b && b.id === 'antecedentes'));
  if (!antecedentes) throw new Error('concurso-arquitectonico: faltan los antecedentes');
  antecedentes.bloques.push(copia(SUSTENTO));
  ponerDespues(ss, 'metas_objetivos', ...lineamientos());
  seccion(ss, 'personal_clave').bloques.unshift({
    clase: 'nota',
    texto:
      'Debe considerarse personal clave por cada componente. Como mínimo, el jefe de elaboración del expediente técnico y el residente de obra, con los requisitos de los artículos 172 y 177 del Reglamento.',
  });
  return ss;
}

export const PLANTILLA_CONCURSO_OBRA: PlantillaRequerimiento = {
  ...PLANTILLA_OBRAS_DISENO_CONSTRUCCION,
  id: ID_CONCURSO_OBRA,
  subtitulo: 'CONCURSO DE PROYECTOS ARQUITECTÓNICOS Y URBANÍSTICOS — DISEÑO Y CONSTRUCCIÓN',
  origen: `${PLANTILLA_OBRAS_DISENO_CONSTRUCCION.origen} (adaptado al concurso según César, 15/12/2026)`,
  secciones: paraObra(),
};
