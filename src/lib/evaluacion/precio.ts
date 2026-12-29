/**
 * El precio de la oferta (Anexo N° 6): cantidad × precio unitario, total en
 * números y total en letras, cuadrados por código.
 *
 * POR QUÉ
 *
 * César, documento 15 (17/10/2026), LP Abreviada N° 005-2026-MDK/OC-2:
 *   · EDDU CONTRATISTAS ofertó 7 095 m³ a S/ 46.00, que son S/ 326 370.00
 *     —eso dice la fila—, pero el TOTAL y las letras dicen S/ 346 370.00.
 *     A-LexIA la admitió. César: debió no admitirse. Las bases dicen que
 *     ante la discrepancia entre números y letras prevalecen las letras,
 *     «pero en este caso no se podría indicar ello, dado que si prevalece
 *     letras, se estaría modificando el precio unitario»; las letras solo
 *     prevalecen si el precio unitario no cambia.
 *   · POZO HCJ: se observó un «error material» en las letras que era de la
 *     transcripción del escaneo (ver `lectura-visual.ts`).
 * Las cuentas no las hace el modelo: él solo copia lo que se lee en el
 * anexo, de la imagen cuando la oferta es un escaneo.
 *
 * Desde el 11/12/2026 la incongruencia depende de la MODALIDAD DE PAGO.
 * César, respuesta a la pregunta 5: «SÍ, ES OBLIGATORIO DISTINGUIR SEGÚN
 * LA MODALIDAD DE PAGO. Continuar aplicando una regla rígida de "no
 * admisión automática en todos los casos" vulnera directamente el
 * artículo 78.3 del Reglamento». Con el doc 22:
 *   · precios unitarios: los evaluadores rectifican la operación de oficio
 *     (art. 78.3), conservan los precios unitarios, recalculan el total con
 *     los datos originales y lo registran en el acta. El total rectificado
 *     es la oferta (Resolución N° 04299-2026-TCP-S2);
 *   · suma alzada: el 78.3 no habilita reemplazar el precio global por la
 *     suma del desglose: no se admite (el caso de EDDU del doc 15);
 *   · mixta, tarifas, porcentajes o sin leer: decide el comité.
 *
 * El presupuesto de una OBRA se cuadra de otra forma (13/12/2026): la suma
 * de las partidas es el costo directo, y al total se llega sumando gastos
 * generales, utilidad e IGV. Comparar las partidas con el total dejó fuera
 * a los cuatro postores de la prueba con las Bases de la LP Abreviada de
 * Obras N° 01-2026/GOB.REG.HVCA/C-2.
 *
 * A PRECIOS UNITARIOS, con la respuesta 16 de César (29/12/2026) y las
 * resoluciones leídas ese día en la biblioteca. Los precios unitarios no se
 * tocan nunca, y cada diferencia tiene su clase:
 *   · la operación mal hecha la corrigen los evaluadores (78.3; Resolución N°
 *     601-2025-TCE-S5, del régimen anterior);
 *   · las letras que no forman un número no son otro precio: si cantidad por
 *     precio unitario confirma el total en números, es un error material y la
 *     oferta vale (Resolución N° 6589-2026-TCP-S3);
 *   · las letras que dicen otro monto, cuando los números son la suma: es
 *     incongruente, porque hacerlas valer cambiaría los precios (Resoluciones
 *     N° 9409-2026-TCP-S1 y N° 9810-2026-TCP-S2). Otra Sala hizo valer las
 *     letras aunque solo faltaba «mil» (N° 4623-2026-TCP-S6): se dice, y si
 *     solo falta esa palabra decide el comité;
 *   · dos anexos con distinto precio unitario para lo mismo: no se elige uno
 *     (Resolución N° 9810-2026-TCP-S2).
 */
import { generateText } from 'ai';
import { fastModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { avisoDeBienes, bienesSinOfertar, conOtraUnidad, leerListaDeBienes, omisionComprobada } from './bienes-de-la-oferta';
import type { FichaRequisito, ResultadoPostor } from './etapas';
import { hallazgosEnTexto, pideVerificar, revisarOfertaEconomica, type UnidadDistinta } from './hallazgos-de-la-oferta';
import { paginasDonde, preguntarALasPaginas, type LectorDePaginas } from './lectura-visual';
import { defectoDeLasLetras, faltaLaPalabraMil } from './letras-del-monto';

// ───────────────────────── números en letras ─────────────────────────

const UNIDADES: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22,
  veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28,
  veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
};
const CENTENAS: Record<string, number> = {
  cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, trecientos: 300,
  cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600,
  setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900,
};
const DECENA_FUNDIDA: Record<string, number> = {
  veinti: 20, treinti: 30, cuarenti: 40, cincuenti: 50, sesenti: 60, setenti: 70, ochenti: 80, noventi: 90,
};
/** Palabras que acompañan al monto y no lo cambian. */
const NEUTRAS = new Set(['y', 'con', 'soles', 'sol', 'nuevos', 'nuevo', 'de', 'en', 'pen', 's', 'son', 'exactos', 'cts', 'centimos']);

/**
 * «Trescientos cuarenta y seis mil trescientos setenta con 00/100» →
 * 346370. Admite las formas fundidas de las ofertas («sesentinueve»,
 * «treintidos»). Devuelve null si encuentra una palabra que no es un
 * número: mejor no saber el monto que inventarlo.
 */
export function numeroEnLetras(texto: string): number | null {
  let t = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let centimos = 0;
  const fraccion = t.match(/(\d{1,2})\s*\/\s*100/);
  if (fraccion) {
    centimos = Number(fraccion[1]) / 100;
    t = t.slice(0, fraccion.index);
  } else if (/\b[cs]entimos?\b/.test(t)) {
    // «…cincuenta y dos con sesenta y dos céntimos» se leía 278 314 en vez
    // de 278 252.62: los céntimos sumaban como soles y la oferta parecía
    // incongruente (oferta de medicamentos, 14/12/2026). También «sentimos»,
    // como lo escribió ese postor.
    const enPalabras = t.match(/\b(?:con|soles\s+y|sol\s+y)\s+([a-z0-9\s]+?)\s*\/?\s*[cs]entimos?\b/);
    const dicho = enPalabras?.[1].replace(/^.*\bcon\s+/, '').trim() ?? '';
    const valor = /^\d{1,2}$/.test(dicho) ? Number(dicho) : dicho ? numeroEnLetras(dicho) : null;
    if (valor === null || valor >= 100) return null;
    centimos = valor / 100;
    t = t.slice(0, enPalabras!.index);
  }
  t = t.replace(/[^a-z\s]/g, ' ');
  const palabras: string[] = [];
  for (const w of t.split(/\s+/).filter(Boolean)) {
    const fundida = w.match(/^(veinti|treinti|cuarenti|cincuenti|sesenti|setenti|ochenti|noventi)(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)$/);
    if (fundida && !(w in UNIDADES)) palabras.push(String(DECENA_FUNDIDA[fundida[1]]), fundida[2]);
    else palabras.push(w);
  }
  let total = 0;
  let actual = 0;
  let algo = false;
  for (const w of palabras) {
    if (NEUTRAS.has(w)) continue;
    if (/^\d+$/.test(w)) {
      actual += Number(w);
      algo = true;
    } else if (w in UNIDADES) {
      actual += UNIDADES[w];
      algo = true;
    } else if (w in CENTENAS) {
      actual += CENTENAS[w];
      algo = true;
    } else if (w === 'mil') {
      actual = (actual || 1) * 1000;
      algo = true;
    } else if (w === 'millon' || w === 'millones') {
      total += (actual || 1) * 1_000_000;
      actual = 0;
      algo = true;
    } else {
      return null;
    }
    // «… mil» cierra un grupo: lo que siga son centenas sueltas.
    if (w === 'mil') {
      total += actual;
      actual = 0;
    }
  }
  if (!algo) return null;
  return Math.round((total + actual + centimos) * 100) / 100;
}

// ───────────────────────── el juicio ─────────────────────────

export interface ItemDePrecio {
  descripcion?: string;
  unidad?: string;
  cantidad: number | null;
  /** `null` es una casilla sin precio; 0 es un cero escrito (César, doc 32, 28/12/2026). */
  precioUnitario: number | null;
  subtotal: number | null;
}

