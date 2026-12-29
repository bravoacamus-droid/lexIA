/**
 * Los puntajes que salen de una cuenta: el tramo del monto facturado y el
 * porcentaje del personal clave que supera lo exigido.
 *
 * POR QUÉ
 *
 * Prueba con IA del 13/12/2026, LP Abreviada de Obras
 * N° 01-2026/GOB.REG.HVCA/C-2: las Bases dan 40 puntos si el 50 % o más del
 * personal clave supera en un año lo exigido y 20 si es menos. Solo uno de
 * los cuatro profesionales del consorcio lo superaba (40 meses de 24; los
 * otros, 30, 24 y 26), y el modelo escribió «el 100 % supera la experiencia
 * en más de un año adicional»: 40 puntos y la buena pro para quien no era.
 *
 * Los meses y el monto ya se contaron, certificado por certificado y
 * contratación por contratación, en la calificación. Aquí el código los
 * pone en la escala de las Bases. Solo BAJA un puntaje: si la cuenta da
 * más que la lectura, se le avisa al comité y no se cambia.
 */
import type { FichaRequisito } from './etapas';

export interface PersonalVerificado {
  cargo: string;
  profesional: string;
  exigidos: number;
  /** Meses que acredita; null si no se pudieron contar. */
  acreditados: number | null;
}

const monto = (t: string) => Number(t.replace(/,(?=\d{3}(?:\D|$))/g, ''));
const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export interface Tramo {
  desde: number;
  /** «M >= x» incluye el extremo; «M > x», no. */
  incluye: boolean;
  puntos: number;
}

/** «M >= S/ 90,000.00: 50 puntos; S/ 70,000.00 <= M < S/ 90,000.00: 40 puntos…». */
export function tramosDeMonto(regla: string): Tramo[] {
  const tramos: Tramo[] = [];
  for (const m of regla.matchAll(/([\s\S]*?)[[(]?\s*(\d{1,3}(?:\.\d{1,2})?)\s*\]?\s*(?:puntos|pts)\b/gi)) {
    const n = '\\[?\\s*(?:S\\/\\.?)?\\s*\\[?\\s*(\\d[\\d,]*(?:\\.\\d{1,2})?)\\s*\\]?';
    const a = m[1].match(new RegExp(`\\bM\\s*(>=|≥|>)\\s*${n}`));
    const b = m[1].match(new RegExp(`${n}\\s*(<=|≤|<)\\s*M\\b`));
    if (a) tramos.push({ desde: monto(a[2]), incluye: a[1] !== '>', puntos: Number(m[2]) });
    else if (b) tramos.push({ desde: monto(b[1]), incluye: b[2] !== '<', puntos: Number(m[2]) });
  }
  return tramos.filter((t) => t.desde > 0 && Number.isFinite(t.puntos)).sort((x, y) => y.desde - x.desde);
}

export interface ReglaDePorcentaje {
  mesesAdicionales: number;
  umbral: number;
  siLlega: number;
  siNoLlega: number;
}

const NUMERO: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 };

/**
 * «Si el 50 % o más supera el requisito en al menos un año adicional: 40
 * puntos; menos del 50 %: 20 puntos», con los puntos antes o después. En la
 * tabla de las Bases el máximo del factor precede a la regla («[40] puntos Si
 * el 50% o más…: [40] puntos Si menos del 50%…: [20] puntos»): se toma el
 * orden que da más puntos a quien llega que a quien no.
 */
