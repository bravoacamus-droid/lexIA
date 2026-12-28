/**
 * La carta de autorización del fabricante, o la acreditación como
 * distribuidor, reseller o partner suyo.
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
 *   · para la ejecución del contrato (un entregable, una obligación del
 *     contratista): consulta, como para perfeccionarlo.
 *
 * César, segundo Word del módulo del requerimiento (14/12/2026): en una
 * compra de licencias de software, A-LexIA marcó como crítico el
 * «certificado o documento de acreditación como distribuidor, reseller o
 * partner» que se pedía entre los entregables, y propuso suprimirlo. Puede
 * exigirse para perfeccionar el contrato o durante la ejecución si la
 * Entidad lo justificó de forma técnica y objetiva (soporte de fábrica,
 * actualizaciones, canal oficial); nunca para admitir, calificar o
 * evaluar. Y hay que aceptar otras pruebas: la subsidiaria local, los
 * certificados o diplomas de partner o el portal oficial del fabricante.
 * El requerimiento usa este mismo módulo
 * (`requerimiento/acreditacion-de-distribuidor.ts`).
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
 *   · Pronunciamiento N° 569-2026: la carta de partner estaba en la
 *     admisión; el OECE acogió el cuestionamiento, la pasó al
 *     perfeccionamiento y aceptó «alguna evidencia verificable».
 *   · Pronunciamiento N° 386-2026: se mantuvo solo para perfeccionar el
 *     contrato; no se acogió el pedido de llevarla a la admisión.
 *   · Pronunciamiento N° 486-2025: suprimida de la admisión y trasladada; y
 *     no puede exigirse que vaya dirigida a la entidad que convoca.
 *   · El artículo 29 de la Ley, que César citó para el perfeccionamiento,
 *     trata de los requisitos para ser proveedor (RNP): se cita el 88 del
 *     Reglamento, que es el de los documentos para perfeccionar.
 *
 * César (14/12/2026, respuesta 4): los precedentes que dicen lo mismo van
 * como un solo criterio; el que dice otra cosa se muestra aparte, «a fin de
 * que el especialista pueda tomar su decisión». Y confirmó que, para
 * perfeccionar el contrato, sale como consulta y, en la oferta, como
 * observación (respuesta 5).
 *
 * La estrategia de contratación no se sube con las bases (César,
 * 10/12/2026, respuesta 5): no se dice que falte el sustento, se consulta.
 */
import type { FuenteCitada } from './fuentes';
import type { PrecedenteFijo } from './precedentes-fijos';
import { bloqueEn } from './disponibilidad-del-bien';
import { plegarConLongitud } from './similares-obras';
import { unirBloques } from './analisis-en-bloques';

export type MomentoDeLaCarta = 'admision' | 'calificacion' | 'evaluacion' | 'perfeccionamiento' | 'ejecucion' | 'sin_momento';

