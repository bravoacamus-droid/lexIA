/**
 * La carta de autorización del fabricante.
 *
 * POR QUÉ (César, documento 25, 14/12/2026)
 *
 * En unas bases del Vaso de Leche, el numeral 8 del requerimiento pedía la
 * «Carta de autorización del fabricante» para suscribir el contrato. La
 * evaluación pidió eliminarla, por no estar prevista en las bases estándar
 * «ni en el marco legal vigente». César: «Sí es posible exigir la
 * presentación de la carta de autorización del fabricante para la
 * suscripción del contrato, siempre y cuando se encuentre debidamente
 * sustentada […] y no haya sido indebidamente impuesta como requisito para
 * la admisión de ofertas». Y pide el análisis por preguntas: qué se
 * contrata, para qué se exige, qué prestación garantiza, si hay un medio
 * menos restrictivo y qué reveló el mercado.
 *
 * Depende de CUÁNDO se exige, y eso lo lee el código:
 *   · para la admisión, la calificación o como factor: observación, que se
 *     suprima o se traslade al perfeccionamiento del contrato;
 *   · para perfeccionar el contrato: consulta, que se confirme el sustento
 *     y se admitan alternativas;
 *   · sin decir cuándo: que se precise (el caso del Pronunciamiento
 *     N° 490-2026);
 *   · en la entrega: no se observa.
 *
 * LO QUE DICEN LOS DOCUMENTOS, LEÍDOS EN LA BIBLIOTECA EL 14/12/2026
 *
 *   · Reglamento, 88.1: el ganador presenta, «además de lo previsto en las
 *     bases», garantías, contrato de consorcio, CCI… Las bases pueden
 *     añadir documentos. Y las bases estándar lo prevén: «[REQUERIR LA
 *     PRESENTACIÓN DE OTROS DOCUMENTOS, EN CASO SE HAYA SUSTENTADO EN LA
 *     ESTRATEGIA DE CONTRATACIÓN]».
 *   · Pronunciamiento N° 490-2026: la Entidad «omitió precisar la
 *     oportunidad en la que deberá ser presentada»; se dispuso incluirla en
 *     los requisitos para perfeccionar el contrato.
 *   · Pronunciamiento N° 344-2024 (régimen anterior, Vaso de Leche): no
 *     acredita ninguna característica técnica; «se suprimirá de los
 *     documentos de admisión de la oferta y se consignará como requisito
 *     para perfeccionar el contrato».
 *   · Pronunciamiento N° 236-2025: «no está asociada a la acreditación de
 *     alguna de las especificaciones técnicas del bien»; suprimida.
 *   · Resolución N° 10099-2026-TCP-S2: la carta la había emitido un
 *     concesionario y no la marca, «única empresa con potestad para
 *     otorgar la calificación»; no hubo sanción porque las bases no la
 *     exigían. Por eso aquí se pide que las bases digan quién la emite.
 *
 * La estrategia de contratación no se sube con las bases (César,
 * 10/12/2026, respuesta 5): no se dice que falte el sustento, se consulta.
 */
import type { FuenteCitada } from './fuentes';
import type { PrecedenteFijo } from './precedentes-fijos';
import { bloqueEn } from './disponibilidad-del-bien';
import { plegarConLongitud } from './similares-obras';
import { unirBloques } from './analisis-en-bloques';

export type MomentoDeLaCarta = 'admision' | 'calificacion' | 'evaluacion' | 'perfeccionamiento' | 'sin_momento';

export interface CartaDelFabricante {
  inicio: number;
  fin: number;
  /** El renglón de las bases, literal. */
  frase: string;
  momento: MomentoDeLaCarta;
  /** El renglón ya admite otro documento. */
  conAlternativa: boolean;
}

/**
 * Sobre el texto plegado (minúsculas, sin tildes). La «ficha técnica del
 * fabricante», la «garantía del fabricante» o el «nombre y dirección del
 * fabricante» no son esto.
 */
const CARTA = [
  /\b(?:carta|documento|constancia|certificado|declaracion)s?\b[^.;|✓•\n]{0,50}?\b(?:autorizacion|autorizad[oa]|representacion|representante|respaldo|distribuidor)\b[^.;|✓•\n]{0,60}?\b(?:fabricante|marca|casa matriz)\b/g,
  /\bautorizacion(?:\s+(?:escrita|expresa|vigente))?\s+(?:de\s+la|del|de)\s+(?:(?:empresa|planta)\s+)?(?:fabricante|titular\s+de\s+la\s+marca|dueno\s+de\s+la\s+marca)\b/g,
  /\bcarta(?:\s+(?:simple|original|vigente))?\s+del\s+(?:fabricante|dueno\s+de\s+la\s+marca)\b/g,
];

