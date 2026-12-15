/**
 * La frase textual que respalda cada precedente.
 *
 * POR QUÉ (prueba con el CPA 008-2026, 01/12/2026)
 *
 * El modelo observó «plazo máximo de un año» por vicios ocultos y lo
 * sustentó con el Pronunciamiento N° 452-2025/OECE-DSAT, que «establece
 * que no debe consignarse plazo máximo». El documento existe y trata el
 * tema, pero dice lo contrario: adopta esa misma fórmula, que es la de las
 * bases estándar. Comprobar que el número sea real no alcanza.
 *
 * Ahora el modelo copia la frase en que se apoya y aquí se comprueba que
 * esté en el fragmento. Sin ella, el precedente no se cita. La frase se
 * muestra, para que el especialista juzgue si sustenta la observación: eso
 * no lo garantiza el código.
 */

const aplanar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** La frase, limpia, si está tal cual en el fragmento; si no, vacío. */
export function citaEnElFragmento(cita: unknown, fragmento: string): string {
  if (typeof cita !== 'string') return '';
  const limpia = cita
    .replace(/\s+/g, ' ')
    .replace(/^[\s«"“”'(.…]+|[\s»"“”'…]+$/g, '')
    .trim();
  const plana = aplanar(limpia);
  // Menos de cinco palabras no prueba nada («vicios ocultos»); con puntos
  // suspensivos en medio se pueden pegar dos frases que dicen otra cosa.
  if (plana.split(' ').length < 5 || /…|\.\.\.|\(\.+\)/.test(limpia)) return '';
  const doc = aplanar(fragmento);
  const en = doc.indexOf(plana);
  if (en < 0) return '';
  // «de acuerdo a lo previ»: el modelo cortó la frase a media palabra
  // (doc 24 de César, 14/12/2026). La última, incompleta, no se muestra.
  const cortada = /[a-z0-9]/.test(doc[en + plana.length] ?? '');
  const entera = cortada ? `${limpia.replace(/\s+\S+$/, '')}…` : limpia;
  return entera.length > 320 ? `${entera.slice(0, 320).replace(/\s+\S*$/, '')}…` : entera;
}

/** «criterio. Texto citado: «…».» */
export const conCitaTextual = (criterio: string, cita: string): string =>
  `${/[.!?]$/.test(criterio) ? criterio : `${criterio}.`} Texto citado: «${cita}».`;

/** Quita los códigos internos que a veces se le escapan al modelo («establecida en C1»). */
export const sinCodigos = (t: string): string =>
  t
    // Los de los contenidos exigibles: «el contenido exigible 1.2.3/a».
    .replace(/\s*\(?\b\d\.\d{1,2}(?:\.\d{1,2})?\/[a-z]\b\)?/g, '')
    .replace(/\s*[([](?:[CF]\d{1,2}(?:\s*(?:,|y)\s*)?)+[)\]]/g, '')
    .replace(/\s+(?:en|seg[úu]n|conforme a)\s+(?:la\s+cl[áa]usula\s+)?[CF]\d{1,2}\b(?!\s*\d)/g, '')
    .replace(/\s+([.,;])/g, '$1')
    .trim();
