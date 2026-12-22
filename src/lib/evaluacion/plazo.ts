/**
 * El factor «plazo de entrega» (o de ejecución): el plazo ofertado debe
 * respetar el inicio del cómputo que fijan las Bases.
 *
 * POR QUÉ
 *
 * César, documento 15 (17/10/2026), LP Abreviada N° 005-2026-MDK/OC-2. Las
 * Bases: «plazo contractual total máximo de ochenta (80) días calendario,
 * computado a partir del día siguiente de la suscripción del contrato». El
 * Anexo N° 12 de POZO HCJ: «10 (DIEZ) DIAS CALENDARIOS (PARA LA PRIMERA
 * ENTREGA), contados desde el día siguiente del perfeccionamiento del
 * contrato o notificación de la orden de compra según corresponda». A-LexIA
 * le dio los 25 puntos sin advertir el evento alternativo.
 *
 * El Tribunal tiene dos posiciones (las cuatro resoluciones están en la
 * biblioteca):
 *   · No otorgar el puntaje (N° 7895-2026-TCP-S3 y N° 5768-2026-TCP-S2):
 *     el puntaje exige cumplir el hito de cómputo de las Bases; un evento
 *     alternativo o diferido no acredita la mejora.
 *   · No admitir la oferta (N° 6259-2025-TCP-S1 y N° 8674-2026-TCP-S4):
 *     si la condición altera el plazo obligatorio del requerimiento o
 *     genera incertidumbre, el defecto es esencial y no subsanable; quitar
 *     solo el puntaje mantendría en competencia una oferta ajena a las
 *     Bases.
 * En las dos, el factor no da puntaje: eso lo decide el código. Si además
 * corresponde no admitir depende de si la frase altera el plazo
 * obligatorio, y eso lo decide el comité: «la presencia de esa frase, por
 * sí sola, no permite elegir automáticamente una consecuencia».
 */
import type { FichaRequisito } from './etapas';

/** Eventos de inicio que el postor agrega y que las Bases no prevén. */
const ALTERNATIVO =
  /\b(?:o|y\/o|u)\s+(?:desde\s+|a\s+partir\s+de\s+)?(?:la\s+|el\s+)?(?:notificaci[óo]n|recepci[óo]n|emisi[óo]n|entrega)\s+de\s+(?:la\s+)?orden\s+de\s+(?:compra|servicio)(?:\s+seg[úu]n\s+corresponda)?|a\s+partir\s+de\s+la\s+(?:recepci[óo]n|entrega)\s+del?\s+(?:adelanto|terreno|orden)/i;

/** «entre 10 y 15 días», «de 10 a 15 días calendario», «10 (diez) a 15 (quince) días». */
const RANGO_DE_DIAS = /\bentre\s+\d+(?:\s*\([^)]{1,30}\))?\s+y\s+\d+(?:\s*\([^)]{1,30}\))?\s+d[íi]as|\b\d+(?:\s*\([^)]{1,30}\))?\s*(?:a|-|–|hasta)\s*\d+(?:\s*\([^)]{1,30}\))?\s+d[íi]as/i;
const DICE_DESDE_CUANDO = /contad[oa]s?|comput|a\s+partir|desde|siguiente|suscripci[óo]n|perfeccionamiento/i;
/** El hallazgo la rechazó por no decir desde cuándo corre el plazo. */
const PORQUE_NO_DICE_EL_HITO = /(?:no\s+(?:precis|indic|consign|señal|especific|dic)\w*|omit\w*|sin\s+(?:precis|indic|consign|señal)\w*)[^.]{0,90}(?:hito|inicio|desde\s+cu[áa]ndo|c[óo]mputo|a\s+partir)/i;

/** El compromiso del Anexo de plazo: «me comprometo a entregar … en el plazo de …». */
export function compromisoDePlazo(texto: string): { frase: string; pagina: number | null } | null {
  const principal = texto.split(/^=== TOMO \d+/m)[0];
  let pagina: number | null = null;
  const plano = principal.replace(/\r/g, '');
  const rx = /me\s+comprometo\s+a\s+(?:entregar|ejecutar|prestar|realizar)[\s\S]{0,700}?en\s+el\s+plazo\s+de[\s\S]{0,700}?(?:\.\s|\n\n|$)/gi;
  for (const m of plano.matchAll(rx)) {
    const antes = plano.slice(0, m.index);
    const n = [...antes.matchAll(/=== P[áa]gina (\d+) ===/g)].pop()?.[1];
    pagina = n ? Number(n) : null;
    // El del anexo de PLAZO, no el del Anexo N° 3 ni el de la garantía.
    const contexto = plano.slice(Math.max(0, m.index! - 1500), m.index!);
    if (/PLAZO\s+DE\s+(?:ENTREGA|EJECUCI|PRESTACI)/i.test(contexto)) {
      return { frase: m[0].replace(/\s+/g, ' ').trim(), pagina };
    }
  }
  return null;
}

