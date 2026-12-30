/**
 * El acta de evaluación, con la comparación entre postores.
 *
 * POR QUÉ EXISTE
 *
 * Es la última pieza que pidió César: "también se te ha mandado un
 * modelo de acta. En este modelo de acta debería salir ese resultado
 * como una comparación: si hay 2, 3 o más postores, su evaluación en
 * cada una de estas etapas".
 *
 * CÓMO SIGUE EL MODELO
 *
 * Apartado por apartado, con sus títulos y sus párrafos literales, el
 * «Acta de Evaluación - OK.docx»:
 *
 *   I–IV     datos, instalación, quorum y postores;
 *   por etapa, TRES apartados de primer nivel: el desarrollo, la
 *            SUBSANACIÓN —con su «Declaración sobre la exigencia de
 *            subsanación» y su «Matriz de trazabilidad»— y el RESULTADO
 *            CONSOLIDADO. La versión anterior los colgaba como
 *            subtítulos de la etapa, y el modelo no lo hace;
 *   después, la evaluación económica, la verificación de montos, el
 *            consolidado, la buena pro y el acuerdo con el cuadro de
 *            firmas;
 *   y en hoja apaisada, los ANEXOS N.° 01, 02 y 03: una fila por postor y
 *            una columna por requisito. Son la comparación que pidió
 *            César, y los párrafos del modelo remiten a ellos; antes el
 *            acta los citaba sin traerlos.
 *
 * Los anexos 04 a 06, los económicos, no se generan: necesitan los montos
 * ofertados, que el comité consigna a mano.
 *
 * QUÉ SE DEJA EN BLANCO Y POR QUÉ
 *
 * Lo que el sistema no puede saber —la fecha, los miembros del comité,
 * el número de acta, los montos— va con los huecos del modelo, en rojo,
 * para que el comité los complete. Rellenarlos con algo inventado sería
 * peor: es un documento que se firma. Y cuando una etapa quedó en
 * revisión humana, el acta lo dice con esas palabras en lugar de
 * inclinarse por un resultado.
 */
import {
  ETIQUETA_RESULTADO,
  NOMBRE_ETAPA,
  type EstadoDeLaPieza,
  type Etapa,
  type FichaRequisito,
  type Resultado,
  type ResultadoPostor,
} from './etapas';
import type { ExigenciaBases, LecturaBases } from './motor';
import type { EtapasFinales } from './economica';
import type { CeldaCuadro, Pieza } from '../documentos/piezas';
import { aRomano } from '../documentos/numeracion';
import { piezasAMarkdown } from '../documentos/markdown';
import { FORMATO_ACTA, piezasADocx } from '../documentos/word';
import { NOMBRE_ESTADO_BONIFICACION } from './limites-y-bonificaciones';
import { excluidoPorImpedimento, ID_IMPEDIMENTO, motivoDeExclusion } from './impedimento';
import { controlDePlataformas } from './plataformas';
import { nombreDelRequisito } from './nombre-de-requisito';
import { mismoPostor } from './precalificacion';
import { MOTIVO_EN_OBRAS, apartarPorObjeto } from './calificacion-por-requisito';
import { citaDeLaSubsanacion, sustentoDeLaSubsanacion } from './sustento-de-la-subsanacion';
import { recortar } from './recortar';
import { sustentoDeLaFicha } from './items-de-ficha';
import { avisoDeMulta, constanciaDe } from './proveedores-oece';
import { enSoles, fechaLarga, fichasPorDecidir, integrantesConNombre, ORGANO, type DatosDelExpediente } from './expediente';

const HUECO = '[●]';
/** Quién evalúa, como lo escribe el modelo. */
const EVALUADOR = '[Comité / OEC / DEC / Oficial de Compra, según corresponda]';
/**
 * Por dónde se subsana. El modelo dice «SEACE»; el numeral 78.1 del
 * Reglamento, en la redacción del Decreto Supremo N.° 001-2026-EF, dice
 * que la subsanación «se realiza a través de la Pladicop», y es lo que
 * dice la carta de subsanación. Está entre las preguntas para César.
 */
const MEDIO = 'Pladicop';
const SI = '☒ Sí   ☐ No';
const NO = '☐ Sí   ☒ No';
const NI = '☐ Sí   ☐ No';

export interface DatosActa {
  bases: LecturaBases;
  postores: ResultadoPostor[];
  /**
   * Quién evalúa, su designación, la cuantía y la sesión (prototipo de
   * César, 12/12/2026). Todo opcional: lo que falte va en rojo.
   */
  expediente?: DatosDelExpediente | null;
  /** Etapas 4 a 7: económica, rechazo, negociación y buena pro (`economica.ts`). */
  finales?: EtapasFinales;
  /** Las segundas evaluaciones: subsanación, rechazo, negociación (`ronda.ts`). */
  rondas?: Array<{
    numero: number;
    fecha: string;
    noSubsanaron?: string[];
    documentos?: Array<{ postor: string; tipo: string; archivo?: string }>;
    cambios: Array<{ postor: string; cambios: string[] }>;
  }>;
}

/** Qué decidió quien evalúa sobre una oferta por debajo de la cuantía. */
function decisionSobreComposicion(p?: ResultadoPostor): string {
  if (p?.rechazo) return ` **${p.rechazo.rechazada ? 'Se rechaza la oferta' : 'No se rechaza la oferta'}.** ${p.rechazo.fundamento}`;
  if (p?.composicion?.decision === 'no_solicitar') return ' **No se solicitó el detalle de su composición**, por no configurarse ninguno de los supuestos del numeral 132.5.';
  if (p?.composicion?.decision === 'solicitar') return ` **Se solicitó el detalle de su composición**${p.composicion.notificada ? ` el ${fechaLarga(p.composicion.notificada)}` : ''}.`;
  return '';
}

/** Hora de Lima y de 24 horas: el servidor está en UTC. */
const enLima = (iso: string) =>
  new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

/**
 * Los nombres de los requisitos son el texto de las Bases, a veces de
 * trescientos caracteres. Entero va una vez, en el cuadro de requisitos; en
 * los cuadros que solo lo señalan basta con reconocerlo.
 */
const enCorto = (requisito: string) => recortar(requisito, 160);

/** El motivo sin el detalle ítem por ítem, que ya está en el cuadro de la etapa. */
const sinDetalle = (hallazgo: string) => hallazgo.replace(/\s*(?:Contrataciones revisadas|Detalle): [\s\S]*$/, '').trim() || hallazgo;

/**
 * Los postores que siguen en competencia con algo por decidir antes de la
 * buena pro. El acta del caso de medicamentos (14/12/2026) decía «se otorga
 * la buena pro» a una oferta cuya experiencia quedaba para el comité.
 */
/** Qué se negoció con un postor con quien no hubo acuerdo. */
function loNegociado(p: ResultadoPostor): string {
  const r = p.reduccion;
  const doc = (d?: string) => (d ? ` (${d})` : '');
  const precio = !r
    ? ''
    : r.respuesta === 'no_contesta'
      ? `no contestó la solicitud de reducción de su oferta${doc(r.documento)}.`
      : r.respuesta === 'no_acepta'
        ? `no aceptó reducir su precio${doc(r.documento)}.`
        : `redujo su oferta, pero el monto siguió por encima de la cuantía y sin recursos para cubrirlo${doc(r.documento)}.`;
  const s = p.prestaciones;
  const prestaciones = !s
    ? ''
    : s.monto
      ? `Con la no objeción del área usuaria se acordó reducir prestaciones o condiciones del requerimiento por ${enSoles(s.monto)}, monto para el que tampoco hubo recursos. Consta en ${s.acta}.`
      : s.noObjecion
        ? `Con la no objeción del área usuaria${doc(s.sustento)} se negoció la reducción de prestaciones o condiciones del requerimiento, sin llegar a un acuerdo. Consta en ${s.acta}.`
        : `El área usuaria no dio su no objeción a la reducción de prestaciones o condiciones del requerimiento${doc(s.sustento)}. Consta en ${s.acta}.`;
  return [precio, prestaciones].filter(Boolean).join(' ');
}

const conDecisionPendiente = (postores: ResultadoPostor[]) => postores.filter((p) => fichasPorDecidir(p).length > 0);

const etapaDe = (p: ResultadoPostor, e: Etapa) => p.etapas.find((x) => x.etapa === e);

/** Cómo quedó un postor en una etapa, dicho para el acta. */
function resultadoEnActa(p: ResultadoPostor, e: Etapa): string {
  const etapa = etapaDe(p, e);
  if (!etapa) return HUECO;
  if (etapa.omitida) return 'No evaluado';
  // En los cuadros sus documentos salen «Cumple»: se dice por qué queda fuera.
  if (e === 'admision' && excluidoPorImpedimento(p)) return `${ETIQUETA_RESULTADO[e].no_cumple} (${motivoDeExclusion(p)})`;
  return ETIQUETA_RESULTADO[e][etapa.resultado];
}

