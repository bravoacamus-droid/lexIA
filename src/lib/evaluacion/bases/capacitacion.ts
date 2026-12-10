/**
 * Las horas de capacitación contra lo que permite la bases estándar.
 *
 * César, 10/12/2026 (respuesta 6b a las preguntas del doc 19): «Debes
 * evaluar lo máximo permitido las horas de capacitación que se debe
 * consignar en los requisitos de calificación y lo máximo permitido en los
 * factores de evaluación, esta disposición debe ser contrastado con las
 * bases estándar, ya que a estas bases no se debe vulnerar».
 *
 * Por código y no por el modelo: el tope está escrito en el corchete del
 * estándar («[CONSIGNAR LA CANTIDAD DE HORAS, HASTA UN MÁXIMO DE 120]») y
 * el número de las bases se lee; el modelo lo veía a veces y a veces no.
 * Lo que da la serie 7614342 (medido el 10/12/2026):
 *
 *   · Servicios en general (be-8, be-9), Capítulo III: capacitación del
 *     personal clave hasta 120 horas.
 *   · Consultoría en general (be-10, be-11), Capítulo IV: el tramo más
 *     alto del factor «Capacitación del personal clave» hasta 360 horas.
 *   · Expertos y gerentes (be-16), Capítulo IV: cada capacitación del
 *     postor de al menos 80 horas.
 *   · Ningún otro formato trae la capacitación del personal clave entre
 *     los requisitos de calificación: si las bases la piden ahí, es una
 *     exigencia que el estándar no prevé.
 *
 * Los topes se leen del estándar en cada evaluación: si la DGA cambia el
 * número, la regla lo sigue sin tocar este archivo.
 */
import type { CapituloDeLasBases } from './capitulos';

export interface IncumplimientoDeHoras {
  id: string;
  tipo: 'restriccion_injustificada' | 'exigencia_no_prevista' | 'modificacion_indebida';
  severidad: 'critico' | 'alto';
  titulo: string;
  /** En el texto completo de las bases. */
  posicion: number;
  enLasBases: string;
  enElEstandar: string;
  analisis: string;
  solicitud: string;
  paraLaEntidad: string;
}

/** Una exigencia de horas que el estándar limita, con el apartado donde está. */
export interface TopeDeHoras {
  /** «CAPACITACIÓN DEL PERSONAL CLAVE», sin el literal. */
  apartado: string;
  /** Las palabras que vienen después de «CAPACITACIÓN» en el título, para buscarlo en las bases. */
  claveDelApartado: string;
  maximo?: number;
  minimo?: number;
  /** El texto del estándar que lo fija. */
  texto: string;
}

const TITULO_DE_CAPACITACION = /^[ \t]*(?:[A-Z](?:\.\d+)*\.?[ \t]+)?(CAPACITACI[ÓO]N(?:ES)?\b[^\n]{0,80})$/gim;
const TOPE_EN_CORCHETE = /\[[^\]]*HORAS[^\]]*M[ÁA]XIMO\s+DE\s+(\d{1,4})\s*\]/gi;
const MINIMO_EN_ADVERTENCIA = /como\s+m[íi]nimo,?\s+con\s+[a-záéíóúñ ]+\(\s*(\d{1,4})\s*\)\s+horas/gi;

/** El título de capacitación más cercano antes de `hasta`. */
function apartadoAntes(texto: string, hasta: number): { titulo: string; clave: string } | null {
  let ultimo: RegExpExecArray | null = null;
  for (const m of texto.slice(0, hasta).matchAll(TITULO_DE_CAPACITACION)) ultimo = m as RegExpExecArray;
  if (!ultimo) return null;
  const titulo = ultimo[1].trim().toUpperCase();
  const clave = titulo.replace(/^CAPACITACI[ÓO]N(?:ES)?\s*/, '').trim();
  return { titulo, clave };
}

/** Los topes y mínimos de horas que fija el capítulo del estándar. */
export function topesDeHoras(estandar: string): TopeDeHoras[] {
  const topes: TopeDeHoras[] = [];
  for (const [re, campo] of [
    [TOPE_EN_CORCHETE, 'maximo'],
    [MINIMO_EN_ADVERTENCIA, 'minimo'],
  ] as const) {
    for (const m of estandar.matchAll(re)) {
      const a = apartadoAntes(estandar, m.index ?? 0);
      if (!a) continue;
      topes.push({ apartado: a.titulo, claveDelApartado: a.clave, [campo]: Number(m[1]), texto: m[0] });
    }
  }
  return topes;
}

