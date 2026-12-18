/**
 * Las firmas de los anexos de admisión, miradas en la imagen de la página,
 * y el Anexo N° 1 contrastado con la vigencia de poder, el DNI y la promesa
 * de consorcio (César, doc 26, 18/12/2026).
 *
 * POR QUÉ
 *
 * En la consultoría de obra para la supervisión de unas vías (17/12/2026),
 * la admisión del consorcio dio los cinco anexos por buenos: «debidamente
 * suscrita por el representante común», «cada integrante presentó su
 * pacto». Lo decía el modelo leyendo el texto, donde una firma manuscrita
 * no deja rastro. César: «A-LexIA DEBE leer que estos formatos deben estar
 * firmados y cuya firma deben estar el representante común y/o por el
 * representante legal y/o por el postor (persona natural), según
 * corresponda».
 *
 * QUIÉN FIRMA CADA ANEXO (César, doc 26)
 *   · Postor que va solo: él, si es persona natural, o su representante
 *     legal.
 *   · Consorcio:
 *       Anexo N° 1, datos del postor: el representante común;
 *       Anexo N° 2, pacto de integridad: CADA integrante, «y no el
 *         representante común»;
 *       Anexo N° 4, promesa de consorcio: CADA integrante, con firma
 *         digital, o manuscrita legalizada ante notario;
 *       Anexos N° 3 y 5: el representante común o los integrantes.
 *   · El Anexo N° 1 tiene que tener llenos todos sus campos y coincidir
 *     con la vigencia de poder (nombre, razón social, poder inscrito,
 *     asiento), con el DNI si es persona natural, o con la promesa si es
 *     consorcio.
 *   · Ningún anexo se modifica ni se suprime.
 *
 * CÓMO
 *
 * El código ubica las páginas de cada anexo («ANEXO N° 2» al comienzo de
 * la página) y la plantilla de las Bases. La imagen la mira el modelo una
 * vez, solo para decir QUÉ firmas hay, de quién y de qué tipo; el código
 * decide con las reglas de arriba. Lo que no se pudo ver no se da por
 * firmado ni por no firmado: va al comité. La falta de una firma o de la
 * legalización se subsana; una sola lectura no descalifica.
 */
