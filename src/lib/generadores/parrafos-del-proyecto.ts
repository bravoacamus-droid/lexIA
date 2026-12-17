/**
 * El proyecto del área usuaria en párrafos numerados.
 *
 * Con el TDR de mensajería del Sr. César (67 000 caracteres, 17/12/2026) el
 * reparto le pedía al modelo que reescribiera el documento entero dentro de
 * un JSON: no le alcanzaba y resumía. «Características técnicas» quedaba en
 * 1 300 caracteres, los cuadros en una fila y se perdía la mitad del texto.
 *
 * Ahora el modelo solo dice qué párrafos van a qué apartado («12-30, 35»)
 * y el código los copia completos, con sus cuadros. Lo que no señala para
 * ningún apartado no se tira: va a un apartado propio para revisarlo.
 */

/** Un párrafo por línea; las filas seguidas de un cuadro, juntas. */
export function partirEnParrafos(texto: string): string[] {
  const out: string[] = [];
  let cuadro: string[] = [];
  const cerrar = () => {
    if (cuadro.length) out.push(cuadro.join('\n'));
    cuadro = [];
  };
  for (const bruto of texto.split('\n')) {
    const l = bruto.trim();
    if (/^\|.*\|$/.test(l)) {
      cuadro.push(l);
      continue;
    }
    cerrar();
    if (l) out.push(l);
  }
  cerrar();
  return out;
}

export const esCuadro = (p: string) => p.startsWith('|');

/** Para el modelo: «[n] texto». Con `solo`, únicamente esos párrafos, con su número de siempre. */
export function proyectoNumerado(parrafos: string[], solo?: number[]): string {
  const idx = solo ?? parrafos.map((_, i) => i);
  return idx.map((i) => (esCuadro(parrafos[i]) ? `[${i + 1}] (CUADRO)\n${parrafos[i]}` : `[${i + 1}] ${parrafos[i]}`)).join('\n');
}

/**
 * Los párrafos para revisar, cada tramo con el subtítulo que tenía en el
 * proyecto: «Entregas y facturación» explica a qué se
 * refieren los cuatro párrafos que siguen.
 */
