/**
 * «Sustento en la biblioteca» de cada documento de la calificación.
 *
 * César, 28/12/2026: «cada una de estas evaluaciones debe tener un sustento
 * normativo (observado o aceptado), es decir debajo de cada una debe
 * incorporarse como un campo denominado “Sustento en la biblioteca”». Antes
 * los criterios iban juntos al final del requisito y no se sabía a qué
 * contrato o certificado respondía cada uno.
 *
 * CÓMO
 *
 * Cada regla de aquí se cotejó en la biblioteca el 28/12/2026: las bases
 * estándar (bienes, servicios, consultorías, obras y mantenimiento vial), el
 * artículo 72 del Reglamento y lo que concluyó la Sala en cada resolución, no
 * lo que alegó una parte. La regla se elige por lo que dice la observación, y
 * por eso vale también para las evaluaciones hechas antes. El contraste con la
 * biblioteca (`jurisprudencia.ts`) agrega el caso comparable de cada documento.
 *
 * **Agrega aquí cada situación nueva**, después de leer la fuente.
 *
 * Es puro: lo usan la pantalla y el acta.
 */
import type { GrupoDeCalificacion } from './calificacion-por-requisito';
import type { CertificadoEvaluado, ContratacionEvaluada, DocumentoEvaluado, FichaRequisito, SustentoDelDocumento } from './etapas';
import { NOMBRE_ESPECIALIDAD, RD_ESPECIALIDADES, SUBESPECIALIDADES } from './especialidades-de-obra';
import type { ClaseDeProcedimiento } from './procedimiento';

export type ObjetoDelSustento = 'bien' | 'servicio' | 'consultoria_obra' | 'obra' | null;

/** El objeto según el procedimiento; `null` si no se sabe y la regla va sin distinguirlo. */
export function objetoDelSustento(clase: ClaseDeProcedimiento | undefined): ObjetoDelSustento {
  if (clase === 'obra' || clase === 'consultoria_obra') return clase;
  if (clase === 'bienes') return 'bien';
  if (clase === 'servicios' || clase === 'consultoria' || clase === 'mantenimiento_vial') return 'servicio';
  return null;
}

export const esDeObra = (o: ObjetoDelSustento) => o === 'obra' || o === 'consultoria_obra';
const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

/** «Vías urbanas» → «Viales, puertos y afines». Vacío si está en varias especialidades («Obras rurales»). */
export function especialidadDeLaSubespecialidad(sub: string | undefined): string {
  const suyas = new Set(SUBESPECIALIDADES.filter((s) => s.nombre === sub).map((s) => NOMBRE_ESPECIALIDAD[s.especialidad]));
  return suyas.size === 1 ? [...suyas][0] : '';
}

// ── Las fuentes ─────────────────────────────────────────────────────────────

const REGLAMENTO = (literal: string) => `Reglamento de la Ley N° 32069, artículo 72, numeral 72.3, literal ${literal})`;
const BASES = (requisito: string) => `Bases estándar, ${requisito}`;
const DEL_POSTOR = BASES('«Experiencia del postor en la especialidad»');
const DEL_PERSONAL = BASES('«Experiencia del personal clave»');
const DE_CONSORCIOS = BASES('Sección General, consorcios');
const FORMACION = BASES('«Formación académica» del personal clave');

const ACREDITACION_DEL_POSTOR = (o: ObjetoDelSustento): string =>
  o === 'obra'
    ? 'La experiencia se acredita con el contrato y su acta de recepción, su resolución de liquidación o su constancia de prestación, o con otra documentación de la que se desprenda que la obra concluyó y el monto total que implicó su ejecución.'
    : o === null
      ? 'La experiencia se acredita con los documentos que enumera la «Acreditación» de las bases: el contrato u orden con su documento de cierre, o los comprobantes de pago con su cancelación.'
      : `La experiencia se acredita con el contrato u orden y su conformidad o constancia de prestación${o === 'consultoria_obra' ? ' o liquidación' : ''}, o con comprobantes de pago cuya cancelación conste en un documento del sistema financiero, en el mismo comprobante o en el comprobante de retención electrónico de la SUNAT.`;

const CONSORCIO_ANTERIOR =
  'De lo ejecutado en consorcio se considera el monto que corresponde al porcentaje de las obligaciones del integrante. Ese porcentaje debe constar expresamente en la promesa o en el contrato de consorcio; de lo contrario, esa experiencia no se considera.';
const DE_OTRA_EMPRESA =
  'Si la experiencia es de otra persona jurídica por una reorganización societaria, se acompaña la documentación que lo sustenta y, además, la declaración jurada del numeral 72.3 del artículo 72 del Reglamento.';
const INTEGRAL_DEL_POSTOR =
  'Los documentos se valoran de manera integral: aunque la denominación no coincida literalmente con la de las bases, la experiencia se valida si las actividades que realizó el postor corresponden a la especialidad requerida.';
const INTEGRAL_DEL_PERSONAL =
  'Los documentos se valoran de manera integral: aunque la denominación del cargo no coincida literalmente con la de las bases, la experiencia se valida si las actividades que realizó corresponden a la función propia del cargo requerido.';
const DATOS_DEL_CERTIFICADO =
  'El documento debe señalar los nombres y apellidos del profesional, el cargo con el día, mes y año de inicio y de culminación, la entidad que lo emite, la fecha de emisión y los nombres y apellidos de quien lo suscribe.';
const MONTO_DE_LA_OBRA =
  'El monto que se valora es el que consta en el acta de recepción, la resolución de liquidación, la constancia u otro documento similar, siempre que muestre que la obra concluyó y que ese fue el monto de su ejecución.';