/** «No se exigirá carta del fabricante», o una regla sobre cómo no se acredita. */
const NO_SE_EXIGE = /\bno\s+(?:se\s+(?:exig|requier|requer|solicit|acept)|es\s+necesari|sera\s+necesari|corresponde|constituye)[^.;]{0,80}$/;

const ANTES_DEL_CONTRATO = /(?:perfeccion\w*|suscripcion|suscribir|firmar?)\s+(?:(?:de|del|el)\s+)*contrato/;
const EN_LA_ENTREGA = /\b(?:en|con|al\s+momento\s+de|durante)\s+(?:la|cada|el)\s+(?:entrega|internamiento|recepcion)\b/;

/** El renglón: de viñeta, letra o punto a viñeta o punto. */
function renglon(texto: string, a: number, b: number): [number, number] {
  const antes = texto.slice(Math.max(0, a - 400), a);
  const corte = [...antes.matchAll(/[.;:✓•|\n]\s+|\s(?=[a-zñ]\)\s)/gi)].pop();
  const inicio = a - antes.length + (corte ? (corte.index ?? 0) + corte[0].length : 0);
  const despues = texto.slice(b, b + 400);
  const fin = despues.search(/[.;✓•|\n]|\s[a-zñ]\)\s/);
  return [inicio, fin < 0 ? Math.min(texto.length, b + 200) : b + fin + (despues[fin] === '.' ? 1 : 0)];
}

/** En qué apartado cae: el rótulo más cercano hacia atrás. */
function momentoEn(texto: string, plano: string, pos: number, frase: string): MomentoDeLaCarta | 'entrega' {
  const f = plegarConLongitud(frase);
  if (ANTES_DEL_CONTRATO.test(f)) return 'perfeccionamiento';
  if (EN_LA_ENTREGA.test(f)) return 'entrega';
  if (/admision\s+de\s+(?:la\s+)?oferta/.test(f)) return 'admision';

  const desde = Math.max(0, pos - 9_000);
  const atras = plano.slice(desde, pos);
  let donde: MomentoDeLaCarta | null = null;
  let dondePos = -1;
  const marcas: Array<[RegExp, MomentoDeLaCarta]> = [
    [/(?:requisitos|documentos|documentacion)\b[^.;\n]{0,60}?(?:perfeccion\w*|suscripcion|suscribir|firmar?)\s+(?:(?:de|del|el)\s+)*contrato/g, 'perfeccionamiento'],
    [/factores\s+de\s+evaluacion/g, 'evaluacion'],
  ];
  for (const [re, m] of marcas) {
    for (const x of atras.matchAll(re)) {
      // Un rótulo va en mayúsculas o detrás de su número; una mención en
      // medio de una oración no abre un apartado.
      const p = desde + (x.index ?? 0);
      const tal = texto.slice(p, p + x[0].length);
      const esRotulo = tal === tal.toUpperCase() || /(?:^|\s)\d{1,2}(?:\.\d{1,2}){0,4}\.?\s*$/.test(texto.slice(Math.max(0, p - 16), p));
      if (esRotulo && p > dondePos) [donde, dondePos] = [m, p];
    }
  }
  const b = bloqueEn(texto, pos);
  if (b && b.pos > dondePos) return b.donde;
  if (!donde) return 'sin_momento';
  // Otro apartado en mayúsculas entre el rótulo y la carta lo cierra
  // («8. DOCUMENTOS PARA LA SUSCRIPCIÓN… 9. CLÁUSULA DE ANTICORRUPCIÓN»).
  const entre = texto.slice(dondePos + 20, pos);
  return /(?:^|\s)\d{1,2}\.\s+[A-ZÁÉÍÓÚÑ]{4,}\s+[A-ZÁÉÍÓÚÑ]{2,}|CAP[IÍ]TULO\s+[IVX]+/.test(entre) ? 'sin_momento' : donde;
}