/** Un componente del resumen del presupuesto: edificación, mobiliario, plan de contingencia… */
export interface ComponenteDeObra {
  nombre?: string;
  costoDirecto: number | null;
  gastosGenerales: number | null;
  utilidad: number | null;
  igv: number | null;
  /** Los porcentajes que declara la oferta, si los escribe. */
  gastosGeneralesPct?: number | null;
  utilidadPct?: number | null;
}

export interface AnexoDePrecio {
  pagina?: number;
  items: ItemDePrecio[];
  totalEnNumeros: number | null;
  /** Literal, tal como se lee: «Trescientos cuarenta y seis mil…». */
  totalEnLetras: string;
  /** El anexo es un presupuesto de obra: costo directo, gastos generales, utilidad e IGV. */
  presupuesto?: ComponenteDeObra[];
  /** Se leyeron todas las partidas: solo entonces se suman contra el costo directo. */
  partidasCompletas?: boolean;
  /**
   * Los montos leídos constan tal cual en el texto de la oferta: la lectura
   * de la imagen y la transcripción coinciden. false: un número mal leído no
   * puede dejar fuera a un postor, y lo coteja el comité.
   */
  corroborado?: boolean;
  /** El monto en letras está tal cual en el texto de la oferta, o se repite ahí en números. */
  letrasEnElTexto?: boolean;
  /** El postor declara que su oferta no incluye el IGV (exoneración). */
  sinIgv?: boolean;
}

export type EstadoDelPrecio = 'conforme' | 'prevalecen_letras' | 'incongruente' | 'partidas_por_revisar' | 'indeterminado' | 'error_material' | 'letras_defectuosas';

export interface JuicioDelPrecio {
  estado: EstadoDelPrecio;
  /** Σ cantidad × precio unitario, si hay ítems con ambos datos. */
  suma: number | null;
  letras: number | null;
  detalle: string;
  /** Las letras dirían el total en números si no faltara la palabra «mil». */
  faltaMil?: boolean;
}

const fmt = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const igual = (a: number, b: number) => Math.abs(a - b) <= 0.05;

/** Redondeos del resumen de un presupuesto: cada monto va a dos decimales. */
const REDONDEO_DE_OBRA = 1;

/**
 * El presupuesto de obra: costo directo + gastos generales + utilidad + IGV
 * debe dar el monto en letras, y las partidas deben dar el costo directo.
 *   · El resumen no da el total: incongruencia, que se resuelve según la
 *     modalidad de pago como en los demás objetos.
 *   · Las partidas no dan el costo directo: al comité. César no ha dicho
 *     qué corresponde en una obra, y los precios unitarios se redondean.
 *   · Falta algún monto del resumen: no se sabe, y no se acusa.
 */
function juzgarPresupuesto(a: AnexoDePrecio, letras: number, donde: string): JuicioDelPrecio {
  const numeros = a.totalEnNumeros;
  const c = a.presupuesto ?? [];
  const completo =
    c.length > 0 && c.every((x) => x.costoDirecto !== null && x.gastosGenerales !== null && x.utilidad !== null && (x.igv !== null || a.sinIgv));
  if (!completo) {
    if (numeros !== null && !igual(letras, numeros)) {
      return {
        estado: 'prevalecen_letras',
        suma: null,
        letras,
        detalle: `En el Anexo N° 6${donde} el total en números (${fmt(numeros)}) no coincide con el de letras (${fmt(letras)}); prevalece el monto en letras.`,
      };
    }
    return { estado: 'indeterminado', suma: null, letras, detalle: `No se pudo leer completo el resumen del presupuesto del Anexo N° 6${donde}.` };
  }
  const total = c.reduce((s, x) => s + x.costoDirecto! + x.gastosGenerales! + x.utilidad! + (x.igv ?? 0), 0);
  const cuenta = c
    .map(
      (x) =>
        `${c.length > 1 && x.nombre ? `${x.nombre}: ` : ''}costo directo ${fmt(x.costoDirecto!)} + gastos generales ${fmt(x.gastosGenerales!)} + utilidad ${fmt(x.utilidad!)}${x.igv !== null ? ` + IGV ${fmt(x.igv)}` : ' (sin IGV)'}`,
    )
    .join('; ');
  if (Math.abs(total - letras) > REDONDEO_DE_OBRA) {
    const detalle =
      `En el Anexo N° 6${donde}, el resumen del presupuesto da ${cuenta} = ${fmt(total)}; ` +
      `el total en números dice ${numeros !== null ? fmt(numeros) : 'otro monto'} y en letras «${a.totalEnLetras.trim()}» (${fmt(letras)}).`;
    // Un dígito mal leído no puede dejar fuera a un postor.
    if (!a.corroborado) return { estado: 'partidas_por_revisar', suma: null, letras, detalle: `${detalle} No se pudo confirmar la lectura de todos esos montos: el comité los coteja con el anexo.` };
    return { estado: 'incongruente', suma: null, letras, detalle };
  }
  const deMas: string[] = [];
  const filas = a.items.filter((i) => i.cantidad !== null && i.precioUnitario !== null);
  for (const i of filas) {
    if (i.subtotal === null) continue;
    const producto = i.cantidad! * i.precioUnitario!;
    // El precio unitario y el metrado van redondeados a dos decimales.
    if (Math.abs(producto - i.subtotal) > 0.005 * (i.cantidad! + i.precioUnitario!) + 0.05)
      deMas.push(`${i.descripcion ? `«${i.descripcion}»: ` : ''}${i.cantidad!.toLocaleString('es-PE')} × ${fmt(i.precioUnitario!)} = ${fmt(producto)}, y la fila dice ${fmt(i.subtotal)}`);
  }
  if (a.partidasCompletas && filas.length) {
    const directo = c.reduce((s, x) => s + x.costoDirecto!, 0);
    const partidas = filas.reduce((s, i) => s + (i.subtotal ?? i.cantidad! * i.precioUnitario!), 0);
    if (Math.abs(partidas - directo) > Math.max(REDONDEO_DE_OBRA, filas.length * 0.05)) deMas.push(`las partidas suman ${fmt(partidas)} y el costo directo dice ${fmt(directo)}`);
  }
  const cuadra = `En el Anexo N° 6${donde} el resumen del presupuesto (${cuenta}) da el total en letras «${a.totalEnLetras.trim()}» (${fmt(letras)})`;
  if (deMas.length) {
    return {
      estado: 'partidas_por_revisar',
      suma: null,
      letras,
      detalle: `${cuadra}, pero hay partidas que no cuadran: ${deMas.slice(0, 8).join('; ')}${deMas.length > 8 ? `; y ${deMas.length - 8} más` : ''}. El comité determina si la diferencia es un redondeo o afecta el contenido de la oferta.`,
    };
  }
  if (numeros !== null && Math.abs(letras - numeros) > 0.05) {
    return { estado: 'prevalecen_letras', suma: null, letras, detalle: `${cuadra}; el total en números dice ${fmt(numeros)}: prevalece el monto en letras.` };
  }
  return { estado: 'conforme', suma: null, letras, detalle: `${cuadra}${numeros !== null ? ' y coincide con el total en números' : ''}.` };
}

/**
 * ¿La diferencia entre el total y cantidad × precio unitario es solo el
 * redondeo de los precios unitarios?
 *
 * Las bases estándar lo permiten: «El precio total de la oferta y los
 * subtotales que lo componen son expresados con dos decimales. Los precios
 * unitarios pueden ser expresados con más de dos decimales». Una oferta de
 * 34 medicamentos decía 100 × 7.23 = 722.50 (el precio es 7.225) en tres
 * filas: el total era la suma exacta de las filas y la regla la habría
 * dejado fuera por S/ 1.05 (14/12/2026).
 *
 * null: no es un redondeo. `cuadra` es false si el anexo no trae el total de
 * cada fila: la diferencia cabe en el redondeo, pero no se puede comprobar.
 */