import { generateText } from 'ai';
import { chatModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import type { FichaRequisito } from './etapas';
import type { IdentificacionPostor } from './identificacion';
import { preguntarALasPaginas, type LectorDePaginas } from './lectura-visual';

export type NumeroDeAnexo = 1 | 2 | 3 | 4 | 5;

const plano = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const NOMBRE: Record<NumeroDeAnexo, string> = {
  1: 'Anexo N° 1 (declaración jurada de datos del postor)',
  2: 'Anexo N° 2 (pacto de integridad)',
  3: 'Anexo N° 3 (declaración jurada de veracidad e impedimentos)',
  4: 'Anexo N° 4 (promesa de consorcio)',
  5: 'Anexo N° 5 (desafectación del impedimento)',
};

/** El anexo de una ficha de admisión, por su nombre. El orden importa: «desafectación del impedimento» no es el Anexo N° 3. */
export function anexoDeLaFicha(requisito: string): NumeroDeAnexo | null {
  const t = plano(requisito);
  if (/desafectacion|anexo n\S* ?0?5\b/.test(t)) return 5;
  if (/promesa (?:formal )?(?:de )?consorcio|anexo n\S* ?0?4\b/.test(t)) return 4;
  if (/pacto (?:de )?integridad|anexo n\S* ?0?2\b/.test(t)) return 2;
  if (/datos (?:generales )?del postor|anexo n\S* ?0?1\b/.test(t)) return 1;
  if (/veracidad|impedid|anexo n\S* ?0?3\b/.test(t)) return 3;
  return null;
}

const ENCABEZADO = (n: number) => new RegExp(`anexo\\s*n\\s*[°º.o]{0,2}\\s*0?${n}(?!\\d)`, 'i');
const CUALQUIER_ANEXO = /anexo\s*n\s*[°º.o]{0,2}\s*0?\d{1,2}(?!\d)/i;

function paginasDe(texto: string): Array<{ n: number; t: string }> {
  // Solo la oferta principal: tras «=== TOMO n» la numeración vuelve a empezar.
  const principal = texto.split(/^=== TOMO \d+/m)[0];
  return principal
    .split(/(?==== P[áa]gina \d+ ===)/)
    .map((p) => ({ n: Number(p.match(/^=== P[áa]gina (\d+) ===/)?.[1]), t: p.replace(/^=== P[áa]gina \d+ ===\s*/, '') }))
    .filter((p) => Number.isFinite(p.n) && p.n > 0);
}

/**
 * Las páginas de un anexo en la oferta: las que lo llevan como título (en
 * sus primeras líneas) y, si la firma pasa a la hoja siguiente, esa
 * también, salvo que empiece otro anexo. En consorcio el pacto puede venir
 * una vez por integrante: se toman todas las copias, hasta ocho hojas.
 */
export function paginasDelAnexo(textoOferta: string, n: NumeroDeAnexo): number[] {
  const hojas = paginasDe(textoOferta);
  const salida: number[] = [];
  hojas.forEach((h, i) => {
    const cabeza = h.t.slice(0, 450);
    const m = cabeza.match(ENCABEZADO(n));
    if (!m) return;
    // «conforme al Anexo N° 4» en medio de un párrafo no es el título: antes
    // del título solo puede haber un membrete corto.
    const antes = cabeza.slice(0, m.index).trim();
    if (antes.length > 200 || /\b(?:conforme|segun|según|ver|el|del|al|en)\s*$/i.test(antes) || /[íi]ndice|contenido/i.test(antes)) return;
    // Y tras el número, el título del formato: un índice que lista los anexos no lo es.
    if (!/DECLARACI|PACTO|PROMESA|DESAFECTACI|SOLICITUD|CARTA|DATOS/i.test(cabeza.slice(m.index! + m[0].length, m.index! + m[0].length + 160))) return;
    if (!salida.includes(h.n)) salida.push(h.n);
    // La hoja siguiente es la continuación, con la firma al pie, salvo que
    // empiece otro anexo o sea un separador (una hoja con un título corto).
    // En la prueba del 18/12/2026 el pacto y la promesa ocupaban dos hojas.
    for (const sig of [hojas[i + 1], hojas[i + 2]]) {
      if (!sig || sig.n !== salida[salida.length - 1] + 1) break;
      const continua = !CUALQUIER_ANEXO.test(sig.t.slice(0, 450)) && (sig.t.trim().length > 250 || /firma|legaliz|notari|huella/i.test(sig.t));
      if (!continua) break;
      if (!salida.includes(sig.n)) salida.push(sig.n);
    }
  });
  return salida.slice(0, 8);
}

/** La plantilla del anexo en las Bases: su texto hasta el anexo siguiente, con las notas de quién firma. */
export function plantillaDelAnexo(textoBases: string, n: NumeroDeAnexo): string {
  const rx = new RegExp(`(?:^|\\n)[ \\t]*ANEXO\\s*N\\s*[°º.o]{0,2}\\s*0?${n}(?!\\d)`, 'gi');
  const encontrados = [...textoBases.matchAll(rx)];
  // La última que es título: la sección de anexos va al final de las Bases.
  const m = encontrados.reverse().find((x) => /DECLARACI|PACTO|PROMESA|DESAFECTACI|CARTA|SOLICITUD/i.test(textoBases.slice(x.index!, x.index! + 400)));
  if (!m) return '';
  const desde = m.index!;
  const resto = textoBases.slice(desde + 20);
  const fin = resto.search(/\n[ \t]*ANEXO\s*N\s*[°º.o]{0,2}\s*0?\d{1,2}(?!\d)/i);
  return textoBases.slice(desde, desde + 20 + (fin > 0 ? Math.min(fin, 4500) : 4500)).trim();
}

// ───────────────────────── lo que se ve en la imagen ─────────────────────────

export interface FirmaVista {
  pagina: number;
  /** El nombre que consta bajo o junto a la firma; vacío si no consta. */
  nombre: string;
  /** Por quién firma, si lo dice: «Representante común», «por EMPRESA X S.A.C.», «integrante». */
  enNombreDe: string;
  tipo: 'manuscrita' | 'digital' | 'sin_firma' | 'no_se_sabe';
  /** Sello o certificación notarial de esa firma. Null si no se distingue. */
  legalizada: boolean | null;
}

export interface AnexoVisto {
  numero: NumeroDeAnexo;
  paginas: number[];
  firmas: FirmaVista[];
  /** Solo el Anexo N° 1: los campos del formato que quedaron en blanco. */
  camposVacios: string[];
}

const SISTEMA_IMAGEN = `Miras la IMAGEN de unas páginas de una oferta en un procedimiento de selección del Estado peruano: los anexos de admisión (datos del postor, pacto de integridad, declaración jurada de veracidad e impedimentos, promesa de consorcio, desafectación del impedimento).
No juzgas: describes lo que se VE en cada página.
· Una firma es un trazo hecho a mano (aunque esté escaneado) o una firma digital (recuadro o leyenda «Firmado digitalmente por…», certificado). Un nombre escrito a máquina, un sello sin trazo o una línea en blanco NO son firmas: eso es "sin_firma". Si la imagen no permite distinguirlo, "no_se_sabe".
· Por cada firma o espacio de firma: el nombre que consta bajo o junto a ella (copiado tal cual; vacío si no consta), y en "enNombreDe" la empresa o persona por la que firma, tomada de la MISMA página: lo que dice bajo la firma («Representante legal de EMPRESA X S.A.C.», «Representante común») o, si no, el texto del formato («EMPRESA X S.A.C., debidamente representada por…», «El integrante…»). Luego su tipo y si tiene sello o certificación notarial de legalización (true / false / null si no se distingue).
· En el Anexo N° 1 di qué campos del formato quedaron en blanco o con la línea vacía (nombre, RUC, domicilio, teléfono, correo, representante, partida, asiento, DNI…). Lista vacía si están todos llenos.
· No supongas lo que no ves. No inventes nombres.
Devuelve SOLO JSON: {"anexos": [{"numero": 1, "firmas": [{"pagina": 0, "nombre": "", "enNombreDe": "", "tipo": "manuscrita|digital|sin_firma|no_se_sabe", "legalizada": true|false|null}], "camposVacios": [""]}]}`;

const TIPOS = new Set(['manuscrita', 'digital', 'sin_firma', 'no_se_sabe']);

function depurarVistos(crudo: unknown, buscados: Map<NumeroDeAnexo, number[]>): AnexoVisto[] {
  const lista = Array.isArray((crudo as { anexos?: unknown })?.anexos) ? ((crudo as { anexos: unknown[] }).anexos as Array<Record<string, unknown>>) : [];
  const salida: AnexoVisto[] = [];
  for (const [numero, paginas] of buscados) {
    const a = lista.find((x) => Number(x.numero) === numero);
    if (!a) continue;
    const firmas = (Array.isArray(a.firmas) ? (a.firmas as Array<Record<string, unknown>>) : [])
      .map((f) => ({
        pagina: Number(f.pagina) || 0,
        nombre: String(f.nombre ?? '').trim(),
        enNombreDe: String(f.enNombreDe ?? '').trim(),
        tipo: (TIPOS.has(String(f.tipo)) ? String(f.tipo) : 'no_se_sabe') as FirmaVista['tipo'],
        legalizada: f.legalizada === true ? true : f.legalizada === false ? false : null,
      }))
      // Una firma en otra página que la del anexo no es de este anexo.
      .filter((f) => !f.pagina || paginas.includes(f.pagina));
    const camposVacios = (Array.isArray(a.camposVacios) ? (a.camposVacios as unknown[]) : []).map((c) => String(c ?? '').trim()).filter(Boolean);
    salida.push({ numero, paginas, firmas, camposVacios: numero === 1 ? camposVacios : [] });
  }
  return salida;
}

/** Mira la imagen de las páginas de los anexos. Null si no se pudo: nada se da por visto. */
export async function mirarFirmas(lector: LectorDePaginas | undefined, paginas: Map<NumeroDeAnexo, number[]>, nombre: string): Promise<AnexoVisto[] | null> {
  const todas = [...new Set([...paginas.values()].flat())].sort((a, b) => a - b).slice(0, 24);
  if (!lector || todas.length === 0) return null;
  const pregunta = [...paginas]
    .filter(([, ps]) => ps.length)
    .map(([n, ps]) => `${NOMBRE[n as NumeroDeAnexo]}: página${ps.length > 1 ? 's' : ''} ${ps.join(', ')}`)
    .join('\n');
  const r = await preguntarALasPaginas({
    lector,
    paginas: todas,
    sistema: SISTEMA_IMAGEN,
    pregunta: `Los anexos que hay que mirar y dónde están:\n${pregunta}\n\nDescribe las firmas de cada uno.`,
    nombre,
    maxTokens: 4000,
  });
  return r ? depurarVistos(r, paginas) : null;
}

// ───────────────────────── la decisión, por código ─────────────────────────

export interface Contexto {
  consorcio: boolean;
  /** Los integrantes del consorcio, o el postor si va solo. */
  integrantes: string[];
  representanteComun?: string;
}

export interface JuicioDelAnexo {
  numero: NumeroDeAnexo;
  /** Lo que falta y se subsana: firma, legalización, campos en blanco. */
  defectos: string[];
  /** Lo que no se pudo ver: lo decide el comité. */
  dudas: string[];
  /** Lo que sí consta, para que se vea que se revisó. */
  conforme: string[];
}

const PALABRAS_VACIAS = new Set(['sac', 'srl', 'eirl', 'sa', 'saa', 'de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en', 'por', 'consorcio', 'empresa', 'representante', 'legal', 'comun']);
const palabras = (t: string) => plano(t).replace(/[^a-z0-9ñ ]/g, ' ').split(' ').filter((w) => w.length >= 3 && !PALABRAS_VACIAS.has(w));

/** Si dos nombres son de la misma persona o empresa: comparten al menos dos palabras, o todas las de la más corta. */
export function mismoNombre(a: string, b: string): boolean {
  const x = new Set(palabras(a));
  const y = palabras(b);
  if (x.size === 0 || y.length === 0) return false;
  const comunes = y.filter((w) => x.has(w));
  if (comunes.length >= 2) return true;
  // Una sola palabra en común basta si es todo el nombre más corto y no es
  // una palabra corta cualquiera («uno», «sur»): un nombre propio largo sí.
  // Si los dos nombres son esa única palabra, son el mismo.
  if (comunes.length === 1 && x.size === 1 && new Set(y).size === 1) return true;
  return comunes.length === 1 && comunes.length === Math.min(x.size, y.length) && comunes[0].length >= 5;
}

const firmada = (f: FirmaVista) => f.tipo === 'manuscrita' || f.tipo === 'digital';
const quien = (f: FirmaVista) => [f.nombre, f.enNombreDe].filter(Boolean).join(' — ') || 'sin nombre';
const deQuien = (f: FirmaVista, nombre: string) => mismoNombre(f.nombre, nombre) || mismoNombre(f.enNombreDe, nombre);

export function juzgarFirmas(a: AnexoVisto, ctx: Contexto): JuicioDelAnexo {
  const j: JuicioDelAnexo = { numero: a.numero, defectos: [], dudas: [], conforme: [] };
  const pags = `pág. ${a.paginas.join(', ')}`;
  const firmas = a.firmas;
  const validas = firmas.filter(firmada);
  const noSeVe = firmas.filter((f) => f.tipo === 'no_se_sabe');

  if (a.numero === 1 && a.camposVacios.length) j.defectos.push(`tiene campos sin llenar (${a.camposVacios.join(', ')}); el formato debe llenarse en todos sus campos`);

  const cadaIntegrante = ctx.consorcio && (a.numero === 2 || a.numero === 4);
  if (cadaIntegrante) {
    for (const integrante of ctx.integrantes) {
      const suya = validas.find((f) => deQuien(f, integrante));
      if (suya) {
        if (a.numero === 4 && suya.tipo === 'manuscrita' && suya.legalizada === false) j.defectos.push(`la firma manuscrita de ${integrante} no está legalizada ante notario`);
        else if (a.numero === 4 && suya.tipo === 'manuscrita' && suya.legalizada === null) j.dudas.push(`no se distingue si la firma de ${integrante} está legalizada`);
        else j.conforme.push(`${integrante} (${suya.tipo === 'digital' ? 'firma digital' : suya.legalizada ? 'firma legalizada' : 'firma manuscrita'})`);
      } else if (noSeVe.length || validas.length >= ctx.integrantes.length || validas.some((f) => !f.nombre && !f.enNombreDe)) {
        // Hay tantas firmas como integrantes, pero no se sabe de quién es
        // cada una (la de la persona que representa a la empresa): eso no es
        // «falta la firma» (prueba con una oferta real, 18/12/2026).
        j.dudas.push(`no se distingue cuál de las firmas es la de ${integrante}`);
      } else {
        j.defectos.push(`falta la firma de ${integrante}`);
      }
    }
    // César: el pacto lo firma cada integrante «y no el representante común».
    const soloElComun =
      a.numero === 2 && ctx.representanteComun && validas.length > 0 && validas.every((f) => deQuien(f, ctx.representanteComun!) && !ctx.integrantes.some((i) => deQuien(f, i)));
    if (soloElComun) j.defectos.unshift(`lo firma el representante común (${ctx.representanteComun}) y no cada integrante del consorcio`);
    return j;
  }

  if (validas.length === 0) {
    if (noSeVe.length || firmas.length === 0) j.dudas.push(`no se distingue en la imagen si está firmado (${pags})`);
    else j.defectos.push(`no está firmado (${pags})`);
    return j;
  }
  // Consorcio: el Anexo N° 1 lo firma el representante común.
  if (ctx.consorcio && a.numero === 1 && ctx.representanteComun) {
    const delComun = validas.find((f) => deQuien(f, ctx.representanteComun!) || /representante comun/.test(plano(f.enNombreDe)));
    if (delComun) j.conforme.push(`el representante común (${quien(delComun)})`);
    else if (validas.every((f) => f.nombre || f.enNombreDe)) j.defectos.push(`lo firma ${validas.map(quien).join(' y ')}, no el representante común (${ctx.representanteComun})`);
    else j.dudas.push(`está firmado, pero no consta el nombre de quien firma para comprobar que es el representante común (${ctx.representanteComun})`);
    return j;
  }
  // La misma persona que firma en las dos hojas se nombra una vez.
  const distintas = validas.filter((f, i) => !validas.slice(0, i).some((g) => mismoNombre(g.nombre || g.enNombreDe, f.nombre || f.enNombreDe)));
  j.conforme.push(distintas.map(quien).join(' y '));
  return j;
}

/** El hallazgo sin las oraciones que dan la firma por buena. */
export function sinLoDeLasFirmas(t: string): string {
  return t
    .split(/(?<=[a-záéíóúñ0-9)»])\.\s+/)
    .filter((o) => !/\b(?:firmad|suscrit|legalizad)/i.test(o) || /\b(?:no|sin|falta)\b/i.test(o))
    .join('. ')
    .trim()
    .replace(/([^.])$/, '$1.');
}