export function reglaDePorcentaje(regla: string): ReglaDePorcentaje | null {
  const t = regla.replace(/\s+/g, ' ');
  const adicional =
    t.match(/(\d{1,2}|\b(?:una?|dos|tres|cuatro|cinco))\s*(?:\(\d{1,2}\)\s*)?(años?|mes(?:es)?)\s+adicional/i) ??
    // «supera en al menos un año la experiencia requerida»: la misma regla con
    // otras palabras. Sin esto el Consorcio Prueba Dos ganó con 40 puntos que
    // no le tocaban (14/12/2026).
    t.match(/super\w*\s[^;.%]{0,60}?\b(?:al\s+menos|por\s+lo\s+menos|m[íi]nimo)\s+(?:en\s+)?(\d{1,2}|una?|dos|tres|cuatro|cinco)\s*(?:\(\d{1,2}\)\s*)?(años?|mes(?:es)?)\b/i);
  const ordenes = [
    [/(?<u>\d{1,3})\s*%\s*o\s*m[áa]s[^;.%]{0,180}?\[?(?<p>\d{1,3})\]?\s*puntos/i, /menos\s+del?\s+(?<u>\d{1,3})\s*%[^;.%]{0,180}?\[?(?<p>\d{1,3})\]?\s*puntos/i],
    [/\[?(?<p>\d{1,3})\]?\s*puntos\s+si\s+(?:el\s+)?(?<u>\d{1,3})\s*%\s*o\s*m[áa]s/i, /\[?(?<p>\d{1,3})\]?\s*puntos\s+si\s+(?:es\s+)?menos\s+del?\s+(?<u>\d{1,3})\s*%/i],
  ].map(([a, b]) => [t.match(a), t.match(b)]);
  const [mas, menos] = ordenes.find(([a, b]) => a?.groups && b?.groups && a.groups.u === b.groups.u && Number(a.groups.p) > Number(b.groups.p)) ?? [];
  if (!adicional || !mas?.groups || !menos?.groups) return null;
  const n = NUMERO[adicional[1].toLowerCase()] ?? Number(adicional[1]);
  return {
    mesesAdicionales: /^a/i.test(adicional[2]) ? n * 12 : n,
    umbral: Number(mas.groups.u),
    siLlega: Number(mas.groups.p),
    siNoLlega: Number(menos.groups.p),
  };
}

const conPuntaje = (f: FichaRequisito, puntaje: number, hallazgo: string): FichaRequisito => ({
  ...f,
  puntaje,
  resultado: puntaje > 0 ? 'cumple' : 'no_cumple',
  subsanable: false,
  verificada: true,
  confianza: 'alta',
  hallazgo: `${hallazgo} Puntaje del factor: ${puntaje} de ${f.puntajeMaximo ?? '—'}.`,
});
const conAviso = (f: FichaRequisito, aviso: string): FichaRequisito => ({ ...f, confianza: 'media', hallazgo: `${f.hallazgo} ${aviso}`.trim() });

export function puntajeDelPersonal(f: FichaRequisito, regla: ReglaDePorcentaje, personal: PersonalVerificado[]): FichaRequisito {
  if (personal.length === 0 || typeof f.puntaje !== 'number') return f;
  const supera = (p: PersonalVerificado) => p.acreditados !== null && p.acreditados >= p.exigidos + regla.mesesAdicionales - 0.05;
  const si = personal.filter(supera).length;
  const sinContar = personal.filter((p) => p.acreditados === null).length;
  const puntos = (n: number) => ((n / personal.length) * 100 >= regla.umbral ? regla.siLlega : n > 0 ? regla.siNoLlega : 0);
  const cuenta = personal
    .map((p) => `${p.profesional || p.cargo}${p.profesional ? ` (${p.cargo})` : ''}: ${p.acreditados === null ? 'no se pudo contar' : `${p.acreditados} meses`} de ${p.exigidos + regla.mesesAdicionales} (${p.exigidos} exigidos más ${regla.mesesAdicionales}), ${p.acreditados === null ? 'por verificar' : supera(p) ? 'supera' : 'no supera'}`)
    .join('; ');
  // Con alguno sin contar, solo se decide si el resultado no depende de él.
  if (puntos(si) !== puntos(si + sinContar)) {
    return conAviso(f, `No se pudieron contar los meses de todo el personal clave (${cuenta}): el comité debe comprobar este puntaje.`);
  }
  const p = puntos(si);
  if (p === f.puntaje) return f;
  const porcentaje = Math.round((si / personal.length) * 100);
  if (p > f.puntaje) return conAviso(f, `Por la cuenta de los certificados corresponderían ${p} puntos (${cuenta}): el comité debe comprobar este puntaje.`);
  return conPuntaje(
    f,
    p,
    `Superan la experiencia exigida en al menos ${regla.mesesAdicionales} meses ${si} de ${personal.length} profesionales (${porcentaje} %): ${cuenta}. ` +
      `Las Bases dan ${regla.siLlega} puntos con el ${regla.umbral} % o más, ${regla.siNoLlega} con menos y 0 si ninguno la supera.`,
  );
}