function redondeoDeLosUnitarios(filas: ItemDePrecio[], letras: number | null): { cuadra: boolean; detalle: string } | null {
  if (letras === null || filas.length === 0) return null;
  // Lo que puede mover el total un precio unitario escrito con dos decimales.
  const margen = (i: ItemDePrecio) => i.cantidad! * 0.005 + 0.011;
  if (filas.some((i) => i.subtotal === null)) {
    const suma = filas.reduce((s, i) => s + i.cantidad! * i.precioUnitario!, 0);
    return Math.abs(suma - letras) <= filas.reduce((s, i) => s + margen(i), 0) ? { cuadra: false, detalle: '' } : null;
  }
  if (!igual(filas.reduce((s, i) => s + i.subtotal!, 0), letras)) return null;
  const distintas = filas.filter((i) => !igual(i.cantidad! * i.precioUnitario!, i.subtotal!));
  if (distintas.some((i) => Math.abs(i.cantidad! * i.precioUnitario! - i.subtotal!) > margen(i))) return null;
  const ejemplo = distintas[0];
  return {
    cuadra: true,
    detalle: ejemplo
      ? `En ${distintas.length === 1 ? 'una fila' : `${distintas.length} filas`} cantidad por precio unitario difiere en céntimos porque el precio unitario se escribió redondeado a dos decimales (${ejemplo.cantidad!.toLocaleString('es-PE')} × ${fmt(ejemplo.precioUnitario!)}, y la fila dice ${fmt(ejemplo.subtotal!)}): no es una incongruencia, las Bases permiten precios unitarios con más de dos decimales.`
      : 'Las diferencias son de redondeo.',
  };
}

/** «las 34 filas suman S/ 276,852.62 y el total dice S/ 278,252.62: S/ 1,400.00 de más». */
function lasFilas(filas: ItemDePrecio[], porUnitario: number, total: number): string {
  // El total de cada fila es el dato exacto; el producto arrastra el redondeo.
  const suma = filas.every((i) => i.subtotal !== null) ? Math.round(filas.reduce((s, i) => s + i.subtotal!, 0) * 100) / 100 : porUnitario;
  const resta = Math.round((total - suma) * 100) / 100;
  if (Math.abs(resta) <= 0.05) return `las ${filas.length} filas suman ${fmt(suma)}, igual que el total, pero en alguna la cantidad por el precio unitario no da el monto de la fila`;
  return `las ${filas.length} filas suman ${fmt(suma)} y el total dice ${fmt(total)}: ${fmt(Math.abs(resta))} de ${resta > 0 ? 'más' : 'menos'}`;
}

/**
 * El monto en letras no es un número: no hay dos precios que comparar. Si el
 * resto del anexo confirma el total en números, es un error material y no
 * cambia nada (Resolución N° 6589-2026-TCP-S3). Con unos céntimos imposibles
 * («00/200») otra Sala no admitió la oferta (Resolución N°
 * 1763-2025-TCE-S6): decide el comité.
 */
function juzgarLetrasDefectuosas(a: AnexoDePrecio, defecto: 'orden' | 'fraccion'): JuicioDelPrecio {
  const donde = a.pagina ? ` (página ${a.pagina})` : '';
  const j = a.totalEnNumeros !== null ? juzgarConLetras(a, a.totalEnNumeros) : null;
  const confirma = j?.estado === 'conforme' && a.corroborado !== false && (j.suma !== null || !!a.presupuesto?.length);
  const dice = `En el Anexo N° 6${donde} el monto en letras, «${a.totalEnLetras.trim()}», ${defecto === 'fraccion' ? 'escribe los céntimos sobre una cantidad que no es cien' : 'no forma un número: hay una palabra fuera de lugar o repetida'}`;
  if (defecto === 'orden' && confirma) {
    return {
      estado: 'error_material',
      suma: j!.suma,
      letras: null,
      detalle: `${dice}. No es un segundo precio, y ${a.presupuesto?.length ? 'el resumen del presupuesto' : 'la cantidad por el precio unitario'} confirma el total en números, ${fmt(a.totalEnNumeros!)}: es un error material que no cambia la oferta y no hace falta pedir que lo corrija (Resolución N° 6589-2026-TCP-S3).`,
    };
  }
  return {
    estado: 'letras_defectuosas',
    suma: j?.suma ?? null,
    letras: null,
    detalle: `${dice}. ${confirma ? `Las cuentas del anexo dan el total en números, ${fmt(a.totalEnNumeros!)}` : 'Lo que se leyó del anexo no confirma el total en números'}. Hay dos criterios: si el precio se identifica sin duda con las cantidades y sus precios, es un error material (Resolución N° 6589-2026-TCP-S3); si la expresión deja en duda el precio, no se subsana y la oferta no se admite (Resolución N° 1763-2025-TCE-S6, del régimen anterior, por unos céntimos escritos «00/200»). El comité decide y lo motiva.`,
  };
}

export function juzgarPrecio(a: AnexoDePrecio): JuicioDelPrecio {
  const defecto = defectoDeLasLetras(a.totalEnLetras);
  if (defecto) return juzgarLetrasDefectuosas(a, defecto);
  const j = juzgarConLetras(a, a.totalEnLetras ? numeroEnLetras(a.totalEnLetras) : null);
  const n = a.totalEnNumeros;
  const confirmado = j.estado === 'incongruente' && n !== null && juzgarConLetras(a, n).estado === 'conforme';
  return confirmado && faltaLaPalabraMil(a.totalEnLetras, n!, numeroEnLetras) ? { ...j, faltaMil: true } : j;
}

function juzgarConLetras(a: AnexoDePrecio, letras: number | null): JuicioDelPrecio {
  const conDatos = a.items.filter((i) => typeof i.cantidad === 'number' && typeof i.precioUnitario === 'number');
  const suma =
    conDatos.length > 0 && conDatos.length === a.items.length
      ? Math.round(conDatos.reduce((s, i) => s + i.cantidad! * i.precioUnitario!, 0) * 100) / 100
      : null;
  const numeros = a.totalEnNumeros;
  const donde = a.pagina ? ` (página ${a.pagina})` : '';
  const redondeo = redondeoDeLosUnitarios(conDatos, letras);

  if (letras === null) {
    // Sin las letras queda el total en números: si las filas no lo dan, se dice.
    const porNumeros = a.presupuesto || numeros === null || suma === null || igual(suma, numeros) ? null : redondeoDeLosUnitarios(conDatos, numeros);
    if (!a.presupuesto && numeros !== null && suma !== null && !igual(suma, numeros) && !porNumeros) {
      return {
        estado: 'partidas_por_revisar',
        suma,
        letras,
        detalle: `En el Anexo N° 6${donde}, ${lasFilas(conDatos, suma, numeros)}; no se pudo leer con certeza el total en letras. El comité coteja el anexo.`,
      };
    }
    return { estado: 'indeterminado', suma, letras, detalle: `No se pudo leer con certeza el total en letras del Anexo N° 6${donde}.` };
  }
  if (a.presupuesto) return juzgarPresupuesto(a, letras, donde);
  // Con 34 medicamentos, la multiplicación de cada fila no la lee nadie.
  const filas = conDatos.length > 6
    ? `${conDatos.length} filas, que suman ${fmt(suma ?? 0)}`
    : conDatos.map((i) => `${i.cantidad!.toLocaleString('es-PE')} × ${fmt(i.precioUnitario!)} = ${fmt(i.cantidad! * i.precioUnitario!)}`).join('; ');

  if (suma !== null && !igual(letras, suma) && conDatos.length === a.items.length && redondeo) {
    if (redondeo.cuadra) {
      return {
        estado: numeros !== null && !igual(letras, numeros) ? 'prevalecen_letras' : 'conforme',
        suma: letras,
        letras,
        detalle: `En el Anexo N° 6${donde} el total en letras «${a.totalEnLetras.trim()}» (${fmt(letras)}) es la suma de los totales de cada fila. ${redondeo.detalle}`,
      };
    }
    return { estado: 'indeterminado', suma, letras, detalle: `En el Anexo N° 6${donde} el total (${fmt(letras)}) difiere de cantidad por precio unitario (${fmt(suma)}) en lo que puede ser el redondeo de los precios unitarios a dos decimales.` };
  }
  if (suma !== null && !igual(letras, suma)) {
    if (a.corroborado === false) {
      return {
        estado: 'partidas_por_revisar',
        suma,
        letras,
        detalle: `En el Anexo N° 6${donde}, ${lasFilas(conDatos, suma, letras)}. No se pudo confirmar la lectura de todos los montos de las filas: el comité los coteja con el anexo.`,
      };
    }
    return {
      estado: 'incongruente',
      suma,
      letras,
      detalle:
        `En el Anexo N° 6${donde}, ${conDatos.length > 6 ? lasFilas(conDatos, suma, letras) : `cantidad por precio unitario da ${filas}${conDatos.length > 1 ? ` (suma ${fmt(suma)})` : ''}`}; ` +
        `el total en números dice ${numeros !== null ? fmt(numeros) : 'otro monto'} y en letras «${a.totalEnLetras.trim()}» (${fmt(letras)}). ` +
        `Hacer prevalecer las letras cambiaría el precio unitario ofertado, de modo que no es un error que se corrija aplicando esa regla: ` +
        `es una incongruencia en el precio que no permite saber cuál es la oferta, y corregirla alteraría su contenido esencial.`,
    };
  }
  if (numeros !== null && !igual(letras, numeros)) {
    return {
      estado: 'prevalecen_letras',
      suma,
      letras,
      detalle:
        `En el Anexo N° 6${donde} el total en números (${fmt(numeros)}) no coincide con el de letras (${fmt(letras)}); ` +
        `${suma !== null ? `las letras coinciden con cantidad por precio unitario (${filas}), así que ` : ''}prevalece el monto en letras sin cambiar el precio unitario.`,
    };
  }
  return {
    estado: 'conforme',
    suma,
    letras,
    detalle: `En el Anexo N° 6${donde} el total en letras «${a.totalEnLetras.trim()}» (${fmt(letras)}) coincide con el total en números${suma !== null ? ` y con cantidad por precio unitario (${filas})` : ''}.`,
  };
}