const EN_LA_ESPECIALIDAD = (de: 'postor' | 'personal'): Omit<SustentoDelDocumento, 'aplicacion'> => ({
  fuente: `${REGLAMENTO(de === 'postor' ? 'c' : 'b')} y artículo 157`,
  criterio: `En obras y consultoría de obras, la experiencia del ${de === 'postor' ? 'postor' : 'personal clave'} corresponde a la especialidad y subespecialidad del artículo 157.`,
});

interface Situacion<T> {
  /** Lo que dice la observación. */
  si: RegExp;
  /** De qué trata un criterio general para que le toque a esta situación (evaluaciones anteriores). */
  tema?: RegExp;
  reglas: (x: T, o: ObjetoDelSustento) => SustentoDelDocumento[];
}

// ── Experiencia del postor ──────────────────────────────────────────────────

/** Las dos posiciones sobre la copia ilegible, cada una con su fuente (César, 30/12/2026). */
const ILEGIBLE = /ilegible|calidad deficiente|no (?:es|resulta) legible/i;
const DOS_POSICIONES_DE_LO_ILEGIBLE = (o: { publico?: boolean } = {}): SustentoDelDocumento[] => [
  {
    fuente: o.publico ? 'Resolución N° 9547-2026-TCP-S2' : 'Resolución N° 4104-2026-TCP-S1',
    criterio: o.publico
      ? 'Posición 1, se subsana: si no se leen la firma ni el nombre de quien suscribe la constancia, pero sí la prestación, el monto y las fechas, el defecto es formal. Se pide la misma constancia legible, sin cambiar su contenido.'
      : 'Posición 1, se subsana: que no se lean las firmas ni los nombres de quienes suscriben el certificado es un error formal si sí se leen la persona, el cargo y las fechas.',
    aplicacion: 'El comité comprueba si lo que no se lee es solo quién suscribe y si ese dato está en el original.',
  },
  {
    fuente: o.publico ? 'Resolución N° 7299-2025-TCP-S6' : 'Resolución N° 5037-2025-TCP-S6',
    criterio: o.publico
      ? 'Posición 2, no se subsana: el postor responde por la legibilidad de su oferta, y unos comprobantes en los que no se leen el monto ni el objeto no acreditan la experiencia.'
      : 'Posición 2, no se acepta: si no se puede identificar a quien suscribe el certificado, ni ampliando la imagen, el documento no es idóneo para acreditar la experiencia.',
    aplicacion: 'Si el comité aplica esta posición, el documento no se computa.',
  },
];