/**
 * Pone lo visto en la ficha de cada anexo. Solo empeora una ficha que el
 * modelo dio por buena: lo que ya estaba observado se respeta, y se añade
 * lo de las firmas.
 */
export function aplicarFirmas(fichas: FichaRequisito[], juicios: JuicioDelAnexo[], faltantes: NumeroDeAnexo[] = []): FichaRequisito[] {
  return fichas.map((f) => {
    const n = anexoDeLaFicha(f.requisito);
    if (!n) return f;
    if (faltantes.includes(n)) {
      const texto = `No se encontró en la oferta la hoja del ${NOMBRE[n]}: ningún anexo puede suprimirse. El comité verifica si está en otro folio.`;
      return f.resultado === 'cumple' ? { ...f, resultado: 'revision_humana', confianza: 'media', hallazgo: `${f.hallazgo} ${texto}`.trim() } : { ...f, hallazgo: `${f.hallazgo} ${texto}`.trim() };
    }
    const j = juicios.find((x) => x.numero === n);
    if (!j) return f;
    const partes: string[] = [];
    if (j.defectos.length) partes.push(`Firmas, revisadas en la imagen: ${j.defectos.join('; ')}. Se subsana.`);
    if (j.dudas.length) partes.push(`${j.defectos.length ? 'Además, ' : 'Firmas, revisadas en la imagen: '}${j.dudas.join('; ')}: lo verifica el comité.`);
    if (!j.defectos.length && !j.dudas.length && j.conforme.length) partes.push(`Firmado por ${j.conforme.join('; ')}, según la imagen de la página.`);
    if (!partes.length) return f;
    // «Debidamente suscrita por el representante común», dicho leyendo el
    // texto, no puede quedar junto a lo que muestra la imagen.
    const previo = j.defectos.length || j.dudas.length ? sinLoDeLasFirmas(f.hallazgo) : f.hallazgo;
    const hallazgo = `${previo} ${partes.join(' ')}`.trim();
    if (f.resultado !== 'cumple') return { ...f, hallazgo };
    if (j.defectos.length) return { ...f, hallazgo, resultado: 'subsanable', subsanable: true, naturalezaDefecto: 'formal', confianza: 'media' };
    if (j.dudas.length) return { ...f, hallazgo, resultado: 'revision_humana', confianza: 'media' };
    return { ...f, hallazgo };
  });
}

