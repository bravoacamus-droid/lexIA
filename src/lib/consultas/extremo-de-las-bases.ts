/**
 * El extremo de las bases sobre el que recae una solicitud, buscado por
 * código en el texto de las bases que se cargó al pliego.
 *
 * César, doc 29 (21/12/2026) y su prototipo: la absolución empieza por las
 * bases, y cada respuesta se contrasta con ellas. Hasta el 22/12/2026 había
 * que pegar el numeral a mano en cada fila. El numeral aparece en el índice,
 * en remisiones y en su sitio: se toma la aparición que encabeza línea y
 * cuyo texto más se parece a lo que se pregunta.
 */
import { textoDelEscrito, type Formulacion } from './tipos';

const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const palabrasDe = (t: string) => new Set(plano(t).match(/[a-z]{6,}/g) ?? []);
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const VENTANA = 3_500;

export function extremoDeLasBases(bases: string, f: Pick<Formulacion, 'tema' | 'cuerpo' | 'ubicacion'>, tope = 6_000): string {
  const texto = bases.trim();
  if (!texto) return '';
  if (texto.length <= tope) return texto;
  const buscadas = palabrasDe(`${f.tema} ${textoDelEscrito(f.cuerpo)}`);
  const parecido = (t: string) => [...palabrasDe(t)].filter((w) => buscadas.has(w)).length;

  const trozos: Array<{ desde: number; hasta: number }> = [];
  const numeral = f.ubicacion.numeral.replace(/^numeral\s+/i, '').replace(/[.\s]+$/, '').trim();
  if (/^\d/.test(numeral)) {
    const r = new RegExp(`(?:^|\\n)[ \\t]*${escapar(numeral)}(?![\\d]|\\.\\d)`, 'g');
    let mejor: { desde: number; puntos: number } | null = null;
    for (const m of texto.matchAll(r)) {
      const desde = m.index ?? 0;
      const puntos = parecido(texto.slice(desde, desde + VENTANA));
      if (!mejor || puntos > mejor.puntos) mejor = { desde, puntos };
    }
    if (mejor) trozos.push({ desde: mejor.desde, hasta: mejor.desde + VENTANA });
  }

  // Lo que comparte más palabras con la solicitud, esté en el numeral que
  // esté: el literal de un cuadro queda lejos de su título.
  const paso = 1_200;
  const ventanas = Array.from({ length: Math.ceil(texto.length / paso) }, (_, i) => ({ desde: i * paso, hasta: i * paso + paso }))
    .map((v) => ({ ...v, puntos: parecido(texto.slice(v.desde, v.hasta)) }))
    .filter((v) => v.puntos >= 3)
    .sort((a, b) => b.puntos - a.puntos);
  let largo = trozos.reduce((s, t) => s + t.hasta - t.desde, 0);
  for (const v of ventanas) {
    if (largo + paso > tope) break;
    if (trozos.some((t) => v.desde < t.hasta && v.hasta > t.desde)) continue;
    trozos.push(v);
    largo += paso;
  }
  return trozos
    .sort((a, b) => a.desde - b.desde)
    .map((t) => texto.slice(t.desde, t.hasta).trim())
    .join('\n[…]\n')
    .slice(0, tope);
}
