/**
 * La experiencia del postor como se lee en la maqueta de César (22/12/2026):
 * el resumen en dos líneas, y de cada contrato su entidad, su número, sus
 * folios, sus montos y una observación corta.
 *
 * No evalúa nada. Junta lo que la evaluación ya guardó en dos sitios —la
 * cuenta contrato por contrato y la lista de documentos con sus folios— y lo
 * dice más corto. El acta sigue llevando el texto completo.
 */
import type { ContratacionEvaluada, Evidencia, FichaRequisito } from './etapas';

const MONTO = /S\/\.?\s?(\d[\d,]*(?:\.\d+)?)/g;
const montosDe = (t: string) => [...t.matchAll(MONTO)].map((m) => Number(m[1].replace(/,/g, ''))).filter((n) => n > 0);
const iguales = (a: number, b: number) => Math.abs(a - b) <= 1;
const paginasDe = (t = '') => (t.match(/\d+/g) ?? []).map(Number);

const NUMERO_DE_CONTRATO = /\b((?:contrato|orden)\b[^,;|()«»]{0,60}?\bN\s?[°º.]+\s*[\w./-]*\d[\w./-]*)/i;
const INSTITUCION = String.raw`(?:Municipalidad|Gobierno Regional|Ministerio|Universidad|Hospital|Red de Salud|Direcci[oó]n|Unidad Ejecutora|Instituto|Programa|Proyecto Especial|Ej[eé]rcito|Polic[ií]a|Poder Judicial|Seguro Social)`;
const ENTIDAD = new RegExp(String.raw`(${INSTITUCION}\b[^,;:()|]{3,90}?)(?=\s*(?:[,;:()|]|\.\s|\.?$))`, 'i');

