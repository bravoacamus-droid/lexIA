/**
 * Equipamiento médico sin el sistema de entrega «llave en mano con
 * mantenimiento».
 *
 * POR QUÉ
 *
 * El Reglamento lo hace obligatorio (artículo 129, literal b) y César lo puso
 * entre lo que hay que cuidar en el equipamiento médico (prototipo v5,
 * 15/12/2026). El generador ya lo propone, pero quien traía sus bases o su
 * requerimiento ya escritos no recibía ningún aviso: los modelos leen el
 * apartado «Sistema de entrega» y, si dice algo, lo dan por bueno.
 *
 * Es de los que se comprueban leyendo: el nombre dice si se compra un equipo
 * médico (`generadores/equipamiento-medico.ts`) y el sistema se llama siempre
 * igual. En bienes, fuera de este caso, el sistema de entrega es facultativo
 * («puede determinar», mismo artículo) y no se observa que falte.
 *
 * LO QUE DICEN LOS DOCUMENTOS, LEÍDOS EN LA BIBLIOTECA EL 24/12/2026
 *
 *   · Pronunciamiento N° 234-2026: las bases decían «Llave en mano» para un
 *     ventilador volumétrico, un desfibrilador y un monitor. Se adecuó a
 *     «Llave en mano con mantenimiento» y se añadió el apartado del
 *     mantenimiento preventivo, con su conformidad y su pago.
 *   · Pronunciamiento N° 509-2025: para un videobroncoscopio, un numeral decía
 *     «llave en mano» y otro «con mantenimiento». Quedó el segundo en todos.
 *   · Pronunciamiento N° 313-2026: se adecuó el sistema y se precisó cada
 *     cuánto y por cuánto tiempo es el mantenimiento.
 */
import type { FuenteCitada } from './fuentes';
import type { PrecedenteFijo } from './precedentes-fijos';
import { plegarConLongitud } from './similares-obras';
import { unirBloques } from './analisis-en-bloques';

export type CasoDelSistema = 'sin_mantenimiento' | 'contradictorio' | 'otro' | 'omitido';

export interface SistemaDelEquipo {
  caso: CasoDelSistema;
  /** −1 si no se indica ninguno. */
  inicio: number;
  fin: number;
  /** Lo que dice el documento, literal; vacío si no dice nada. */
  frase: string;
  /** El otro numeral, el que sí dice «con mantenimiento». */
  conMantenimiento?: string;
  /** Lo mismo en otros sitios (la proforma del contrato). */
  repetido: Array<[number, number]>;
  /** El documento pide el mantenimiento aunque el sistema no lo diga. */
  describeElMantenimiento: boolean;
}

