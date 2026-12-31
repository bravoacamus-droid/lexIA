/**
 * Con qué regla se subsana cada cosa observada y qué debe cumplir lo que
 * presente el postor.
 *
 * El Reglamento distingue dos caminos (artículo 78, en la redacción del
 * Decreto Supremo N° 001-2026-EF): corregir o completar un documento que YA
 * está en la oferta (78.1), y presentar uno que se omitió, que solo se admite
 * si lo emitió una entidad pública o un privado en ejercicio de función
 * pública, y antes de la presentación de ofertas (78.2). La carta citaba
 * siempre el 78.1, también para pedir una vigencia de poder que no estaba.
 *
 * El Comunicado N° 021-2025-OECE (24/12/2025), que César mandó revisar el
 * 29/12/2026, enumera qué se subsana «a manera referencial». Es anterior a
 * ese decreto: se cita como orientación, después del Reglamento.
 *
 * El resultado de la ficha no cambia aquí: esto dice el sustento y, si lo
 * observado no encaja en ninguno de los dos caminos, lo avisa al comité.
 *
 * Es puro: lo usan la carta, el acta y la pantalla.
 * Prueba sin red: `scripts/pruebas/subsanacion.ts`.
 */
export interface SustentoDeLaSubsanacion {
  numeral: '78.1' | '78.2';
  /** La regla, en una frase. */
  regla: string;
  /** Lo que debe cumplir lo que presente. Va en la carta. */
  condicion?: string;
  /** El literal del Comunicado que lo menciona. */
  comunicado?: 'a' | 'b' | 'c' | 'd' | 'e';
  /** Lo que el comité debe comprobar antes de pedirlo. No va en la carta. */
  aviso?: string;
}

export const COMUNICADO_DE_SUBSANACION = 'Comunicado N° 021-2025-OECE';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Documentos que emite una entidad pública, o un privado en ejercicio de función pública. */
const DE_FUNCION_PUBLICA =
  /vigencia de poder|partida registral|asiento registral|\bsunarp\b|registros? publicos?|constancia de (?:inscripcion|capacidad|siembra|no estar|habilitacion|situacion)|\brnp\b|\bremype\b|\brnpcd\b|\bconadis\b|licencia de funcionamiento|autorizacion(?: sanitaria| municipal)?|registro sanitario|\bdigesa\b|\bdigemid\b|\bsenasa\b|\bsucamec\b|permiso|resolucion (?:directoral|de alcaldia|gerencial|administrativa)|titulo profesional|grado academico|\bsunedu\b|\brenace?yt\b|\bdni\b|documento nacional de identidad|escritura publica/;
/** No está en la oferta. */
const NO_ESTA =
  /\bno (?:se )?(?:presenta|presento|adjunta|adjunto|acompana|acompano|incluye|incluyo|obra|figura|hallo|encontro|ubico|aporta|aporto)\b|\bomiti[oa]\b|\bomite (?:presentar|adjuntar|el (?:anexo|documento|certificado))|\bomision (?:total )?(?:de|del) (?:la )?(?:presentacion|documento|anexo|certificado)|\bausencia (?:de|del) (?:anexo|documento|certificado|constancia)|\bfalta (?:el|la) (?:anexo|documento|certificado|constancia|declaracion|vigencia|titulo|copia)|\bsin (?:adjuntar|presentar)\b/;
/** Lo que falta es una parte, no el documento: su firma, un dato, su traducción. */
const FALTA_UNA_PARTE = /\b(?:firma|rubrica|sello|visto|folia|legaliza|traduc|dato|campo|casilla|fecha|nombre|numero|numeral|informacion|domicilio|correo|telefono|ruc)/;

interface Caso {
  si: RegExp;
  sustento: SustentoDeLaSubsanacion;
}