// ───────────────────── el Anexo N° 1 y los formatos, en el texto ─────────────────────

const SISTEMA_TEXTO = `Revisas los anexos de admisión de una oferta en un procedimiento de selección del Estado peruano, comparándolos con su plantilla en las Bases y con los documentos de la oferta.
1. ANEXO N° 1 (datos del postor): compara cada dato con el documento que lo acredita dentro de la oferta:
   · persona jurídica: el certificado de vigencia de poder (nombre o razón social, representante, poder inscrito, partida, número de asiento);
   · persona natural: su DNI (nombre, número);
   · consorcio: la promesa de consorcio (integrantes, RUC, representante común, domicilio y correo comunes).
   Lista SOLO los datos que no pueden ser ciertos a la vez: otro número de asiento o de partida, otro RUC o DNI, otro nombre o razón social, otro representante. NO son diferencias: una referencia agregada a una dirección («a media cuadra de…»), el orden, abreviaturas, tildes, puntuación, mayúsculas, ni un dato que el otro documento no trae. Con la página de cada documento. Si el documento con el que hay que comparar no está en lo que recibes, dilo en "sinDocumento".
2. FORMATOS MODIFICADOS: compara cada anexo de la oferta con su plantilla de las Bases. Lista SOLO una declaración o compromiso de la plantilla que la oferta SUPRIMIÓ, o que cambió de modo que dice algo distinto o contrario (un compromiso condicionado, un plazo o una obligación del formato cambiados). Para cada uno copia LITERAL la frase de la plantilla y la frase de la oferta (vacía si se suprimió).
   NO son modificaciones: los datos que el postor llena (nombres, domicilios, correos, RUC, las obligaciones y los porcentajes de cada integrante en la promesa), las firmas, los sellos, los membretes, los cuadros de firmas, las notas al pie y las instrucciones de las Bases («Importante», «En caso de…»), ni lo que la lectura de un escaneo deformó.
No inventes. Si todo está bien, listas vacías.
Devuelve SOLO JSON: {"anexo1": [{"dato": "", "enElAnexo": "", "enElDocumento": "", "documento": "", "pagina": ""}], "sinDocumento": "", "modificados": [{"anexo": 1, "plantilla": "", "oferta": "", "loQueCambia": "", "pagina": ""}]}`;