const DE_CONTRATO: Array<Situacion<ContratacionEvaluada>> = [
  { si: ILEGIBLE, tema: /legib/i, reglas: () => DOS_POSICIONES_DE_LO_ILEGIBLE({ publico: true }) },
  {
    si: /es un contrato de (?:ejecución de )?obra y el objeto/i,
    tema: /obras?\b.*servicio|servicio.*\bobras?\b/i,
    reglas: (_c, o) => [
      { fuente: DEL_POSTOR, criterio: ACREDITACION_DEL_POSTOR(o), aplicacion: 'El contrato es de ejecución de obra, un objeto distinto del convocado: no se computa.' },
      ...(o === 'servicio'
        ? [
            {
              fuente: 'Resolución N° 5325-2026-TCP-S6',
              criterio: 'La Sala declaró la nulidad de un procedimiento de servicios cuyas bases admitían obras como experiencia similar: cada objeto se acredita con documentos distintos, y la regla afectó las condiciones en que competían los postores.',
              aplicacion: 'La obra no se suma a la experiencia en servicios.',
            },
          ]
        : []),
    ],
  },
  {
    si: /solo consigna el monto contratado/i,
    tema: /monto (?:contratado|contractual|inicial)/i,
    reglas: (_c, o) => [
      { fuente: DEL_POSTOR, criterio: ACREDITACION_DEL_POSTOR(o), aplicacion: 'El requisito es un monto facturado: el importe pactado no lo acredita.' },
      {
        fuente: 'Resolución N° 3723-2026-TCP-S4',
        criterio: 'La Sala advirtió que una constancia de prestación que se limita a señalar el importe del contrato no consigna el monto facturado o cancelado por la ejecución de la prestación.',
        aplicacion: 'El documento de cierre de este contrato tampoco dice el monto ejecutado, facturado o pagado.',
      },
    ],
  },
  {
    si: /ningún documento de cierre indica el monto/i,
    tema: /acta de recepci[óo]n/i,
    reglas: () => [
      { fuente: 'Acuerdo de Sala Plena N° 002-2023/TCE', criterio: MONTO_DE_LA_OBRA, aplicacion: 'Ningún documento de este contrato dice el monto que implicó su ejecución.' },
      {
        fuente: 'Resolución N° 2931-2025-TCP-S1',
        criterio: 'La Sala no validó la experiencia porque el acta de recepción no consignaba el monto total de la obra y la oferta no traía otro documento que lo acreditara de manera clara.',
        aplicacion: 'Es la misma situación: el cierre solo certifica la recepción o la culminación.',
      },
    ],
  },
  {
    si: /detracción/i,
    tema: /detracci/i,
    reglas: () => [
      {
        fuente: 'Resolución N° 5482-2025-TCP-S3',
        criterio: 'La constancia de depósito de la detracción, sin el voucher, la nota de abono, el estado de cuenta u otro documento del sistema financiero, no acredita de manera fehaciente el abono total de la factura.',
        aplicacion: 'El pago de este contrato se sustenta solo con la detracción.',
      },
    ],
  },
  {
    si: /SIAF/,
    tema: /\bSIAF\b/,
    reglas: () => [
      {
        fuente: DEL_POSTOR,
        criterio: 'La cancelación del comprobante se acredita con constancia de depósito, nota de abono, estado de cuenta u otro documento emitido por una entidad del sistema financiero.',
        aplicacion: 'El reporte del SIAF lo emite la Entidad, no una entidad del sistema financiero: no acredita el pago.',
      },
    ],
  },
  {
    si: /se ejecutó en un consorcio y no se adjunta la promesa/i,
    tema: /promesa|contrato de consorcio|porcentaje/i,
    reglas: () => [{ fuente: DE_CONSORCIOS, criterio: CONSORCIO_ANTERIOR, aplicacion: 'La oferta no trae la promesa ni el contrato de aquel consorcio: el porcentaje no se puede determinar y la contratación no se considera.' }],
  },
  {
    si: /tuvo modificaciones/i,
    tema: /monto final|adicional|deductivo|reajuste/i,
    reglas: (c, o) => {
      const aplicacion = c.estado === 'no_computa' ? 'El contrato se modificó y ningún documento da certeza del monto final ejecutado.' : 'El documento de conclusión precisa el monto final: es el que se computa.';
      return [o === 'obra' ? { fuente: 'Acuerdo de Sala Plena N° 002-2023/TCE', criterio: MONTO_DE_LA_OBRA, aplicacion } : { fuente: DEL_POSTOR, criterio: ACREDITACION_DEL_POSTOR(o), aplicacion }];
    },
  },
  // Las cuatro de la reorganización societaria, leídas en la biblioteca el
  // 28/12/2026 (César, doc 32, fase 7).
  {
    si: /omisión total no se subsana|Si no está, la omisión no se subsana/i,
    tema: /reorganizaci|72\.3/i,
    reglas: (c) => [
      { fuente: DEL_POSTOR, criterio: DE_OTRA_EMPRESA, aplicacion: c.estado === 'no_computa' ? 'La oferta no trae ese anexo.' : 'No se encontró ese anexo en las hojas que se pudieron leer.' },
      {
        fuente: 'Resolución N° 9097-2026-TCP-S3',
        criterio: 'La Sala estableció que los supuestos de subsanación del artículo 78 del Reglamento no contemplan la omisión de la declaración jurada del numeral 72.3: es un anexo declarativo del postor, que no acredita un permiso ni un registro.',
        aplicacion: 'No se da plazo para presentarla.',
      },
      {
        fuente: 'Resolución N° 651-2019-TCE-S1',
        criterio: 'Con el régimen anterior, la Sala confirmó la descalificación: la declaración no figuraba en la oferta y, al ser un documento emitido por el propio postor, su omisión no era subsanable.',
        aplicacion: 'La experiencia que vino de la otra empresa no se cuenta.',
      },
    ],
  },
  {
    // César, 29/12/2026: se prioriza que no se exige, y se muestran las dos.
    si: /en una transformación nadie transfiere experiencia|esa omisión es formal y se subsana/i,
    tema: /transformaci/i,
    reglas: () => [
      {
        fuente: 'Resolución N° 8710-2026-TCP-S3',
        criterio: 'La empresa individual que se transforma en sociedad anónima conserva su personalidad jurídica (artículo 333 de la Ley General de Sociedades): no hay transferencia de experiencia, y la omisión del anexo no sustenta la descalificación.',
        aplicacion: 'Es el criterio que se aplica: la experiencia es del propio postor.',
      },
      {
        fuente: 'Resolución N° 4678-2026-TCP-S4',
        criterio: 'En una transformación, en la que la persona jurídica es la misma y conserva su RUC, la Sala consideró que la omisión del anexo es un defecto formal que se subsana.',
        aplicacion: 'Es el criterio alternativo: si el comité lo sigue, pide el anexo y no descalifica.',
      },
    ],
  },
  {
    si: /es la misma persona jurídica/i,
    tema: /denominaci[óo]n|transformaci/i,
    reglas: () => [
      { fuente: DEL_POSTOR, criterio: DE_OTRA_EMPRESA, aplicacion: 'Aquí la persona jurídica es la misma: la experiencia es del propio postor.' },
      // Las dos que envió César el 30/12/2026, leídas ese día.
      {
        fuente: 'Resolución N° 3396-2024-TCE-S6',
        criterio: 'Cambiar la denominación o razón social sin crear otra persona jurídica no hace perder la experiencia. Lo prueba el asiento registral, y el anexo de la reorganización societaria no se exige. La Sala revocó la descalificación.',
        aplicacion: 'No se observa que falte la declaración jurada.',
      },
      {
        fuente: 'Opinión N° 173-2019/DTN',
        criterio: 'La experiencia obtenida con la denominación anterior es del mismo proveedor, que debe presentar la documentación que lo muestra y actualizar su inscripción en el RNP.',
        aplicacion: 'Conviene comprobar que el Registro Nacional de Proveedores ya tenga la denominación nueva.',
      },
    ],
  },
  {
    si: /su experiencia pasó al postor por una (?:fusión|escisión)/i,
    tema: /reorganizaci|fusi[óo]n|escisi/i,
    reglas: () => [
      {
        fuente: REGLAMENTO('c'),
        criterio: 'Las personas jurídicas que resultan de una reorganización societaria no pueden acreditar la experiencia que les transmitieron empresas sancionadas con inhabilitación vigente o definitiva.',
        aplicacion: 'Se comprueba en el Registro Nacional de Proveedores la situación de la empresa de origen.',
      },
      { fuente: DEL_POSTOR, criterio: DE_OTRA_EMPRESA, aplicacion: 'La oferta trae la documentación de esa reorganización.' },
    ],
  },
  {
    si: /no es el postor ni uno de sus integrantes/i,
    tema: /reorganizaci|tercero|fusi[óo]n|escisi/i,
    reglas: () => [
      {
        fuente: DEL_POSTOR,
        criterio: 'Si el titular de la experiencia no es el postor, debe consignarse si es de su matriz o si fue transmitida por una reorganización societaria, con la documentación que lo sustenta.',
        aplicacion: 'Los documentos nombran a otro contratista y no se ve ese sustento: el comité verifica si es la misma persona jurídica.',
      },
    ],
  },
  {
    si: /años anteriores|(?:fuera|antes|dentro) del per[íi]odo|que admiten las Bases|antig[üu]edad/i,
    tema: /a[ñn]os anteriores|antig[üu]edad|peri[óo]dica o continuada/i,
    reglas: (c, o) => [
      {
        fuente: DEL_POSTOR,
        criterio:
          o === 'obra'
            ? 'Solo se considera la experiencia de los años anteriores a la presentación de ofertas que fijan las bases, contados desde la suscripción del acta de recepción de la obra.'
            : 'Solo se considera la experiencia de los años anteriores a la presentación de ofertas que fijan las bases, contados desde la conformidad o la emisión del comprobante de pago. En las prestaciones periódicas o continuadas, solo la parte ejecutada en ese período.',
        aplicacion:
          c.estado === 'computa' ? 'Se computa solo lo que está dentro de ese período.' : c.estado === 'no_computa' ? 'La fecha de cierre está fuera de ese período.' : 'Con lo que consta en la oferta no se puede confirmar que esté dentro de ese período.',
      },
    ],
  },
  {
    si: /subespecialidad|Directoral N° 0016-2025/i,
    tema: /especialidad/i,
    reglas: (c, o) => [
      { ...EN_LA_ESPECIALIDAD('postor'), aplicacion: c.estado === 'no_computa' ? 'La obra de este contrato no es de la especialidad y las subespecialidades que piden las Bases.' : 'La obra de este contrato se compara con la especialidad y las subespecialidades que piden las Bases.' },
      ...(esDeObra(o) && c.estado !== 'no_computa'
        ? [{ fuente: DEL_POSTOR, criterio: 'Si la obra comprende dos o más subespecialidades, los evaluadores verifican técnicamente cuáles corresponden a las de las bases y reconocen su monto.', aplicacion: 'El comité confirma la subespecialidad antes de computar el monto.' }]
        : []),
    ],
  },
  {
    si: /similar|no corresponde a/i,
    tema: /similar/i,
    reglas: (c) => [
      {
        fuente: DEL_POSTOR,
        criterio: INTEGRAL_DEL_POSTOR,
        aplicacion: c.estado === 'no_computa' ? 'Lo contratado no es igual ni similar a lo que definen las Bases.' : c.estado === 'computa' ? 'Se computa lo que es similar a lo que definen las Bases.' : 'El comité confirma, con las actividades ejecutadas, si lo contratado es similar.',
      },
    ],
  },
  {
    si: /si es la misma, se computa una sola vez/i,
    reglas: (_c, o) => [
      {
        fuente: DEL_POSTOR,
        criterio: `Lo exigido es un monto acumulado de las contrataciones que declara el postor. ${ACREDITACION_DEL_POSTOR(o)}`,
        aplicacion: 'Sus documentos coinciden con los de otra contratación de la lista: si es la misma, su monto no se suma dos veces.',
      },
    ],
  },
  {
    si: /no cuadra entre sus documentos/i,
    tema: /incongruen|diferencia|discrepan|contradic/i,
    reglas: () => [
      {
        fuente: DEL_POSTOR,
        criterio: 'Al calificar la experiencia se valoran de manera integral los documentos presentados para acreditarla.',
        aplicacion: 'Los documentos de este contrato dicen cosas distintas entre sí: el comité los lee en conjunto y decide si la diferencia impide tener certeza.',
      },
    ],
  },
  {
    // Si se descartó por no ser similar, el monto sí constaba.
    si: /^(?!.*no corresponde a )[\s\S]*(?:no consta el monto|no consta acreditación del monto)/i,
    tema: /conformidad|comprobante|cancelaci|abono/i,
    reglas: (_c, o) => [{ fuente: DEL_POSTOR, criterio: ACREDITACION_DEL_POSTOR(o), aplicacion: 'No se halló en la oferta un documento de cierre con el monto ni un comprobante de pago con su cancelación.' }],
  },
];