export function puntajeDelMonto(f: FichaRequisito, tramos: Tramo[], computable: number): FichaRequisito {
  if (tramos.length === 0 || typeof f.puntaje !== 'number') return f;
  const t = tramos.find((x) => (x.incluye ? computable >= x.desde - 0.005 : computable > x.desde + 0.005));
  const p = t?.puntos ?? 0;
  if (p === f.puntaje) return f;
  if (p > f.puntaje) return conAviso(f, `Por el monto computable en la calificación (${soles(computable)}) corresponderían ${p} puntos: el comité debe comprobar este puntaje.`);
  return conPuntaje(
    f,
    p,
    `El monto facturado que se computa, contratación por contratación, es ${soles(computable)} (ver el requisito de calificación de experiencia del postor): ${t ? `corresponde al tramo desde ${soles(t.desde)}` : 'no alcanza ningún tramo con puntaje'}.`,
  );
}

/**
 * El texto del factor en las Bases. La regla que trae la lectura es un
 * resumen del modelo y cambia de palabras en cada corrida.
 */
export function factorEnLasBases(textoBases: string, titulo: RegExp): string[] {
  return [...textoBases.matchAll(new RegExp(titulo.source, 'gi'))].map((m) => textoBases.slice(m.index!, m.index! + 4500).replace(/\*\*|__/g, ''));
}
const TITULO_PERSONAL = /experiencia\s+(?:espec[íi]fica\s+)?adicional\s+del\s+personal\s+clave/;
const TITULO_POSTOR = /experiencia\s+(?:espec[íi]fica\s+)?(?:adicional\s+)?del\s+postor(?:\s+en\s+la\s+especialidad)?/;

/**
 * «Más de 3 años: 35 puntos; Más de 2 hasta 3 años: 25 puntos»: la escala de
 * los servicios con un profesional. `desde` en meses.
 */
export function tramosDeTiempo(regla: string): Tramo[] {
  const t = regla.replace(/\s+/g, ' ');
  const n = '(\\d{1,2}|una?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\\s*(?:\\(\\d{1,2}\\)\\s*)?';
  const rx = new RegExp(`m[áa]s\\s+de\\s+${n}(años?|mes(?:es)?)?\\s*(?:(?:y\\s+)?(?:hasta|y\\s+menos\\s+de|a)\\s+${n}(años?|mes(?:es)?)\\s*)?(?:de\\s+experiencia\\s*)?:?\\s*\\[?(\\d{1,3})\\]?\\s*puntos`, 'gi');
  const valor = (x: string) => NUMERO[x.toLowerCase()] ?? Number(x);
  return [...t.matchAll(rx)]
    .map((m) => ({ desde: valor(m[1]) * (/^m/i.test(m[2] ?? m[4] ?? 'años') ? 1 : 12), incluye: false, puntos: Number(m[5]) }))
    .filter((x) => x.desde > 0)
    .filter((x, i, todos) => todos.findIndex((y) => y.desde === x.desde) === i)
    .sort((a, b) => b.desde - a.desde);
}