const CASOS: Caso[] = [
  {
    // Lo que pidió la Resolución N° 9547-2026-TCP-S2 (fundamento 14) al ordenar
    // la subsanación. El otro criterio va al comité, no a la carta.
    si: /ilegib|\b(?:no|poco) (?:es|son|resultan?) legible|copia (?:mas )?legible|\bno se (?:puede |pueden )?leen?r?\b/,
    sustento: {
      numeral: '78.1',
      regla: 'Se pide el mismo documento en una copia legible: el dato ya está en el original y no se agrega nada a la oferta.',
      condicion: 'Debe ser el mismo documento que obra en la oferta, con la firma, los nombres y los datos legibles, sin cambiar su contenido ni agregar información.',
      aviso: 'Hay dos posiciones del Tribunal: se subsana si lo ilegible es la firma o el nombre de quien suscribe (Resoluciones N° 9547-2026-TCP-S2 y N° 4104-2026-TCP-S1), o no se subsana (Resoluciones N° 5037-2025-TCP-S6, N° 7299-2025-TCP-S6 y N° 8070-2026-TCP-S3). El comité motiva cuál aplica. Los precios ilegibles de la oferta económica no se subsanan (Resolución N° 8418-2025-TCP-S2).',
    },
  },
  {
    si: /legaliza/,
    sustento: {
      numeral: '78.1',
      comunicado: 'c',
      regla: 'La legalización de una firma se subsana si el documento ya está en la oferta.',
      condicion: 'El contenido del documento con la firma legalizada debe coincidir con el del que obra en la oferta.',
    },
  },
  {
    si: /traduc/,
    sustento: {
      numeral: '78.1',
      comunicado: 'd',
      regla: 'La traducción se subsana si el documento en otro idioma ya está en la oferta.',
      condicion: 'La traducción corresponde al documento que obra en la oferta.',
    },
  },
  {
    si: /\b(?:firma|firmad|suscri|rubric|folia|visad)|nomenclatura|(?:numero|denominacion) del procedimiento/,
    sustento: {
      numeral: '78.1',
      comunicado: 'b',
      regla: 'La firma, la rúbrica, la foliación o la nomenclatura del procedimiento se subsanan sin alterar el contenido de la oferta.',
      condicion: 'El documento debe tener el mismo contenido que el que obra en la oferta.',
    },
  },
  {
    si: /(?:fecha|denominacion)[^.]{0,60}(?:constancia|certificado)|(?:constancia|certificado)[^.]{0,60}(?:fecha de emision|denominacion)/,
    sustento: {
      numeral: '78.1',
      comunicado: 'e',
      regla: 'La fecha de emisión o la denominación de una constancia o un certificado de una entidad pública se corrigen.',
    },
  },
  {
    si: /declaracion jurada|\banexo\b|formato|formulario|\bpacto\b|\bpromesa\b/,
    sustento: {
      numeral: '78.1',
      comunicado: 'a',
      regla: 'La información que falta en un formato o una declaración jurada se completa, salvo el plazo ofertado y el precio.',
      condicion: 'Solo se completa o se corrige lo observado: el plazo ofertado y el precio no se modifican.',
    },
  },
];

const PLAZO_O_PRECIO = /plazo (?:parcial |total )?(?:ofertado|ofrecido|de (?:entrega|ejecucion|prestacion))|oferta economica|precio (?:ofertado|total|unitario)|monto (?:ofertado|total de la oferta)/;

export function sustentoDeLaSubsanacion(o: { requisito: string; hallazgo?: string; quePresentar?: string }): SustentoDeLaSubsanacion {
  const requisito = plano(o.requisito);
  const hallazgo = plano(o.hallazgo ?? '');
  const pide = plano(o.quePresentar ?? '');
  const hechos = `${hallazgo} ${pide}`;
  const todo = `${requisito} ${hechos}`;

  // Se mira la frase que dice que no está: «no presenta la firma» no es
  // «no presenta el documento».
  const noEsta = hallazgo.split(/(?<=[.;])\s+/).find((f) => NO_ESTA.test(f) && !FALTA_UNA_PARTE.test(f.slice(f.search(NO_ESTA)).split(/,| pero | aunque /)[0]));
  if (noEsta !== undefined) {
    if (DE_FUNCION_PUBLICA.test(noEsta) || DE_FUNCION_PUBLICA.test(requisito) || DE_FUNCION_PUBLICA.test(pide)) {
      return {
        numeral: '78.2',
        regla: 'Un documento omitido se admite si lo emitió una entidad pública, o un privado en ejercicio de función pública, antes de la presentación de ofertas.',
        condicion: 'Debe haber sido emitido antes de la fecha de presentación de ofertas.',
      };
    }
    return {
      numeral: '78.1',
      regla: 'Se subsanan los documentos presentados en la oferta, sin alterar su contenido esencial.',
      aviso: 'La observación dice que el documento no está en la oferta. El numeral 78.1 alcanza a los presentados, y el 78.2 solo a los emitidos en ejercicio de función pública: el comité comprueba si corresponde pedirlo.',
    };
  }

  // Primero lo que dice el hallazgo; el nombre del requisito, solo si no basta.
  const caso = CASOS.find((c) => c.si.test(hechos)) ?? CASOS.find((c) => c.si.test(requisito));
  const s: SustentoDeLaSubsanacion = caso
    ? { ...caso.sustento }
    : { numeral: '78.1', regla: 'Se subsana la omisión o el error material o formal de un documento presentado, sin alterar su contenido esencial.' };
  if (PLAZO_O_PRECIO.test(todo) && s.comunicado === 'a') {
    delete s.comunicado;
    s.aviso = 'Lo observado toca el plazo ofertado o el precio, que no se completan ni se corrigen por esta vía: el comité comprueba si corresponde pedirlo.';
  }
  return s;
}

/** «Reglamento, artículo 78, numeral 78.1; Comunicado N° 021-2025-OECE, numeral 1, literal b)». */
export function citaDeLaSubsanacion(s: SustentoDeLaSubsanacion): string {
  const reglamento = `Reglamento, artículo 78, numeral ${s.numeral}`;
  if (s.numeral === '78.2') return `${reglamento}; ${COMUNICADO_DE_SUBSANACION}, numeral 2`;
  return s.comunicado ? `${reglamento}; ${COMUNICADO_DE_SUBSANACION}, numeral 1, literal ${s.comunicado})` : reglamento;
}

/** «al numeral 78.1», «a los numerales 78.1 y 78.2», según lo que se pide. */
export function numeralesDeLaCarta(lista: SustentoDeLaSubsanacion[]): string {
  const n = [...new Set(lista.map((s) => s.numeral))].sort();
  return n.length > 1 ? `a los numerales ${n.join(' y ')}` : `al numeral ${n[0] ?? '78.1'}`;
}