const fichas_ = (t: string) => new Set(plano(t).replace(/[^a-z0-9ñ ]/g, ' ').split(' ').filter((w) => w.length >= 4));
/** Qué parte de las palabras de una frase está en un texto. */
function cubierta(frase: string, texto: string): number {
  const ws = [...fichas_(frase)];
  if (!ws.length) return 1;
  const t = fichas_(texto);
  return ws.filter((w) => t.has(w)).length / ws.length;
}

/**
 * Dos maneras de escribir lo mismo: todas las palabras y números de una
 * están en la otra. «Jr. Los Olivos N° 120 (a media cuadra de…) - Lima»
 * es el mismo domicilio que «Jr. Los Olivos N° 120 - Lima»; «C00004» y
 * «C00005» no son el mismo asiento.
 */
export function mismoDato(a: string, b: string): boolean {
  const ta = plano(a).replace(/[^a-z0-9ñ]+/g, ' ').trim().split(' ').filter(Boolean);
  const tb = plano(b).replace(/[^a-z0-9ñ]+/g, ' ').trim().split(' ').filter(Boolean);
  if (!ta.length || !tb.length) return false;
  const [corta, larga] = ta.length <= tb.length ? [ta, new Set(tb)] : [tb, new Set(ta)];
  return corta.every((w) => larga.has(w));
}