/** Lo que respalda que un contrato se acepte. */
function contratoAceptado(c: ContratacionEvaluada, o: ObjetoDelSustento): SustentoDelDocumento[] {
  const cierre = c.documentoDeCierre.trim().replace(/\.$/, '');
  return [
    {
      fuente: DEL_POSTOR,
      criterio: ACREDITACION_DEL_POSTOR(o),
      aplicacion: `${cierre ? `Presenta su documento de cierre (${cierre})` : 'Presenta los documentos que piden las Bases'}${c.montoQueConsta ? `, que acredita ${soles(c.montoQueConsta)}` : ''}.`,
    },
    ...(esDeObra(o) && c.especialidad ? [{ ...EN_LA_ESPECIALIDAD('postor'), aplicacion: `Es de la subespecialidad «${c.especialidad}» (${RD_ESPECIALIDADES}), que es de las que piden las Bases.` }] : []),
  ];
}

// ── Experiencia del personal clave ──────────────────────────────────────────

const DE_CERTIFICADO: Array<Situacion<CertificadoEvaluado>> = [
  { si: ILEGIBLE, tema: /legib/i, reglas: () => DOS_POSICIONES_DE_LO_ILEGIBLE() },
  {
    si: /es distinto del exigido|qué funciones cumplió|funciones descritas/i,
    tema: /cargo|funciones/i,
    reglas: (x) => [
      {
        fuente: DEL_PERSONAL,
        criterio: INTEGRAL_DEL_PERSONAL,
        aplicacion: x.estado === 'no_computa' ? `El cargo «${x.cargo}» no es el exigido y ningún documento de la oferta muestra las funciones que cumplió.` : `El comité confirma si las funciones de «${x.cargo}» son las del cargo exigido.`,
      },
      {
        fuente: 'Resolución N° 5569-2026-TCP-S1',
        criterio: 'Lo determinante es que las funciones sean las del cargo, no una coincidencia literal. Que el certificado no las detalle no impide reconocer la experiencia si la propia denominación del cargo permite identificarlas.',
        aplicacion: 'Aquí la denominación del cargo no permite identificarlas por sí sola.',
      },
    ],
  },
  {
    si: /antes de que terminara el período/i,
    tema: /fecha de (?:su )?emisi/i,
    reglas: (x) => [
      {
        fuente: 'Resolución N° 7837-2026-TCP-S4',
        criterio: 'Un certificado emitido antes de que termine el período que acredita presenta una inconsistencia objetiva que le quita eficacia probatoria, sin que eso cuestione su autenticidad. No corresponde presumir cuál de las fechas está errada.',
        aplicacion: `Se emitió el ${x.emitido} y acredita hasta el ${x.hasta}.`,
      },
    ],
  },
  {
    si: /firma|quién lo emit|suscrib/i,
    tema: /firma|suscrib/i,
    reglas: () => [
      { fuente: DEL_PERSONAL, criterio: DATOS_DEL_CERTIFICADO, aplicacion: 'Con lo que consta en la oferta no se tiene certeza de quién suscribe el documento.' },
      {
        fuente: 'Resolución N° 8100-2026-TCP-S1',
        criterio: 'La Sala dio por válida una constancia cuya firma se cuestionaba, porque el documento permitía identificar el nombre de quien la suscribía y su condición de representante del emisor.',
        aplicacion: 'Lo decisivo es si este documento permite esa misma identificación.',
      },
    ],
  },
  {
    si: /no indica la obra o servicio|no nombra la obra o servicio/i,
    tema: /obras? o servicios?|proven/i,
    reglas: () => [
      {
        fuente: 'Resolución N° 8305-2026-TCP-S2',
        criterio: 'Cuando las bases piden la experiencia en determinadas obras o servicios, no basta acreditar el cargo y el tiempo: la documentación debe permitir verificar que ese tiempo se obtuvo en las intervenciones exigidas.',
        aplicacion: 'El documento no dice de qué obra o servicio proviene la experiencia.',
      },
    ],
  },
  {
    si: /Directoral N° 0016-2025|subespecialidad/i,
    tema: /especialidad/i,
    reglas: () => [{ ...EN_LA_ESPECIALIDAD('personal'), aplicacion: 'La obra del certificado se compara con la especialidad y las subespecialidades que piden las Bases: el comité lo confirma.' }],
  },
  {
    si: /no proviene del tipo de obra o servicio/i,
    tema: /tipo de obra|similar/i,
    reglas: () => [
      { fuente: DEL_PERSONAL, criterio: 'La experiencia que se exige es en los trabajos o prestaciones que consignan las bases y en el cargo requerido.', aplicacion: 'La obra o servicio del documento no es de los que piden las Bases.' },
      {
        fuente: 'Resolución N° 8305-2026-TCP-S2',
        criterio: 'Lo relevante es que la documentación permita verificar que el tiempo se obtuvo en las obras o servicios que las bases contemplan expresamente.',
        aplicacion: 'Ese tiempo no se computa para este cargo.',
      },
    ],
  },
];