/** «MUNICIPALIDAD DISTRITAL DE EJEMPLO» se lee mejor como «Municipalidad Distrital de Ejemplo». Las razones sociales no se tocan. */
export function nombreLegible(t: string): string {
  if (t !== t.toUpperCase() || !new RegExp(`^${INSTITUCION}`, 'i').test(t)) return t;
  return t
    .toLowerCase()
    .split(' ')
    .map((p, i) => (i > 0 && /^(?:de|del|la|las|los|el|y|e|en|para)$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}

/** No se halló el monto en sus documentos y nada más lo explica. */
const SIN_HALLAR = /^no consta el monto [\s\S]*?de las Bases \(((?:[^()]|\([^()]*\))*)\); no se computa\.?$/i;
export const montoSinHallar = (c: ContratacionEvaluada) => c.montoQueConsta === null && c.observaciones.some((o) => SIN_HALLAR.test(o.trim()));

/**
 * El número de contrato, la entidad y los folios que la lista de documentos
 * trae y la cuenta no. Cada documento se une a su contrato por el importe o,
 * si no alcanza, por las hojas; si vale para dos, no se une a ninguno.
 *
 * `sueltas` son los documentos que no son de un solo contrato (el anexo).
 */
export function completarConLaEvidencia(lista: ContratacionEvaluada[], evidencia: Evidencia[]): { contrataciones: ContratacionEvaluada[]; sueltas: Evidencia[] } {
  const suyas = new Map<ContratacionEvaluada, Evidencia[]>();
  const sueltas: Evidencia[] = [];
  for (const e of evidencia) {
    const texto = `${e.documento} ${e.cita}`;
    const montos = /^\s*anexo/i.test(e.documento) ? [] : montosDe(texto);
    const porImporte = lista.filter((c) => montos.some((m) => [c.montoDeclarado, c.montoQueConsta ?? 0].some((x) => x > 0 && iguales(x, m))));
    const hojas = paginasDe(e.ubicacion);
    const porHojas = /^\s*anexo/i.test(e.documento) || !hojas.length ? [] : lista.filter((c) => { const p = paginasDe(c.folios); return p.length >= 2 && hojas.every((h) => h >= Math.min(...p) - 1 && h <= Math.max(...p) + 1); });
    const de = porImporte.length === 1 ? porImporte[0] : porHojas.length === 1 && (porImporte.length === 0 || porImporte.includes(porHojas[0])) ? porHojas[0] : null;
    if (de) suyas.set(de, [...(suyas.get(de) ?? []), e]);
    else sueltas.push(e);
  }
  const contrataciones = lista.map((c): ContratacionEvaluada => {
    const docs = suyas.get(c) ?? [];
    const texto = docs.map((d) => `${d.documento} | ${d.cita}`).join(' | ');
    const numeros = [...new Set(docs.map((d) => NUMERO_DE_CONTRATO.exec(d.documento)?.[1] ?? NUMERO_DE_CONTRATO.exec(d.cita)?.[1]).filter((x): x is string => !!x).map((x) => x.replace(/[.,-]+$/, '').trim()))];
    // El monto del contrato completo es el que, por la participación, da lo declarado.
    const delContrato = c.montoDelContrato ?? [c.montoQueConsta ?? 0, ...montosDe(texto)].find((m) => m > 0 && iguales((m * c.participacion) / 100, c.montoDeclarado));
    const donde = docs.length === 1 ? (docs[0].ubicacion ?? '').trim() : '';
    const conFolio = /\d/.test(donde) ? donde.replace(/^(?=\d)/, 'Folios ') : '';
    return {
      ...c,
      cliente: nombreLegible(c.cliente || (docs.map((d) => ENTIDAD.exec(d.cita)?.[1] ?? ENTIDAD.exec(d.documento)?.[1]).find(Boolean) ?? '').trim()),
      folios: conFolio || c.folios,
      ...(c.contrato || numeros.length === 1 ? { contrato: c.contrato || numeros[0] } : {}),
      ...(delContrato ? { montoDelContrato: delContrato } : {}),
      // En la maqueta de César, sin monto acreditado «No computa»: que el
      // comité aún pueda hallarlo lo dicen el resumen y el reporte interno.
      estado: montoSinHallar(c) ? 'no_computa' : c.estado,
    };
  });
  return { contrataciones, sueltas };
}

const enLista = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
const contratos = (xs: string[]) => `${xs.length === 1 ? 'el contrato' : 'los contratos'} ${enLista(xs)}`;
const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** «Monto computable: … La revisión de los contratos 2 y 5 queda pendiente del comité; los contratos 3 y 4 no se computan…». */
export function resumenDeLaExperiencia(lista: ContratacionEvaluada[], montos: FichaRequisito['montosDeLaExperiencia'], analisis: string): string {
  const n = (f: (c: ContratacionEvaluada) => boolean) => lista.filter(f).map((c) => c.n);
  const revisar = n((c) => c.estado === 'por_verificar');
  const sinMonto = n(montoSinHallar);
  const fuera = n((c) => c.estado === 'no_computa' && !montoSinHallar(c));
  const partes = [
    revisar.length ? `la revisión de ${contratos(revisar).replace(/^el /, 'l ')} queda pendiente del comité`.replace('de l ', 'del ') : '',
    sinMonto.length ? `${contratos(sinMonto)} no se ${sinMonto.length === 1 ? 'computa' : 'computan'} por falta de acreditación del monto` : '',
    fuera.length ? `${contratos(fuera)} no se ${fuera.length === 1 ? 'computa' : 'computan'} por lo que se indica en ${fuera.length === 1 ? 'su evaluación' : 'cada uno'}` : '',
  ].filter(Boolean);
  const frase = partes.join('; ');
  return [
    montos ? `Monto computable según la evaluación: ${soles(montos.computable)}${montos.exigido ? ` frente a ${soles(montos.exigido)} exigidos` : ''}.` : '',
    frase ? `${frase.charAt(0).toUpperCase()}${frase.slice(1)}.` : 'Ninguna contratación tiene observaciones que cambien la cuenta.',
    // De esto depende el resultado: no puede quedar escondido.
    /con lo que el postor declara en ellas se alcanzaría/.test(analisis) ? 'Con lo declarado en los que no acreditan el monto se alcanzaría lo exigido: verifica sus documentos de pago o de cierre.' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const palabras = (t: string) => new Set(t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z]{4,}|\d+/g) ?? []);

/** La misma diferencia contada por dos lecturas: se deja la más corta. */
function sinRepetir(puntos: string[]): string[] {
  const quedan: string[] = [];
  for (const p of [...puntos].sort((a, b) => a.length - b.length)) {
    const w = palabras(p);
    const repetida = quedan.some((q) => { const v = palabras(q); return [...v].filter((x) => w.has(x)).length / Math.max(1, v.size) >= 0.7; });
    if (!repetida) quedan.push(p);
  }
  return puntos.filter((p) => quedan.includes(p));
}

/** Las observaciones de un contrato, en frases cortas para la pantalla. */
export function observacionesLegibles(c: ContratacionEvaluada): string[] {
  return c.observaciones.flatMap((o) => {
    const m = /^no cuadra entre sus documentos —([\s\S]*)—; el comité debe revisarlo\.?$/i.exec(o.trim());
    if (m) {
      const puntos = m[1]
        .split(/;\s*(?=según su lectura, )/i)
        .map((x) => x.replace(/^según su lectura, /i, '').trim())
        // «(pág. 39, 60)» al final repite las páginas que la frase ya nombra.
        .map((x) => x.replace(/\s*\(pág\.\s*([\d, ]+)\)$/, (todo, ps: string) => (ps.split(',').every((p) => new RegExp(`\\b${p.trim()}\\b`).test(x.slice(0, x.length - todo.length))) ? '' : todo)));
      const unicos = sinRepetir(puntos);
      return [...unicos.map((x) => mayuscula(x).replace(/\.?$/, '.')), `Corresponde al comité verificar ${unicos.length === 1 ? 'la diferencia' : 'las diferencias'}.`];
    }
    const s = SIN_HALLAR.exec(o.trim());
    if (s) {
      const doc = s[1] === s[1].toUpperCase() ? s[1].toLowerCase() : s[1].replace(/^[A-ZÁÉÍÓÚÑ\s]{12,}/, (x) => x.toLowerCase());
      return [`${mayuscula(doc)}.`, 'No consta acreditación del monto conforme a las Bases.'];
    }
    return [mayuscula(o)];
  });
}

/** El choque entre la cuenta y la jurisprudencia, en una frase; `null` si el texto es de otra forma. */
export function conflictoEnBreve(conflicto: string): string | null {
  const m = /La verificación del requisito concluyó «([^»]+)» y la lectura con la jurisprudencia, «([^»]+)»/.exec(conflicto);
  if (!m) return null;
  const dice = (x: string) => (/comité/.test(x) ? 'queda para el comité' : `es «${x}»`);
  return `Según la verificación, el resultado ${dice(m[1])}; la lectura de la jurisprudencia concluye «${m[2]}». Verifica lo observado antes de decidir.`;
}
