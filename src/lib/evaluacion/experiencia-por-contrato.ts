/**
 * Cada contrato por separado, leído del párrafo que escribió la cuenta.
 *
 * César, 22/12/2026: «cada contrato evaluado debe estar separado… y no todos
 * juntos». Las tarjetas existen desde el 21/12/2026 (doc 27), pero las
 * evaluaciones de antes solo guardaron el texto: en vez de volver a evaluar
 * —y a cobrar—, se separa por código. El texto lo escribe `experiencia.ts`
 * con una forma fija; si algo no calza, no se adivina y se muestra entero.
 */
import type { ContratacionEvaluada, FichaRequisito } from './etapas';

export interface ExperienciaSeparada {
  breve: string;
  contrataciones: ContratacionEvaluada[];
  montos?: FichaRequisito['montosDeLaExperiencia'];
}

const enNumero = (t: string) => Number(t.replace(/,/g, ''));
const MONTO = 'S\\/\\s?([\\d,]+(?:\\.\\d+)?)';
/** «Contratación 2 (cliente, páginas 36 a 60)», con hasta un paréntesis dentro. */
const NOMBRE = String.raw`Contratación (\S+?)(?: \(((?:[^()]|\([^()]*\))*)\))?`;
/** Lo que no es de un contrato en particular va después del último. */
const GENERAL = /(?:Advertencia sobre las Bases:|Sin es(?:a|as) contrataci|Con es(?:a|as) contrataci|Con el monto contratado de |No se pudo revisar \d+ )/;
const RENGLON = new RegExp(
  String.raw`^(\S+?)\. ([\s\S]*?) — (obra|servicio|bien|[a-záéíóú]+)(?: \(([^()]+), RD N° 0016-2025-EF\/54\.01\))?; declarado ${MONTO}; (?:consta (?:${MONTO}|sin monto)|no se computa)(?: \(participación ([\d.,]+) %\))?([\s\S]*)$`,
);

/** No se halló el monto y nada comprobado lo explica: lo mira el comité. */
const SIN_HALLAR = /no consta el monto [\s\S]*?de las Bases \((?:[^()]|\([^()]*\))*\); no se computa/;

export function separarExperiencia(hallazgo: string): ExperienciaSeparada | null {
  const i = hallazgo.lastIndexOf('Contrataciones revisadas: ');
  if (i < 0) return null;
  const antes = hallazgo.slice(0, i).trim();
  const renglones = hallazgo.slice(i + 'Contrataciones revisadas: '.length).trim().split(' | ').map((r) => RENGLON.exec(r.trim()));
  if (!renglones.length || renglones.some((r) => !r)) return null;

  // «Contratación N (…): …», una o más veces por contrato.
  const obs = new Map<string, { cliente: string; folios: string; notas: string[] }>();
  const generales: string[] = [];
  const cortes = [...antes.matchAll(new RegExp(`(?:^|\\s)${NOMBRE}: `, 'g'))];
  const conclusion = antes.slice(0, cortes[0]?.index ?? antes.length).trim();
  cortes.forEach((m, k) => {
    let nota = antes.slice((m.index ?? 0) + m[0].length, cortes[k + 1]?.index ?? antes.length).trim();
    const g = GENERAL.exec(nota);
    if (g) {
      generales.push(nota.slice(g.index).trim());
      nota = nota.slice(0, g.index).trim();
    }
    // El cliente puede llevar comas; los folios van al final.
    const f = /^(?:([\s\S]*?), )?((?:folios?|p[áa]ginas?|p[áa]gs?\.)\s[\s\S]*)$/i.exec(m[2] ?? '');
    const previa = obs.get(m[1]) ?? { cliente: (f ? f[1] : m[2]) ?? '', folios: f?.[2] ?? '', notas: [] };
    previa.notas.push(nota);
    obs.set(m[1], previa);
  });
  const porComprobar = generales.join(' ');
  // Una observación que nombra a un contrato que no está en el detalle.
  if ([...obs.keys()].some((n) => !renglones.some((r) => r![1] === n))) return null;

  const contrataciones = renglones.map((r): ContratacionEvaluada => {
    const [, n, objeto, , especialidad, declarado, consta, participacion, resto] = r!;
    const o = obs.get(n);
    const texto = (o?.notas ?? []).join(' ');
    const montoQueConsta = consta ? enNumero(consta) : null;
    const montoDeclarado = enNumero(declarado);
    const parte = participacion ? Number(participacion.replace(',', '.')) : 100;
    const mencionada = new RegExp(`Contratación ${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`).test(porComprobar);
    const fuera = montoQueConsta === null || /no se computa|se excluye y se recalcula/i.test(texto);
    const propio = fuera ? 0 : Math.round((montoQueConsta ?? 0) * parte) / 100;
    return {
      n,
      cliente: o?.cliente ?? '',
      objeto,
      folios: o?.folios ?? '',
      ...(especialidad ? { especialidad } : {}),
      montoDeclarado,
      montoQueConsta,
      participacion: parte,
      // Nunca más de lo que el postor declara (la regla de la cuenta).
      importe: Math.min(propio, montoDeclarado || propio),
      documentoDeCierre: resto.trim().replace(/^\(([\s\S]*)\)$/, '$1'),
      estado: mencionada || SIN_HALLAR.test(texto) || (!fuera && /el comité debe revisarlo|por verificar|no es seguro que sea igual o similar/i.test(texto)) ? 'por_verificar' : fuera ? 'no_computa' : 'computa',
      observaciones: (o?.notas ?? []).filter(Boolean),
    };
  });

  const m = new RegExp(`monto computable:? ${MONTO}(?: frente a ${MONTO} exigidos)?`, 'i').exec(conclusion);
  const computable = m ? enNumero(m[1]) : null;
  const suma = contrataciones.reduce((t, c) => t + (c.importe ?? 0), 0);
  // Lo de cada contrato se dedujo: si no suma lo que la cuenta concluyó, el
  // importe individual no se muestra.
  if (computable === null || Math.abs(suma - computable) > 0.02 * contrataciones.length + 0.05) for (const c of contrataciones) c.importe = null;
  return {
    breve: [conclusion, ...generales].filter(Boolean).join(' '),
    contrataciones,
    ...(computable !== null ? { montos: { exigido: m?.[2] ? enNumero(m[2]) : null, declarado: Math.round(contrataciones.reduce((t, c) => t + c.montoDeclarado, 0) * 100) / 100, computable } } : {}),
  };
}