/** Cómo computan las Bases el plazo: «computado a partir del día siguiente de la suscripción del contrato». */
export function hitoDeLasBases(textoBases: string): string | null {
  // El del apartado de plazo del requerimiento, no el de la garantía o el
  // de los pagos, que también se «computan a partir de».
  const hito = /(?:comput\w+|contad\w+)\s+(?:a\s+partir|desde)\s+(?:del?\s+)?(?:d[íi]a\s+siguiente\s+)?(?:de\s+)?(?:la|el)\s+[^.;\n]{3,120}/i;
  for (const m of textoBases.matchAll(/plazo\s+(?:contractual\s+|total\s+)*(?:de\s+)?(?:entrega|ejecuci[óo]n|prestaci[óo]n)|plazo\s+contractual/gi)) {
    const h = textoBases.slice(m.index!, m.index! + 1200).match(hito);
    if (h) return h[0].replace(/\s+/g, ' ').trim();
  }
  return null;
}

export function esFichaDePlazo(f: FichaRequisito): boolean {
  return /plazo\s+de\s+(?:entrega|ejecuci[óo]n|prestaci[óo]n)/i.test(f.requisito);
}

/**
 * Revisa la ficha del factor de plazo. Si el compromiso agrega un inicio
 * del cómputo que las Bases no prevén, el factor no da puntaje y la ficha
 * pasa al comité con las dos posiciones del Tribunal.
 */