/** Las palabras de la clave, tolerando acentos y saltos del PDF. */
function buscadorDelApartado(clave: string): RegExp {
  const palabras = clave
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p.replace(/[AEIOU]/g, (v) => `[${v}${'ÁÉÍÓÚ'['AEIOU'.indexOf(v)]}]`).replace(/[.*+?^${}()|\\]/g, '\\$&'));
  return new RegExp(`CAPACITACI[ÓO]N(?:ES)?${palabras.length ? `\\s+${palabras.join('\\s+')}` : '(?![ \\t]*(?:DEL|AL|DE)\\b)'}`, 'gi');
}

/**
 * Hasta dónde llega el apartado: el siguiente título con literal
 * («C.3. EQUIPAMIENTO…», «D. SOSTENIBILIDAD…») o el de otro factor, o
 * 3.000 caracteres.
 */
const FIN_DEL_APARTADO =
  /\n[ \t]*(?:[A-Z](?:\.\d+)*\.?[ \t]+[A-ZÁÉÍÓÚÑ]{3,}[^\n]{0,80}|(?:GESTI[ÓO]N|SOSTENIBILIDAD|INTEGRIDAD|MEJORAS|EQUIPAMIENTO|EXPERIENCIA|PLAZO|GARANT[ÍI]A|DISPONIBILIDAD|SISTEMA|PLANIFICACI[ÓO]N|SEGURIDAD|TECNOLOG[ÍI]A|METODOLOG[ÍI]A|CALIFICACIONES|CERTIFICACIONES|PROPUESTA|MONITOREO|PLAN\s+DE|RESOLUCI[ÓO]N|ENTREVISTA|OFERTA\s+ECON|PUNTAJE\s+TOTAL|EVALUACI[ÓO]N\s+ECON|FORMACI[ÓO]N)\b[^\n]{0,80})\n/;

function apartadosEnLasBases(bases: string, clave: string): Array<{ desde: number; texto: string }> {
  const fuera: Array<{ desde: number; texto: string }> = [];
  for (const m of bases.matchAll(buscadorDelApartado(clave))) {
    const desde = m.index ?? 0;
    // Solo como título: al inicio de la línea (con o sin literal).
    const linea = bases.slice(bases.lastIndexOf('\n', desde) + 1, desde);
    if (!/^[ \t]*(?:[A-Z](?:\.\d+)*\.?[ \t]*)?$/.test(linea)) continue;
    const resto = bases.slice(desde + m[0].length, desde + 3_000);
    const fin = resto.search(FIN_DEL_APARTADO);
    fuera.push({ desde, texto: bases.slice(desde, desde + m[0].length + (fin >= 0 ? fin : resto.length)) });
  }
  return fuera;
}

/** Cada número de horas del apartado, con su posición. «ciento veinte (120) horas» cuenta una vez. */
function horasEn(texto: string): Array<{ horas: number; en: number }> {
  return [...texto.matchAll(/(?:\(\s*(\d{1,4})\s*\)|\b(\d{1,4}))\s*horas\b/gi)].map((m) => ({
    horas: Number(m[1] ?? m[2]),
    en: m.index ?? 0,
  }));
}

/** La línea de las bases donde está el número, para citarla literal. */
function lineaEn(texto: string, en: number): string {
  const ini = texto.lastIndexOf('\n', en) + 1;
  const fin = texto.indexOf('\n', en);
  return texto.slice(ini, fin < 0 ? undefined : fin).trim().slice(0, 400);
}

const DONDE = (c: CapituloDeLasBases) => (/EVALUACI/i.test(c.titulo) ? 'factor' : 'calificacion');