const LLAVE =
  /llave\s+en\s+mano["”»]?(\s*(?:,|\+|\(|–|-)?\s*(?:(?:con|mas|y|e|incluye|incluido)\s+)*(?:el\s+)?(?:servicio\s+de\s+)?(?:operacion\s+y\s+)?mantenimiento)?/g;
const SISTEMA = /sistema\s+de\s+entrega/g;
/** Explica la norma o los factores: no dice qué sistema tiene este contrato. */
const ES_UNA_NOTA =
  /en\s+(?:el\s+)?caso\s+de|aplica\s+(?:para|cuando)|puede\s+(?:determinar|evaluar|incluir)|bajo\s+los\s+sistemas|obligatorio\s+para|segun\s+corresponda|que\s+corresponda|bienes\s+(?:iguales|similares)|experiencia\s+del\s+postor/;
const NINGUNO = /^sistema\s+de\s+entrega\s*[:.\-–]?\s*(?:es\s+)?(?:no\s+(?:aplica|corresponde)|entrega\s+unica|unica\s+entrega)/;
const MANTENIMIENTO = /mantenimientos?\s+preventivos?|programa\s+de\s+mantenimiento|plan\s+de\s+mantenimiento/;

/** La oración en la que cae una posición. */
function oracion(plano: string, desde: number, hasta: number): string {
  const antes = plano.slice(Math.max(0, desde - 220), desde);
  const corte = Math.max(antes.lastIndexOf('. '), antes.lastIndexOf('; '), antes.lastIndexOf('\n'));
  const despues = plano.slice(hasta, hasta + 220);
  const fin = despues.search(/[.;]\s|\n/);
  return antes.slice(corte + 1) + plano.slice(desde, hasta) + (fin < 0 ? despues : despues.slice(0, fin));
}

/**
 * Qué dice el documento del sistema de entrega, o null si está bien. Solo se
 * llama cuando se compra un equipo médico. `completo`: se leyeron todas las
 * páginas; si no, no se afirma que falte.
 */
export function sistemaDelEquipoMedico(texto: string, completo: boolean): SistemaDelEquipo | null {
  const plano = plegarConLongitud(texto);
  const declarados: Array<{ inicio: number; fin: number; con: boolean }> = [];
  let nombraElCorrecto = false;
  for (const m of plano.matchAll(LLAVE)) {
    const a = m.index ?? 0;
    const fin = a + m[0].length;
    if (m[1]) nombraElCorrecto = true;
    if (ES_UNA_NOTA.test(oracion(plano, a, fin))) continue;
    // Declara el sistema si lo nombra justo antes, sin otro «llave en mano» en
    // medio: «a) Llave en mano: entrega e instalación» solo describe una parte.
    const antes = plano.slice(Math.max(0, a - 160), a);
    const s = Math.max(antes.lastIndexOf('sistema de entrega'), antes.lastIndexOf('modalidad'));
    if (s < 0 || /llave\s+en\s+mano/.test(antes.slice(s))) continue;
    declarados.push({ inicio: a - antes.length + s, fin, con: !!m[1] });
  }
  const literal = (a: number, b: number) => texto.slice(a, b).replace(/\s+/g, ' ').trim();
  const describeElMantenimiento = MANTENIMIENTO.test(plano);
  const con = declarados.find((d) => d.con);
  const sin = declarados.filter((d) => !d.con);
  if (sin.length) {
    return {
      caso: con ? 'contradictorio' : 'sin_mantenimiento',
      inicio: sin[0].inicio,
      fin: sin[0].fin,
      frase: literal(sin[0].inicio, sin[0].fin),
      ...(con ? { conMantenimiento: literal(con.inicio, con.fin) } : {}),
      repetido: sin.slice(1).map((d) => [d.inicio, d.fin]),
      describeElMantenimiento,
    };
  }
  if (con) return null;
  for (const m of plano.matchAll(SISTEMA)) {
    const a = m.index ?? 0;
    const n = NINGUNO.exec(plano.slice(a, a + 160));
    if (n) return { caso: 'otro', inicio: a, fin: a + n[0].length, frase: literal(a, a + n[0].length), repetido: [], describeElMantenimiento };
  }
  // Lo nombra en algún sitio, aunque sea al explicar la norma: no se afirma que falte.
  if (nombraElCorrecto || !completo) return null;
  return { caso: 'omitido', inicio: -1, fin: -1, frase: '', repetido: [], describeElMantenimiento };
}

/** Lo que la revisión dijo de lo mismo. Si además habla de la modalidad de pago, se queda. */
export const TEMA_LLAVE_EN_MANO = /sistemas?\s+de\s+entrega|llave\s+en\s+mano/i;
export const ADEMAS_DEL_SISTEMA = /modalidad\s+de\s+pago|suma\s+alzada|precios\s+unitarios/i;

export const PRECEDENTES_DE_LLAVE_EN_MANO: PrecedenteFijo[] = [
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 234-2026/OECE-DSAT',
    criterio:
      'Las bases para comprar un ventilador volumétrico, un desfibrilador y un monitor decían «Llave en mano». El OECE dispuso adecuarlas a «Llave en mano con mantenimiento» y añadir el apartado del mantenimiento preventivo, con su conformidad y su pago.',
  },
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 509-2025/OECE-DSAT',
    criterio:
      'En la compra de un videobroncoscopio, un numeral decía «llave en mano» y otro «llave en mano con mantenimiento». El OECE dispuso que quedara el segundo en todo el requerimiento, por ser obligatorio en equipamiento médico.',
  },
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 313-2026/OECE-DSAT',
    criterio:
      'El OECE dispuso consignar el sistema de entrega «Llave en mano con mantenimiento» y precisar cada cuánto y por cuánto tiempo se hace el mantenimiento preventivo.',
  },
];

export const TITULO: Record<CasoDelSistema, string> = {
  sin_mantenimiento: 'El equipamiento médico debe comprarse «llave en mano con mantenimiento», no solo «llave en mano»',
  contradictorio: 'El sistema de entrega del equipamiento médico se contradice: en una parte falta el mantenimiento',
  otro: 'El equipamiento médico no puede comprarse sin el sistema de entrega «llave en mano con mantenimiento»',
  omitido: 'Falta el sistema de entrega «llave en mano con mantenimiento», obligatorio en equipamiento médico',
};