/** El resultado de cada contrato o certificado en su cuadro del acta. */
const ESTADO_DE_LA_PIEZA: Record<EstadoDeLaPieza, string> = { computa: 'Se computa', por_verificar: 'Por verificar', no_computa: 'No se computa' };

/** Lo que dice cada casilla de un anexo, con las palabras del modelo. */
const CASILLA: Record<Resultado, string> = {
  cumple: 'Cumple',
  no_cumple: 'No cumple',
  subsanable: 'Observado',
  revision_humana: 'Por revisar',
};

/** Palabras con las que decidir si dos textos hablan de lo mismo. */
function significativas(t: string): Set<string> {
  return new Set(
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .match(/[a-z0-9]{4,}/g) ?? [],
  );
}

/**
 * La ficha de un postor que corresponde a un requisito de las bases.
 *
 * El motor nombra el requisito como lo leyó en la oferta y las bases como
 * lo leyó en las bases, y no siempre coinciden letra por letra. Se busca
 * primero por su id y, si no, por las palabras que comparten.
 */
function fichaPara(fichas: FichaRequisito[], exigencia: ExigenciaBases): FichaRequisito | undefined {
  const porId = fichas.find((f) => f.id && f.id === exigencia.id);
  if (porId) return porId;
  const clave = significativas(exigencia.requisito);
  let mejor: FichaRequisito | undefined;
  let puntos = 0;
  for (const f of fichas) {
    // No sale de las Bases: no ocupa la casilla de ningún requisito.
    if (f.id === ID_IMPEDIMENTO) continue;
    const p = [...significativas(f.requisito)].filter((w) => clave.has(w)).length;
    if (p > puntos) {
      puntos = p;
      mejor = f;
    }
  }
  return puntos >= 2 ? mejor : undefined;
}

/** Cómo nombra el ACTA cada etapa, que no es como las nombra el motor. */
const ETAPA_EN_ACTA: Record<Etapa, string> = {
  admision: 'ADMISIÓN',
  calificacion: 'CALIFICACIÓN',
  evaluacion: 'EVALUACIÓN TÉCNICA',
};

/** Los títulos del desarrollo de cada etapa, como en el modelo. */
const TITULO_ETAPA: Record<Etapa, string> = {
  admision: 'DETALLE DE LAS OFERTAS EN LA ETAPA DE ADMISIÓN',
  calificacion: 'EVALUACIÓN DE LOS REQUISITOS DE CALIFICACIÓN',
  evaluacion: 'EVALUACIÓN DE LOS FACTORES DE EVALUACIÓN TÉCNICA',
};

/** Los párrafos con que el modelo abre cada etapa, literales. */
const INTRODUCCION: Record<Etapa, string[]> = {
  admision: [
    'Acto seguido, se procede a la descarga, apertura y revisión de las ofertas presentadas por los postores, verificándose la documentación exigida para su admisión, de conformidad con las Bases Integradas, el requerimiento y la normativa aplicable.',
    'Como resultado de dicha revisión, se determina el cumplimiento de los documentos de presentación obligatoria y demás exigencias establecidas para la admisión de las ofertas, conforme a la evaluación realizada en el “Anexo N.° 01 – Requisitos de Admisión”.',
  ],
  calificacion: [
    'Acto seguido, se procedió con la calificación de las ofertas admitidas, verificándose la documentación presentada por cada postor para acreditar el cumplimiento de los requisitos de calificación establecidos en el Capítulo III de la Sección Específica de las Bases Integradas.',
    'La evaluación de las condiciones mínimas exigidas fue efectuada de acuerdo al detalle establecido en el “Anexo N.° 02 – Requisitos de Calificación”, considerando los requisitos de calificación establecidas en las bases integradas y/o bases definitivas, según corresponda.',
  ],
  evaluacion: [
    'Acto seguido, se procede con la evaluación técnica de las ofertas que cumplieron los requisitos de calificación, aplicando los factores de evaluación, criterios de acreditación, puntajes y metodología de asignación establecidos en el Capítulo IV de la Sección Específica de las Bases Integradas y/o Bases Definitivas.',
    'La evaluación de las condiciones establecidas para cada factor fue efectuada de acuerdo a los detalles establecidos en el “Anexo N.° 03 – Factores de Evaluación Técnica”, que fueron establecidas en las Bases Integradas y/o Bases Definitivas, según corresponda.',
  ],
};

/** Qué deja constar el evaluador cuando no hubo que subsanar nada. */
const SIN_SUBSANACION: Record<Etapa, string> = {
  admision: `El ${EVALUADOR} deja constancia de que no se requirió subsanación de las ofertas, al no haberse identificado omisiones o defectos susceptibles de subsanación, de acuerdo con las Bases Integradas y la normativa aplicable.`,
  calificacion: `El ${EVALUADOR} deja constancia de que no se requirió subsanación durante la etapa de calificación, al no haberse identificado documentación o información susceptible de subsanación conforme a las Bases Integradas y la normativa aplicable.`,
  evaluacion: `El ${EVALUADOR} deja constancia de que no se requirió subsanación durante la etapa de evaluación técnica, al no haberse identificado documentación o información susceptible de subsanación conforme a las Bases Integradas y la normativa aplicable.`,
};

const gris = (texto: string, columnas?: number): CeldaCuadro => ({ texto, gris: true, columnas });
const crema = (texto: string, columnas?: number): CeldaCuadro => ({ texto, crema: true, columnas });
const llana = (texto: string, columnas?: number): CeldaCuadro => ({ texto, columnas });

/** Lo que tuvo que subsanar un postor en una etapa, requisito a requisito. */
function observados(p: ResultadoPostor, e: Etapa): Array<{ requisito: string; motivo: string }> {
  const et = etapaDe(p, e);
  if (!et || et.omitida) return [];
  // Al impedido no se le pide subsanar: el impedimento es insubsanable.
  if (excluidoPorImpedimento(p)) return [];
  const conFicha = et.fichas
    .filter((f) => f.resultado === 'subsanable')
    .map((f) => ({ requisito: f.requisito, motivo: f.hallazgo }));
  if (conFicha.length > 0) return conFicha;
  return (et.subsanaciones ?? []).map((s) => ({ requisito: s, motivo: '' }));
}

/** El acta con el nombre de quien evalúa en lugar de «[Comité / OEC / DEC…]», si se registró. */
export function piezasDelActa(datos: DatosActa): Pieza[] {
  const piezas = armarActa(datos);
  const organo = datos.expediente?.organo;
  if (!organo) return piezas;
  const quien = ORGANO[organo].conArticulo;
  return JSON.parse(JSON.stringify(piezas).replaceAll(`El ${EVALUADOR}`, quien.charAt(0).toUpperCase() + quien.slice(1)));
}