const NO_ES_DEL_FORMATO = /obligaci|porcentaje|participaci|firma|sello|membrete|pie de pagina|nota al pie|tabla|cuadro|logo|formato visual/;

/**
 * Lo que el modelo dice que cambió, comprobado: la frase de la plantilla
 * está en las Bases; si dice que se suprimió, la oferta de verdad no la
 * trae; si dice que cambió, la de la oferta está y es otra. En la prueba
 * del 18/12/2026 marcaba como modificación las obligaciones que el postor
 * llena en la promesa y una nota al pie.
 */
export function cambioComprobado(x: Record<string, unknown>, plantilla: string, enLaOferta: string): boolean {
  const dePlantilla = String(x.plantilla ?? '').trim();
  const deOferta = String(x.oferta ?? '').trim();
  if (NO_ES_DEL_FORMATO.test(plano(`${x.loQueCambia ?? ''} ${dePlantilla}`))) return false;
  if (dePlantilla.length < 25 || cubierta(dePlantilla, plantilla) < 0.8) return false;
  if (!deOferta) return cubierta(dePlantilla, enLaOferta) < 0.5;
  return cubierta(deOferta, enLaOferta) >= 0.8 && !mismoDato(dePlantilla, deOferta) && cubierta(dePlantilla, deOferta) < 0.85;
}

export interface RevisionDelTexto {
  anexo1: Array<{ dato: string; enElAnexo: string; enElDocumento: string; documento: string; pagina: string }>;
  sinDocumento: string;
  modificados: Array<{ anexo: NumeroDeAnexo; loQueCambia: string; pagina: string }>;
}

const DE_LA_REPRESENTACION = /vigencia de poder|certificado de vigencia|partida (?:electronica|registral)|asiento|documento nacional de identidad|\bdni\b|reniec|promesa (?:formal )?de consorcio/i;