// ───────────────────────── la modalidad de pago ─────────────────────────

export type ModalidadDePago = 'suma_alzada' | 'precios_unitarios' | 'tarifas' | 'porcentajes' | 'mixta';

const NOMBRE_MODALIDAD: Record<ModalidadDePago, string> = {
  suma_alzada: 'suma alzada',
  precios_unitarios: 'precios unitarios',
  tarifas: 'tarifas',
  porcentajes: 'porcentajes',
  mixta: 'esquema mixto',
};

/**
 * La modalidad de pago de las Bases: «El contrato se rige por la modalidad
 * de pago de precios unitarios, de conformidad con el artículo 130»; en las
 * del régimen anterior, «sistema de contratación a suma alzada». Si
 * nombran más de una, es mixta; si ninguna, null. Las instrucciones del
 * estándar («SI LA MODALIDAD DE PAGO ES A SUMA ALZADA») no cuentan, ni las
 * notas que quedan en los anexos: «En caso de la contratación de bienes bajo
 * la modalidad de pago de precios unitarios incluir el siguiente anexo» hacía
 * que cualquier base de bienes que las conservara pareciera de esquema mixto
 * (14/12/2026).
 */
export function modalidadDePago(textoBases: string): ModalidadDePago | null {
  const t = textoBases.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
  const halladas = new Set<ModalidadDePago>();
  const rx = /(?:modalidad de pago|sistema de contratacion|se rige por la modalidad)\s*:?\s*(?:de |a |por |en )?(?:la |el )?(suma alzada|precios unitarios|tarifas?|porcentajes?|esquema mixto|mixt[oa])/g;
  for (const m of t.matchAll(rx)) {
    const v = m[1];
    const antes = t.slice(Math.max(0, m.index! - 160), m.index!);
    const despues = t.slice(m.index! + m[0].length, m.index! + m[0].length + 90);
    if (/\ben caso (?:de |que |se |la |el )[^.:]*$/.test(antes) || /^[^.]*\bincluir el siguiente anexo/.test(despues)) continue;
    halladas.add(v === 'suma alzada' ? 'suma_alzada' : v === 'precios unitarios' ? 'precios_unitarios' : v.startsWith('tarifa') ? 'tarifas' : v.startsWith('porcentaje') ? 'porcentajes' : 'mixta');
  }
  if (halladas.size === 0) return null;
  if (halladas.size > 1 || halladas.has('mixta')) return 'mixta';
  return [...halladas][0];
}

/**
 * El monto de la oferta con la rectificación del art. 78.3, si la hubo en
 * la admisión: el total rectificado es la oferta que se evalúa.
 */
export function ofertaRectificada<T extends { monto: number; moneda: string; cita: string }>(postor: ResultadoPostor | undefined, oferta: T | null): T | { monto: number; moneda: string; cita: string } | null {
  const f = [...(postor?.etapas.find((e) => e.etapa === 'admision')?.fichas ?? []), ...(postor?.precioDeLaOferta ? [postor.precioDeLaOferta] : [])].find(
    (x) => typeof x.montoRectificado === 'number',
  );
  // En una nueva ronda la oferta guardada ya es la rectificada.
  if (!f?.montoRectificado || (oferta && Math.round(oferta.monto * 100) === Math.round(f.montoRectificado * 100))) return oferta;
  return {
    monto: f.montoRectificado,
    moneda: oferta?.moneda ?? 'PEN',
    cita: `Anexo N° 6, ${f.razonDelMonto ?? 'total rectificado por los evaluadores (art. 78.3 del Reglamento)'}: ${fmt(f.montoRectificado)}${oferta ? `; el anexo decía ${fmt(oferta.monto)}` : ''}`,
  };
}

// ───────────────────────── la lectura ─────────────────────────

const LEER = `Lees el ANEXO N° 6 «PRECIO DE LA OFERTA» de una oferta en un procedimiento de selección del Estado peruano. Puede haber más de un Anexo N° 6 (por ejemplo, uno en la oferta técnica y otro en la económica): lista cada uno.
Copia EXACTAMENTE lo que se lee, sin corregir ni completar:
· "items": cada fila de la tabla con su cantidad, su precio unitario y su total (subtotal), en números sin separador de miles, y su unidad de medida tal como está escrita. Si una columna no existe o la casilla está vacía, null; pon 0 solo si el anexo tiene escrito un cero.
· "totalEnNumeros": la fila TOTAL de la tabla (o el monto total ofertado en números).
· "totalEnLetras": la frase del monto en letras, literal («Trescientos cuarenta y seis mil trescientos setenta con 00/100»). Si una palabra no se distingue con certeza, escribe [ilegible] en su lugar.
Devuelve SOLO JSON: {"anexos": [{"pagina": 0, "items": [{"descripcion": "", "unidad": "", "cantidad": null, "precioUnitario": null, "subtotal": null}], "totalEnNumeros": 0, "totalEnLetras": ""}]}`;

const LEER_OBRA = `
ESTE ANEXO ES UN PRESUPUESTO DE OBRA. Además:
· "items": solo las PARTIDAS con metrado y precio unitario; no los títulos ni sus subtotales. Si son más de 60, deja "items": [] y pon "partidasOmitidas": true.
· "presupuesto": un elemento por cada componente del RESUMEN DEL PRESUPUESTO (edificación o infraestructura, mobiliario, equipamiento, plan de contingencia…), con su costo directo, sus gastos generales, su utilidad y su IGV, en números. Si el resumen escribe el porcentaje de los gastos generales o de la utilidad, cópialo en "gastosGeneralesPct" y "utilidadPct" con todos sus decimales. Lo que no se lea, null: no lo calcules.
· "totalEnNumeros": el monto ofertado, con IGV.
· "noIncluyeIgv": true solo si el postor declara que su oferta no incluye el IGV por una exoneración.
Agrega esos campos a cada anexo: {"pagina": 0, "items": [], "partidasOmitidas": false, "presupuesto": [{"nombre": "", "costoDirecto": 0, "gastosGenerales": 0, "utilidad": 0, "igv": 0, "gastosGeneralesPct": null, "utilidadPct": null}], "noIncluyeIgv": false, "totalEnNumeros": 0, "totalEnLetras": ""}`;