function armarActa({ bases, postores, expediente, finales, rondas }: DatosActa): Pieza[] {
  const proc = expediente?.nomenclatura ? { ...bases.procedimiento, numero: expediente.nomenclatura } : bases.procedimiento;
  const s = expediente?.sesion ?? {};
  const organo = expediente?.organo ? ORGANO[expediente.organo] : undefined;
  const miembros = integrantesConNombre(expediente);
  const designacion = expediente?.designacion;
  const piezas: Pieza[] = [];
  // Con precalificación el acta de la subetapa inicial termina en la lista de
  // precalificados, y la de la final parte de ella (art. 70.3).
  const lista = finales?.precalificacion;
  const deLaLista = expediente?.precalificacion;

  let n = 0;
  /** Un apartado de primer nivel: «I.», «II.»… */
  const apartado = (texto: string) => {
    n++;
    piezas.push({ clase: 'titulo', nivel: 1, numero: `${aRomano(n)}.`, texto });
    return n;
  };
  /** Sus hijas llevan numeración legal: «5.1.», «5.2.». */
  const subapartado = (padre: number, m: number, texto: string) =>
    piezas.push({ clase: 'titulo', nivel: 2, numero: `${padre}.${m}.`, texto });
  const parrafo = (texto: string, alineacion?: 'centro') =>
    piezas.push({ clase: 'parrafo', texto, alineacion });

  piezas.push(
    {
      clase: 'titulo',
      rol: 'encabezado',
      nivel: 0,
      texto: `ACTA N.° ${s.numeroActa ?? `${HUECO}-[AÑO]-[SIGLAS]`}`,
    },
    { clase: 'titulo', rol: 'subtitulo', nivel: 0, texto: lista ? 'ACTA DE PRECALIFICACIÓN DE OFERTAS INICIALES' : 'ACTA DE EVALUACIÓN DE OFERTAS' },
  );

  // ── I. Datos del procedimiento ──
  apartado('DATOS DEL PROCEDIMIENTO');
  piezas.push({
    clase: 'tabla',
    columnas: ['Campo', 'Información'],
    conContenido: 5,
    filas: [
      ['Entidad', proc.entidad ?? '[Nombre de la Entidad]'],
      ['Procedimiento de selección', proc.numero ?? '[Tipo y N.° de procedimiento]'],
      ['Objeto de contratación', proc.objeto ?? '[Bien / Servicio / Obra / Consultoría]'],
      ['Denominación de la contratación', proc.denominacion ?? HUECO],
      // La cuantía va SIEMPRE en blanco. Las bases no la publican —«no
      // se da a conocer a los proveedores», numeral 53.4 del artículo 53
      // del Reglamento—, así que lo que el motor lee de ellas es esa
      // frase y no la cifra. Observación de César (setiembre de 2026):
      // «este campo debe dejarse en blanco para ser completado
      // manualmente». Desde el 12/12/2026 se completa en los datos del
      // expediente: solo sale la que escribió quien evalúa.
      ['Cuantía', expediente?.cuantia ? enSoles(expediente.cuantia) : HUECO],
    ],
  });

  // ── Procedimiento aplicable ── Documento «PROCEDIMIENTOS DE EVALUACIÓN»
  // de César (17/10/2026): el acta sigue la secuencia y las reglas de
  // ESTAS bases, no una plantilla única (`procedimiento.ts`).
  const perfil = finales?.perfil;
  if (lista) {
    apartado('PROCEDIMIENTO DE EVALUACIÓN APLICABLE');
    parrafo(
      'La evaluación se realiza con precalificación, en dos subetapas (art. 70.3 del Reglamento). La presente acta corresponde a la subetapa inicial: la admisión y la revisión de los requisitos de calificación de las ofertas iniciales, para determinar los postores precalificados. La evaluación técnica y la económica se realizan con las ofertas definitivas.',
    );
  } else if (perfil) {
    apartado('PROCEDIMIENTO DE EVALUACIÓN APLICABLE');
    parrafo(
      `De acuerdo con las Bases Integradas (${perfil.nombre}), la evaluación de las ofertas se realiza en la siguiente secuencia: ${perfil.secuencia
        .map((e, i) => `${i + 1}) ${e}`)
        .join('; ')}.`,
    );
    piezas.push({
      clase: 'tabla',
      columnas: ['Etapa', 'Regla aplicable', 'Fuente'],
      conContenido: perfil.reglas.length,
      filas: perfil.reglas.map((r) => [r.etapa, r.regla, r.fuente]),
    });
    for (const a of perfil.avisos) piezas.push({ clase: 'nota', texto: a });
  }

  // ── II. Instalación ──
  apartado('INSTALACIÓN DE LA SESIÓN');
  const uno = organo?.miembros === 1;
  const modalidad = s.modalidad ? `de manera ${s.modalidad}` : '[de manera presencial / virtual / mixta]';
  // La DEC no se designa para cada procedimiento: solo si se escribió un documento.
  const mediante =
    expediente?.organo === 'dec' && !designacion?.documento
      ? ''
      : `, ${expediente?.organo === 'dec' ? 'designada' : uno ? 'designado' : 'designados'} mediante ${
          designacion?.documento
            ? `${designacion.documento}${designacion.fecha ? `, de fecha ${fechaLarga(designacion.fecha)}` : ''}`
            : '[documento de designación, número y fecha]'
        }`;
  const quienes = uno ? organo!.conArticulo : `los integrantes ${organo ? organo.conArticulo.replace(/^el /, 'del ') : 'del [Comité / Jurado / Oficial de Compra]'}`;
  parrafo(
    `En ${s.ciudad ?? '[ciudad]'}, siendo las ${s.hora ?? '[hora]'} horas del ${fechaLarga(s.fecha) ?? '[día] de [mes] de [año]'}, ` +
      `${uno ? 'se reunió' : 'se reunieron'} ${modalidad} ${quienes}${mediante}, ${uno ? 'a cargo' : 'encargados'} de la preparación, ` +
      'conducción y realización del procedimiento de selección indicado.',
  );

  // ── III. Quorum ── El modelo lo trae siempre; sin datos, con sus huecos.
  apartado('SOBRE EL QUORUM Y LOS MIEMBROS PARTICIPANTES DE LA SESIÓN');
  parrafo(
    'El quorum necesario que exige la normativa de contrataciones del Estado, se logró con la presencia de los siguientes miembros:',
  );
  const comite =
    miembros.length > 0
      ? miembros.map((m, i) => [String(i + 1), m.nombre ?? HUECO, m.cargo || HUECO, m.condicion || HUECO])
      : [1, 2, 3].map((i) => [
          String(i),
          HUECO,
          '[Presidente / Integrante / Oficial de Compra]',
          '[Profesional con conocimiento técnico / Comprador público / otros]',
        ]);
  piezas.push({
    clase: 'tabla',
    columnas: ['N.°', 'Nombres y apellidos', 'Cargo', 'Condición'],
    filas: comite,
    conContenido: comite.length,
  });
  parrafo(
    'Se deja constancia de la participación de los integrantes antes indicados para el desarrollo de las actuaciones correspondientes a la presente sesión.',
  );

  // ── IV. Postores ──
  apartado('DETALLE DE LOS POSTORES');
  parrafo(
    'En el día y horario señalado en el cronograma del SEACE, los siguientes postores presentaron su oferta a través del SEACE:',
  );
  piezas.push({
    clase: 'tabla',
    columnas: ['N.°', 'Nombre o razón social del postor', 'Integrantes del consorcio', 'Porcentaje de participación'],
    conContenido: postores.length,
    filas: postores.map((x, i) => [
      String(i + 1),
      x.postor,
      x.consorcio?.map((c) => c.nombre).join('\n') ?? 'No aplica',
      x.consorcio?.map((c) => c.participacion ?? HUECO).join('\n') ?? 'No aplica',
    ]),
  });

  // ── Constancia del Buscador de Proveedores ── «El acta debe llevar la
  // constancia detallada»: fecha y hora, RUC y razón social de cada
  // integrante y resultado individualizado (César, 11/12/2026). Las
  // evaluaciones que no se consultaron no llevan el apartado.
  if (postores.some((x) => x.proveedores?.length)) {
    apartado('CONSTANCIA DE VERIFICACIÓN DE IMPEDIMENTOS Y SANCIONES EN EL BUSCADOR OECE / PLADICOP');
    parrafo(
      'Se deja constancia de la consulta automatizada de cada postor, y de cada integrante en el caso de los consorcios, en el Buscador de Proveedores del OECE, con el siguiente resultado:',
    );
    const filas = postores.flatMap((x) =>
      x.proveedores?.length
        ? x.proveedores.map((c) => [
            x.consorcio?.length ? `${c.razonSocial && c.estado === 'consultado' ? c.razonSocial : c.nombre}\n(${x.postor})` : c.razonSocial && c.estado === 'consultado' ? c.razonSocial : c.nombre,
            c.ruc && c.estado !== 'otro_proveedor' ? c.ruc : HUECO,
            enLima(c.consultado),
            constanciaDe(c),
          ])
        : [[x.postor, HUECO, HUECO, 'No consultado. Verificación pendiente a cargo del comité.']],
    );
    piezas.push({ clase: 'tabla', columnas: ['Razón social', 'RUC', 'Fecha y hora de la consulta', 'Resultado'], conContenido: filas.length, filas });
    for (const x of postores) {
      const aviso = avisoDeMulta(x.proveedores);
      if (aviso) piezas.push({ clase: 'nota', texto: aviso });
    }
  }

  if (deLaLista) {
    apartado('SUBETAPA INICIAL DE PRECALIFICACIÓN');
    parrafo('La admisión y los requisitos de calificación se revisaron en la subetapa inicial, con las ofertas iniciales. Los postores precalificados, invitados a presentar sus ofertas definitivas (arts. 70.3 y 70.4 del Reglamento), son los siguientes:');
    piezas.push({
      clase: 'tabla',
      columnas: ['N.°', 'Postor precalificado', 'Integrantes del consorcio', '¿Presentó oferta definitiva?'],
      conContenido: deLaLista.postores.length,
      filas: deLaLista.postores.map((x, i) => [String(i + 1), x.postor, x.integrantes?.join('\n') || 'No aplica', postores.some((y) => mismoPostor(y.postor, x.postor)) ? 'Sí' : HUECO]),
    });
  }

  // ── Por etapa: desarrollo, subsanación y resultado consolidado ──
  const etapasDelActa = ((perfil && !perfil.conTecnica ? ['admision', 'calificacion'] : ['admision', 'calificacion', 'evaluacion']) as Etapa[]).filter(
    (e) => !(lista && e === 'evaluacion') && !(deLaLista && e !== 'evaluacion'),
  );
  for (const etapa of etapasDelActa) {
    apartado(TITULO_ETAPA[etapa]);
    for (const t of INTRODUCCION[etapa]) parrafo(t);

    // En obras y consultoría de obras el equipamiento y la infraestructura
    // estratégicos no se califican: no van entre los evaluados y queda
    // constancia de que se acreditan para perfeccionar el contrato (César,
    // doc 26, 18/12/2026).
    const enCalificacion = etapa === 'calificacion' && perfil ? apartarPorObjeto(perfil.clase, bases.calificacion) : null;
    const exigencias =
      etapa === 'admision' ? bases.admision : etapa === 'calificacion' ? (enCalificacion?.exigencias ?? bases.calificacion) : bases.factores;
    if (enCalificacion && enCalificacion.apartadas.length > 0) {
      parrafo(
        `El ${EVALUADOR} deja constancia de que los siguientes requisitos previstos en las Bases no se califican: ${enCalificacion.apartadas
          .map((a) => `«${a.requisito}»`)
          .join(', ')}. ${MOTIVO_EN_OBRAS}`,
      );
    }
    if (etapa === 'calificacion' && exigencias.length > 0) {
      parrafo('Los siguientes requisitos de calificación fueron evaluados:');
      piezas.push({
        clase: 'tabla',
        columnas: ['Código', 'Requisito de calificación', 'Condición mínima exigida según bases'],
        conContenido: exigencias.length,
        filas: exigencias.map((e, i) => [
          String.fromCharCode(65 + i),
          e.requisito,
          e.reglaBases || e.documento || HUECO,
        ]),
      });
    }
    if (etapa === 'evaluacion' && exigencias.length > 0) {
      parrafo('**Factores de evaluación técnica establecidos en las bases**');
      piezas.push({
        clase: 'tabla',
        columnas: ['Código', 'Factor de evaluación técnica', 'Documento(s) para acreditar'],
        conContenido: exigencias.length,
        filas: exigencias.map((e, i) => [String.fromCharCode(65 + i), e.requisito, e.documento ?? HUECO]),
      });
    }

    // El análisis de cada postor, que es lo que sostiene el resultado. No
    // está en el modelo como tal —allí lo llevan los anexos en una
    // casilla—, pero sin él el acta no dice por qué.
    for (const x of postores) {
      const et = etapaDe(x, etapa);
      if (!et) continue;
      parrafo(`**${x.postor}** — ${resultadoEnActa(x, etapa)}`);
      if (et.omitida) {
        parrafo(`*${et.motivoOmision ?? 'No evaluado.'}*`);
        continue;
      }
      if (et.fichas.length > 0) {
        piezas.push({
          clase: 'tabla',
          columnas:
            etapa === 'evaluacion' ? ['Factor', 'Análisis', 'Puntaje'] : ['Requisito', 'Análisis', 'Resultado'],
          conContenido: et.fichas.length,
          filas: et.fichas.map((f) =>
            etapa === 'evaluacion'
              ? [f.requisito, sustentoDeLaFicha(f).texto, `${f.puntaje ?? 0} / ${f.puntajeMaximo ?? HUECO}`]
              : [f.requisito, sustentoDeLaFicha(f).texto, CASILLA[f.resultado]],
          ),
        });
        // Un cuadro por contrato y por certificado, no un párrafo con todo
        // (César, doc 27, 21/12/2026: «una ficha por contrato y por
        // profesional y certificado»).
        for (const f of et.fichas) {
          const { contrataciones } = sustentoDeLaFicha(f);
          if (contrataciones?.length) {
            parrafo(`*${enCorto(f.requisito).replace(/[.;]$/, '')} — evaluación de cada contratación:*`);
            piezas.push({
              clase: 'tabla',
              columnas: ['N.°', 'Entidad / folios', 'Monto que consta', 'Participación', 'Importe acreditado', 'Resultado', 'Observación'],
              conContenido: contrataciones.length,
              filas: contrataciones.map((c) => [
                c.n,
                [c.cliente || 'Cliente no identificado', c.contrato, c.folios].filter(Boolean).join(' · '),
                c.montoQueConsta === null ? 'Sin monto' : enSoles(c.montoQueConsta),
                `${c.participacion} %`,
                c.importe === null ? '—' : enSoles(c.importe),
                ESTADO_DE_LA_PIEZA[c.estado],
                c.observaciones.join(' ') || 'Sin observación.',
              ]),
            });
          }
          for (const it of f.items ?? []) {
            if (!it.certificados?.length) continue;
            parrafo(`*${it.item}${it.persona ? ` — ${it.persona}` : ''}: evaluación de cada certificado o constancia${it.meses ? ` (acredita ${it.meses.acreditados} de ${it.meses.exigidos} meses exigidos)` : ''}:*`);
            piezas.push({
              clase: 'tabla',
              columnas: ['N.°', 'Emisor / folio', 'Cargo', 'Período', 'Meses', 'Resultado', 'Observación'],
              conContenido: it.certificados.length,
              filas: it.certificados.map((x, k) => [
                String(k + 1).padStart(2, '0'),
                [x.empleador || 'Emisor no identificado', x.folio ? `folio ${x.folio}` : ''].filter(Boolean).join(' · '),
                x.cargo || '—',
                x.desde || x.hasta ? `${x.desde || '¿?'} – ${x.hasta || '¿?'}` : '—',
                x.estado === 'no_computa' ? '0' : String(x.meses),
                ESTADO_DE_LA_PIEZA[x.estado],
                x.motivo || 'Sin observación.',
              ]),
            });
          }
        }
      }
      // Lo que queda para el comité ya tiene su motivo en el cuadro: el
      // fundamento lo repetía entero, cortado a la mitad.
      const porDecidir = et.resultado === 'revision_humana' ? et.fichas.filter((f) => f.resultado === 'revision_humana') : [];
      if (porDecidir.length) parrafo(`*Queda para el comité: ${porDecidir.map((f) => `«${enCorto(f.requisito).replace(/[.;]$/, '')}»`).join('; ')}. El motivo está en el cuadro anterior.*`);
      else if (et.fundamento) parrafo(`*${et.fundamento}*`);
    }

    // Subsanación de la etapa, con las dos partes del modelo.
    const num = apartado(`SUBSANACIÓN DE LA OFERTA EN LA ETAPA DE ${ETAPA_EN_ACTA[etapa]}`);
    subapartado(num, 1, 'Declaración sobre la exigencia de subsanación');
    const conSubsanacion = postores.filter((x) => observados(x, etapa).length > 0);
    if (conSubsanacion.length === 0) {
      parrafo('**No se requirió subsanación**');
      parrafo(SIN_SUBSANACION[etapa]);
    } else {
      parrafo('**Se requirió y evaluó la subsanación**');
      parrafo(
        `El ${EVALUADOR} requirió la subsanación de la oferta presentada por ${
          conSubsanacion.length === 1 ? 'el siguiente postor' : 'los siguientes postores'
        }:`,
      );
      for (const x of conSubsanacion) {
        piezas.push({
          clase: 'cuadro',
          proporciones: [2552, 4961],
          filas: [
            [gris('Nombre o razón social del postor'), crema(x.postor)],
            [gris('Ítem(s) / Lote(s)'), crema('[Indicar el número de ítem/ítem único/lotes]')],
            [gris('Datos'), gris('Registro')],
            [llana('Documento de requerimiento'), llana('[Tipo y N.° de documento]')],
            [llana('Fecha de notificación'), llana('[DD/MM/AAAA]')],
            // Dos días hábiles: el numeral 78.4 del artículo 78 del
            // Reglamento. No es un dato de la Entidad sino de la norma.
            [llana('Plazo otorgado'), llana('02 (dos) días hábiles')],
            [llana('Medio de notificación'), llana(MEDIO)],
          ],
        });
      }

      subapartado(num, 2, 'Matriz de trazabilidad de la subsanación');
      for (const x of conSubsanacion) {
        const obs = observados(x, etapa);
        piezas.push({
          clase: 'cuadro',
          proporciones: [462, 1522, 5849],
          filas: [
            [gris('Nombre o razón social del postor', 2), crema(x.postor)],
            [gris('Ítem(s) / Lote(s)', 2), crema('[Indicar el número de ítem/ítem único/lotes]')],
            [gris('N.º'), gris('Aspecto'), gris('Registro')],
            [
              llana('1'),
              llana('Observación'),
              llana(
                obs
                  .map((o) =>
                    `Documento o requisito observado: ${o.requisito}${o.motivo ? `\nMotivo: ${o.motivo}` : '\nMotivo: [●]'}\nSustento: ${citaDeLaSubsanacion(sustentoDeLaSubsanacion({ requisito: o.requisito, hallazgo: o.motivo }))}`,
                  )
                  .join('\n'),
              ),
            ],
            [
              llana('2'),
              llana('Requerimiento'),
              llana('Documento N.º [●]\nFecha de notificación: [●]\nPlazo otorgado: 02 (dos) días hábiles'),
            ],
            [
              llana('3'),
              llana('Subsanación presentada'),
              llana(`Documento N.º [●]\nFecha y hora de presentación: [●]\nMedio: ${MEDIO}`),
            ],
            [
              llana('4'),
              llana('Verificación y resultado'),
              llana(
                'Oportunidad: ☐ Dentro del plazo   ☐ Fuera del plazo\nResultado: ☐ Subsanó conforme   ☐ No subsanó conforme',
              ),
            ],
            [
              llana('5'),
              llana('Resultado de la subsanación'),
              llana(
                'Sustento: [Consignar de manera breve y objetiva la razón que sustenta el resultado, indicando la disposición normativa aplicable.]',
              ),
            ],
          ],
        });
      }
    }

    // Resultado consolidado de la etapa: la comparación que pidió César.
    apartado(
      `RESULTADO CONSOLIDADO DE LA ETAPA DE ${ETAPA_EN_ACTA[etapa]}${etapa === 'evaluacion' ? '' : ' DE OFERTAS'}`,
    );
    if (etapa === 'evaluacion') {
      parrafo(
        'Concluida la evaluación individual de las ofertas en la etapa de evaluación técnica y, de corresponder, la evaluación de las subsanaciones, se obtiene el siguiente resultado:',
      );
      const simultanea = perfil?.economica.tipo === 'simultanea';
      const sinEconomica = perfil?.economica.tipo === 'fija';
      const minimo = perfil ? (simultanea || sinEconomica ? null : perfil.puntajeTecnicoMinimo) : bases.puntajeTecnicoMinimo;
      if (simultanea) {
        parrafo(
          `La evaluación económica es simultánea a la técnica (art. 74.1 a) del Reglamento): la oferta económica es un factor de evaluación de hasta ${perfil!.economica.puntajeMaximo} puntos y no se exige puntaje técnico mínimo para acceder a ella.`,
        );
      } else if (sinEconomica) {
        parrafo('La oferta económica es fija: no se asigna puntaje económico y el puntaje total es el puntaje técnico.');
      }
      // Sin mínimo que aplicar (bienes: simultánea; oferta fija: no hay
      // económica) las columnas del mínimo y del acceso no dicen nada.
      if (perfil && (simultanea || sinEconomica)) {
        piezas.push({
          clase: 'tabla',
          columnas: ['N.°', 'Postor / Consorcio', 'Ítem(s) / Lote(s)', 'Puntaje técnico'],
          conContenido: postores.length,
          filas: postores.map((x, i) => {
            const et = etapaDe(x, 'evaluacion');
            return [String(i + 1), x.postor, '[Ítem / Lote]', et?.omitida || !et ? 'No evaluado' : String(et.puntaje ?? 0)];
          }),
        });
      } else piezas.push({
        clase: 'tabla',
        columnas: [
          'N.°',
          'Postor / Consorcio',
          'Ítem(s) / Lote(s)',
          'Puntaje técnico',
          'Puntaje mínimo',
          'Resultado ¿Accede a evaluación económica?',
        ],
        conContenido: postores.length,
        filas: postores.map((x, i) => {
          const et = etapaDe(x, 'evaluacion');
          const puntaje = et?.omitida ? 'No evaluado' : String(et?.puntaje ?? 0);
          const accede = et?.omitida
            ? NO
            : minimo == null
              ? NI
              : (et?.puntaje ?? 0) >= minimo
                ? SI
                : NO;
          return [String(i + 1), x.postor, '[Ítem / Lote]', puntaje, minimo == null ? HUECO : String(minimo), accede];
        }),
      });
    } else {
      parrafo(
        etapa === 'admision'
          ? 'Concluida la evaluación individual de las ofertas admitidas, no admitidas y, de corresponder, la evaluación de las subsanaciones, se obtiene el siguiente resultado:'
          : 'Concluida la evaluación individual de las ofertas calificadas, descalificadas y, de corresponder, la evaluación de las subsanaciones, se obtiene el siguiente resultado:',
      );
      piezas.push({
        clase: 'tabla',
        columnas: [
          'N.°',
          'Postor / Consorcio',
          'Ítem(s) / Lote(s)',
          etapa === 'admision' ? 'Resultado de la admisión' : 'Resultado de calificación',
        ],
        conContenido: postores.length,
        filas: postores.map((x, i) => [String(i + 1), x.postor, '[Ítem / Lote]', resultadoEnActa(x, etapa)]),
      });
    }
  }

  const soles = (n?: number) =>
    typeof n === 'number' ? n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '[Indicar el monto]';
  // Los apartados económicos, el consolidado y la buena pro son de las ofertas
  // definitivas: el acta de la subetapa inicial no los lleva.
  if (!lista) {
    // ── Económica ── Con los montos leídos de cada oferta y la fórmula de
    // las Bases (`economica.ts`); sin ellos, para que el comité la complete.
    const accedenEco = postores.filter((x) =>
      typeof x.accedeEconomica === 'boolean'
        ? x.accedeEconomica
        : (() => {
            const et = etapaDe(x, 'evaluacion');
            return !!et && !et.omitida;
          })(),
    );
    const tipoEco = perfil?.economica.tipo;
    apartado(
      tipoEco === 'simultanea'
        ? 'EVALUACIÓN ECONÓMICA DE LAS OFERTAS (SIMULTÁNEA A LA TÉCNICA)'
        : tipoEco === 'fija'
          ? 'VERIFICACIÓN DE LA OFERTA ECONÓMICA FIJA'
          : tipoEco === 'menor_precio'
            ? 'EVALUACIÓN ECONÓMICA DE LAS OFERTAS (MENOR PRECIO)'
            : tipoEco === 'lances'
              ? 'EVALUACIÓN ECONÓMICA DE LAS OFERTAS (LANCES EN LÍNEA)'
              : 'EVALUACIÓN ECONÓMICA DE LAS OFERTAS',
    );
    parrafo(
      tipoEco === 'simultanea'
        ? 'La oferta económica de cada postor admitido y calificado se evalúa como un factor más, simultáneamente con los factores técnicos. Previo a la asignación de puntaje económico, se realiza la verificación del cumplimiento de la oferta económica.'
        : tipoEco === 'posterior' || tipoEco === 'limitada'
          ? `Acto seguido, se procede con la evaluación económica de las ofertas que alcanzaron el puntaje técnico mínimo${perfil?.puntajeTecnicoMinimo != null ? ` de ${perfil.puntajeTecnicoMinimo} puntos` : ''} (art. 74.1 b) del Reglamento). Previo a la asignación de puntaje económico, se realiza la verificación del cumplimiento de la oferta económica${tipoEco === 'limitada' && perfil?.economica.rango ? `, incluido el rango de la oferta limitada (${perfil.economica.rango.maximo ? `entre el ${Math.round(perfil.economica.rango.minimo * 100)} % y el ${Math.round(perfil.economica.rango.maximo * 100)} %` : `no menor al ${Math.round(perfil.economica.rango.minimo * 100)} %`} de la cuantía)` : ''}.`
          : tipoEco === 'fija'
            ? 'Se verifica que la oferta económica de cada postor corresponda al 100 % de la cuantía de la contratación; la que no corresponda se descalifica. No se asigna puntaje económico.'
            : tipoEco === 'menor_precio'
              ? 'El único factor de evaluación es el precio: se establece el orden de prelación considerando en el primer lugar a quien oferte el menor monto (art. 74.3 del Reglamento).'
              : tipoEco === 'lances'
                ? 'La evaluación económica se realizó mediante lances en línea en la Pladicop; el orden de prelación es el del menor al mayor último lance (art. 96.4 del Reglamento).'
                : 'Acto seguido, se procede con la evaluación económica de las ofertas que cumplieron las condiciones establecidas para acceder a esta etapa. Previo a la asignación de puntaje económica, se realiza la verificación del cumplimiento de la oferta económica.',
    );
    if (finales?.descalificados?.length) {
      piezas.push({ clase: 'lista', marca: 'vineta', elementos: finales.descalificados.map((d) => `**${d.postor}**: ${d.motivo}`) });
    }
    if (bases.evaluacionEconomica) {
      piezas.push({
        clase: 'nota',
        texto:
          `Según las Bases Integradas, la evaluación económica otorga hasta ${
            bases.evaluacionEconomica.puntajeMaximo ?? HUECO
          } puntos. ${!finales || !bases.evaluacionEconomica.formula || finales.metodo.includes(bases.evaluacionEconomica.formula) ? (finales ? '' : bases.evaluacionEconomica.formula ?? '') : bases.evaluacionEconomica.formula} ${
            finales ? finales.metodo : 'El comité consigna los montos ofertados y aplica la fórmula de las Bases.'
          }`.trim(),
      });
    }
    piezas.push({
      clase: 'cuadro',
      proporciones: [677, 3717, 1276, 1417, 1320],
      filas: [
        [gris('Ítem / Lote:', 2), crema('[Indicar el número de ítem/ítem único/lotes]', 3)],
        [
          gris('N.º'),
          gris('Nombre o razón social del postor'),
          gris('Monto ofertado (S/)'),
          gris('Puntaje económico'),
          gris('¿Documento observado?'),
        ],
        ...(accedenEco.length > 0 ? accedenEco : [{ postor: '[Razón social / Consorcio]' } as ResultadoPostor]).map(
          (x, i) => [
            llana(String(i + 1).padStart(2, '0')),
            llana(x.postor),
            llana(soles(x.ofertaEconomica?.monto)),
            llana(typeof x.puntajeEconomico === 'number' ? String(x.puntajeEconomico) : HUECO),
            llana(finales?.rechazo.some((r) => r.postor === x.postor) ? SI : finales ? NO : NI),
          ],
        ),
      ],
    });

    // ── Verificación de montos por debajo de la cuantía ── Solo bienes y
    // servicios (art. 132.5); no en obras ni subasta inversa (132.7).
    const conRechazo = perfil ? perfil.rechazo : true;
    if (conRechazo) {
      const ver = apartado(
        'VERIFICACIÓN DE LOS MONTOS QUE SE ENCUENTRAN SUSTANCIALMENTE POR DEBAJO LA CUANTÍA Y/O LA POSIBILIDAD DE SOLICITAR SUBSANACIÓN',
      );
      subapartado(
        ver,
        1,
        'Declaración sobre la exigencia de un monto sustancialmente por debajo de la cuantía y/o subsanación',
      );
      if (finales && finales.rechazo.length === 0) {
        parrafo(
          `El ${EVALUADOR} deja constancia de que no se identificaron ofertas sustancialmente por debajo de la cuantía de la contratación que justifiquen solicitar la descripción a detalle de su composición (art. 132.5 del Reglamento).`,
        );
      } else if (finales) {
        parrafo(
          'Las siguientes ofertas se encuentran por debajo de la cuantía de la contratación. Corresponde al comité decidir si solicita la descripción a detalle de su composición antes de resolver sobre su rechazo:',
        );
        piezas.push({ clase: 'lista', marca: 'vineta', elementos: finales.rechazo.map((r) => `**${r.postor}**: ${r.fundamento}${decisionSobreComposicion(postores.find((x) => x.postor === r.postor))}`) });
      } else {
        piezas.push({ clase: 'nota', texto: '[Seleccione y consigne únicamente el supuesto que corresponda:]' });
        parrafo('**No se requirió justificación y/o subsanación**');
        parrafo(
          `El ${EVALUADOR} deja constancia de que no se requirió [justificación / subsanación] durante la etapa de evaluación económica, al no haberse identificado documentación o información susceptible de justificación y/o subsanación conforme a las Bases y la normativa aplicable.`,
        );
        parrafo('**Se requirió y evaluó la subsanación**');
        parrafo(
          `El ${EVALUADOR} requirió la [justificación / subsanación] de la oferta económica presentada por el siguiente postor: ${HUECO}`,
        );
      }
      subapartado(ver, 2, 'Resultado de la evaluación económica');
      parrafo('Concluida la evaluación individual de la evaluación económica, se obtiene el siguiente resultado:');
      piezas.push({
        clase: 'tabla',
        columnas: ['N.º', 'Nombre o razón social del postor', 'Ítem(s) / Lote(s)', '¿Oferta económica rechazada?'],
        conContenido: accedenEco.length,
        filas: accedenEco.map((x, i) => [String(i + 1), x.postor, '[Ítem / Lote]', finales ? (x.rechazo?.rechazada ? SI : NO) : NI]),
      });
    }
    if (finales?.negociacion) {
      apartado('NEGOCIACIÓN');
      parrafo(finales.negociacion.fundamento);
    }
    // Con quien no hubo acuerdo, qué se negoció: sin esto el acta pasaba al
    // siguiente postor sin decir que también se revisaron las prestaciones.
    const agotados = postores.filter((x) => x.negociacionCerrada && (x.reduccion || x.prestaciones));
    if (agotados.length) {
      if (!finales?.negociacion) apartado('NEGOCIACIÓN');
      piezas.push({ clase: 'lista', marca: 'vineta', elementos: agotados.map((x) => `**${x.postor}**: ${loNegociado(x)}`) });
    }
  }

  // ── Segunda evaluación ── Lo que llegó después de la primera acta
  // (documento 13 de César): solo esos documentos, sobre lo ya evaluado.
  for (const r of rondas ?? []) {
    apartado(
      `EVALUACIÓN DE LOS DOCUMENTOS PRESENTADOS CON POSTERIORIDAD (SESIÓN ${r.numero + 1}, ${new Date(r.fecha).toLocaleDateString('es-PE')})`,
    );
    parrafo(
      `El ${EVALUADOR} evalúa los documentos de subsanación, rechazo de oferta y/o negociación recibidos con posterioridad a la primera evaluación, sin volver a evaluar las ofertas, sobre los resultados de la primera acta:`,
    );
    if (r.documentos && r.documentos.length > 0) {
      piezas.push({
        clase: 'tabla',
        columnas: ['Postor', 'Documento', 'Tipo'],
        filas: r.documentos.map((d) => [d.postor, d.archivo ?? '—', d.tipo]),
        conContenido: r.documentos.length,
      });
    }
    if (r.noSubsanaron && r.noSubsanaron.length > 0) {
      parrafo(`No presentaron la subsanación requerida dentro del plazo: ${r.noSubsanaron.join(', ')}.`);
    }
    piezas.push({
      clase: 'lista',
      marca: 'vineta',
      elementos: r.cambios.flatMap((c) => c.cambios.map((x) => `**${c.postor}**: ${x}`)),
    });
  }

  if (!lista) {
    // ── Bonificaciones ── Art. 75.5 (MYPE, modalidad abreviada) y 75.6
    // (provincia o colindante): se aplican sobre el puntaje total.
    if (perfil && (finales?.bonificaciones?.length || perfil.bonificaciones.mype || perfil.bonificaciones.provincia)) {
      apartado('BONIFICACIONES');
      const bon = finales?.bonificaciones ?? [];
      if (bon.length === 0) {
        parrafo(
          `Las Bases prevén ${[perfil.bonificaciones.mype ? 'la bonificación del cinco por ciento (5 %) para la micro y pequeña empresa' : '', perfil.bonificaciones.provincia ? 'la bonificación del diez por ciento (10 %) por domicilio en la provincia o colindante' : ''].filter(Boolean).join(' y ')}. Ningún postor que accedió a la evaluación la solicitó.`,
        );
      } else {
        parrafo('Los siguientes postores solicitaron bonificaciones sobre su puntaje total:');
        piezas.push({
          clase: 'tabla',
          columnas: ['Postor', 'Bonificación', '¿Se aplica?', 'Puntaje total sin bonificación', 'Puntaje total con bonificación'],
          conContenido: bon.length,
          filas: bon.map((b) => {
            const x = postores.find((y) => y.postor === b.postor);
            return [
              b.postor,
              b.detalle,
              b.estado ? NOMBRE_ESTADO_BONIFICACION[b.estado] : b.aplicada ? 'Sí' : 'No',
              String(x?.puntajeSinBonificacion ?? x?.puntajeTotal ?? HUECO),
              String(x?.puntajeTotal ?? HUECO),
            ];
          }),
        });
      }
    }
  }

  // ── Control de plataformas ── El cuadro que pidió César
  // («Consideraciones para bonificaciones», 11/12/2026).
  const plataformas = controlDePlataformas(postores, finales);
  if (plataformas.length) {
    apartado('CONTROL DE PLATAFORMAS PÚBLICAS EXTERNAS');
    piezas.push({
      clase: 'tabla',
      columnas: ['Postor', 'Plataforma de consulta', 'Elemento verificado', 'Resultado', 'Impacto en la oferta'],
      conContenido: plataformas.length,
      filas: plataformas.map((f) => [f.postor, f.plataforma, f.elemento, f.resultado, f.impacto]),
    });
  }

  // Si en este acto se otorga la buena pro: el acuerdo final no puede
  // aprobarla cuando el apartado de la buena pro dice que es provisional
  // (César, doc 27, 21/12/2026: «aún aparece "se otorga la buena pro" con
  // verificaciones pendientes»).
  let buenaProOtorgada = false;
  if (!lista) {
    // ── Resultado consolidado general ──
    apartado('RESULTADO CONSOLIDADO DE LA EVALUACIÓN DE OFERTAS');
    parrafo(
      'Concluida la evaluación individual de las ofertas en las etapas de admisión, calificadas, evaluación técnica y económica, se obtiene el siguiente resultado:',
    );
    piezas.push({
      clase: 'tabla',
      columnas: [
        'N.°',
        'Nombre o razón social del postor',
        'Resultado de la Admisión',
        'Resultado de la Calificación',
        'Puntaje técnico',
        'Puntaje económico',
        'Puntaje total obtenido + bonificación',
        'Orden de prelación',
      ],
      conContenido: postores.length,
      filas: postores.map((x, i) => [
        String(i + 1),
        x.postor,
        resultadoEnActa(x, 'admision'),
        resultadoEnActa(x, 'calificacion'),
        etapaDe(x, 'evaluacion')?.omitida ? 'No evaluado' : String(x.puntajeTecnico ?? 0),
        typeof x.puntajeEconomico === 'number' ? String(x.puntajeEconomico) : '—',
        typeof x.puntajeTotal === 'number'
          ? x.bonificacionesAplicadas?.length
            ? `${x.puntajeTotal} (${x.puntajeSinBonificacion} + ${x.bonificacionesAplicadas.join(' + ')})`
            : String(x.puntajeTotal)
          : perfil && (perfil.economica.tipo === 'menor_precio' || perfil.economica.tipo === 'lances') && x.ofertaEconomica
            ? `S/ ${soles(x.ofertaEconomica.monto)}`
            : x.descalificadoEconomica
              ? 'Descalificada'
              : etapaDe(x, 'evaluacion')?.omitida
                ? '—'
                : '[Indicar puntaje obtenido]',
        x.prelacion ? String(x.prelacion) : '—',
      ]),
    });

    // ── Buena pro ──
    apartado('OTORGAMIENTO DE LA BUENA PRO');
    // La buena pro puede ir a quien no es el primero, si con él no se llegó a
    // un acuerdo sobre el monto (arts. 132.2 y 167.2).
    const elegido = finales?.buenaPro.postor ? postores.find((x) => x.postor === finales.buenaPro.postor) : undefined;
    const ganador = elegido ?? postores.find((x) => x.prelacion === 1);
    const empatados = elegido ? [elegido] : postores.filter((x) => x.prelacion === 1);
    const lugar = ganador?.prelacion && ganador.prelacion > 1 ? `El lugar ${ganador.prelacion}` : 'El primer lugar';
    if (finales?.desierto) {
      parrafo(finales.desierto);
    } else if (perfil?.nulidad) {
      parrafo(perfil.nulidad);
      if (ganador && empatados.length === 1) {
        parrafo(`Como referencia, con el puntaje de las Bases el primer lugar corresponde a **${ganador.postor}**${typeof ganador.puntajeTotal === 'number' ? `, con ${ganador.puntajeTotal} puntos totales` : ''}.`);
      }
    } else if (!ganador) {
      parrafo(
        'Ningún postor alcanzó la etapa de evaluación técnica con puntaje, por lo que no corresponde otorgar la buena pro en este acto.',
      );
    } else if (empatados.length > 1) {
      buenaProOtorgada = !!finales?.buenaPro.empate && conDecisionPendiente(postores).length === 0;
      parrafo(
        finales?.buenaPro.empate
          ? finales.buenaPro.fundamento
          : `Se ha producido un empate en el primer lugar entre ${empatados.map((x) => x.postor).join(' y ')}, ` +
              `con ${ganador.puntajeTecnico} puntos. El desempate se resuelve conforme al artículo 81 del Reglamento: ` +
              'mejor puntaje técnico, MYPE integrada por personas con discapacidad, MYPE y, en último término, sorteo.',
      );
    } else {
      const pendientes = conDecisionPendiente(postores);
      if (pendientes.length) {
        parrafo(
          `**El orden de prelación es provisional.** Antes de otorgar la buena pro, el comité debe decidir los puntos pendientes de ${pendientes.map((p) => p.postor).join(', ').replace(/, ([^,]+)$/, (_, u: string) => ` ${/^h?i(?!e)/i.test(u) ? 'e' : 'y'} ${u}`)}, que se detallan en el apartado «Puntos que requieren pronunciamiento del comité»: según lo que decida, puede cambiar quién ocupa el primer lugar. Con lo evaluado hasta ahora:`,
        );
      } else {
        buenaProOtorgada = true;
        parrafo(
          'De acuerdo con los resultados de la admisión, calificación y evaluación de ofertas se otorga la buena pro del presente procedimiento de selección, al siguiente postor:',
        );
      }
      parrafo(
        typeof ganador.puntajeTotal === 'number'
          ? `${lugar} del orden de prelación corresponde a **${ganador.postor}**, con ${ganador.puntajeTotal} puntos totales (${ganador.puntajeTecnico} técnicos${typeof ganador.puntajeEconomico === 'number' ? ` y ${ganador.puntajeEconomico} económicos` : ''}${ganador.bonificacionesAplicadas?.length ? `, más la bonificación ${ganador.bonificacionesAplicadas.join(' y ')}` : ''}).`
          : ganador.ofertaEconomica && perfil && (perfil.economica.tipo === 'menor_precio' || perfil.economica.tipo === 'lances')
            ? `${lugar} del orden de prelación corresponde a **${ganador.postor}**, con la oferta de menor monto (S/ ${soles(ganador.ofertaEconomica.monto)}).`
            : `El primer lugar del orden de prelación corresponde a **${ganador.postor}**, con ${ganador.puntajeTecnico} puntos técnicos.`,
      );
      // El fundamento solo si agrega algo a la frase anterior: la negociación,
      // la subsanación pendiente o el desempate.
      const f = finales?.buenaPro.fundamento ?? '';
      const extra = [
        f.match(/no se llegó a un acuerdo con .+? \(art\. \d+\.2\)/)?.[0].replace(/^no (.+)$/, 'No $1.') ?? '',
        /confirmada por la oficina de presupuesto/.test(f) ? 'La oficina de presupuesto confirmó los recursos para ese monto.' : '',
        ganador.desempate
          ? `${f.match(/el empate se resolvió [^(]+\(art\. [\d.]+ del Reglamento\)/)?.[0].replace(/^e/, 'E') ?? ''}.`
          : /art\. 81/.test(f) ? 'El empate en puntaje total se resolvió por el mejor puntaje técnico o la condición de MYPE (art. 81 del Reglamento).' : '',
        // El fundamento ya dice si hubo acuerdo y con qué artículo (132 o 167).
        finales?.negociacion && /sujeto a la ampliación/.test(f)
          ? `La buena pro queda sujeta a la ampliación de la certificación o previsión presupuestal o a la negociación (art. ${/art\. 167/.test(f) ? '167' : '132'} del Reglamento).`
          : finales?.negociacion && /precio negociado/.test(f)
            ? (f.match(/con el precio negociado de [^(]+\(art\. \d+\)/)?.[0] ?? '').replace(/^con(.+)$/, 'La buena pro se otorga con$1.')
            : '',
        /prelación depende de las bonificaciones pendientes/.test(f) ? f.slice(f.indexOf('La prelación depende')) : '',
        /subsanar/.test(f) ? 'Antes de otorgarla, el postor debe subsanar lo observado.' : '',
      ].filter(Boolean);
      if (extra.length) parrafo(extra.join(' '));
      // La multa no le quita la buena pro, pero cambia su contrato.
      const multa = avisoDeMulta(ganador.proveedores);
      if (multa) piezas.push({ clase: 'nota', texto: multa });
      piezas.push({
        clase: 'tabla',
        columnas: [
          'N.º',
          'Nombre o razón social del postor',
          'Ítem(s) / Lote(s)',
          'Monto adjudicado (S/)',
          'Oferta > al valor referencial',
        ],
        conContenido: 1,
        filas: [
          [
            '1',
            ganador.postor,
            '[Ítem / Lote]',
            // El monto que se adjudica es el negociado, si lo hubo.
            soles(ganador.montoNegociado?.monto ?? ganador.ofertaEconomica?.monto),
            finales ? (finales.negociacion?.postor === ganador.postor ? SI : NO) : NI,
          ],
        ],
      });
    }
    // Publicación (art. 80) y consentimiento (art. 82), según cuántas
    // ofertas se presentaron.
    if (finales?.consentimiento && ganador && empatados.length === 1) {
      parrafo(
        'El otorgamiento de la buena pro se publica en la Pladicop con los documentos que sustentan los resultados de la admisión, calificación y evaluación de las ofertas (art. 80 del Reglamento).',
      );
      parrafo(finales.consentimiento);
    }
  }

  if (lista) {
    apartado('LISTA DE POSTORES PRECALIFICADOS');
    parrafo('Concluida la revisión de las ofertas iniciales, se obtiene el siguiente resultado:');
    piezas.push({
      clase: 'tabla',
      columnas: ['N.°', 'Postor / Consorcio', 'Resultado de la admisión', 'Resultado de calificación', '¿Precalificado?'],
      conContenido: postores.length,
      filas: postores.map((x, i) => [
        String(i + 1),
        x.postor,
        resultadoEnActa(x, 'admision'),
        resultadoEnActa(x, 'calificacion'),
        lista.precalificados.includes(x.postor) ? 'Sí' : lista.noPrecalificados.includes(x.postor) ? 'No' : 'Por definir',
      ]),
    });
    parrafo(
      finales?.desierto ??
        'La lista se publica en la Pladicop y los postores precalificados son invitados a presentar sus ofertas definitivas o, si las Bases prevén negociación o diálogo competitivo, a participar de esa fase (arts. 70.3 y 70.4 del Reglamento).',
    );
  }

  // Lo que el comité tiene que mirar sí o sí. No está en el modelo: es
  // lo que el análisis no pudo decidir, y callarlo sería decidirlo.
  const dudas = postores.flatMap((x) =>
    x.etapas.flatMap((e) =>
      e.fichas
        .filter((f) => f.resultado === 'revision_humana')
        .map((f) => [x.postor, NOMBRE_ETAPA[e.etapa], enCorto(f.requisito), sinDetalle(sustentoDeLaFicha(f).texto)] as string[]),
    ),
  );
  if (dudas.length > 0) {
    apartado('PUNTOS QUE REQUIEREN PRONUNCIAMIENTO DEL COMITÉ');
    parrafo(
      'El análisis no alcanzó una conclusión suficientemente segura en los siguientes extremos, por conflicto de criterios, insuficiencia probatoria o incertidumbre jurídica:',
    );
    piezas.push({
      clase: 'tabla',
      columnas: ['Postor', 'Etapa', 'Requisito', 'Motivo'],
      filas: dudas,
      conContenido: dudas.length,
    });
  }

  // Documento 13 de César: «en caso de encontrar dos posiciones distintas
  // debe advertir ambas posiciones». Hasta el 10/12/2026 se veían en la
  // pantalla, pero no llegaban al acta.
  const posiciones = postores.flatMap((x) =>
    x.etapas.flatMap((e) =>
      e.fichas
        .filter((f) => f.conflicto?.trim())
        .map((f) => [x.postor, NOMBRE_ETAPA[e.etapa], enCorto(f.requisito), f.conflicto!.trim()] as string[]),
    ),
  );
  // Que la jurisprudencia se divida es una cosa; que dos lecturas de la
  // oferta no coincidan, otra. Se presentaba todo como lo primero.
  const delTribunal = (c: string) => /Resoluci[oó]n|Acuerdo de Sala|\bSalas?\b|posici[oó]n A\b/i.test(c);
  posiciones.splice(0, posiciones.length, ...posiciones.filter((p) => delTribunal(p[3])));
  if (posiciones.length > 0) {
    apartado('CRITERIOS DIVERGENTES DEL TRIBUNAL');
    parrafo(
      'En los siguientes extremos la jurisprudencia del Tribunal presenta posiciones distintas. Se deja constancia de ambas y de la que se aplicó, o del criterio unificado de Sala Plena cuando existe:',
    );
    piezas.push({
      clase: 'tabla',
      columnas: ['Postor', 'Etapa', 'Requisito', 'Posiciones'],
      filas: posiciones,
      conContenido: posiciones.length,
    });
  }

  // Que dos revisiones de la oferta no coincidan es control interno, no
  // motivación del acta: va al reporte de control (César, doc 27,
  // 21/12/2026: «lecturas contradictorias de la IA» no van en el acta).
  // Lo que de eso quede por decidir ya está en «Puntos que requieren
  // pronunciamiento del comité».

  if (bases.advertencias.length > 0) {
    apartado('ADVERTENCIAS SOBRE LAS BASES');
    piezas.push({ clase: 'lista', marca: 'vineta', elementos: bases.advertencias });
  }

  apartado('ACUERDO ADOPTADO');
  parrafo(
    `${organo ? organo.conArticulo.charAt(0).toUpperCase() + organo.conArticulo.slice(1) : 'El comité'} da por aprobado los resultados de ${
      lista
        ? 'la admisión y la calificación de las ofertas iniciales y la lista de postores precalificados'
        : buenaProOtorgada
          ? 'la admisión, calificación y evaluación de las ofertas y otorgamiento de la buena pro'
          : 'la admisión, calificación y evaluación de las ofertas; la buena pro no se otorga en este acto, por lo expuesto en el apartado «Otorgamiento de la buena pro»'
    }. El acuerdo adoptado fue por [Unanimidad o Mayoría, según corresponda.]`,
  );
  parrafo(
    'No habiendo otro asunto que tratar, se da por finalizado el presente acto en la fecha enunciada al inicio, firmando los presentes en señal de conformidad.',
  );
  piezas.push({
    clase: 'firmas',
    personas: miembros.map((m) => ({ nombre: m.nombre, cargo: m.cargo })),
  });

  // ── Anexos, en hoja apaisada: la comparación entre postores ──
  piezas.push({ clase: 'seccion', orientacion: 'horizontal' });
  const anexo = (numero: number, titulo: string, etapa: Etapa, exigencias: ExigenciaBases[]) => {
    parrafo(`**Anexo N.° ${String(numero).padStart(2, '0')} – ${titulo}**`, 'centro');
    if (exigencias.length === 0) {
      parrafo('*Las bases leídas no enumeran requisitos para esta etapa.*', 'centro');
      return;
    }
    const esTecnica = etapa === 'evaluacion';
    // Bienes: la económica es simultánea y no hay mínimo que superar.
    const sinMinimo = perfil?.economica.tipo === 'simultanea' || perfil?.economica.tipo === 'fija';
    const columnas = 2 + exigencias.length + (esTecnica ? 2 : 1);
    piezas.push({
      clase: 'cuadro',
      tamano: 14,
      proporciones: [
        400,
        2400,
        ...exigencias.map(() => Math.max(900, Math.round(9000 / exigencias.length))),
        ...(esTecnica ? [1000, 1300] : [1300]),
      ],
      filas: [
        [gris('Ítem(s) / Lote(s)', 2), crema('[Indicar el número de ítem/ítem único/lotes]', columnas - 2)],
        [gris('Descripción', 2), crema(proc.denominacion ?? HUECO, columnas - 2)],
        ...(esTecnica
          ? [[gris('Puntaje técnico mínimo', 2), crema(sinMinimo ? 'No aplica' : bases.puntajeTecnicoMinimo == null ? HUECO : String(bases.puntajeTecnicoMinimo), columnas - 2)]]
          : []),
        [
          gris('N.°'),
          gris('Nombre o razón social del postor'),
          ...exigencias.map((e, i) =>
            gris(
              esTecnica
                ? `${String.fromCharCode(65 + i)}. ${e.requisito}${e.puntajeMaximo != null ? ` (${e.puntajeMaximo} pts.)` : ''}`
                : etapa === 'calificacion'
                  ? `${String.fromCharCode(65 + i)}. ${nombreDelRequisito(e.requisito)}`
                  : e.requisito,
            ),
          ),
          ...(esTecnica
            ? [gris('Puntaje técnico'), gris('¿Accede a evaluación económica?')]
            : [gris(etapa === 'admision' ? 'Resultado de la admisión' : 'Resultado de la calificación')]),
        ],
        ...postores.map((x, i) => {
          const et = etapaDe(x, etapa);
          const casillas = exigencias.map((e) => {
            if (!et || et.omitida) return llana('No evaluado');
            const f = fichaPara(et.fichas, e);
            if (!f) return llana('—');
            return llana(esTecnica ? `${f.puntaje ?? 0}` : CASILLA[f.resultado]);
          });
          const minimo = bases.puntajeTecnicoMinimo;
          return [
            llana(String(i + 1)),
            llana(x.postor),
            ...casillas,
            ...(esTecnica
              ? [
                  llana(et?.omitida || !et ? 'No evaluado' : String(et.puntaje ?? 0)),
                  llana(!et || et.omitida ? NO : sinMinimo ? 'No aplica' : minimo == null ? NI : (et.puntaje ?? 0) >= minimo ? SI : NO),
                ]
              : [llana(resultadoEnActa(x, etapa))]),
          ];
        }),
      ],
    });
  };
  if (!deLaLista) {
    anexo(1, 'Requisitos de Admisión', 'admision', bases.admision);
    anexo(2, 'Requisitos de Calificación', 'calificacion', bases.calificacion);
  }
  if (!lista) anexo(3, 'Factores de Evaluación Técnica', 'evaluacion', bases.factores);
  parrafo(
    '*Cumple: se verifica la presentación y conformidad del documento o requisito. No cumple: no se presenta o no satisface la exigencia establecida. Observado: presenta una omisión o defecto susceptible de subsanación. Por revisar: el análisis no alcanzó una conclusión segura y lo decide el comité. —: el requisito no se identificó en el análisis de esa oferta.*',
  );

  return piezas;
}

/** El acta en Markdown: la copia que se guarda con la evaluación. */
export function construirActa(datos: DatosActa): string {
  return piezasAMarkdown(piezasDelActa(datos));
}

/** El acta en Word, con el formato del modelo de César. */
/** El pie de cada hoja de los tres documentos: la nomenclatura o la denominación. */
export function pieDelActa(datos: Pick<DatosActa, 'bases' | 'expediente'>): string {
  return recortar(datos.expediente?.nomenclatura ?? datos.bases.procedimiento.numero ?? datos.bases.procedimiento.denominacion ?? 'Evaluación de ofertas', 90);
}

export function actaADocx(datos: DatosActa): Promise<Buffer> {
  return piezasADocx(piezasDelActa(datos), { ...FORMATO_ACTA, pie: pieDelActa(datos) });
}