export async function revisarTextoDeLosAnexos(textoOferta: string, textoBases: string, paginas: Map<NumeroDeAnexo, number[]>): Promise<RevisionDelTexto | null> {
  const hojas = paginasDe(textoOferta);
  const delAnexo = (n: NumeroDeAnexo) => hojas.filter((h) => (paginas.get(n) ?? []).includes(h.n)).map((h) => `=== Página ${h.n} ===\n${h.t.slice(0, 5000)}`).join('\n');
  const anexos = ([1, 2, 3, 4, 5] as NumeroDeAnexo[])
    .filter((n) => paginas.get(n)?.length)
    .map((n) => `### ${NOMBRE[n]}\nPLANTILLA DE LAS BASES:\n${plantillaDelAnexo(textoBases, n) || '(no se encontró en las Bases)'}\n\nEN LA OFERTA:\n${delAnexo(n)}`);
  if (!anexos.length) return null;
  const yaVistas = new Set([...paginas.values()].flat());
  const respaldo = hojas
    .filter((h) => !yaVistas.has(h.n) && DE_LA_REPRESENTACION.test(h.t.slice(0, 3000)))
    .slice(0, 8)
    .map((h) => `=== Página ${h.n} ===\n${h.t.slice(0, 4000)}`)
    .join('\n');
  try {
    const { text } = await generateText({
      model: chatModel,
      system: SISTEMA_TEXTO,
      prompt: `${anexos.join('\n\n')}\n\n### DOCUMENTOS DE LA OFERTA PARA CONTRASTAR EL ANEXO N° 1 (vigencia de poder, DNI, promesa de consorcio):\n${respaldo || '(no se encontraron)'}`,
      temperature: 0,
      maxTokens: 4000,
      abortSignal: AbortSignal.timeout(120_000),
    });
    const o = parseJsonLoose(text) as Partial<RevisionDelTexto> | null;
    if (!o) return null;
    const textoPlano = plano(textoOferta);
    // Lo que dice que está en el anexo tiene que estar en la oferta.
    const consta = (frase: string) => {
      const t = plano(frase);
      return t.length < 4 || textoPlano.includes(t.slice(0, 40));
    };
    const plantillas = new Map(([1, 2, 3, 4, 5] as NumeroDeAnexo[]).map((n) => [n, plantillaDelAnexo(textoBases, n)]));
    const delAnexoEnLaOferta = new Map(([1, 2, 3, 4, 5] as NumeroDeAnexo[]).map((n) => [n, delAnexo(n)]));
    return {
      anexo1: (Array.isArray(o.anexo1) ? o.anexo1 : [])
        .filter((x) => x && String(x.dato ?? '').trim() && consta(String(x.enElAnexo ?? '')) && consta(String(x.enElDocumento ?? '')))
        .filter((x) => !mismoDato(String(x.enElAnexo ?? ''), String(x.enElDocumento ?? '')))
        .map((x) => ({
        dato: String(x.dato).trim(),
        enElAnexo: String(x.enElAnexo ?? '').trim(),
        enElDocumento: String(x.enElDocumento ?? '').trim(),
        documento: String(x.documento ?? '').trim(),
        pagina: String(x.pagina ?? '').trim(),
      })),
      sinDocumento: String(o.sinDocumento ?? '').trim(),
      modificados: (Array.isArray(o.modificados) ? (o.modificados as Array<Record<string, unknown>>) : [])
        .filter((x) => x && [1, 2, 3, 4, 5].includes(Number(x.anexo)) && String(x.loQueCambia ?? '').trim())
        .filter((x) => cambioComprobado(x, plantillas.get(Number(x.anexo) as NumeroDeAnexo) ?? '', delAnexoEnLaOferta.get(Number(x.anexo) as NumeroDeAnexo) ?? ''))
        .map((x) => ({ anexo: Number(x.anexo) as NumeroDeAnexo, loQueCambia: String(x.loQueCambia).trim(), pagina: String(x.pagina ?? '').trim() })),
    };
  } catch (e) {
    console.warn('[evaluacion] revisión del texto de los anexos omitida:', (e as Error).message.slice(0, 160));
    return null;
  }
}

/** Lo del texto, a las fichas: una diferencia o un formato cambiado lo ve el comité, con lo que se encontró. */
export function aplicarTexto(fichas: FichaRequisito[], r: RevisionDelTexto): FichaRequisito[] {
  return fichas.map((f) => {
    const n = anexoDeLaFicha(f.requisito);
    if (!n) return f;
    const partes: string[] = [];
    if (n === 1 && r.anexo1.length) {
      partes.push(
        `El Anexo N° 1 no coincide con los documentos de la oferta: ${r.anexo1
          .map((x) => `${x.dato}: «${x.enElAnexo}» en el anexo y «${x.enElDocumento}» en ${x.documento || 'el documento'}${x.pagina ? ` (pág. ${x.pagina})` : ''}`)
          .join('; ')}.`,
      );
    }
    const cambios = r.modificados.filter((x) => x.anexo === n);
    if (cambios.length) partes.push(`El formato fue modificado: ${cambios.map((x) => `${x.loQueCambia}${x.pagina ? ` (pág. ${x.pagina})` : ''}`).join('; ')}. Los anexos no pueden establecer condiciones distintas a las del formato.`);
    if (!partes.length) return f;
    const hallazgo = `${f.hallazgo} ${partes.join(' ')}`.trim();
    return f.resultado === 'cumple' ? { ...f, hallazgo, resultado: 'revision_humana', confianza: 'media' } : { ...f, hallazgo };
  });
}