function certificadoAceptado(x: CertificadoEvaluado, o: ObjetoDelSustento): SustentoDelDocumento[] {
  const completo = !!(x.cargo && x.desde && x.hasta && x.empleador);
  return [
    {
      fuente: DEL_PERSONAL,
      criterio: DATOS_DEL_CERTIFICADO,
      aplicacion: completo ? `Consigna el cargo («${x.cargo}»), el período del ${x.desde} al ${x.hasta} y quién lo emite.` : 'Permite conocer el cargo, el tiempo y quién lo emite.',
    },
    ...(esDeObra(o) && x.subespecialidad ? [{ ...EN_LA_ESPECIALIDAD('personal'), aplicacion: `La obra es de la subespecialidad «${x.subespecialidad}» (${RD_ESPECIALIDADES}).` }] : []),
  ];
}

// ── Los demás requisitos ────────────────────────────────────────────────────

const DISPONIBILIDAD = (que: string, o: ObjetoDelSustento) =>
  `Se acredita con copia simple de los documentos que sustenten la propiedad, la posesión, el compromiso de compraventa o alquiler, u otro que acredite la disponibilidad ${que}.${esDeObra(o) ? ' En obras y consultoría de obras se acredita para la suscripción del contrato.' : ''}`;
const CONDICIONADO: Situacion<DocumentoEvaluado> = {
  si: /condicionad|condici[óo]n futura|disponibilidad de stock|sujet[oa] a|aprobaci[óo]n de(?:l)? cr[ée]dito/i,
  reglas: () => [
    {
      fuente: 'Resolución N° 3362-2021-TCE-S3',
      criterio: 'Un compromiso de alquiler sujeto a que haya stock y a la aprobación de un crédito no acredita la disponibilidad para el inicio de la prestación.',
      aplicacion: 'El compromiso presentado depende de una condición futura.',
    },
  ],
};
/**
 * El compromiso que no firma quien alquila (César, 30/12/2026: se descalifica).
 * Que falte la firma del postor es otra cosa, y el Tribunal la aceptó.
 */