export interface CartaDelFabricante {
  inicio: number;
  fin: number;
  /** El renglón de las bases, literal. */
  frase: string;
  momento: MomentoDeLaCarta;
  /** «carta» del fabricante, o «acreditación» como distribuidor o partner. */
  clase: 'carta' | 'acreditacion';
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

/**
 * Ser partner, reseller o distribuidor autorizado, aunque el renglón no
 * nombre al fabricante. Con un verbo que obliga o un documento delante: «la
 * garantía se atiende a través de distribuidores autorizados» no lo es.
 */
const ACREDITACION =
  /\b(?:cartas?|documentos?|constancias?|certificad[oa]s?|certificacion(?:es)?|acreditacion|diplomas?|acredit(?:ar|e|ara)|debera\s+(?:ser|contar)|debe\s+(?:ser|contar)|contar\s+con)\b[^.;|✓•\n]{0,60}?\b(?:partner|reseller|revendedor\s+(?:autorizado|oficial)|canal\s+(?:autorizado|oficial)|socio\s+(?:tecnologico|de\s+negocios?|comercial\s+(?:autorizado|oficial))|distribuidor\s+(?:autorizado|oficial|certificado|exclusivo))\b/g;
/** Un certificado que solo lo emite el distribuidor (de garantía, de calibración) acredita otra cosa. */
const LO_EMITE = /emitid|expedid|otorgad|suscrit|firmad|garantia|calibracion|capacitacion|mantenimiento/;

/** «No se exigirá carta del fabricante», o una regla sobre cómo no se acredita. */
const NO_SE_EXIGE = /\bno\s+(?:se\s+(?:exig|requier|requer|solicit|acept)|es\s+necesari|sera\s+necesari|corresponde|constituye)[^.;]{0,80}$/;

const ANTES_DEL_CONTRATO = /(?:perfeccion\w*|suscripcion|suscribir|firmar?)\s+(?:(?:de|del|el)\s+)*contrato/;
const EN_LA_EJECUCION = /\b(?:en|con|al\s+momento\s+de|durante)\s+(?:la|cada|el)\s+(?:entrega|internamiento|recepcion|ejecucion)\b|\bentregables?\b/;
/** Un rótulo numerado cualquiera: cierra el de los entregables, que suele ser corto. */
const OTRO_ROTULO = /(?:^|\s)\d{1,2}(?:\.\d{1,2}){1,4}\.?\s+[A-ZÁÉÍÓÚÑ]\p{L}{3,}/u;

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
export function momentoEn(texto: string, plano: string, pos: number, frase: string): MomentoDeLaCarta {
  const f = plegarConLongitud(frase);
  if (ANTES_DEL_CONTRATO.test(f)) return 'perfeccionamiento';
  if (EN_LA_EJECUCION.test(f)) return 'ejecucion';
  if (/admision\s+de\s+(?:la\s+)?oferta/.test(f)) return 'admision';

  const desde = Math.max(0, pos - 9_000);
  const atras = plano.slice(desde, pos);
  let donde: MomentoDeLaCarta | null = null;
  let dondePos = -1;
  const marcas: Array<[RegExp, MomentoDeLaCarta]> = [
    [/(?:requisitos|documentos|documentacion)\b[^.;\n]{0,60}?(?:perfeccion\w*|suscripcion|suscribir|firmar?)\s+(?:(?:de|del|el)\s+)*contrato/g, 'perfeccionamiento'],
    [/factores\s+de\s+evaluacion/g, 'evaluacion'],
    [/(?:entregables?|productos?\s+(?:a\s+entregar|esperados?)|obligaciones\s+(?:del\s+(?:contratista|proveedor)|de\s+la\s+contratista)|garantia\s+comercial|soporte\s+tecnico)\b/g, 'ejecucion'],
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
  // «El contratista presentará…»: quien ya firmó el contrato.
  const sinRotulo = /\b(?:el|la)\s+contratista\b/.test(f) ? 'ejecucion' : 'sin_momento';
  if (!donde) return sinRotulo;
  // Otro apartado en mayúsculas entre el rótulo y la carta lo cierra
  // («8. DOCUMENTOS PARA LA SUSCRIPCIÓN… 9. CLÁUSULA DE ANTICORRUPCIÓN»).
  const entre = texto.slice(dondePos + 20, pos);
  if (/(?:^|\s)\d{1,2}\.\s+[A-ZÁÉÍÓÚÑ]{4,}\s+[A-ZÁÉÍÓÚÑ]{2,}|CAP[IÍ]TULO\s+[IVX]+/.test(entre)) return sinRotulo;
  return donde === 'ejecucion' && OTRO_ROTULO.test(entre) ? sinRotulo : donde;
}

/** Todas las veces que se pide. */
export function todasLasCartas(texto: string): CartaDelFabricante[] {
  const plano = plegarConLongitud(texto);
  const halladas: CartaDelFabricante[] = [];
  for (const re of [...CARTA, ACREDITACION]) {
    for (const m of plano.matchAll(re)) {
      const a = m.index ?? 0;
      const b = a + m[0].length;
      if (NO_SE_EXIGE.test(plano.slice(Math.max(0, a - 120), a))) continue;
      if (re === ACREDITACION && LO_EMITE.test(m[0])) continue;
      if (halladas.some((h) => a < h.fin && h.inicio < b)) continue;
      const [inicio, fin] = renglon(texto, a, b);
      const frase = texto.slice(inicio, fin).replace(/\s+/g, ' ').trim();
      const momento = momentoEn(texto, plano, a, frase);
      halladas.push({
        inicio,
        fin,
        frase,
        momento,
        clase: /\b(?:partner|reseller|revendedor|canal|socio)\b|acreditaci[oó]n\s+como/i.test(frase) ? 'acreditacion' : 'carta',
        conAlternativa: /\bo\s+(?:documento|declaraci[oó]n|contrato|certificado|ficha|cat[aá]logo|constancia|carta|diploma)|equivalente|similar/i.test(frase),
      });
    }
  }
  return halladas.sort((x, y) => x.inicio - y.inicio);
}

/** Una por momento: la misma carta suele repetirse en el requerimiento y en el Capítulo II. */
export function cartasDelFabricante(texto: string): CartaDelFabricante[] {
  const halladas = todasLasCartas(texto);
  return halladas.filter((h, i) => halladas.findIndex((x) => x.momento === h.momento) === i);
}

export const TEMA_CARTA = /fabricante|distribuidor|partner|reseller|canal\s+(?:autorizado|oficial)/i;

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
    // «Nº», con la «º» que trae la biblioteca: se busca por el número exacto.
    numero: 'Pronunciamiento Nº 569-2026/OECE-DSAT',
    criterio:
      'Las bases pedían la carta de partner para admitir la oferta. El OECE acogió el cuestionamiento: la trasladó al perfeccionamiento del contrato y aceptó otra evidencia verificable de la relación con el fabricante.',
  },
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 386-2026/OECE-DSAT',
    criterio:
      'Un participante pidió llevar la carta a la admisión de la oferta. El OECE no lo acogió: se mantuvo solo para perfeccionar el contrato, porque así la acredita únicamente el ganador y no se limita la concurrencia ni la competencia.',
  },
  {
    tipo: 'pronunciamiento',
    numero: 'Pronunciamiento N° 486-2025/OECE-DSAT',
    criterio:
      'El OECE suprimió la carta de los documentos para la admisión y la trasladó al perfeccionamiento del contrato. Además, suprimió que debiera estar dirigida a la entidad que convoca, por ser una exigencia excesivamente restrictiva.',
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

/** Las dos se tratan igual y las dos son femeninas: solo cambia el nombre. */
const NOMBRE = {
  carta: 'la carta de autorización del fabricante',
  acreditacion: 'la acreditación como distribuidor o partner del fabricante',
};
const CORTO = { carta: 'la carta', acreditacion: 'la acreditación' };
const mayus = (t: string) => t[0].toUpperCase() + t.slice(1);
export const nombreDeLaCarta = (c: Pick<CartaDelFabricante, 'clase'>) => NOMBRE[c.clase];

const NOMBRE_DEL_MOMENTO: Record<MomentoDeLaCarta, string> = {
  admision: 'entre los documentos para la admisión de la oferta',
  calificacion: 'como requisito de calificación',
  evaluacion: 'para obtener puntaje en la evaluación',
  perfeccionamiento: 'entre los documentos que el ganador presenta para perfeccionar el contrato',
  ejecucion: 'durante la ejecución del contrato',
  sin_momento: 'sin decir en qué momento se presenta',
};

export function tituloDeLaCarta(c: Pick<CartaDelFabricante, 'momento' | 'clase'>): string {
  const que = mayus(NOMBRE[c.clase].replace(/^la /, ''));
  if (c.momento === 'perfeccionamiento') return `${que} para perfeccionar el contrato: confirmar su sustento y admitir alternativas`;
  if (c.momento === 'ejecucion') return `${que} durante la ejecución: confirmar su sustento y admitir alternativas`;
  if (c.momento === 'sin_momento') return `${que} sin indicar cuándo se presenta`;
  return `${que} exigida antes de la buena pro`;
}

/** La frase de las bases estándar que abre la puerta a otros documentos, si el formato la trae. */
export const OTROS_DOCUMENTOS = 'OTROS DOCUMENTOS, EN CASO SE HAYA SUSTENTADO EN LA ESTRATEGIA DE CONTRATACIÓN';

export function normaDeLaCarta(conOtrosDocumentos: boolean): string {
  return [
    'Literales h) y j) del numeral 5.1 del artículo 5 de la Ley N° 32069 (principios de libertad de concurrencia y de competencia)',
    'numeral 55.3 del artículo 55 del Reglamento aprobado por Decreto Supremo N° 009-2025-EF (uso obligatorio de las bases estándar)',
    'numeral 88.1 del artículo 88 del mismo Reglamento (requisitos para perfeccionar el contrato)',
    ...(conOtrosDocumentos ? ['bases estándar aprobadas por el OECE — requisitos para perfeccionar el contrato (otros documentos sustentados en la estrategia de contratación)'] : []),
  ].join('; ');
}

/** Lo resuelto, un renglón por criterio y no por documento. Solo con los que hay en la biblioteca. */
export function criteriosDeLaCarta(precedentes: FuenteCitada[]): string[] {
  const tiene = (n: string) => precedentes.some((p) => p.numero.includes(n));
  const p236 = tiene('236-2025') ? 'N° 236-2025/OECE-DSAT' : '';
  const p344 = tiene('344-2024') ? 'N° 344-2024/OSCE-DGR (régimen anterior, Vaso de Leche)' : '';
  const p490 = tiene('490-2026') ? 'N° 490-2026/OECE-DSAT' : '';
  const p569 = tiene('569-2026') ? 'N° 569-2026/OECE-DSAT' : '';
  const p386 = tiene('386-2026') ? 'N° 386-2026/OECE-DSAT' : '';
  const p486 = tiene('486-2025') ? 'N° 486-2025/OECE-DSAT' : '';
  const citar = (ns: string[]) => {
    const hay = ns.filter(Boolean);
    return `${hay.length > 1 ? 'Pronunciamientos' : 'Pronunciamiento'} ${hay.length > 1 ? `${hay.slice(0, -1).join(', ')} y ${hay[hay.length - 1]}` : hay[0]}`;
  };
  const deAdmision = [p569, p386, p486, p236, p344];
  const deContrato = [p569, p386, p490, p486, p344];
  return [
    deAdmision.some(Boolean) ? `• No se exige para admitir la oferta, porque no acredita ninguna característica técnica de lo que se contrata: ${citar(deAdmision)}.` : '',
    deContrato.some(Boolean) ? `• Puede presentarse para perfeccionar el contrato, porque solo la acredita el ganador: ${citar(deContrato)}.${p236 ? ` El ${p236}, en cambio, la suprimió sin trasladarla a otra etapa. El especialista decide cuál corresponde a esta contratación.` : ''}` : '',
    p569 || p486
      ? `• No puede exigirse con un formato cerrado:${p569 ? ` el Pronunciamiento ${p569} aceptó otra evidencia verificable de la relación con el fabricante` : ''}${p569 && p486 ? ', y' : ''}${p486 ? ` el ${p569 ? '' : 'Pronunciamiento '}${p486} suprimió que estuviera dirigida a la entidad que convoca` : ''}.`
      : '',
    tiene('10099-2026')
      ? '• Quién la emite, que es otro asunto: en la Resolución N° 10099-2026-TCP-S2, una carta emitida por un concesionario, y no por la marca, llevó a un procedimiento sancionador que se archivó porque las bases no la exigían. Por eso conviene que las bases digan quién la emite.'
      : '',
  ].filter(Boolean);
}

export function analisisDeLaCarta(c: CartaDelFabricante, precedentes: FuenteCitada[], conOtrosDocumentos: boolean): string {
  const resuelto = criteriosDeLaCarta(precedentes);
  const [que, corto] = [NOMBRE[c.clase], CORTO[c.clase]];
  const delContrato = c.momento === 'ejecucion' ? 'durante la ejecución del contrato' : 'para perfeccionar el contrato';
  return unirBloques([
    {
      subtitulo: 'Respuesta en breve',
      texto: esParaLaOferta(c.momento)
        ? `Las bases piden ${que} ${NOMBRE_DEL_MOMENTO[c.momento]}. Ahí no corresponde: ${corto} no demuestra cómo es lo que se contrata, sino que el vendedor tiene una relación comercial con quien lo fabrica. La Entidad puede pedirla al ganador, para perfeccionar el contrato o durante la ejecución, si sustentó por qué la necesita.`
        : c.momento === 'perfeccionamiento' || c.momento === 'ejecucion'
          ? `La Entidad sí puede pedir ${corto} al postor ganador ${delContrato}, siempre que la haya sustentado de forma técnica y objetiva en la estrategia de contratación. Lo que no puede hacer es exigirla para admitir, calificar o evaluar la oferta. Como el requisito no dice para qué se pide${c.conAlternativa ? '' : ' ni si se acepta otro documento que pruebe lo mismo'}, conviene aclararlo antes de presentar la oferta.`
          : `Las bases piden ${que}, pero no dicen cuándo se presenta. Importa saberlo: no puede exigirse para admitir, calificar o evaluar la oferta y sí, con sustento, para perfeccionar el contrato o durante la ejecución.`,
    },
    {
      subtitulo: '¿Qué se contrata?',
      texto: `${c.clase === 'carta' ? 'Un bien que el postor puede fabricar o comprar a un tercero para venderlo a la Entidad' : 'Un producto, una licencia o un servicio de una marca, que el postor puede producir o revender a la Entidad'}. ${mayus(corto)} solo tiene sentido en el segundo caso: quien fabrica el producto no necesita autorizarse a sí mismo.`,
    },
    {
      subtitulo: '¿Para qué se exige?',
      texto: 'Para que la Entidad sepa que el producto es legítimo, que tiene un origen conocido y que el vendedor mantiene una relación formal con el fabricante o con el representante de la marca.',
    },
    {
      subtitulo: '¿Qué prestación garantiza?',
      texto: `El suministro del producto ofrecido durante todo el contrato y, si lo requiere, la garantía del fabricante, los repuestos, el soporte de fábrica y las actualizaciones por sus canales oficiales. Si el contrato no incluye nada de eso, ${corto} aporta poco y la Entidad debe explicar por qué la pide.`,
    },
    {
      subtitulo: '¿Hay un medio menos restrictivo?',
      texto: 'Sí. Las características del bien se prueban con fichas técnicas, catálogos, certificados de calidad de organismos acreditados ante el INACAL, declaraciones juradas, muestras o el control de calidad en cada entrega. Y el vínculo con el fabricante puede probarse con una carta suya, de su subsidiaria local o de su representante oficial, con un contrato de distribución, con un certificado o diploma de partner o distribuidor, o con la consulta en el portal web oficial del fabricante.',
    },
    {
      subtitulo: '¿Cómo afecta a la competencia?',
      texto: 'Es frecuente que un fabricante dé su respaldo a un solo distribuidor. Si no hay otra forma de cumplir, los demás proveedores quedan fuera aunque vendan el mismo producto. Por eso importa lo que la Entidad encontró al consultar el mercado: cuántos proveedores podían conseguirla.',
    },
    {
      subtitulo: 'Qué dice la norma',
      texto: [
        '• Artículo 5 de la Ley N° 32069, literal h) (libertad de concurrencia): las entidades promueven el acceso de los proveedores «evitando exigencias y formalidades innecesarias».',
        '• El mismo artículo, literal j) (competencia): prohíbe las prácticas que «restrinjan o afecten la competencia».',
        '• Numeral 88.1 del artículo 88 del Reglamento: enumera lo que el ganador presenta para perfeccionar el contrato, «además de lo previsto en las bases». Las bases, entonces, pueden añadir documentos.',
        conOtrosDocumentos
          ? '• Bases estándar, de uso obligatorio según el numeral 55.3 del artículo 55 del Reglamento: permiten añadir otros documentos para perfeccionar el contrato «en caso se haya sustentado en la estrategia de contratación». Esa es la condición.'
          : '• Numeral 55.3 del artículo 55 del Reglamento: las bases estándar son de uso obligatorio. Un documento que no prevén necesita una razón propia de la contratación.',
      ].join('\n'),
    },
    ...(resuelto.length ? [{ subtitulo: 'Qué han resuelto el OECE y el Tribunal', texto: resuelto.join('\n') }] : []),
  ]);
}

export const ALTERNATIVAS =
  'una carta de la subsidiaria local o del representante oficial, un contrato o constancia de distribución, un certificado o diploma de partner o distribuidor, la consulta en el portal web oficial del fabricante, o la declaración de que el propio postor es el fabricante';

export function solicitudDeLaCarta(c: CartaDelFabricante): string {
  const que = NOMBRE[c.clase];
  if (c.momento === 'perfeccionamiento' || c.momento === 'ejecucion') {
    return [
      'Se consulta al comité lo siguiente:',
      `1. Confirmar que la exigencia de ${que} está sustentada en la estrategia de contratación e indicar qué obligación del contrato se busca asegurar con ella.`,
      `2. ${c.conAlternativa ? 'Confirmar qué documentos se aceptan en su lugar: por ejemplo,' : 'Precisar que puede presentarse otro documento que pruebe lo mismo, como'} ${ALTERNATIVAS}.`,
      '3. Precisar quién debe emitirla, qué debe decir y qué vigencia debe tener, sin exigir que esté dirigida a la Entidad.',
      'De no contar con ese sustento, se solicita suprimirla, para no limitar la participación de proveedores (literal h) del numeral 5.1 del artículo 5 de la Ley N° 32069).',
    ].join('\n');
  }
  if (c.momento === 'sin_momento') {
    return [
      'Se solicita al comité:',
      `1. Precisar que ${que} no se exige para la admisión, la calificación ni la evaluación de la oferta.`,
      '2. Si la Entidad la sustentó en la estrategia de contratación, consignarla solo para perfeccionar el contrato o para la ejecución, a cargo del postor ganador de la buena pro.',
      `3. Admitir otro documento que pruebe lo mismo, como ${ALTERNATIVAS}.`,
    ].join('\n');
  }
  const deDonde = c.momento === 'admision' ? 'de los documentos para la admisión de la oferta' : c.momento === 'calificacion' ? 'de los requisitos de calificación' : 'de los factores de evaluación';
  return [
    'Se solicita al comité:',
    `1. Suprimir ${que} ${deDonde}, porque no acredita una característica técnica de lo que se contrata y limita la participación de proveedores.`,
    '2. Si la Entidad necesita asegurar la garantía, el soporte o el suministro y lo sustentó en la estrategia de contratación, trasladarla a los documentos para perfeccionar el contrato.',
    `3. En ese caso, admitir otro documento que pruebe lo mismo, como ${ALTERNATIVAS}.`,
  ].join('\n');
}

export const REDACCION =
  'Redacción sugerida: «Carta del fabricante, de su subsidiaria local o de su representante oficial; o contrato o constancia de distribución, certificado o diploma de partner o distribuidor vigente, o constancia de la consulta en el portal web oficial del fabricante; si el postor es el fabricante, declaración jurada que lo indique».';

export function correccionDeLaCarta(c: CartaDelFabricante): string {
  const corto = CORTO[c.clase];
  if (c.momento === 'perfeccionamiento' || c.momento === 'ejecucion')
    return `Comprobar que la estrategia de contratación explica por qué se necesita ${corto}: qué prestación asegura, qué reveló el mercado y por qué no basta otro documento. Si está sustentada, mantenerla ${c.momento === 'ejecucion' ? 'para la ejecución' : 'para perfeccionar el contrato'}, indicar quién la emite y admitir alternativas. ${REDACCION} Si no lo está, suprimirla.`;
  if (c.momento === 'sin_momento')
    return `Indicar el momento de presentación. No puede exigirse para la oferta; si está sustentada en la estrategia de contratación, consignarla para perfeccionar el contrato o para la ejecución. ${REDACCION}`;
  return `Retirar ${corto} de la oferta. Si se necesita para asegurar la garantía, el soporte o el suministro, sustentarla en la estrategia de contratación y trasladarla a los documentos para perfeccionar el contrato. ${REDACCION}`;
}