/** Una por momento: la misma carta suele repetirse en el requerimiento y en el Capítulo II. */
export function cartasDelFabricante(texto: string): CartaDelFabricante[] {
  const plano = plegarConLongitud(texto);
  const halladas: CartaDelFabricante[] = [];
  for (const re of CARTA) {
    for (const m of plano.matchAll(re)) {
      const a = m.index ?? 0;
      const b = a + m[0].length;
      if (NO_SE_EXIGE.test(plano.slice(Math.max(0, a - 120), a))) continue;
      if (halladas.some((h) => a < h.fin && h.inicio < b)) continue;
      const [inicio, fin] = renglon(texto, a, b);
      const frase = texto.slice(inicio, fin).replace(/\s+/g, ' ').trim();
      const momento = momentoEn(texto, plano, a, frase);
      if (momento === 'entrega') continue;
      halladas.push({
        inicio,
        fin,
        frase,
        momento,
        conAlternativa: /\bo\s+(?:documento|declaraci[oó]n|contrato|certificado|ficha|cat[aá]logo|constancia|carta)|equivalente/i.test(frase),
      });
    }
  }
  halladas.sort((x, y) => x.inicio - y.inicio);
  return halladas.filter((h, i) => halladas.findIndex((x) => x.momento === h.momento) === i);
}

export const TEMA_CARTA = /fabricante|distribuidor\s+autorizado/i;

export const PRECEDENTES_DE_LA_CARTA: PrecedenteFijo[] = [
  {
    tipo: 'resolucion_tce',
    numero: 'Resolución N° 10099-2026-TCP-S2',
    criterio:
      'El Tribunal revisó una carta de autorización emitida por un concesionario y no por la marca, que era la única con potestad para otorgar esa condición: su contenido no se condecía con la realidad. No sancionó porque las bases no exigían ese documento. Muestra por qué las bases deben decir con claridad quién emite la carta y si es obligatoria.',
  },
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 490-2026/OECE-DSAT',
    criterio:
      'Las bases pedían la carta de autorización del fabricante sin decir cuándo se presentaba. El OECE dispuso retirarla de los requisitos del proveedor e incluirla entre los documentos para perfeccionar el contrato.',
  },
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 236-2025/OECE-DSAT',
    criterio:
      'El OECE acogió el cuestionamiento y suprimió la carta de los documentos para la admisión de la oferta, porque «no está asociada a la acreditación de alguna de las especificaciones técnicas del bien»: solo muestra una relación comercial entre el fabricante y el vendedor.',
  },
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 344-2024/OSCE-DGR',
    criterio:
      'En una compra para el Vaso de Leche, la carta no acreditaba ninguna característica técnica: se suprimió de la admisión y, por ser importante para el suministro, se consignó como requisito para perfeccionar el contrato (régimen anterior).',
  },
];

const EN_LA_OFERTA = new Set<MomentoDeLaCarta>(['admision', 'calificacion', 'evaluacion']);

export const esParaLaOferta = (m: MomentoDeLaCarta) => EN_LA_OFERTA.has(m);

const NOMBRE_DEL_MOMENTO: Record<MomentoDeLaCarta, string> = {
  admision: 'entre los documentos para la admisión de la oferta',
  calificacion: 'como requisito de calificación',
  evaluacion: 'para obtener puntaje en la evaluación',
  perfeccionamiento: 'entre los documentos que el ganador presenta para perfeccionar el contrato',
  sin_momento: 'sin decir en qué momento se presenta',
};

export function tituloDeLaCarta(m: MomentoDeLaCarta): string {
  if (m === 'perfeccionamiento') return 'Carta de autorización del fabricante para perfeccionar el contrato: confirmar su sustento y admitir alternativas';
  if (m === 'sin_momento') return 'Carta de autorización del fabricante sin indicar cuándo se presenta';
  return 'Carta de autorización del fabricante exigida antes de la buena pro';
}

/** La frase de las bases estándar que abre la puerta a otros documentos, si el formato la trae. */
export const OTROS_DOCUMENTOS = 'OTROS DOCUMENTOS, EN CASO SE HAYA SUSTENTADO EN LA ESTRATEGIA DE CONTRATACIÓN';

export function normaDeLaCarta(conOtrosDocumentos: boolean): string {
  return [
    'Literal h) del numeral 5.1 del artículo 5 de la Ley N° 32069 (principio de libertad de concurrencia)',
    'numeral 55.3 del artículo 55 del Reglamento aprobado por Decreto Supremo N° 009-2025-EF (uso obligatorio de las bases estándar)',
    'numeral 88.1 del artículo 88 del mismo Reglamento (requisitos para perfeccionar el contrato)',
    ...(conOtrosDocumentos ? ['bases estándar aprobadas por el OECE — requisitos para perfeccionar el contrato (otros documentos sustentados en la estrategia de contratación)'] : []),
  ].join('; ');
}