const SIN_LA_FIRMA_DE_QUIEN_ALQUILA: Situacion<DocumentoEvaluado> = {
  si: /(?:sin|falta|carece de|no (?:tiene|lleva|consigna|cuenta con))\s+(?:de\s+)?(?:la\s+)?(?:firma|suscripci[óo]n)|no (?:est[áa]|se encuentra) (?:firmad|suscrit)/i,
  tema: /firma|suscri/i,
  reglas: () => [
    {
      fuente: 'Resolución N° 5119-2026-TCP-S1',
      criterio: 'Lo que se acredita es la disponibilidad del bien. Que falte la firma del postor que lo toma en alquiler no la desvirtúa si las bases no la piden; que falte la de un copropietario sí, porque no consta la voluntad de quienes pueden disponer del bien.',
      aplicacion: 'Si falta la firma de quien alquila, no hay compromiso y el documento no acredita la disponibilidad. Si solo falta la del postor, el documento vale.',
    },
  ],
};
const A_NOMBRE_DE = (requisito: string): Situacion<DocumentoEvaluado> => ({
  si: /consorci|integrante|a nombre de/i,
  // Las bases estándar de bienes no lo dicen: ahí no se cita.
  reglas: (d, o) => o === 'bien' ? [] : [{ fuente: BASES(requisito), criterio: 'Si el postor es un consorcio, los documentos pueden estar a nombre del consorcio o de uno de sus integrantes.', aplicacion: d.estado === 'computa' ? 'El documento está a favor de uno de ellos.' : 'Se verifica a favor de quién está el documento.' }],
});

const segun = (d: DocumentoEvaluado, bien: string, mal: string, duda: string) => (d.estado === 'no_computa' ? mal : d.estado === 'por_verificar' ? duda : bien);

const POR_GRUPO: Partial<Record<GrupoDeCalificacion, { regla: (d: DocumentoEvaluado, o: ObjetoDelSustento) => SustentoDelDocumento[]; situaciones: Array<Situacion<DocumentoEvaluado>> }>> = {
  // Las evaluaciones anteriores que no separaron los contratos o los certificados.
  experiencia_postor: { regla: (d, o) => [{ fuente: DEL_POSTOR, criterio: ACREDITACION_DEL_POSTOR(o), aplicacion: segun(d, 'El requisito se dio por acreditado con este documento.', 'El requisito no se dio por acreditado con este documento.', 'El comité confirma si el documento acredita la experiencia.') }], situaciones: [] },
  experiencia_personal_clave: { regla: (d) => [{ fuente: DEL_PERSONAL, criterio: DATOS_DEL_CERTIFICADO, aplicacion: segun(d, 'La experiencia del cargo se dio por acreditada con este documento.', 'La experiencia del cargo no se dio por acreditada con este documento.', 'El comité confirma si el documento acredita la experiencia del cargo.') }], situaciones: [] },
  capacidad_legal: {
    regla: (d) => [
      {
        fuente: REGLAMENTO('a'),
        criterio: 'La capacidad legal es encontrarse apto para ejecutar la actividad económica materia de la contratación, con las habilitaciones que correspondan según la normativa que regula el objeto.',
        aplicacion: segun(d, 'El documento acredita la habilitación que piden las Bases.', 'El documento no acredita la habilitación que piden las Bases.', 'El comité confirma si el documento acredita la habilitación pedida.'),
      },
    ],
    situaciones: [
      {
        si: /consorci|integrante/i,
        // Solo lo dicen las bases de bienes, servicios y consultoría en general.
        reglas: (_d, o) => esDeObra(o) ? [] : [
          {
            fuente: BASES('«Capacidad legal»'),
            criterio: 'En un consorcio, cada integrante que se hubiera comprometido a ejecutar las obligaciones vinculadas directamente al objeto debe acreditar este requisito.',
            aplicacion: 'Se revisa quién asumió esas obligaciones en la promesa de consorcio.',
          },
        ],
      },
    ],
  },
  formacion_academica: {
    regla: (d) => [
      {
        fuente: FORMACION,
        criterio: 'El postor señala el grado o título, la institución que lo expidió y el documento de identidad del profesional. Los evaluadores lo verifican en el registro de la SUNEDU o en el del Ministerio de Educación, según corresponda.',
        aplicacion: segun(d, 'El grado o título es el que piden las Bases para el cargo.', 'El documento no acredita el grado o título que piden las Bases para el cargo.', 'El comité confirma el grado o título en el registro que corresponda.'),
      },
    ],
    situaciones: [
      {
        si: /extranjer|revalida|reconocimiento (?:del|de) (?:grado|t[íi]tulo)/i,
        reglas: () => [{ fuente: FORMACION, criterio: 'Si los estudios se siguieron en el extranjero, debe presentarse además copia simple de la revalidación o del reconocimiento del grado o título ante la SUNEDU.', aplicacion: 'Es un grado o título obtenido en el extranjero.' }],
      },
      {
        si: /colegia|habilidad|habilitad/i,
        reglas: () => [
          {
            fuente: 'Resolución N° 3011-2026-TCP-S5',
            criterio: 'La Sala concluyó que, según las bases de ese procedimiento, no había que adjuntar la constancia de habilidad del colegio profesional para acreditar la formación académica: bastaba el título.',
            aplicacion: 'Que falte la constancia de habilidad no quita valor al título, salvo que las Bases la pidan en la oferta.',
          },
          {
            fuente: 'Resolución N° 5477-2026-TCP-S5',
            criterio: 'Un profesional no habilitado durante la selección puede regularizar esa condición antes del inicio de la ejecución: descalificar la oferta por eso restringe la libre concurrencia.',
            aplicacion: 'La habilidad se verifica para el inicio de su participación.',
          },
        ],
      },
      {
        si: /denominaci|carrera|equivalen/i,
        reglas: (_d, o) =>
          o === 'bien'
            ? []
            : [{ fuente: BASES('calificaciones del personal clave (obras, consultorías y mantenimiento vial)'), criterio: 'Se aceptan las diferentes denominaciones de la carrera profesional requerida, aunque no coincidan literalmente con la prevista en las bases.', aplicacion: 'Se compara la carrera del documento con la exigida, no solo su nombre.' }],
      },
    ],
  },
  capacitacion_personal_clave: {
    regla: (d) => [
      {
        fuente: BASES('«Capacitación del personal clave»'),
        criterio: 'Se exige una cantidad de horas en la materia que fijan las bases y se acredita con constancias, certificados u otros documentos. Las horas pueden ser lectivas, académicas o pedagógicas, sin distinción.',
        aplicacion: segun(d, `La materia es la exigida${d.horas ? ` y el documento acredita ${d.horas} horas` : ''}.`, 'El documento no acredita la capacitación que piden las Bases.', 'El comité confirma la materia o las horas del documento.'),
      },
    ],
    situaciones: [
      {
        si: /cr[ée]dito/i,
        reglas: () => [{ fuente: BASES('servicios, «Capacitación del personal clave»'), criterio: 'La capacitación se puede acreditar con certificados de estudios de posgrado: cada crédito del curso equivale a dieciséis horas.', aplicacion: 'Los créditos del documento se convierten a horas.' }],
      },
    ],
  },
  equipamiento: {
    regla: (d, o) => [
      {
        fuente: BASES('«Equipamiento estratégico»'),
        criterio: DISPONIBILIDAD('del equipamiento', o),
        aplicacion: segun(d, 'El documento sustenta que el postor dispondrá del equipo.', 'El documento no acredita la disponibilidad del equipo tal como lo exigen las Bases.', 'El comité confirma si el documento acredita la disponibilidad del equipo exigido.'),
      },
    ],
    situaciones: [SIN_LA_FIRMA_DE_QUIEN_ALQUILA, CONDICIONADO, A_NOMBRE_DE('«Equipamiento estratégico»')],
  },
  infraestructura: {
    regla: (d, o) => [
      {
        fuente: BASES('«Infraestructura estratégica»'),
        criterio: DISPONIBILIDAD('de la infraestructura', o),
        aplicacion: segun(d, 'El documento sustenta que el postor dispondrá del local.', 'El documento no acredita la disponibilidad del local tal como lo exigen las Bases.', 'El comité confirma si el documento acredita la disponibilidad del local exigido.'),
      },
    ],
    situaciones: [SIN_LA_FIRMA_DE_QUIEN_ALQUILA, CONDICIONADO, A_NOMBRE_DE('«Infraestructura estratégica»')],
  },
  consorcio: {
    regla: (d) => [
      {
        fuente: REGLAMENTO('d'),
        criterio: 'Las bases pueden fijar un número máximo de consorciados, un porcentaje mínimo de participación de cada uno y un porcentaje para el integrante que acredite la mayor experiencia.',
        aplicacion: segun(d, 'La promesa cumple las condiciones que fijan las Bases.', 'La promesa no cumple las condiciones que fijan las Bases.', 'El comité confirma si la promesa cumple las condiciones de las Bases.'),
      },
      { fuente: BASES('«Participación en consorcio»'), criterio: 'Se acredita con la promesa de consorcio.', aplicacion: 'En ella se leen los integrantes, sus obligaciones y sus porcentajes.' },
    ],
    situaciones: [],
  },
};