const MARCA_ANEXO_6 = /ANEXO\s+N?[°º.]?\s*0?6\b[\s\S]{0,80}OFERTA\s+ECON[ÓO]MICA|ANEXO\s+N?[°º.]?\s*0?6\b[\s\S]{0,300}PRECIO\s+DE\s+LA\s+OFERTA|PRECIO\s+DE\s+LA\s+OFERTA|el\s+precio\s+de\s+(?:la|mi|nuestra)\s+oferta\s+(?:es|corresponde|asciende)/i;

/**
 * El modelo pone 0 donde no hay columna: si ninguna fila tiene precio
 * unitario, no es que todos sean cero. Y una fila con total no tiene un
 * precio unitario de cero.
 */
export function cerosDeVerdad(items: ItemDePrecio[]): ItemDePrecio[] {
  const alguno = (k: 'precioUnitario' | 'subtotal') => items.some((i) => (i[k] ?? 0) > 0);
  const [pu, st] = [alguno('precioUnitario'), alguno('subtotal')];
  return items.map((i) => ({
    ...i,
    precioUnitario: i.precioUnitario === 0 && (!pu || (i.subtotal ?? 0) > 0) ? null : i.precioUnitario,
    subtotal: i.subtotal === 0 && (!st || (i.precioUnitario ?? 0) > 0) ? null : i.subtotal,
  }));
}

function anexos(o: Record<string, unknown> | null): AnexoDePrecio[] {
  const lista = Array.isArray(o?.anexos) ? (o!.anexos as Array<Record<string, unknown>>) : [];
  const num = (v: unknown) => {
    const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d.]/g, ''));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  // El cero escrito se distingue de la casilla vacía (César, doc 32).
  const conCero = (v: unknown) => (v !== null && v !== undefined && /^\s*(?:s\/\.?\s*)?0+(?:[.,]0+)?\s*$/i.test(String(v)) ? 0 : num(v));
  return lista
    .map((a) => ({
      pagina: num(a.pagina) ?? undefined,
      items: cerosDeVerdad(
        (Array.isArray(a.items) ? (a.items as Array<Record<string, unknown>>) : []).map((i) => ({
          descripcion: i.descripcion ? String(i.descripcion) : undefined,
          ...(i.unidad ? { unidad: String(i.unidad).trim() } : {}),
          cantidad: num(i.cantidad),
          precioUnitario: conCero(i.precioUnitario),
          subtotal: conCero(i.subtotal),
        })),
      ),
      totalEnNumeros: num(a.totalEnNumeros),
      totalEnLetras: String(a.totalEnLetras ?? '').trim(),
    }))
    .filter((a) => a.totalEnLetras || a.totalEnNumeros !== null);
}

/** Si esas páginas son un presupuesto de obra y no una tabla de precios. */
export const esPresupuestoDeObra = (t: string) => /costo\s+directo/i.test(t) && /gastos\s+generales/i.test(t);

const MAX_PAGINAS_DE_PRESUPUESTO = 20;

/**
 * El presupuesto de una obra ocupa varias hojas, y solo la primera (el
 * título) y la última (el monto en letras) llevan la marca del anexo: se
 * completan las de en medio. Igual una lista de bienes de tres hojas: sin la
 * de en medio, las filas leídas no dan el total y la oferta parecería
 * incongruente (14/12/2026).
 */
const MAX_PAGINAS_DE_LISTA = 12;
export function conLasDeEnMedio(paginas: number[], porPagina: Map<number, string>): number[] {
  const todas = new Set(paginas);
  paginas.slice(1).forEach((fin, i) => {
    const ini = paginas[i];
    if (fin - ini < 2 || fin - ini > MAX_PAGINAS_DE_PRESUPUESTO) return;
    const medio = Array.from({ length: fin - ini + 1 }, (_, k) => ini + k);
    const montos = (n: number) => (porPagina.get(n)?.match(/\d[.,]\d{2}\b/g) ?? []).length;
    const lista = fin - ini <= MAX_PAGINAS_DE_LISTA && medio.slice(1, -1).every((n) => montos(n) >= 10);
    if (lista || esPresupuestoDeObra(medio.map((n) => porPagina.get(n) ?? '').join('\n'))) medio.forEach((n) => todas.add(n));
  });
  return [...todas].sort((a, b) => a - b);
}

/** Los datos del presupuesto de obra que trae la lectura, si lo es. */
export function conPresupuesto(a: AnexoDePrecio, crudo: Record<string, unknown> | undefined, texto: string, seguidas: boolean): AnexoDePrecio {
  const num = (v: unknown) => {
    if (v === null || v === undefined || v === '') return null;
    const n = typeof v === 'number' ? v : Number(String(v).replace(/[^\d.]/g, ''));
    return Number.isFinite(n) ? n : null;
  };
  const presupuesto = (Array.isArray(crudo?.presupuesto) ? (crudo!.presupuesto as Array<Record<string, unknown>>) : []).map((x) => ({
    nombre: x.nombre ? String(x.nombre) : undefined,
    costoDirecto: num(x.costoDirecto),
    gastosGenerales: num(x.gastosGenerales),
    utilidad: num(x.utilidad),
    igv: num(x.igv),
    gastosGeneralesPct: num(x.gastosGeneralesPct),
    utilidadPct: num(x.utilidadPct),
  }));
  const enTexto = texto.replace(/[,\s]/g, '');
  const montos = presupuesto.flatMap((x) => [x.costoDirecto, x.gastosGenerales, x.utilidad, x.igv]).filter((n): n is number => n !== null && n > 0);
  return {
    ...a,
    presupuesto,
    partidasCompletas: seguidas && crudo?.partidasOmitidas !== true,
    sinIgv: crudo?.noIncluyeIgv === true,
    corroborado: montos.length > 0 && montos.every((n) => enTexto.includes(n.toFixed(2))),
  };
}

/** ¿Los montos de las filas, leídos de la imagen, están en el texto del anexo? */
export function conCorroboracion(a: AnexoDePrecio, texto: string): AnexoDePrecio {
  if (a.items.length === 0) return a;
  const enTexto = texto.replace(/[,\s]/g, '');
  const consta = (n: number | null) => n === null || enTexto.includes(n.toFixed(2)) || enTexto.includes(String(n));
  const seguido = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const letras = a.totalEnLetras ? numeroEnLetras(a.totalEnLetras) : null;
  const frase = seguido(a.totalEnLetras);
  return {
    ...a,
    corroborado: a.items.every((i) => consta(i.subtotal) && consta(i.precioUnitario) && consta(i.cantidad)),
    letrasEnElTexto: (frase.length > 12 && seguido(texto).includes(frase)) || (letras !== null && enTexto.includes(letras.toFixed(2))),
  };
}

/**
 * Lee los Anexos N° 6 de la oferta: de la imagen si hay lector (oferta
 * escaneada) y, si no, del texto, que en un PDF con texto es fiel.
 */
export async function leerAnexosDePrecio(texto: string, lector?: LectorDePaginas, nombre?: string): Promise<AnexoDePrecio[]> {
  const porPagina = new Map(
    texto
      .split(/^=== TOMO \d+/m)[0]
      .split(/(?==== P[áa]gina \d+ ===)/)
      .map((t): [number, string] => [Number(t.match(/^=== P[áa]gina (\d+) ===/)?.[1]), t]),
  );
  const paginas = conLasDeEnMedio(paginasDonde(texto, MARCA_ANEXO_6, 4), porPagina);
  const delAnexo = paginas.map((n) => porPagina.get(n) ?? '').join('\n\n');
  const obra = esPresupuestoDeObra(delAnexo);
  const seguidas = paginas.every((n, i) => i === 0 || n === paginas[i - 1] + 1);
  const sistema = obra ? `${LEER}\n${LEER_OBRA}` : LEER;
  const conObra = (o: Record<string, unknown> | null) => {
    const r = anexos(o);
    if (!obra) return r.map((a) => conCorroboracion(a, delAnexo));
    const crudos = (Array.isArray(o?.anexos) ? (o!.anexos as Array<Record<string, unknown>>) : []);
    return r.map((a) => conPresupuesto(a, crudos.find((c) => String(c.totalEnLetras ?? '').trim() === a.totalEnLetras), delAnexo, seguidas));
  };
  if (lector && paginas.length) {
    const o = await preguntarALasPaginas({
      lector,
      paginas,
      sistema: `${sistema}\nLee la IMAGEN de cada página, no supongas. "pagina" es el número de página que se te indica para esa hoja.`,
      pregunta: 'Lista los Anexos N° 6 que haya en estas páginas.',
      nombre,
      // Una lista de decenas de bienes no cabe en los 3 000 de siempre.
      maxTokens: 8000,
    });
    const r = conObra(o);
    if (r.length) return r;
  }
  if (paginas.length === 0) return [];
  try {
    const { text } = await generateText({
      model: fastModel,
      system: sistema,
      // El resumen del presupuesto y el monto en letras están al final.
      prompt: delAnexo.length > 80_000 ? `${delAnexo.slice(0, 30_000)}\n[…]\n${delAnexo.slice(-50_000)}` : delAnexo,
      temperature: 0,
      maxTokens: 8000,
      abortSignal: AbortSignal.timeout(obra ? 120_000 : 60_000),
    });
    return conObra(parseJsonLoose(text) as Record<string, unknown> | null);
  } catch {
    return [];
  }
}