export function analisisDeLaCarta(c: CartaDelFabricante, precedentes: FuenteCitada[], conOtrosDocumentos: boolean): string {
  const tiene = (n: string) => precedentes.some((p) => p.numero.includes(n));
  const resuelto = [
    tiene('10099-2026')
      ? '• Resolución N° 10099-2026-TCP-S2: una carta emitida por un concesionario, y no por la marca, llevó a un procedimiento sancionador que se archivó porque las bases no la exigían. Por eso conviene que las bases digan quién la emite.'
      : '',
    tiene('490-2026') ? '• Pronunciamiento N° 490-2026/OECE-DSAT: las bases la pedían sin decir cuándo; dispuso que se presente para perfeccionar el contrato.' : '',
    tiene('236-2025') ? '• Pronunciamiento N° 236-2025/OECE-DSAT: la suprimió de los documentos para la admisión de la oferta, porque no acredita ninguna especificación técnica del bien.' : '',
    tiene('344-2024') ? '• Pronunciamiento N° 344-2024/OSCE-DGR (régimen anterior, Vaso de Leche): la retiró de la admisión y la trasladó al perfeccionamiento del contrato.' : '',
  ].filter(Boolean);
  return unirBloques([
    {
      subtitulo: 'Respuesta en breve',
      texto: esParaLaOferta(c.momento)
        ? `Las bases piden la carta de autorización del fabricante ${NOMBRE_DEL_MOMENTO[c.momento]}. Ahí no corresponde: la carta no demuestra cómo es el bien, sino que el vendedor tiene una relación comercial con quien lo fabrica. La Entidad puede pedirla al ganador, para perfeccionar el contrato, si sustentó por qué la necesita.`
        : c.momento === 'perfeccionamiento'
          ? `La Entidad sí puede pedir esta carta al postor ganador para perfeccionar el contrato, siempre que la haya sustentado en la estrategia de contratación. Lo que no puede hacer es exigirla para admitir la oferta. Como el requisito no dice para qué se pide${c.conAlternativa ? '' : ' ni si se acepta otro documento que pruebe lo mismo'}, conviene aclararlo antes de presentar la oferta.`
          : 'Las bases piden la carta de autorización del fabricante, pero no dicen cuándo se presenta. Importa saberlo: no puede exigirse para admitir la oferta y sí, con sustento, para perfeccionar el contrato.',
    },
    {
      subtitulo: '¿Qué se contrata?',
      texto: 'Un bien que el postor puede fabricar o comprar a un tercero para venderlo a la Entidad. La carta solo tiene sentido en el segundo caso: quien fabrica el producto no necesita autorizarse a sí mismo.',
    },
    {
      subtitulo: '¿Para qué se exige?',
      texto: 'Para que la Entidad sepa que el producto es legítimo, que tiene un origen conocido y que el vendedor mantiene una relación formal con el fabricante o con el representante de la marca.',
    },
    {
      subtitulo: '¿Qué prestación garantiza?',
      texto: 'El suministro del producto ofrecido durante todo el contrato y, si el bien lo requiere, la garantía del fabricante, los repuestos y el soporte técnico. Si el contrato no incluye nada de eso, la carta aporta poco y la Entidad debe explicar por qué la pide.',
    },
    {
      subtitulo: '¿Hay un medio menos restrictivo?',
      texto: 'Sí. Las características del bien se prueban con fichas técnicas, catálogos, certificados de calidad de organismos acreditados ante el INACAL, declaraciones juradas, muestras o el control de calidad en cada entrega. Y el vínculo con el fabricante puede probarse con un contrato de distribución o una carta del representante autorizado.',
    },
    {
      subtitulo: '¿Cómo afecta a la competencia?',
      texto: 'Es frecuente que un fabricante dé su carta a un solo distribuidor. Si no hay otra forma de cumplir, los demás proveedores quedan fuera aunque vendan el mismo producto. Por eso importa lo que la Entidad encontró al consultar el mercado: cuántos proveedores podían conseguirla.',
    },
    {
      subtitulo: 'Qué dice la norma',
      texto: [
        '• Artículo 5 de la Ley N° 32069, literal h) (libertad de concurrencia): las entidades promueven el acceso de los proveedores «evitando exigencias y formalidades innecesarias».',
        '• Numeral 88.1 del artículo 88 del Reglamento: enumera lo que el ganador presenta para perfeccionar el contrato, «además de lo previsto en las bases». Las bases, entonces, pueden añadir documentos.',
        conOtrosDocumentos
          ? '• Bases estándar, de uso obligatorio según el numeral 55.3 del artículo 55 del Reglamento: permiten añadir otros documentos para perfeccionar el contrato «en caso se haya sustentado en la estrategia de contratación». Esa es la condición.'
          : '• Numeral 55.3 del artículo 55 del Reglamento: las bases estándar son de uso obligatorio. Un documento que no prevén necesita una razón propia de la contratación.',
      ].join('\n'),
    },
    ...(resuelto.length ? [{ subtitulo: 'Qué han resuelto el OECE y el Tribunal', texto: resuelto.join('\n') }] : []),
  ]);
}