// ── Juntarlo ────────────────────────────────────────────────────────────────

/** La clave de una fuente: el número de la resolución o su nombre. */
const claveDe = (f: string) => {
  const m = /(\d{1,5})-(\d{4})(?=[-/ ]|$)/.exec(f);
  return m && /resoluci|acuerdo|opini|\bTC[EP]\b/i.test(f) ? `${/acuerdo/i.test(f) ? 'asp ' : /opini/i.test(f) ? 'op ' : ''}${Number(m[1])}-${m[2]}` : plano(f).replace(/[^a-z0-9]+/g, ' ').trim();
};

/** Ley y Reglamento, bases, Sala Plena, Tribunal, opiniones: el orden de César (doc 13). */
const JERARQUIA = [/^bases/i, /acuerdo de sala plena/i, /resoluci[óo]n|\bTC[EP]\b/i, /opini[óo]n/i];
const rango = (f: string) => {
  const i = JERARQUIA.findIndex((rx) => rx.test(f));
  return i >= 0 ? i + 1 : /\bley\b|reglamento|art[íi]culo|\bart\./i.test(f) ? 0 : 9;
};

const TOPE = 4;

/**
 * Hasta cuatro, sin repetir la fuente, en orden de jerarquía. El caso que
 * trajo el contraste entra antes que la regla general de la misma fuente:
 * dice más del documento.
 */
export function juntarSustento(delContraste: SustentoDelDocumento[] | undefined, reglas: SustentoDelDocumento[]): SustentoDelDocumento[] {
  const vistos = new Set<string>();
  const unicos: SustentoDelDocumento[] = [];
  for (const s of [...(delContraste ?? []), ...reglas]) {
    if (!s.fuente || !s.criterio) continue;
    // Las bases y el Reglamento pueden decir dos cosas distintas.
    const k = rango(s.fuente) <= 1 ? `${claveDe(s.fuente)} ${plano(s.criterio).slice(0, 60)}` : claveDe(s.fuente);
    if (vistos.has(k)) continue;
    vistos.add(k);
    unicos.push(sinPuntoDoble(s));
  }
  return unicos
    .slice(0, TOPE)
    .map((s, i) => ({ s, i }))
    .sort((a, b) => rango(a.s.fuente) - rango(b.s.fuente) || a.i - b.i)
    .map((x) => x.s);
}