export const NORMA_DE_LLAVE_EN_MANO =
  'Literal b) del artículo 129 del Reglamento aprobado por Decreto Supremo N° 009-2025-EF (llave en mano con mantenimiento, obligatorio para adquirir equipamiento médico)';

/** Qué dice «el requerimiento» o qué dicen «las bases». */
export function loQueDice(s: SistemaDelEquipo, documento: 'El requerimiento' | 'Las bases'): string {
  const plural = documento === 'Las bases';
  const dice = plural ? 'dicen' : 'dice';
  const mantenimiento = s.describeElMantenimiento
    ? ` Sí ${plural ? 'mencionan' : 'menciona'} el mantenimiento en otra parte: falta que el sistema de entrega lo recoja y que se trate como una prestación más del contrato.`
    : ` Tampoco ${plural ? 'regulan' : 'regula'} el mantenimiento del equipo.`;
  switch (s.caso) {
    case 'sin_mantenimiento':
      return `${documento} ${dice}: «${s.frase}». Ese sistema cubre la entrega, la instalación y la puesta en funcionamiento, pero no el mantenimiento.${mantenimiento}`;
    case 'contradictorio':
      return `${documento} ${dice} en una parte «${s.frase}» y en otra «${s.conMantenimiento}». El postor no puede saber si su precio debe incluir el mantenimiento.`;
    case 'otro':
      return `${documento} ${dice}: «${s.frase}».${mantenimiento}`;
    case 'omitido':
      return `${documento} no ${plural ? 'indican' : 'indica'} el sistema de entrega «llave en mano con mantenimiento».${mantenimiento}`;
  }
}

export const LO_QUE_DEBE_DECIR = [
  '1. Sistema de entrega: «Llave en mano con mantenimiento», en el requerimiento, en las condiciones del contrato y en la proforma.',
  '2. Entrega: instalación, pruebas y puesta en funcionamiento del equipo.',
  '3. Mantenimiento: cada cuánto se hace, durante cuánto tiempo y qué incluye (mano de obra, repuestos y consumibles).',
  '4. Conformidad y pago: los del equipo, por un lado, y los de cada mantenimiento, por otro.',
].join('\n');

/** Qué resolvió el OECE, solo con lo que está en la biblioteca. */
export const resueltoSobreLlaveEnMano = (precedentes: FuenteCitada[]): string => precedentes.map((p) => `• ${p.numero}: ${p.criterio}`).join('\n');

export const QUE_PUEDE_PASAR =
  'Los postores calculan el precio sin el mantenimiento y la Entidad tendría que contratarlo aparte, o el equipo se queda sin él. Además, las bases contradicen una regla obligatoria: el OECE puede ordenar corregirlas si se elevan cuestionamientos.';

export function analisisDeLlaveEnMano(s: SistemaDelEquipo, precedentes: FuenteCitada[]): string {
  return unirBloques([
    { subtitulo: 'Qué dicen las bases', texto: loQueDice(s, 'Las bases') },
    {
      subtitulo: 'Qué dice la norma',
      texto:
        '• Artículo 129 del Reglamento, literal b): el sistema «llave en mano con mantenimiento» añade a la entrega, la instalación y la puesta en funcionamiento el mantenimiento del equipo, y «es obligatorio para adquirir equipamiento médico».\n• En los demás bienes la Entidad elige si usa un sistema de entrega. En equipamiento médico no tiene esa opción.',
    },
    { subtitulo: 'Qué deben decir las bases', texto: LO_QUE_DEBE_DECIR },
    ...(precedentes.length ? [{ subtitulo: 'Qué ha resuelto el OECE', texto: resueltoSobreLlaveEnMano(precedentes) }] : []),
    { subtitulo: 'Qué puede pasar si no se corrige', texto: QUE_PUEDE_PASAR },
  ]);
}

export const solicitudDeLlaveEnMano = (): string =>
  [
    'Se solicita al comité adecuar el sistema de entrega a «Llave en mano con mantenimiento» en el requerimiento y en la proforma del contrato, y precisar:',
    '1. Cada cuánto se hace el mantenimiento, durante cuánto tiempo y qué incluye.',
    '2. Cómo se da la conformidad y cómo se paga cada mantenimiento.',
    'El pedido se sustenta en el literal b) del artículo 129 del Reglamento de la Ley N° 32069, que hace obligatorio este sistema para adquirir equipamiento médico. Sin ese dato, el postor no sabe si su precio debe incluir el mantenimiento.',
  ].join('\n');

export const correccionDeLlaveEnMano = (): string =>
  `Coordinar con el área usuaria y dejar en todo el documento lo siguiente:\n${LO_QUE_DEBE_DECIR}`;