/**
 * Qué se hace con un Anexo N° 6 cuyo total no cuadra con cantidad × precio
 * unitario, según la modalidad de pago (César, pregunta 5, 11/12/2026).
 */
export function juzgarIncongruencia(
  ficha: FichaRequisito,
  a: AnexoDePrecio,
  j: JuicioDelPrecio,
  modalidad: ModalidadDePago | null,
  deLaImagen = false,
): FichaRequisito {
  const verificado = `(Verificado por cálculo sobre el anexo${deLaImagen ? ', leído de la imagen de la página' : ''}.)`;
  const evidencia = [
    { documento: 'Anexo N° 6 — Precio de la oferta', ubicacion: a.pagina ? `Página ${a.pagina}` : undefined, cita: a.totalEnLetras },
    ...(ficha.evidencia ?? []),
  ];
  const sinRectificar = j.detalle.replace(/ Hacer prevalecer las letras[\s\S]*$/, '');
  const alComite = { ...ficha, resultado: 'revision_humana' as const, subsanable: false, naturalezaDefecto: 'sustancial' as const, confianza: 'media' as const, verificada: true, evidencia };
  // Solo falta «mil»: a la vista es un error de redacción, pero la única
  // resolución con esos hechos hizo valer las letras (N° 4623-2026-TCP-S6).
  if (j.faltaMil) {
    return {
      ...alComite,
      hallazgo: `${sinRectificar} Con la palabra «mil», las letras dirían ${fmt(a.totalEnNumeros!)}, que es lo que dan las cantidades por sus precios: parece una omisión al escribir. Hay dos criterios: reconocer el error material, porque el precio se identifica sin duda (Resolución N° 6589-2026-TCP-S3, en un caso en que las letras no formaban un número), o atenerse a las letras porque forman un monto válido (Resolución N° 4623-2026-TCP-S6, con esta misma omisión). El comité decide y lo motiva en el acta. ${verificado}`,
    };
  }
  // Los números son la suma de lo ofertado y solo las letras dicen otra cosa:
  // no es un error de cálculo (César, doc 32, 28/12/2026). Y hacer valer las
  // letras cambiaría los precios unitarios: incongruencia no subsanable
  // (César, 29/12/2026). Una letra mal leída no puede dejar fuera a nadie:
  // solo si el monto en letras consta en el texto de la oferta.
  if (modalidad === 'precios_unitarios' && j.suma !== null && a.totalEnNumeros !== null && igual(a.totalEnNumeros, j.suma)) {
    const texto = `${sinRectificar} El total en números es la suma de lo ofertado y solo las letras dicen otro monto: no es un error aritmético que corrijan los evaluadores. Tampoco se aplica la regla de que prevalecen las letras, porque el total dejaría de salir de los precios unitarios ofertados, que no se modifican (numeral 78.3 del Reglamento): la oferta es incongruente y no se subsana (Resoluciones N° 9409-2026-TCP-S1, N° 9810-2026-TCP-S2 y N° 4146-2026-TCP-S2). Hay un criterio distinto: otra Sala hizo valer el monto en letras (Resolución N° 4623-2026-TCP-S6).`;
    if (a.corroborado && a.letrasEnElTexto) return { ...alComite, resultado: 'no_cumple', confianza: 'alta', hallazgo: `${texto} La oferta no se admite. ${verificado}` };
    return { ...alComite, hallazgo: `${texto} El comité coteja antes el monto en letras con el anexo, porque esa lectura no se pudo confirmar. ${verificado}` };
  }
  // Tres montos distintos: la suma, los números y las letras. La operación se
  // podría rehacer, pero la Sala vio una incongruencia en un caso así.
  if (modalidad === 'precios_unitarios' && j.suma !== null && a.totalEnNumeros !== null && j.letras !== null && !igual(a.totalEnNumeros, j.letras)) {
    return {
      ...alComite,
      hallazgo: `${sinRectificar} Son tres montos distintos: el total en números, el de letras y lo que dan las cantidades por sus precios (${fmt(j.suma)}). A precios unitarios los evaluadores corrigen la operación sin tocar esos precios (numeral 78.3 del Reglamento), y el total sería ${fmt(j.suma)}; pero en un caso con montos que no coincidían entre sí la Sala vio una incongruencia sustancial (Resolución N° 4146-2026-TCP-S2). El comité decide si el precio se sabe sin duda. ${verificado}`,
    };
  }
  if (modalidad === 'precios_unitarios' && j.suma !== null) {
    return {
      ...ficha,
      resultado: 'cumple',
      subsanable: undefined,
      naturalezaDefecto: 'formal',
      confianza: 'alta',
      verificada: true,
      montoRectificado: j.suma,
      razonDelMonto: 'total rectificado por los evaluadores (art. 78.3 del Reglamento)',
      hallazgo: `${sinRectificar} La modalidad de pago es a precios unitarios: los evaluadores rectifican la operación de oficio conforme al numeral 78.3 del Reglamento, conservando los precios unitarios ofertados, y el total de la oferta es ${fmt(j.suma)}. La rectificación se registra en el acta; la oferta se admite y se evalúa con ese total (Resolución N° 04299-2026-TCP-S2). ${verificado}`,
      evidencia,
    };
  }
  if (modalidad === 'suma_alzada') {
    return {
      ...ficha,
      resultado: 'no_cumple',
      subsanable: false,
      naturalezaDefecto: 'sustancial',
      confianza: 'alta',
      verificada: true,
      hallazgo: `${j.detalle} La modalidad de pago es a suma alzada: el numeral 78.3 del Reglamento no habilita a reemplazar el precio global por la suma de su desglose, y no se sabe cuál es la oferta (Resolución N° 5954-2025-TCP-S3). La oferta no se admite. ${verificado}`,
      evidencia,
    };
  }
  return {
    ...ficha,
    resultado: 'revision_humana',
    subsanable: false,
    naturalezaDefecto: 'sustancial',
    confianza: 'media',
    verificada: true,
    hallazgo: `${sinRectificar} ${modalidad ? `Las Bases fijan la modalidad de pago de ${NOMBRE_MODALIDAD[modalidad]}` : 'Las Bases leídas no precisan la modalidad de pago'}: el comité determina si la operación es de las que se rectifican de oficio (numeral 78.3 del Reglamento: a precios unitarios se conservan los precios unitarios y se recalcula el total${j.suma !== null ? `, que daría ${fmt(j.suma)}` : ''}) o si, como en la suma alzada, no se sabe cuál es la oferta y no se admite. ${verificado}`,
    evidencia,
  };
}

/** La ficha de admisión que trata la oferta económica. */
export function esFichaDePrecio(f: FichaRequisito): boolean {
  return /oferta\s+econ[óo]mica|precio\s+de\s+la\s+oferta|anexo\s+n\S*\s*0?6\b/i.test(`${f.requisito} ${f.documentoPresentado ?? ''}`);
}