/** «…de Ejemplo S.A.C..»: el nombre que acaba en punto no lleva otro. */
const sinPuntoDoble = (s: SustentoDelDocumento): SustentoDelDocumento => ({ ...s, aplicacion: s.aplicacion.replace(/([^.])\.\.$/, '$1.') });

const deSituaciones = <T>(situaciones: Array<Situacion<T>>, texto: string, x: T, o: ObjetoDelSustento) => situaciones.filter((s) => s.si.test(texto)).flatMap((s) => s.reglas(x, o));

export function sustentoDelContrato(c: ContratacionEvaluada, o: ObjetoDelSustento): SustentoDelDocumento[] {
  const observado = deSituaciones(DE_CONTRATO, c.observaciones.join(' '), c, o);
  const enConsorcio =
    c.participacion < 100 && c.estado !== 'no_computa'
      ? [{ fuente: DE_CONSORCIOS, criterio: CONSORCIO_ANTERIOR, aplicacion: `Se considera el ${c.participacion.toLocaleString('es-PE')} %${c.participacionDe ? `, que corresponde a ${c.participacionDe}` : ''}.` }]
      : [];
  if (c.estado === 'computa') return juntarSustento(c.sustento, [...contratoAceptado(c, o), ...enConsorcio, ...observado]);
  // Una observación sin situación conocida también dice con qué regla se mide.
  const reglas = observado.length ? observado : [{ fuente: DEL_POSTOR, criterio: ACREDITACION_DEL_POSTOR(o), aplicacion: 'La observación se mide con esta regla.' }];
  return juntarSustento(c.sustento, [...reglas, ...enConsorcio]);
}

export function sustentoDelCertificado(x: CertificadoEvaluado, o: ObjetoDelSustento): SustentoDelDocumento[] {
  if (x.estado === 'computa') return juntarSustento(x.sustento, certificadoAceptado(x, o));
  const observado = deSituaciones(DE_CERTIFICADO, x.motivo, x, o);
  return juntarSustento(x.sustento, observado.length ? observado : [{ fuente: DEL_PERSONAL, criterio: INTEGRAL_DEL_PERSONAL, aplicacion: 'El documento se valora junto con los demás de la oferta.' }]);
}

export function sustentoDeOtroDocumento(grupo: GrupoDeCalificacion, d: DocumentoEvaluado, o: ObjetoDelSustento): SustentoDelDocumento[] {
  const g = POR_GRUPO[grupo];
  if (!g) return juntarSustento(d.sustento, []);
  // Sin el resultado del documento (evaluaciones anteriores) no se dice que lo acredita.
  const regla = g.regla(d, o).map((s) => (d.estado ? s : { ...s, aplicacion: '' }));
  const texto = `${d.observacion} ${d.datos.map(([, v]) => v).join(' ')}`;
  return juntarSustento(d.sustento, [...regla.slice(0, 1), ...deSituaciones(g.situaciones, texto, d, o), ...regla.slice(1)]);
}

// ── Las evaluaciones anteriores ─────────────────────────────────────────────

const NO_APLICA = /no (?:es|son|resultan?) (?:aplicables?|comparables?)|no se aplica/i;

/**
 * Los criterios generales de las evaluaciones anteriores, cada uno al
 * documento del que habla: el que nombra su contrato o su emisor o, si no, el
 * que trata lo mismo que su observación. El que no es de ninguno no se muestra
 * en la tarjeta (sigue en los anexos del acta): atribuirlo sería adivinar.
 */
function repartirCriterios<T extends { sustento?: SustentoDelDocumento[] }>(
  criterios: FichaRequisito['jurisprudencia'],
  piezas: T[],
  leer: (x: T) => { nombres: string[]; observacion: string },
  situaciones: Array<{ si: RegExp; tema?: RegExp }>,
): T[] {
  const suyos = new Map<T, SustentoDelDocumento[]>();
  for (const j of criterios) {
    if (!j.criterio || NO_APLICA.test(j.aplicable)) continue;
    const texto = plano(`${j.criterio} ${j.aplicable}`);
    const nombrados = piezas.filter((p) => leer(p).nombres.some((n) => plano(n).trim().length >= 5 && texto.includes(plano(n).trim())));
    const delTema = piezas.filter((p) => {
      const o = leer(p).observacion;
      return !!o && situaciones.some((s) => !!s.tema && s.si.test(o) && s.tema.test(j.criterio));
    });
    for (const p of nombrados.length ? nombrados : delTema) suyos.set(p, [...(suyos.get(p) ?? []), { fuente: j.resolucion, criterio: j.criterio, aplicacion: j.aplicable }]);
  }
  return piezas.map((p) => (p.sustento?.length || !suyos.has(p) ? p : { ...p, sustento: suyos.get(p) }));
}

export const conCriteriosDeContratos = (criterios: FichaRequisito['jurisprudencia'], lista: ContratacionEvaluada[]) =>
  repartirCriterios(criterios, lista, (c) => ({ nombres: [c.contrato ?? '', c.cliente], observacion: c.observaciones.join(' ') }), DE_CONTRATO);

export const conCriteriosDeCertificados = (criterios: FichaRequisito['jurisprudencia'], lista: CertificadoEvaluado[]) =>
  repartirCriterios(criterios, lista, (x) => ({ nombres: [x.empleador], observacion: x.motivo }), DE_CERTIFICADO);