export function horasDeCapacitacion(capitulos: CapituloDeLasBases[], estandarId: string): IncumplimientoDeHoras[] {
  const fuera: IncumplimientoDeHoras[] = [];
  for (const c of capitulos) {
    if (!c.estandar || !c.bases) continue;
    const donde = DONDE(c);
    for (const t of topesDeHoras(c.estandar)) {
      for (const a of apartadosEnLasBases(c.bases, t.claveDelApartado)) {
        const horas = horasEn(a.texto);
        if (t.maximo !== undefined) {
          const sobre = horas.filter((h) => h.horas > t.maximo!);
          if (!sobre.length) continue;
          const peor = sobre.reduce((x, y) => (y.horas > x.horas ? y : x));
          fuera.push({
            id: `regla-capacitacion-tope-${c.numero}-${a.desde}`,
            tipo: 'restriccion_injustificada',
            // En la calificación, quien no llega queda fuera; en un factor,
            // cambia el puntaje (documento 19, punto 4).
            severidad: donde === 'calificacion' ? 'critico' : 'alto',
            titulo: `${t.apartado[0]}${t.apartado.slice(1).toLowerCase()}: ${peor.horas} horas, sobre el máximo de ${t.maximo} que permite la bases estándar`,
            posicion: c.desde + a.desde + peor.en,
            enLasBases: lineaEn(a.texto, peor.en),
            enElEstandar: t.texto,
            analisis:
              donde === 'calificacion'
                ? `La bases estándar permite exigir como requisito de calificación hasta ${t.maximo} horas de capacitación del personal clave. Las bases exigen ${peor.horas}. Un profesional con las horas que el estándar considera suficientes no podría ser propuesto, y el postor que lo ofrezca quedaría descalificado: la exigencia restringe la concurrencia sin respaldo en el modelo de uso obligatorio.`
                : `La bases estándar fija en ${t.maximo} horas el tramo más alto del factor. Las bases puntúan con ${peor.horas} horas: el máximo puntaje queda reservado a una capacitación que el estándar no permite exigir, y la escala deja de ser la del modelo de uso obligatorio.`,
            solicitud: `Se solicita ajustar las horas de capacitación de este apartado al máximo de ${t.maximo} horas que fija la bases estándar.`,
            paraLaEntidad: `Reducir las horas de capacitación a no más de ${t.maximo}, como fija el corchete de la bases estándar.`,
          });
        }
        if (t.minimo !== undefined) {
          // La advertencia del estándar, con otro número en las bases.
          for (const m of a.texto.matchAll(MINIMO_EN_ADVERTENCIA)) {
            const n = Number(m[1]);
            if (n >= t.minimo) continue;
            fuera.push({
              id: `regla-capacitacion-minimo-${c.numero}-${a.desde}`,
              tipo: 'modificacion_indebida',
              severidad: 'alto',
              titulo: `${t.apartado[0]}${t.apartado.slice(1).toLowerCase()}: ${n} horas por capacitación, menos de las ${t.minimo} que fija la bases estándar`,
              posicion: c.desde + a.desde + (m.index ?? 0),
              enLasBases: lineaEn(a.texto, m.index ?? 0),
              enElEstandar: t.texto,
              analisis: `La bases estándar dispone que cada capacitación cuente, como mínimo, con ${t.minimo} horas. Las bases rebajan ese mínimo a ${n}: se puntuarían capacitaciones que el modelo no reconoce y cambia la comparación entre postores.`,
              solicitud: `Se solicita restituir el mínimo de ${t.minimo} horas por capacitación que establece la bases estándar.`,
              paraLaEntidad: `Restituir la advertencia de la bases estándar: cada capacitación de al menos ${t.minimo} horas.`,
            });
          }
        }
      }
    }
  }

  // La capacitación del personal clave como requisito de calificación,
  // donde el estándar no la prevé (todo salvo servicios en general).
  for (const c of capitulos) {
    if (!c.estandar || !c.bases || DONDE(c) !== 'calificacion') continue;
    if (/CAPACITACI[ÓO]N\s+DEL\s+PERSONAL\s+CLAVE/i.test(c.estandar)) continue;
    const inicio = c.bases.search(/REQUISITOS\s+DE\s+CALIFICACI[ÓO]N/i);
    if (inicio < 0) continue;
    const enCalificacion = c.bases.slice(inicio);
    const a = apartadosEnLasBases(enCalificacion, 'DEL PERSONAL CLAVE')[0];
    if (!a) continue;
    fuera.push({
      id: `regla-capacitacion-no-prevista-${c.numero}`,
      tipo: 'exigencia_no_prevista',
      severidad: 'critico',
      titulo: 'Capacitación del personal clave exigida como requisito de calificación, que la bases estándar no prevé',
      posicion: c.desde + inicio + a.desde,
      enLasBases: lineaEn(a.texto, 0),
      enElEstandar: `La bases estándar de este procedimiento (${estandarId}) no incluye la capacitación del personal clave entre los requisitos de calificación.`,
      analisis:
        'Los requisitos de calificación son los que prevé la bases estándar, de uso obligatorio. Esta no contempla la capacitación del personal clave como requisito: exigirla agrega una condición para calificar que puede dejar fuera a postores con personal idóneo.',
      solicitud: 'Se solicita suprimir la capacitación del personal clave de los requisitos de calificación, por no estar prevista en la bases estándar.',
      paraLaEntidad: 'Retirar la capacitación del personal clave de los requisitos de calificación; si se quiere valorar, solo como factor, y solo si el estándar lo habilita.',
    });
  }
  return fuera;
}