const ALTERNATIVAS =
  'un contrato o constancia de distribución, una carta del representante o distribuidor autorizado en el país, o la declaración de que el propio postor es el fabricante';

export function solicitudDeLaCarta(c: CartaDelFabricante): string {
  if (c.momento === 'perfeccionamiento') {
    return [
      'Se consulta al comité lo siguiente:',
      '1. Confirmar que la exigencia de la carta de autorización del fabricante está sustentada en la estrategia de contratación e indicar qué obligación del contrato se busca asegurar con ella.',
      `2. ${c.conAlternativa ? 'Confirmar qué documentos se aceptan en su lugar: por ejemplo,' : 'Precisar que puede presentarse otro documento que pruebe lo mismo, como'} ${ALTERNATIVAS}.`,
      '3. Precisar quién debe emitirla, qué debe decir y qué vigencia debe tener.',
      'De no contar con ese sustento, se solicita suprimirla, para no limitar la participación de proveedores (literal h) del numeral 5.1 del artículo 5 de la Ley N° 32069).',
    ].join('\n');
  }
  if (c.momento === 'sin_momento') {
    return [
      'Se solicita al comité:',
      '1. Precisar que la carta de autorización del fabricante no se exige para la admisión, la calificación ni la evaluación de la oferta.',
      '2. Si la Entidad la sustentó en la estrategia de contratación, consignarla solo entre los documentos para perfeccionar el contrato, a cargo del postor ganador de la buena pro.',
      `3. Admitir otro documento que pruebe lo mismo, como ${ALTERNATIVAS}.`,
    ].join('\n');
  }
  const deDonde = c.momento === 'admision' ? 'de los documentos para la admisión de la oferta' : c.momento === 'calificacion' ? 'de los requisitos de calificación' : 'de los factores de evaluación';
  return [
    'Se solicita al comité:',
    `1. Suprimir la carta de autorización del fabricante ${deDonde}, porque no acredita una característica técnica del bien y limita la participación de proveedores.`,
    '2. Si la Entidad necesita asegurar la garantía, el soporte o el suministro y lo sustentó en la estrategia de contratación, trasladarla a los documentos para perfeccionar el contrato.',
    `3. En ese caso, admitir otro documento que pruebe lo mismo, como ${ALTERNATIVAS}.`,
  ].join('\n');
}

const REDACCION =
  'Redacción sugerida: «Carta de autorización del fabricante o de su representante autorizado, o contrato o constancia de distribución vigente; si el postor es el fabricante, declaración jurada que lo indique».';

export function correccionDeLaCarta(c: CartaDelFabricante): string {
  if (c.momento === 'perfeccionamiento')
    return `Comprobar que la estrategia de contratación explica por qué se necesita la carta: qué prestación asegura, qué reveló el mercado y por qué no basta otro documento. Si está sustentada, mantenerla para perfeccionar el contrato, indicar quién la emite y admitir alternativas. ${REDACCION} Si no lo está, suprimirla.`;
  if (c.momento === 'sin_momento')
    return `Indicar el momento de presentación. No puede exigirse para la oferta; si está sustentada en la estrategia de contratación, consignarla entre los documentos para perfeccionar el contrato. ${REDACCION}`;
  return `Retirar la carta de la oferta. Si se necesita para asegurar la garantía, el soporte o el suministro, sustentarla en la estrategia de contratación y trasladarla a los documentos para perfeccionar el contrato. ${REDACCION}`;
}