/**
 * La ficha que ES el precio, por su nombre: «Precio de la oferta», «Oferta
 * económica», «Anexo N° 6». `esFichaDePrecio` también mira lo presentado,
 * para cuadrarlo; para sacarla de la admisión hace falta que el requisito
 * mismo lo sea.
 */
export function esRequisitoDePrecio(f: FichaRequisito): boolean {
  return f.id === 'oferta_economica' || /oferta\s+econ[óo]mica|precio\s+de\s+la\s+oferta|^\s*anexo\s+n\S*\s*0?6\b/i.test(f.requisito);
}

const GRAVEDAD: Record<FichaRequisito['resultado'], number> = { cumple: 0, subsanable: 1, revision_humana: 2, no_cumple: 3 };

/**
 * Saca el precio de la admisión cuando la evaluación económica no es
 * simultánea (César, doc 26, 18/12/2026): en bienes se evalúa en la
 * admisión; en servicios, consultorías y obras, en la económica. Ya revisado
 * por `revisarPrecio`, va con su resultado a la económica
 * (`ResultadoPostor.precioDeLaOferta`); sin él, un Anexo N° 6 mal sumado
 * dejaba al postor fuera de la admisión y no se calificaba.
 */
export function apartarPrecio(fichas: FichaRequisito[], simultanea: boolean): { fichas: FichaRequisito[]; precio?: FichaRequisito } {
  if (simultanea) return { fichas };
  const delPrecio = fichas.filter(esRequisitoDePrecio);
  if (delPrecio.length === 0) return { fichas };
  const precio = delPrecio.reduce((a, b) => (GRAVEDAD[b.resultado] > GRAVEDAD[a.resultado] ? b : a));
  return { fichas: fichas.filter((f) => !delPrecio.includes(f)), precio };
}

/**
 * Corrige la ficha de la oferta económica con las cuentas del anexo.
 *   · Incongruente (las letras no cuadran con cantidad × precio unitario):
 *     no admitida, aunque el modelo la haya dado por buena.
 *   · Conforme o prevalecen las letras: si la ficha observaba las letras o
 *     el monto, la observación cae; si observaba otra cosa, se respeta.
 */
export async function revisarPrecio(ficha: FichaRequisito, texto: string, lector?: LectorDePaginas, nombre?: string, textoBases = ''): Promise<FichaRequisito> {
  const leidos = await leerAnexosDePrecio(texto, lector, nombre);
  if (leidos.length === 0) return ficha;
  const cuentas = revisarCuentas(ficha, leidos, !!lector, textoBases, texto);
  const { aviso, unidades, comparados } = await compararBienes(leidos, textoBases).catch(() => ({ aviso: null, unidades: [], comparados: false }));
  return conHallazgos(conLosBienes(cuentas, aviso), leidos, { texto, textoBases, aviso, unidades, comparados });
}

/**
 * Los hallazgos de la oferta (César, doc 32, 28/12/2026). Lo que haya que
 * verificar —el IGV, una fila sin precio, la prestación accesoria sin su
 * monto— pasa al comité una oferta que cuadraba; nunca la deja fuera.
 */
export function conHallazgos(
  f: FichaRequisito,
  leidos: AnexoDePrecio[],
  x: { texto: string; textoBases: string; aviso?: { texto: string; comprobada: boolean } | null; unidades?: UnidadDistinta[]; comparados?: boolean },
): FichaRequisito {
  const r = revisarOfertaEconomica({
    anexos: leidos.map((a) => ({ a, j: juzgarPrecio(a) })),
    decision: { resultado: f.resultado, montoRectificado: f.montoRectificado, hallazgo: f.hallazgo },
    modalidad: modalidadDePago(x.textoBases),
    textoOferta: x.texto,
    textoBases: x.textoBases,
    unidades: x.unidades,
    bienesQueFaltan: x.aviso,
    bienesComparados: x.comparados,
    versiones: versionesDistintas(leidos, x.texto),
  });
  const dicho = hallazgosEnTexto(r);
  const alComite = f.resultado === 'cumple' && pideVerificar(r);
  return {
    ...f,
    ofertaRevisada: r,
    ...(alComite ? { resultado: 'revision_humana' as const, confianza: 'media' as const, verificada: true } : {}),
    hallazgo: [f.hallazgo, dicho ? `Además, hay que verificar: ${dicho}` : ''].filter(Boolean).join(' '),
  };
}

function conLosBienes(cuentas: FichaRequisito, aviso: { texto: string; comprobada: boolean } | null): FichaRequisito {
  if (!aviso) return cuentas;
  // Omitir un bien no se subsana, y rectificar la suma no salva la oferta
  // (César, 14/12/2026, respuesta 8). Si las listas no cuadran del todo, lo
  // decide el comité; una oferta ya no admitida por sus cuentas lo sigue.
  const sinObservar = cuentas.resultado === 'cumple' && typeof cuentas.montoRectificado !== 'number';
  return {
    ...cuentas,
    resultado: cuentas.resultado === 'no_cumple' || aviso.comprobada ? 'no_cumple' : 'revision_humana',
    subsanable: false,
    naturalezaDefecto: 'sustancial',
    confianza: aviso.comprobada ? 'alta' : 'media',
    verificada: true,
    hallazgo: sinObservar
      ? aviso.texto
      : `${aviso.texto} ${aviso.comprobada ? cuentas.hallazgo.replace('; la oferta se admite y se evalúa con ese total', ', pero no cambia la decisión') : cuentas.hallazgo}`,
  };
}

/**
 * El precio cuando las Bases no piden el Anexo N° 6 para la admisión: si algo
 * no cuadra lo decide el comité, porque no es un requisito de esa etapa. Las actas de obra del 13/12/2026 no decían nada
 * del presupuesto aunque la cuenta estuviera mal.
 */
export async function precioSinRequisito(texto: string, lector: LectorDePaginas | undefined, nombre: string, textoBases: string): Promise<FichaRequisito | null> {
  const base: FichaRequisito = {
    id: 'oferta_economica',
    requisito: 'Oferta económica (Anexo N° 6)',
    reglaBases: 'La oferta económica se presenta con el Anexo N° 6, según la modalidad de pago.',
    documentoPresentado: 'Anexo N° 6',
    evidencia: [],
    jurisprudencia: [],
    resultado: 'cumple',
    hallazgo: '',
    confianza: 'media',
  };
  return comoControl(await revisarPrecio(base, texto, lector, nombre, textoBases));
}

/** La revisión del precio cuando no es un requisito de la admisión: lo que no cuadra lo decide el comité. */
export function comoControl(f: FichaRequisito): FichaRequisito | null {
  if (f.resultado === 'cumple' && typeof f.montoRectificado !== 'number') {
    // Los controles se ven aunque todo cuadre (César, doc 32, 28/12/2026).
    if (!f.ofertaRevisada?.controles.length) return null;
    const cuadra = f.ofertaRevisada.controles.find((c) => c.control === 'aritmetica')?.estado === 'sin_observacion';
    return { ...f, hallazgo: f.hallazgo || (cuadra ? 'Las cuentas del Anexo N° 6 dan el total ofertado.' : 'Se leyó el Anexo N° 6, pero no todos los montos que hacen falta para rehacer sus cuentas.') };
  }
  if (f.resultado === 'cumple') return f;
  // Aquí decide el comité: los hallazgos no pueden decir otra cosa.
  const ofertaRevisada = f.ofertaRevisada && {
    ...f.ofertaRevisada,
    // La clase de la inconsistencia no cambia; quién decide, sí.
    hallazgos: f.ofertaRevisada.hallazgos.map((h) => (h.resultado === 'no_admitido' || (h.resultado === 'incongruencia' && f.resultado === 'no_cumple') ? { ...h, ...(h.resultado === 'no_admitido' ? { resultado: 'por_verificar' as const } : {}), recomendacion: `El comité lo confirma con el anexo. Si es así: ${h.recomendacion.charAt(0).toLowerCase()}${h.recomendacion.slice(1)}` } : h)),
  };
  return { ...f, ...(ofertaRevisada ? { ofertaRevisada } : {}), resultado: 'revision_humana', subsanable: false };
}