export function revisarPlazo(ficha: FichaRequisito, textoOferta: string, textoBases: string): FichaRequisito {
  if (!esFichaDePlazo(ficha)) return ficha;
  const compromiso = compromisoDePlazo(textoOferta);
  if (!compromiso) return ficha;
  const hito = hitoDeLasBases(textoBases);
  const extra = compromiso.frase.match(ALTERNATIVO)?.[0];
  const cita = { documento: 'Declaración jurada de plazo', ubicacion: compromiso.pagina ? `Página ${compromiso.pagina}` : undefined, cita: compromiso.frase.slice(0, 400) };
  const enLaPagina = compromiso.pagina ? ` (página ${compromiso.pagina})` : '';

  // Un rango de días no dice cuál es el plazo (César, doc 30, respuesta 15,
  // 22/12/2026): «la oferta es inválida por indeterminación del objeto
  // contractual». Sin puntaje; la no admisión la declara el comité.
  const rango = compromiso.frase.match(RANGO_DE_DIAS)?.[0];
  if (rango) {
    return {
      ...ficha,
      resultado: 'revision_humana',
      puntaje: 0,
      naturalezaDefecto: 'sustancial',
      subsanable: false,
      confianza: 'alta',
      verificada: true,
      conflicto: 'La oferta fija un rango de días y no un plazo cierto: el comité debe declarar si no se admite.',
      hallazgo:
        `El Anexo de plazo${enLaPagina} dice: «${compromiso.frase.slice(0, 420)}». Ofrece un rango («${rango}») y no un plazo cierto: no se sabe cuándo vence ni desde cuándo se aplicarían penalidades. ` +
        `Es una indeterminación del objeto contractual, no es subsanable y el factor no otorga puntaje (0 puntos). Corresponde no admitir la oferta; la decisión la toma el comité.`,
      evidencia: [cita, ...(ficha.evidencia ?? [])],
    };
  }
  // No decir desde cuándo se cuenta no es motivo de descalificación si nada
  // contradice a las Bases (César, doc 30, respuesta 15; Resolución
  // N° 3718-2026-TCP-S5). Si la evaluación lo dio por incumplido solo por
  // eso, lo revisa quien evalúa: el puntaje depende de los días ofertados.
  if (!extra && !DICE_DESDE_CUANDO.test(compromiso.frase) && /\d+/.test(compromiso.frase) && ficha.resultado !== 'cumple' && PORQUE_NO_DICE_EL_HITO.test(ficha.hallazgo ?? '')) {
    return {
      ...ficha,
      resultado: 'revision_humana',
      naturalezaDefecto: undefined,
      verificada: true,
      hallazgo:
        `El Anexo de plazo${enLaPagina} dice: «${compromiso.frase.slice(0, 420)}». No precisa desde cuándo se cuenta el plazo, pero nada de lo que dice contradice ${hito ? `lo que fijan las Bases (${hito})` : 'a las Bases'}. ` +
        `Esa omisión no incumple lo exigido ni da lugar a la descalificación (Resolución N° 3718-2026-TCP-S5): el plazo se cuenta como lo fijan las Bases. Asigna el puntaje que corresponde a los días ofertados.`,
      jurisprudencia: [{ resolucion: 'Resolución N° 3718-2026-TCP-S5', criterio: 'Omitir el hito inicial del plazo no incumple lo exigido si nada en el anexo contradice la condición de las Bases.', aplicable: 'El anexo indica los días calendario y no agrega otro inicio.' }],
      evidencia: [cita, ...(ficha.evidencia ?? [])],
    };
  }
  // Si las Bases mismas prevén la orden como inicio, no hay alteración.
  if (!extra || (hito && /orden\s+de\s+(?:compra|servicio)/i.test(hito) && /orden/i.test(extra))) return ficha;

  const donde = compromiso.pagina ? ` (página ${compromiso.pagina})` : '';
  // Las dos posiciones del Tribunal parten de un hito fijado en las Bases.
  // Si las Bases no dicen desde cuándo corre el plazo («se entregan en el
  // plazo de 30 DIAS», LP Abreviada 003-2026-REDPUQUIO), el postor no altera
  // nada, pero «suscripción del contrato y/o notificación de la orden de
  // compra» no dice cuál de los dos manda. César (14/12/2026, respuesta 4):
  // «pierde el puntaje»; el comité no interpreta una oferta ambigua. Antes
  // lo conservaba y se preguntaba al comité.
  if (!hito) {
    return {
      ...ficha,
      resultado: 'no_cumple',
      puntaje: 0,
      subsanable: false,
      confianza: 'alta',
      verificada: true,
      hallazgo:
        `El Anexo de plazo${donde} dice: «${compromiso.frase.slice(0, 420)}». Con «${extra}» ofrece dos inicios del cómputo y no precisa cuál rige, así que no se sabe cuándo vence el plazo ofertado. ` +
        `La oferta debe ser clara y precisa, y el órgano evaluador no interpreta ni corrige una oferta ambigua: el factor no otorga puntaje (0 puntos) (Resolución N° 520-2026-TCP-S1, que retiró el puntaje a un plazo impreciso, y Resolución N° 7895-2026-TCP-S3). ` +
        `En las Bases leídas no consta desde cuándo se computa el plazo: en ese caso corre desde el día siguiente del perfeccionamiento del contrato.`,
      evidencia: [{ documento: 'Declaración jurada de plazo', ubicacion: compromiso.pagina ? `Página ${compromiso.pagina}` : undefined, cita: compromiso.frase.slice(0, 400) }, ...(ficha.evidencia ?? [])],
    };
  }
  const hallazgo =
    `El Anexo de plazo${donde} dice: «${compromiso.frase.slice(0, 420)}». ` +
    `Las Bases computan el plazo ${hito.replace(/^\w+\s+/, '')}. ` +
    `El postor agrega un inicio del cómputo que las Bases no prevén («${extra}»). ` +
    `Primera posición del Tribunal (Resoluciones N° 7895-2026-TCP-S3 y N° 5768-2026-TCP-S2): el puntaje del plazo exige cumplir el hito de cómputo fijado en las Bases; ` +
    `el postor no puede introducir eventos alternativos o diferidos, y al modificar esa regla no acredita la mejora: no corresponde otorgar el puntaje. ` +
    `Segunda posición (Resoluciones N° 6259-2025-TCP-S1 y N° 8674-2026-TCP-S4): si la condición altera el plazo obligatorio del requerimiento o genera incertidumbre sobre su cumplimiento, ` +
    `el defecto afecta un aspecto esencial de la oferta, no es subsanable y corresponde NO ADMITIRLA; limitarse a quitar el puntaje mantendría en competencia una oferta que obliga a la Entidad a condiciones ajenas a las Bases. ` +
    `En ambas posiciones el factor no otorga puntaje (0 puntos). El comité debe decidir si la frase altera el plazo obligatorio —y entonces no se admite la oferta— o solo afecta la mejora evaluada; la frase, por sí sola, no permite elegir la consecuencia.`;
  return {
    ...ficha,
    resultado: 'revision_humana',
    puntaje: 0,
    naturalezaDefecto: 'sustancial',
    confianza: 'alta',
    verificada: true,
    conflicto:
      'No otorgar puntaje (7895-2026-TCP-S3, 5768-2026-TCP-S2) o no admitir la oferta (6259-2025-TCP-S1, 8674-2026-TCP-S4), según si la condición altera el plazo obligatorio.',
    hallazgo,
    evidencia: [{ documento: 'Declaración jurada de plazo', ubicacion: compromiso.pagina ? `Página ${compromiso.pagina}` : undefined, cita: compromiso.frase.slice(0, 400) }, ...(ficha.evidencia ?? [])],
  };
}
