/**
 * Lo que un documento de la oferta dice de sí mismo y la lectura general
 * pasó por alto. Por código, en la admisión y en la evaluación.
 *
 * POR QUÉ
 *
 * En una oferta para el Programa del Vaso de Leche (14/12/2026) el modelo
 * dio por buenos, con confianza alta:
 *   · el certificado técnico productivo de planta y el de aceptabilidad,
 *     que en su última hoja advierten que se emitieron sin el símbolo y
 *     fuera de la acreditación de INACAL que las Bases exigen;
 *   · un Pacto de Integridad fechado un año antes que los demás anexos.
 * Las matrices del documento 22 de César dicen qué corresponde en cada uno.
 */
import type { Etapa, FichaRequisito } from './etapas';

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');

/** Lo mismo sin cambiar el largo, para copiar la frase tal como está escrita. */
const enUnaLinea = (t: string) => t.replace(/\s+/g, ' ');
const sinTildes = (t: string) => Array.from(t, (c) => (c.length > 1 ? c : c.normalize('NFD')[0].toLowerCase())).join('');

interface Hoja {
  n: number;
  texto: string;
}

function hojasDe(texto: string): Hoja[] {
  return texto
    .split(/(?==== P[áa]gina \d+ ===)/)
    .map((t) => ({ n: Number(/^=== P[áa]gina (\d+)/.exec(t)?.[1]), texto: t }))
    .filter((h) => Number.isFinite(h.n));
}

/** «…al ser emitido sin el símbolo de acreditación, no se encuentra dentro del marco de la acreditación otorgada por INACAL-DA». */
const FUERA = /[^.]*\b(?:sin (?:el )?simbolo de acreditacion[^.]{0,60}no (?:se encuentra|esta)|no (?:se encuentra|esta)(?: \w+)? dentro del (?:marco|alcance) de (?:la |su )?acreditacion|fuera del? (?:marco |alcance )?(?:de )?(?:la |su )acreditacion)[^.]*/;

/** Los números de un certificado que la ficha cita: «261118.04», «CAP-261123.01». */
const numerosDe = (t: string) => (t.match(/\d[\d.\-/]{4,}\d/g) ?? []).filter((x) => x.replace(/\D/g, '').length >= 6);

/**
 * El certificado que las Bases piden de un organismo acreditado y que
 * advierte haberse emitido fuera de esa acreditación. «PENDIENTE DE
 * VERIFICACIÓN si falta comprobar el original o el alcance. NO ADMITIDO si
 * se confirma»; en el de aceptabilidad, «si ello se confirma, 0 puntos»
 * (César, documento 22). Confirmarlo exige consultar el alcance en INACAL:
 * va al comité, sin puntaje mientras tanto.
 */
export function fueraDeLaAcreditacion(f: FichaRequisito, textoOferta: string, etapa: Etapa): FichaRequisito {
  if (f.resultado !== 'cumple' || (etapa === 'evaluacion' && !f.puntaje)) return f;
  const exige = plano(`${f.requisito} ${f.reglaBases}`);
  if (!/acreditad[oa]s? (?:ante|por)/.test(exige) || /\bno oficial\b/.test(exige)) return f;
  // La hoja es de ese certificado si lleva su número: las ofertas citan por
  // folio o por página, y no coinciden.
  const numeros = numerosDe(f.documentoPresentado ?? '');
  if (numeros.length === 0) return f;
  const hoja = hojasDe(textoOferta).find((h) => numeros.some((x) => h.texto.includes(x)) && FUERA.test(plano(h.texto)));
  if (!hoja) return f;
  const linea = enUnaLinea(hoja.texto);
  const m = FUERA.exec(sinTildes(linea));
  if (!m) return f;
  const frase = linea.slice(m.index, m.index + m[0].length).trim().replace(/^[-·•*|:\s]+/, '');
  const efecto =
    etapa === 'evaluacion'
      ? `Si se confirma que la prueba se hizo fuera de la acreditación, corresponden 0 puntos; si el alcance oficial sí la cubría en la fecha del certificado, corresponden los ${f.puntaje} puntos del tramo. Mientras no se verifique, el factor va sin puntaje y el total es provisional.`
      : 'Si se confirma que la inspección no estuvo amparada por la acreditación y la oferta no trae otro certificado idóneo, la oferta no se admite; una inspección nueva no lo subsana. Si el alcance oficial sí la cubría, el requisito se cumple.';
  return {
    ...f,
    resultado: 'revision_humana',
    ...(etapa === 'evaluacion' ? { puntaje: 0 } : {}),
    subsanable: false,
    verificada: true,
    confianza: 'alta',
    hallazgo:
      `Las Bases piden que este certificado lo emita un organismo acreditado, y el propio certificado advierte (página ${hoja.n}): «${frase}». ` +
      `Hay que consultar en INACAL el alcance de la acreditación del emisor en la fecha del certificado. ${efecto} ` +
      `Lo demás que se leyó: ${f.hallazgo}`,
    evidencia: [{ documento: 'Advertencia del certificado', ubicacion: `Página ${hoja.n}`, cita: frase }, ...(f.evidencia ?? [])],
  };
}