/** Los bienes del requerimiento que el anexo del precio no lista, y los que ofrece en otra unidad (`bienes-de-la-oferta.ts`). */
async function compararBienes(leidos: AnexoDePrecio[], textoBases: string): Promise<{ aviso: { texto: string; comprobada: boolean } | null; unidades: UnidadDistinta[]; comparados: boolean }> {
  const a = leidos.find((x) => !x.presupuesto && x.corroborado !== false && x.items.length >= 3 && x.items.every((i) => i.cantidad !== null && i.descripcion));
  if (!a) return { aviso: null, unidades: [], comparados: false };
  const ofertados = a.items.map((i) => ({ nombre: i.descripcion!, cantidad: i.cantidad, unidad: i.unidad }));
  const pedidos = await leerListaDeBienes(textoBases, ofertados);
  const r = bienesSinOfertar(pedidos, ofertados, ofertados.map((o) => o.nombre).join('\n'));
  const comprobada = omisionComprobada(pedidos, ofertados, r, textoBases);
  const aviso = avisoDeBienes(r, a.pagina, comprobada);
  return { aviso: aviso ? { texto: aviso, comprobada } : null, unidades: conOtraUnidad(pedidos, ofertados), comparados: pedidos.length > 0 };
}

/** Lo que cambia entre dos Anexos N° 6 que ofertan lo mismo. */
export interface VersionesDistintas {
  paginas: Array<number | undefined>;
  filas: Array<{ descripcion: string; unitario: boolean; montos: [number, number] }>;
  /** Las dos lecturas constan en el texto de la oferta. */
  corroboradas: boolean;
}

/**
 * Dos Anexos N° 6 con la misma lista y distinto precio (César, 29/12/2026:
 * «presentación de dos precios unitarios diferentes para una misma partida»).
 * Si son de ítems distintos no son dos versiones.
 */
export function versionesDistintas(leidos: AnexoDePrecio[], textoOferta: string): VersionesDistintas | null {
  const llave = (t: string | undefined) => (t ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const hojas = textoOferta.split(/(?==== P[áa]gina \d+ ===)/);
  const item = (a: AnexoDePrecio) => (a.pagina ? hojas.find((h) => h.startsWith(`=== Página ${a.pagina} ===`)) : undefined)?.match(/(?<![a-zñ])[íi]tem\s*(?:n[°º.]*\s*)?(\d{1,3})\b/i)?.[1];
  const con = leidos.filter((a) => !a.presupuesto && a.items.length > 0 && a.items.every((i) => llave(i.descripcion).length > 3) && new Set(a.items.map((i) => llave(i.descripcion))).size === a.items.length);
  for (let i = 0; i < con.length; i++) {
    for (let k = i + 1; k < con.length; k++) {
      const [a, b] = [con[i], con[k]];
      const [de, y] = [item(a), item(b)];
      if (a.items.length !== b.items.length || (de && y && de !== y)) continue;
      const pares = a.items.map((x) => [x, b.items.find((z) => llave(z.descripcion) === llave(x.descripcion) && z.cantidad === x.cantidad)] as const);
      if (pares.some(([, z]) => !z)) continue;
      const filas = pares.flatMap(([x, z]) => {
        const unitario = x.precioUnitario !== null && z!.precioUnitario !== null;
        const [p, q] = unitario ? [x.precioUnitario, z!.precioUnitario] : [x.subtotal, z!.subtotal];
        return p !== null && q !== null && Math.abs(p - q) > 0.005 ? [{ descripcion: x.descripcion!, unitario, montos: [p, q] as [number, number] }] : [];
      });
      if (filas.length) return { paginas: [a.pagina, b.pagina], filas, corroboradas: !!a.corroborado && !!b.corroborado };
    }
  }
  return null;
}

/** «Arena: S/ 46.00 y S/ 48.00». */
export const enDosVersiones = (v: VersionesDistintas) => `${v.filas.slice(0, 4).map((f) => `«${f.descripcion.slice(0, 80)}», ${fmt(f.montos[0])} y ${fmt(f.montos[1])}`).join('; ')}${v.filas.length > 4 ? `; y ${v.filas.length - 4} más` : ''}`;

export function revisarCuentas(ficha: FichaRequisito, leidos: AnexoDePrecio[], deLaImagen: boolean, textoBases: string, textoOferta = ''): FichaRequisito {
  const juicios = leidos.map((a) => ({ a, j: juzgarPrecio(a) }));
  const versiones = versionesDistintas(leidos, textoOferta);
  if (versiones) {
    const modalidad = modalidadDePago(textoBases);
    const seguro = versiones.corroboradas && modalidad === 'precios_unitarios' && versiones.filas.some((f) => f.unitario);
    const hojas = versiones.paginas.filter((n): n is number => !!n);
    return {
      ...ficha,
      resultado: seguro ? 'no_cumple' : 'revision_humana',
      subsanable: false,
      naturalezaDefecto: 'sustancial',
      confianza: seguro ? 'alta' : 'media',
      verificada: true,
      hallazgo:
        `La oferta trae dos Anexos N° 6${hojas.length === 2 && hojas[0] !== hojas[1] ? ` (páginas ${hojas[0]} y ${hojas[1]})` : ''} para lo mismo, con precios distintos: ${enDosVersiones(versiones)}. ` +
        `No se elige uno ni se pide al postor que diga cuál quiso ofertar: la prevalencia de las letras solo resuelve cómo se escribió un mismo monto, y el numeral 78.3 del Reglamento no permite cambiar un precio unitario. Es una incongruencia que no se subsana (Resolución N° 9810-2026-TCP-S2). ` +
        (seguro ? 'La oferta no se admite.' : 'El comité comprueba en los dos anexos que sean del mismo ítem y que los precios se leyeron bien.'),
    };
  }
  const malo = juicios.find((x) => x.j.estado === 'incongruente');
  if (malo) return juzgarIncongruencia(ficha, malo.a, malo.j, modalidadDePago(textoBases), deLaImagen);
  // Partidas de una obra que no cuadran con el costo directo: al comité.
  const dudoso = juicios.find((x) => x.j.estado === 'partidas_por_revisar' || x.j.estado === 'letras_defectuosas');
  if (dudoso) {
    return {
      ...ficha,
      resultado: 'revision_humana',
      subsanable: false,
      confianza: 'media',
      verificada: true,
      hallazgo: `${dudoso.j.detalle} (Verificado por cálculo sobre el anexo${deLaImagen ? ', leído de la imagen de la página' : ''}.)`,
    };
  }
  const observabaElMonto = /letra|literal|error material|transcrip|redacci|monto|precio|incongruen|discrepan/i.test(ficha.hallazgo ?? '');
  const todos = juicios.every((x) => ['conforme', 'prevalecen_letras', 'error_material'].includes(x.j.estado));
  // El precio con el que se sigue: las letras que prevalecen o, si las letras
  // no eran un número, el total que confirman las cuentas.
  const [solo] = juicios;
  const vale = juicios.length === 1 && solo.j.estado === 'prevalecen_letras' ? solo.j.letras : juicios.length === 1 && solo.j.estado === 'error_material' ? solo.a.totalEnNumeros : null;
  const conMonto = vale === null ? {} : { montoRectificado: vale, razonDelMonto: solo.j.estado === 'error_material' ? 'total en números, que confirman las cuentas del anexo' : 'monto en letras, que prevalece según las Bases' };
  const material = juicios.find((x) => x.j.estado === 'error_material');
  if (ficha.resultado !== 'cumple' && observabaElMonto && todos) {
    const detalle = juicios.map((x) => x.j.detalle).join(' ');
    return {
      ...ficha,
      ...conMonto,
      resultado: 'cumple',
      subsanable: undefined,
      naturalezaDefecto: 'ninguno',
      confianza: 'alta',
      verificada: true,
      hallazgo: material ? detalle : `${detalle} ${deLaImagen ? 'Leído de la imagen del anexo: la observación anterior provenía de la transcripción del escaneo, no del documento.' : 'La observación anterior no se confirma con las cuentas del anexo.'}`,
    };
  }
  if (ficha.resultado !== 'cumple') return ficha;
  return { ...ficha, ...conMonto, ...(material ? { hallazgo: `${ficha.hallazgo} ${material.j.detalle}`.trim() } : {}) };
}