export function conSusSubtitulos(indices: number[], parrafos: string[]): string {
  const partes: string[] = [];
  let ultimo = -2;
  for (const i of indices) {
    if (i !== ultimo + 1) {
      for (let j = i - 1; j >= 0 && j >= i - 6; j--) {
        if (esEncabezado(parrafos[j])) {
          partes.push('', parrafos[j].replace(NUMERAL_DE_SECCION, '').replace(/^\d+\.\s+/, '').toUpperCase());
          break;
        }
      }
    }
    partes.push(esCuadro(parrafos[i]) ? `\n${parrafos[i]}\n` : parrafos[i].replace(NUMERAL_DE_SECCION, ''));
    ultimo = i;
  }
  return partes.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** «12-30, 35», [12, 13] o [[12, 30]] → índices (desde 0), en orden y sin repetir. */
export function indicesDe(ref: unknown, total: number): number[] {
  const set = new Set<number>();
  const poner = (a: number, b = a) => {
    const [x, y] = a <= b ? [a, b] : [b, a];
    for (let n = Math.max(1, x); n <= Math.min(total, y); n++) set.add(n - 1);
  };
  const leer = (v: unknown) => {
    if (typeof v === 'number' && Number.isFinite(v)) poner(Math.round(v));
    else if (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number')) poner(v[0] as number, v[1] as number);
    else if (Array.isArray(v)) v.forEach(leer);
    else if (typeof v === 'string') {
      for (const trozo of v.split(/[,;]|\by\b/)) {
        const m = trozo.match(/(\d+)\s*(?:-|–|a|al|hasta)\s*(\d+)/);
        if (m) poner(Number(m[1]), Number(m[2]));
        else {
          const n = trozo.match(/\d+/);
          if (n) poner(Number(n[0]));
        }
      }
    }
  };
  leer(ref);
  return [...set].sort((a, b) => a - b);
}

/**
 * La numeración propia del proyecto («5.1», «5.4.2.») se quita: el formato
 * pone la suya. La de una lista («1. Recojo…») se queda: es la lista.
 */
const NUMERAL_DE_SECCION = /^\d+\.\d+(?:\.\d+)*\.?\s+/;

export function textoDeParrafos(indices: number[], parrafos: string[]): string {
  const partes: string[] = [];
  for (const i of indices) {
    const p = parrafos[i];
    if (!p) continue;
    // Un cuadro va separado por líneas en blanco para que no se pegue a
    // la fila de al lado al leerlo.
    partes.push(esCuadro(p) ? `\n${p}\n` : p.replace(NUMERAL_DE_SECCION, ''));
  }
  return partes.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Las filas de un cuadro `| a | b |`, sin la separadora. */
export function filasDeCuadro(p: string): string[][] {
  return p
    .split('\n')
    .filter((l) => !/^\|(\s*:?-{3,}:?\s*\|)+$/.test(l))
    .map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
}

/**
 * Un cuadro del proyecto en las columnas de un cuadro del formato. Sale
 * `null` si no encajan: entonces mandan las filas que escribió el modelo.
 * La primera fila es la cabecera del proyecto y no se copia.
 */
export function cuadroEnColumnas(p: string, columnas: string[]): string[][] | null {
  const [cabecera, ...filas] = filasDeCuadro(p);
  if (!cabecera || filas.length === 0) return null;
  // Cabeceras de dos pisos: la segunda fila repite títulos, no es dato.
  const cuerpo = filas.filter((f) => f.join('|') !== cabecera.join('|'));
  const ancho = cabecera.length;
  const conNumero = /^n\.?\s*[°º]?$/i.test(columnas[0]?.trim() ?? '');
  if (ancho === columnas.length) return cuerpo;
  if (conNumero && ancho === columnas.length - 1) return cuerpo.map((f, i) => [String(i + 1), ...f]);
  // Por el nombre de cada columna: el formato puede traer una de más. Con
  // el TDR del Sr. César (17/12/2026), la experiencia del personal clave
  // traía «Cargo · Cant. · Tiempo · Cargo desempeñado» y el formato añade
  // «Cómputo de experiencia»: el cuadro del Word salía vacío.
  return cuadroPorNombres(p, columnas)?.filas ?? null;
}

/**
 * Un cuadro encajado solo por los nombres de sus columnas: todas tienen
 * que estar en el formato (al menos dos). `exactas` cuenta las que se
 * llaman igual, para elegir entre dos cuadros parecidos del formato.
 */
export function cuadroPorNombres(p: string, columnas: string[]): { filas: string[][]; exactas: number } | null {
  const [cabecera, ...filas] = filasDeCuadro(p);
  if (!cabecera || cabecera.length < 2 || filas.length === 0) return null;
  const cuerpo = filas.filter((f) => f.join('|') !== cabecera.join('|'));
  const destino = columnas.map(clave);
  const lugar = cabecera.map((c) => {
    const k = clave(c);
    return k ? destino.findIndex((d) => d === k || (k.length > 3 && (d.startsWith(k) || k.startsWith(d)))) : -1;
  });
  if (!lugar.every((i) => i >= 0) || new Set(lugar).size !== lugar.length || cuerpo.length === 0) return null;
  return {
    filas: cuerpo.map((f) => {
      const fila = columnas.map(() => '');
      f.forEach((celda, j) => (fila[lugar[j]] = celda));
      return fila;
    }),
    exactas: cabecera.filter((c, j) => clave(c) === destino[lugar[j]]).length,
  };
}

/** El último título del proyecto antes del párrafo `i`. */
export function tituloAnterior(parrafos: string[], i: number): string {
  for (let j = i - 1; j >= 0 && j >= i - 6; j--) if (esEncabezado(parrafos[j])) return parrafos[j];
  return '';
}

/**
 * Los cuadros sueltos que caben, columna por columna, en un cuadro vacío
 * del formato. El modelo dejó sin colocar la experiencia del coordinador y
 * el equipamiento estratégico, aunque el formato tiene sus cuadros con las
 * mismas columnas (17/12/2026). Si dos cuadros del formato sirven, decide
 * el que se llama igual y el título que el proyecto puso encima; si siguen
 * empatados, no se adivina: va a revisar.
 */
export function cuadrosPorColumnas(
  parrafos: string[],
  indices: number[],
  vacios: Array<{ id: string; columnas: string[]; seccion: string }>,
): Array<{ indice: number; id: string; filas: string[][] }> {
  const out: Array<{ indice: number; id: string; filas: string[][] }> = [];
  const tomados = new Set<string>();
  for (const i of indices) {
    if (!esCuadro(parrafos[i])) continue;
    const titulo = sinNumeral(tituloAnterior(parrafos, i));
    const candidatos = vacios
      .filter((v) => !tomados.has(v.id))
      .map((v) => {
        const m = cuadroPorNombres(parrafos[i], v.columnas);
        if (!m) return null;
        const s = normal(v.seccion);
        const porTitulo = titulo.length > 3 && (s === titulo || s.includes(titulo) || titulo.includes(s)) ? 1 : 0;
        return { v, m, puntos: m.exactas * 2 + porTitulo };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null)
      .sort((a, b) => b.puntos - a.puntos);
    if (candidatos.length === 0 || (candidatos[1] && candidatos[1].puntos === candidatos[0].puntos)) continue;
    tomados.add(candidatos[0].v.id);
    out.push({ indice: i, id: candidatos[0].v.id, filas: candidatos[0].m.filas });
  }
  return out;
}

/** El nombre de una columna sin tildes, puntos ni «y/o»: «Cant.» = «cantidad». */
function clave(c: string): string {
  const n = normal(c).replace(/\by o\b/g, ' ').replace(/\s+/g, ' ').trim();
  return n === 'cant' ? 'cantidad' : n;
}

/** Lo que es un encabezado del proyecto y no contenido. */
export function esEncabezado(p: string): boolean {
  if (esCuadro(p)) return false;
  const sin = p.replace(NUMERAL_DE_SECCION, '').replace(/^[IVXLC]+\.\s+/, '').trim();
  return sin.length < 70 && (sin === sin.toUpperCase() || NUMERAL_DE_SECCION.test(p) || !/[.:;]$/.test(sin));
}

const normal = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** ¿Este texto ya está en `corpus`? Para un párrafo largo basta con dos de tres trozos. */
export function comprobadorDe(corpus: string): (s: string) => boolean {
  const todo = normal(corpus);
  return (s: string) => {
    const n = normal(s);
    if (n.length < 40) return n.length > 3 && todo.includes(n);
    // Tres ventanas: al principio, en medio y al final. Basta una, porque
    // el texto fijo lleva huecos («… en un plazo de ___ días») que cortan
    // la frase.
    const v = 40;
    const ventanas = [n.slice(0, v), n.slice(Math.floor(n.length / 2) - v / 2, Math.floor(n.length / 2) + v / 2), n.slice(-v)];
    return ventanas.filter((w) => todo.includes(w)).length >= 2;
  };
}

/** Un párrafo (o un cuadro: casi todas sus celdas) que ya está escrito en otra parte. */
export function yaEscrito(p: string, esta: (s: string) => boolean): boolean {
  if (esCuadro(p)) {
    // Sin la fila de títulos: «Cargo», «Cant.», «Tiempo de experiencia»
    // están en cualquier formato y hacían pasar por copiado un cuadro que
    // no llegó al Word (experiencia del coordinador, 17/12/2026).
    const [, ...cuerpo] = filasDeCuadro(p);
    const celdas = cuerpo.flat().filter((c) => normal(c).length > 3);
    return celdas.length > 0 && celdas.filter(esta).length / celdas.length >= 0.8;
  }
  return esta(p);
}

/**
 * Los párrafos con contenido que no fueron a ninguna parte: ni señalados
 * por número, ni copiados como texto en un campo, ni ya escritos en el
 * texto fijo del formato.
 *
 * El texto fijo cuenta: un TDR hecho ya con el formato nuevo trae la
 * confidencialidad, los vicios ocultos o la acreditación de la experiencia
 * tal cual, y el formato los pone solo. Repetirlos en «revisar» era ruido
 * (103 párrafos con el TDR del Sr. César, 17/12/2026).
 */
export function parrafosSinUbicar(
  parrafos: string[],
  usados: Set<number>,
  textosColocados: string[],
  textoFijo = '',
): number[] {
  const esta = comprobadorDe(`${textosColocados.join(' ')} ${textoFijo}`);
  const out: number[] = [];
  parrafos.forEach((p, i) => {
    if (usados.has(i) || esEncabezado(p)) return;
    if (!esCuadro(p) && p.length < 60) return;
    if (yaEscrito(p, esta)) return;
    out.push(i);
  });
  return out;
}

/** Los títulos de todas las secciones del formato, para no crear un propio que ya existe. */
export function titulosDelFormato(secciones: Array<{ titulo: string; subsecciones?: unknown[] }>): Set<string> {
  const out = new Set<string>();
  const recorrer = (ss: Array<{ titulo: string; subsecciones?: unknown[] }>) => {
    for (const s of ss) {
      out.add(normal(s.titulo));
      if (Array.isArray(s.subsecciones)) recorrer(s.subsecciones as Array<{ titulo: string; subsecciones?: unknown[] }>);
    }
  };
  recorrer(secciones);
  return out;
}

/** «Penalidad por mora» es la sección «Penalidad por mora» del formato, aunque cambie una tilde. */
export function esTituloDelFormato(titulo: string, titulos: Set<string>): boolean {
  const t = normal(titulo);
  if (t.length < 4) return false;
  for (const f of titulos) if (f === t || (f.length > 8 && (f.includes(t) || t.includes(f)))) return true;
  return false;
}

interface SeccionMinima {
  titulo: string;
  condicion?: string;
  bloques: Array<{ clase: string; id?: string; opciones?: Array<{ valor: string }> }>;
  subsecciones?: SeccionMinima[];
}

/** «1. Reajuste de los pagos», «C.3. Equipamiento estratégico» → el título solo. */
const sinNumeral = (t: string) => normal(t.replace(/^\s*(?:[A-Z]\.)?(?:[\dIVXLC]+[.)])*(?:\d+)?\s*[.)-]?\s+/, ''));

/**
 * Los apartados que el proyecto declara «No aplica» bajo su propio título.
 *
 * Un TDR hecho con el formato nuevo dice, debajo de «Reajuste de los
 * pagos», «Sistema de entrega» o «Personal no clave», solo «No aplica». El
 * modelo no lo veía como una decisión y el Word salía con «[PENDIENTE]» en
 * cuatro apartados que el área usuaria ya había resuelto (TDR de
 * mensajería del Sr. César, 17/12/2026). Lo decide el código: el título
 * tiene que ser el de la sección y lo siguiente, «No aplica» y nada más.
 */
export function noAplicaDelProyecto(
  parrafos: string[],
  secciones: SeccionMinima[],
): { condiciones: Map<string, string>; opciones: Record<string, string> } {
  const porTitulo = new Map<string, SeccionMinima>();
  const recorrer = (ss: SeccionMinima[]) => {
    for (const s of ss) {
      const k = normal(s.titulo);
      if (!porTitulo.has(k)) porTitulo.set(k, s);
      recorrer(s.subsecciones ?? []);
    }
  };
  recorrer(secciones);
  const condiciones = new Map<string, string>();
  const opciones: Record<string, string> = {};
  parrafos.forEach((p, i) => {
    const siguiente = parrafos[i + 1];
    if (!siguiente || !/^no aplica\.?$/i.test(siguiente.trim()) || esCuadro(p) || p.length > 90) return;
    const s = porTitulo.get(sinNumeral(p));
    if (!s) return;
    if (s.condicion) {
      condiciones.set(s.condicion, s.titulo);
      return;
    }
    const opcion = s.bloques.find((b) => b.clase === 'opcion' && b.opciones?.some((o) => o.valor === 'no_aplica'));
    if (opcion?.id) {
      opciones[opcion.id] = 'no_aplica';
      return;
    }
    // Una sección sin interruptor propio apaga los de sus hijas: «C.2.
    // Calificaciones del personal clave: No aplica» vale para la formación
    // académica y la capacitación, que sí lo tienen.
    for (const h of s.subsecciones ?? []) if (h.condicion) condiciones.set(h.condicion, h.titulo);
  });
  return { condiciones, opciones };
}