/** Solo con un profesional: con varios, las Bases dicen cómo se reparte y cada una lo hace a su modo. */
export function puntajeDelTiempo(f: FichaRequisito, tramos: Tramo[], personal: PersonalVerificado[]): FichaRequisito {
  if (tramos.length < 2 || personal.length !== 1 || personal[0].acreditados === null || typeof f.puntaje !== 'number') return f;
  const { acreditados, profesional, cargo } = personal[0];
  // Un día de más o de menos en la cuenta de los meses no cambia de tramo.
  const en = (meses: number) => tramos.find((x) => meses > x.desde)?.puntos ?? 0;
  const p = en(acreditados);
  if (p === f.puntaje) return f;
  if (p > f.puntaje || en(acreditados + 0.2) !== en(acreditados - 0.2)) {
    return conAviso(f, `${profesional || cargo} acredita ${acreditados} meses en la calificación, a los que corresponderían ${p} puntos: el comité debe comprobar este puntaje.`);
  }
  return conPuntaje(f, p, `${profesional || cargo} acredita ${acreditados} meses, contados certificado por certificado en la calificación: en la escala de las Bases le corresponden ${p} puntos.`);
}

/**
 * Los factores de la etapa de evaluación con los datos que dejó contados la
 * calificación. Si algo no se contó o la regla no se reconoce, la ficha
 * queda como estaba.
 */
export function puntajesPorCuenta(
  fichas: FichaRequisito[],
  calificacion: FichaRequisito[],
  factores: Array<{ id: string; requisito: string; reglaBases: string }>,
  textoBases = '',
): FichaRequisito[] {
  // Dos fichas pueden traer al mismo profesional (la de su título y la de su
  // experiencia): cuenta una vez, y si las cuentas difieren, queda sin contar.
  const porPersona = new Map<string, PersonalVerificado>();
  for (const p of calificacion.flatMap((f) => f.personalVerificado ?? [])) {
    const clave = `${p.cargo}|${p.profesional}`.toLowerCase();
    const otro = porPersona.get(clave);
    porPersona.set(clave, otro && otro.acreditados !== p.acreditados ? { ...p, acreditados: null } : p);
  }
  const personal = [...porPersona.values()];
  const montos = calificacion.map((f) => f.montoComputable).filter((n): n is number => typeof n === 'number');
  return fichas.map((f) => {
    const reglas = [f.reglaBases, ...factores.filter((x) => x.id === f.id).map((x) => x.reglaBases)];
    if (/personal\s+clave/i.test(f.requisito)) {
      const regla = [...factorEnLasBases(textoBases, TITULO_PERSONAL), ...reglas].map(reglaDePorcentaje).find(Boolean);
      if (regla && personal.length === 0) return f;
      if (regla) return { ...puntajeDelPersonal(f, regla, personal), condicionAdicional: { mesesAdicionales: regla.mesesAdicionales, umbral: regla.umbral } };
      const escala = [...factorEnLasBases(textoBases, TITULO_PERSONAL), ...reglas].map(tramosDeTiempo).find((x) => x.length >= 2);
      if (escala) return puntajeDelTiempo(f, escala, personal);
      // Una regla por porcentaje que no se supo leer no se da por buena.
      return personal.length && reglas.some((r) => /\d\s*%/.test(r))
        ? conAviso(f, 'No se pudo comprobar este puntaje con la cuenta de los certificados: el comité debe contar cuántos profesionales superan la experiencia exigida.')
        : f;
    }
    // Con varios ítems habría más de un monto, y no se sabe cuál es el suyo.
    if (/experiencia/i.test(f.requisito) && /postor/i.test(f.requisito) && montos.length === 1) {
      // La escala, del texto de las Bases: el resumen de la lectura cambia de
      // palabras en cada corrida, y a veces el código no lo reconocía.
      const escala = factorEnLasBases(textoBases, TITULO_POSTOR).map(tramosDeMonto).find((x) => x.length >= 2);
      return puntajeDelMonto(f, escala ?? reglas.map(tramosDeMonto).find((x) => x.length) ?? [], montos[0]);
    }
    return f;
  });
}