const MES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|septiembre|octubre|noviembre|diciembre';
/** «23 de noviembre del 2026», «a los 20 días del mes noviembre de 2025». */
const FECHA = new RegExp(`\\b\\d{1,2} (?:dias )?(?:del? )?(?:mes )?(?:de )?(?:${MES}) del? (20\\d\\d)\\b`, 'g');
const anios = (t: string) => [...plano(t).matchAll(FECHA)].map((m) => Number(m[1]));

/**
 * El Pacto de Integridad con un año que no es el de la oferta: «fecha
 * incompleta o errada → SUBSANABLE si el Pacto ya consta en la oferta y es
 * atribuible al declarante» (César, documento 22). El año de la oferta es el
 * de los demás anexos, si coinciden todos.
 */
export function fechaDelPacto(f: FichaRequisito, textoOferta: string): FichaRequisito {
  if (f.resultado !== 'cumple' || !/pacto\s+de\s+integridad/i.test(f.requisito)) return f;
  const hojas = hojasDe(textoOferta);
  // El índice de la oferta también nombra el anexo: se pide el texto del pacto.
  const i = hojas.findIndex((h) => {
    const inicio = plano(h.texto).slice(0, 700);
    return /pacto de integridad/.test(inicio) && /anexo n/.test(inicio) && /suscribo el presente pacto/.test(plano(h.texto));
  });
  if (i < 0) return f;
  // El formato ocupa dos hojas y la fecha va al final.
  const esOtroAnexo = (h: Hoja) => /\banexo n[°º.o]* ?\d/.test(plano(h.texto).slice(0, 500));
  const delPacto = [hojas[i], ...(hojas[i + 1] && !esOtroAnexo(hojas[i + 1]) ? [hojas[i + 1]] : [])];
  const conFecha = delPacto.map((h) => ({ n: h.n, anio: anios(h.texto).pop() })).filter((x) => x.anio).pop();
  if (!conFecha) return f;
  const otros = hojas
    .filter((h) => !delPacto.includes(h) && esOtroAnexo(h) && /declaro bajo juramento|declaracion jurada|presente\.?-|senores/.test(plano(h.texto)))
    .flatMap((h) => anios(h.texto).slice(-1));
  if (otros.length < 2 || new Set(otros).size > 1 || otros[0] === conFecha.anio) return f;
  return {
    ...f,
    resultado: 'subsanable',
    naturalezaDefecto: 'formal',
    subsanable: true,
    verificada: true,
    hallazgo:
      `El Pacto de Integridad está fechado en ${conFecha.anio} (página ${conFecha.n}) y los demás anexos de la oferta, en ${otros[0]}: la fecha está errada. ` +
      `El Pacto consta en la oferta y es atribuible a quien lo suscribe, así que se subsana: se pide el mismo anexo con la fecha corregida (artículo 78 del Reglamento). ` +
      `Lo demás que se leyó: ${f.hallazgo}`,
  };
}