// ───────────────────────── todo junto ─────────────────────────

/** Las páginas que cita la evidencia de una ficha: «Folio 8-9», «12», «págs. 3 y 4». */
export function paginasCitadas(fichas: FichaRequisito[]): number[] {
  const ns = fichas.flatMap((f) => f.evidencia.flatMap((e) => {
    const u = e.ubicacion ?? '';
    const rango = u.match(/(\d+)\s*[-–]\s*(\d+)/);
    if (rango && Number(rango[2]) >= Number(rango[1]) && Number(rango[2]) - Number(rango[1]) < 6) return Array.from({ length: Number(rango[2]) - Number(rango[1]) + 1 }, (_, i) => Number(rango[1]) + i);
    return (u.match(/\d+/g) ?? []).map(Number);
  }));
  return [...new Set(ns.filter((n) => n > 0))].slice(0, 6);
}

/**
 * Revisa las firmas y el texto de los anexos de admisión de una oferta.
 * Si algo falla, las fichas quedan como estaban.
 */
export async function revisarAnexosDeAdmision(args: {
  fichas: FichaRequisito[];
  textoOferta: string;
  textoBases: string;
  lector: LectorDePaginas | undefined;
  nombre: string;
  identificacion?: IdentificacionPostor | null;
}): Promise<FichaRequisito[]> {
  const { fichas, textoOferta, textoBases, lector, nombre, identificacion } = args;
  const consorcio = !!identificacion?.esConsorcio && (identificacion.integrantes?.length ?? 0) > 0;
  const pedidos = [...new Set(fichas.map((f) => anexoDeLaFicha(f.requisito)).filter((n): n is NumeroDeAnexo => n !== null))];
  if (!pedidos.length) return fichas;
  // Si el título no se encontró, las páginas que citó la ficha.
  const citadas = (n: NumeroDeAnexo) => paginasCitadas(fichas.filter((f) => anexoDeLaFicha(f.requisito) === n));
  const halladas = new Map<NumeroDeAnexo, number[]>(pedidos.map((n) => [n, paginasDelAnexo(textoOferta, n)]));
  // Los anexos de admisión van juntos al comienzo. Un «Anexo N° 4» cientos
  // de páginas después es la promesa de un contrato anterior, adjunta para
  // la experiencia (prueba con una oferta real de 838 páginas, 18/12/2026).
  const primeras = [...halladas.values()].filter((ps) => ps.length).map((ps) => Math.min(...ps));
  const hasta = primeras.length ? Math.min(...primeras) + 30 : Infinity;
  const deOtros = (n: NumeroDeAnexo) => new Set([...halladas].filter(([m]) => m !== n).flatMap(([, ps]) => ps));
  const paginas = new Map<NumeroDeAnexo, number[]>(
    pedidos.map((n) => {
      const ps = halladas.get(n)!.filter((x) => x <= hasta);
      if (ps.length) return [n, ps];
      // La desafectación solo la presenta quien la invoca: si no está, no se
      // buscan sus firmas en los folios que la ficha citó (en la prueba del
      // 18/12/2026 citaba la hoja del Anexo N° 3). Tampoco en hojas de otro anexo.
      if (n === 5) return [n, []];
      const otros = deOtros(n);
      return [n, citadas(n).filter((x) => x <= hasta && !otros.has(x))];
    }),
  );
  // La promesa solo se exige a un consorcio, y la desafectación solo a quien la invoca.
  const faltantes = pedidos.filter((n) => !paginas.get(n)!.length && (n === 1 || n === 2 || n === 3 || (n === 4 && consorcio)));
  const ctx: Contexto = {
    consorcio,
    integrantes: consorcio ? identificacion!.integrantes.map((i) => i.nombre) : [identificacion?.nombre || nombre],
    representanteComun: identificacion?.representanteComun || undefined,
  };
  const [vistos, texto] = await Promise.all([mirarFirmas(lector, paginas, nombre).catch(() => null), revisarTextoDeLosAnexos(textoOferta, textoBases, paginas).catch(() => null)]);
  let salida = aplicarFirmas(fichas, (vistos ?? []).map((a) => juzgarFirmas(a, ctx)), faltantes);
  if (texto) salida = aplicarTexto(salida, texto);
  return salida;
}
