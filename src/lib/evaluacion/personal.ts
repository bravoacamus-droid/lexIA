/**
 * La experiencia del personal clave, certificado por certificado, con el
 * criterio de la Resolución N° 08305-2026-TCP-S2.
 *
 * POR QUÉ
 *
 * César (documento 13, 10/10/2026): la experiencia del personal clave se
 * acredita detallando de qué obras o servicios proviene; no bastan el
 * cargo y el plazo. Si el Tribunal tiene una sola posición, se descalifica
 * con ella; si tiene dos, se advierten ambas (eso lo hace el contraste,
 * jurisprudencia.ts). La 08305 confirmó la descalificación del Consorcio
 * Mantenimiento Vial Ayacucho en este mismo concurso por el certificado de
 * su especialista de suelos.
 *
 * Pedido dentro de la lectura general, el modelo dejaba vacíos los datos
 * de cada certificado y la regla no se aplicaba. Aquí es una consulta por
 * cargo, sobre las páginas de certificados, y la cuenta la hace el código.
 */
import { generateText } from 'ai';
import { chatModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { plano } from './equipos';

export interface CargoDeBases {
  cargo: string;
  meses: number;
  exigencia: string;
}

/** «RESIDENTE DE OBRA Con 60 meses como: … en obras y/o servicios en …». */
export function cargosDeBases(extracto: string): CargoDeBases[] {
  const salida: CargoDeBases[] = [];
  // «RESIDENTE DE OBRA Con 60 meses como…», «ESPECIALISTA… Con experiencia
  // mínima de 36 meses…», «1.1 UN RESPONSABLE DE LA EJECUCION DEL SERVICIO.
  // Con experiencia de 02 años, contados a partir del título…».
  const rx = /([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ ()/,-]{4,90}?)[.:]?\s+Con\s+(?:(?:una\s+)?experiencia\s+(?:m[íi]nima\s+)?de\s+)?(?:un\s+)?(\d{1,3})\s+(meses|mes|años|año)/g;
  const ms = [...extracto.matchAll(rx)];
  ms.forEach((m, i) => {
    const fin = i + 1 < ms.length ? ms[i + 1].index! : Math.min(extracto.length, m.index! + 1500);
    const cargo = m[1].replace(/^(?:EXPERIENCIA DEL PERSONAL CLAVE|B\.\d(?:\.\d)?\.?)\s*/g, '').trim();
    const meses = /^a/.test(m[3]) ? Number(m[2]) * 12 : Number(m[2]);
    salida.push({ cargo, meses, exigencia: extracto.slice(m.index!, fin).replace(/\s+/g, ' ').slice(0, 1200) });
  });
  return salida.length ? salida : cargosDeObra(extracto);
}

const DE_CARGO = /RESIDENTE|ESPECIALISTA|INGENIER|ARQUITECT|JEFE|SUPERVISOR|COORDINADOR|RESPONSABLE|PREVENCIONISTA|ASISTENTE|T[ÉE]CNICO|MAESTRO|GERENTE|ADMINISTRADOR/;

/**
 * Las Bases de obras lo escriben de otra forma y no se leía ningún cargo
 * (13/12/2026):
 *   · en tabla, con las actividades y la profesión entre el cargo y el
 *     tiempo: «INGENIERO RESIDENTE DE OBRA | … | Experiencia mínima de
 *     Veinticuatro (24) meses, computados desde la colegiatura como…»
 *     (LP Abreviada de Obras N° 01-2026/GOB.REG.HVCA/C-2);
 *   · en una frase: «El RESIDENTE DE OBRA debe acreditar una experiencia
 *     mínima de veinticuatro (24) meses» (LP de Obras N° 001-2026-MDP/J).
 * El cargo es el primero escrito en mayúsculas desde el tiempo anterior: la
 * profesión puede ir también en mayúsculas («INGENIERO INDUSTRIAL…»), pero
 * va después.
 */
function cargosDeObra(extracto: string): CargoDeBases[] {
  const texto = extracto.split(/\n\s*Acreditaci[óo]n\s*:/i)[0];
  const tiempos = [...texto.matchAll(/\(\s*(\d{1,3})\s*\)\s*(meses|años)|experiencia\s+(?:m[íi]nima\s+)?(?:de\s+)?(\d{1,3})\s+(meses|años)/gi)];
  const inicio = (i: number) => (i < 0 ? 0 : tiempos[i].index! + tiempos[i][0].length);
  const cargos = tiempos.map((_, i) => {
    const desde = inicio(i - 1);
    const tramo = texto.slice(desde, tiempos[i].index!);
    const m = [...tramo.matchAll(/(?<![\p{L}])\p{Lu}[\p{Lu} ().,/-]{6,90}(?![\p{Ll}])/gu)].find((x) => DE_CARGO.test(x[0]));
    return m ? { cargo: m[0].replace(/[\s.,(/-]+$/, '').replace(/\s+/g, ' ').trim(), en: desde + m.index! } : null;
  });
  return tiempos.flatMap((m, i) => {
    const c = cargos[i];
    if (!c) return [];
    const n = Number(m[1] ?? m[3]);
    const fin = cargos.slice(i + 1).find(Boolean)?.en ?? Math.min(texto.length, m.index! + 1500);
    return [{ cargo: c.cargo, meses: /^a/i.test(m[2] ?? m[4]) ? n * 12 : n, exigencia: texto.slice(c.en, fin).replace(/\s+/g, ' ').slice(0, 1200) }];
  });
}

/** «01/02/2020» o «2020-02-01» → día; null si la fecha no está completa. */
function dia(f: unknown): Date | null {
  const t = String(f ?? '').replace(/^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/, '$3/$2/$1');
  const m = t.match(/^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\s*$/);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Los meses de varios períodos contando una sola vez lo que se traslapa,
 * como mandan las Bases («sólo se considera una vez el periodo
 * traslapado»). Null si a algún período le falta una fecha.
 */
export function mesesSinTraslape(periodos: Array<{ desde: unknown; hasta: unknown }>): number | null {
  const ps = periodos.map((p) => ({ a: dia(p.desde), b: dia(p.hasta) }));
  if (!ps.length || ps.some((p) => !p.a || !p.b || p.b < p.a)) return null;
  const orden = ps.map((p) => ({ a: p.a!.getTime(), b: p.b!.getTime() + 86_400_000 })).sort((x, y) => x.a - y.a);
  const unidos: Array<{ a: number; b: number }> = [];
  for (const p of orden) {
    const u = unidos.at(-1);
    if (u && p.a <= u.b) u.b = Math.max(u.b, p.b);
    else unidos.push({ ...p });
  }
  const meses = unidos.reduce((s, u) => {
    const a = new Date(u.a);
    const b = new Date(u.b);
    return s + (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) + (b.getUTCDate() - a.getUTCDate()) / 30;
  }, 0);
  return Math.round(meses * 10) / 10;
}

export interface ResultadoCargo {
  cargo: string;
  profesional: string;
  exigidos: number;
  /** Meses de certificados que nombran la obra o servicio. */
  conObra: number;
  /** De esos, los que además son del tipo de obra o servicio exigido. */
  delTipo: number;
  /** Todos los meses que suman los certificados leídos. */
  total: number;
  /** Meses contados dos veces porque los períodos se traslapan. */
  traslape?: number;
  sinObra: Array<{ empleador: string; folio: string; meses: number }>;
  otroTipo: Array<{ empleador: string; folio: string; meses: number; motivo: string }>;
  /** Meses del tipo exigido sin los certificados en duda; falta si no hay duda. */
  seguros?: number;
  /** Los que una lectura acepta y otra no: se cuentan, y decide el comité. */
  enDuda?: Array<{ empleador: string; folio: string; meses: number; motivo: string }>;
}

type Certificado = Record<string, unknown>;

/**
 * Dos lecturas de los certificados de un cargo. Uno solo queda fuera por su
 * tipo si las DOS lo dicen: con una, el Consorcio Prueba Dos quedó
 * descalificado en una corrida (13/12/2026) por un certificado que en la
 * anterior valía, porque «no acredita plenamente» las funciones. Es el mismo
 * criterio que con la experiencia del postor.
 */
export function cruzarLecturas(a: Certificado[], b: Certificado[] | null): Certificado[] {
  const clave = (x: Certificado) => `${plano(String(x.desde ?? ''))}|${plano(String(x.hasta ?? ''))}`;
  const folio = (x: Certificado) => String(x.folio ?? '').match(/\d+/)?.[0]?.replace(/^0+/, '') ?? '';
  return a.map((x) => {
    const otro = b?.find((y) => clave(y) === clave(x) && clave(x) !== '|') ?? b?.find((y) => folio(x) !== '' && folio(y) === folio(x));
    const obraOServicio = String(x.obraOServicio ?? '').trim() || String(otro?.obraOServicio ?? '').trim();
    const niegan = [x, otro].filter((y) => y?.cumpleTipo === false);
    if (niegan.length === 0 || (otro && niegan.length === 2)) return { ...x, obraOServicio };
    return { ...x, obraOServicio, cumpleTipo: null, enDuda: String(niegan[0]!.motivoTipo ?? '').trim() || 'las lecturas no coinciden' };
  });
}

const PALABRAS: Array<[RegExp, RegExp]> = [
  [/residente|responsable/, /residente|responsable|jefe de (?:obra|servicio)|supervisor|inspector|coordinador/],
  [/estructura/, /estructur/],
  [/electric|electro/, /electric|electro/],
  [/suelos|pavimento/, /suelos|pavimento|geotecn/],
  [/ambiental|ssoma|seguridad/, /ambiental|ssoma|seguridad|medio ambiente/],
  [/soldad/, /soldad|operario/],
];

const SISTEMA = `Revisas la experiencia del PERSONAL CLAVE de un cargo en una oferta.
1. Identifica a cada profesional propuesto para el cargo (Anexo N° 16 o equivalente). Si el cargo pide varias personas («tres especialistas»), cada una por separado.
2. Para cada profesional, lista CADA certificado, constancia o contrato que la oferta presenta para acreditar SU experiencia: empleador, folio (página), cargo que dice el documento, fechas ("desde" y "hasta" en formato dd/mm/aaaa, tal como constan; vacío si el documento no da el día), meses que computa (sin traslapes con los demás), y:
   · "obraOServicio": el nombre de la obra o servicio de la que proviene la experiencia, COPIADO LITERAL del certificado; vacío si el certificado solo dice el cargo, la empresa y el período. Lo que diga el Anexo N° 16 o una declaración del postor no cuenta.
   · "cumpleTipo": true si esa obra o servicio Y el cargo corresponden a lo que exigen las Bases para este cargo; false si no; null si no se puede saber. Revisa CADA condición que ponen las Bases (el cargo; el tipo de obra o servicio, p. ej. espacios deportivos o áreas recreativas; los componentes, p. ej. instalación de coberturas o estructuras metálicas) y di en "motivoTipo" cuáles se cumplen y cuál falta, con lo que dice el certificado. Que dos períodos se traslapen no lo hace false: eso se cuenta aparte. Que el certificado no detalle las funciones tampoco, si nombra el cargo y la obra y las Bases no exigen que las detalle: si dudas, null.
3. La experiencia se cuenta por certificados, NO por los años transcurridos desde el título: el título solo marca desde cuándo se cuenta.
Devuelve SOLO JSON: {"profesionales": [{"nombre": "", "certificados": [{"empleador": "", "folio": "", "cargo": "", "desde": "", "hasta": "", "meses": número, "obraOServicio": "", "cumpleTipo": true|false|null, "motivoTipo": ""}]}]}`;

export async function comprobarPersonal(texto: string, cargos: CargoDeBases[]): Promise<ResultadoCargo[]> {
  const textoPlano = plano(texto);
  const paginas = texto.split(/(?==== P[áa]gina \d+ ===)/).filter((p) => /=== P[áa]gina \d+ ===/.test(p));
  const porCargo = await Promise.all(
    cargos.map(async (c): Promise<ResultadoCargo[]> => {
      const claves = PALABRAS.find(([rx]) => rx.test(plano(c.cargo)))?.[1] ?? new RegExp(plano(c.cargo).split(' ').filter((w) => w.length > 4)[0] ?? 'experiencia');
      const suyas = paginas
        .filter((p) => {
          const t = plano(p);
          return claves.test(t) && /certific|constancia|contrato|conformidad|anexo n 1[69]|experiencia/.test(t);
        })
        .slice(0, 40);
      if (suyas.length === 0) return [];
      const leer = async () => {
        const { text } = await generateText({
          model: chatModel,
          system: SISTEMA,
          prompt: `CARGO: ${c.cargo}
LO QUE EXIGEN LAS BASES: ${c.exigencia}

PÁGINAS DE LA OFERTA:
${suyas.map((p) => p.slice(0, 6000)).join('\n\n')}`,
          temperature: 0,
          maxTokens: 8000,
          abortSignal: AbortSignal.timeout(150_000),
        });
        const o = parseJsonLoose(text) as { profesionales?: Array<Record<string, unknown>> } | null;
        return o?.profesionales ?? [];
      };
      const deEl = (pr?: Record<string, unknown>) => (Array.isArray(pr?.certificados) ? (pr!.certificados as Certificado[]) : []);
      const cuantos = (l: Array<Record<string, unknown>>) => l.reduce((s, pr) => s + deEl(pr).length, 0);
      const intentos = await Promise.allSettled([leer(), leer()]);
      const lecturas = intentos.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : [])).sort((x, y) => cuantos(y) - cuantos(x));
      if (lecturas.length === 0) throw (intentos[0] as PromiseRejectedResult).reason;
      const [una, otra] = lecturas;
      return una.flatMap((pr): ResultadoCargo[] => {
        const mismo = otra?.find((x) => plano(String(x.nombre ?? '')) === plano(String(pr.nombre ?? '')));
        const certificados = cruzarLecturas(deEl(pr), mismo ? deEl(mismo) : null);
        if (certificados.length === 0) return [];
        // Una obra que el modelo dice haber leído tiene que estar en la oferta.
        const tieneObra = (x: Record<string, unknown>) => {
          const obra = plano(String(x.obraOServicio ?? ''));
          return obra.length >= 12 && textoPlano.includes(obra.slice(0, 30));
        };
        const meses = (x: Record<string, unknown>) => Number(x.meses) || 0;
        const conObra = certificados.filter(tieneObra);
        // Las fechas las suma el código; si falta alguna, los meses leídos.
        const suma = (xs: typeof certificados) =>
          mesesSinTraslape(xs.map((x) => ({ desde: x.desde, hasta: x.hasta }))) ?? xs.reduce((s, x) => s + meses(x), 0);
        const uno = (x: Record<string, unknown>) => mesesSinTraslape([{ desde: x.desde, hasta: x.hasta }]) ?? meses(x);
        const bruto = certificados.reduce((s, x) => s + uno(x), 0);
        const enDuda = conObra.filter((x) => x.enDuda);
        return [
          {
            cargo: c.cargo,
            profesional: String(pr.nombre ?? ''),
            exigidos: c.meses,
            conObra: suma(conObra),
            delTipo: suma(conObra.filter((x) => x.cumpleTipo !== false)),
            total: bruto,
            ...(enDuda.length
              ? {
                  seguros: suma(conObra.filter((x) => x.cumpleTipo !== false && !x.enDuda)),
                  enDuda: enDuda.map((x) => ({ empleador: String(x.empleador ?? ''), folio: String(x.folio ?? ''), meses: meses(x), motivo: String(x.enDuda) })),
                }
              : {}),
            traslape: Math.max(0, Math.round((bruto - suma(certificados)) * 10) / 10),
            sinObra: certificados
              .filter((x) => !tieneObra(x))
              .map((x) => ({ empleador: String(x.empleador ?? ''), folio: String(x.folio ?? ''), meses: meses(x) })),
            otroTipo: conObra
              .filter((x) => x.cumpleTipo === false)
              .map((x) => ({
                empleador: String(x.empleador ?? ''),
                folio: String(x.folio ?? ''),
                meses: meses(x),
                motivo: String(x.motivoTipo ?? '').trim(),
              })),
          },
        ];
      });
    }),
  );
  return porCargo.flat();
}

const CRITERIO =
  'la Resolución N° 08305-2026-TCP-S2 exige que la experiencia del personal clave se acredite detallando de qué obras o servicios proviene, sin que basten el cargo y el plazo';

/**
 * Los meses de cada profesional para el factor que los puntúa. El cargo del
 * que no se leyó ningún certificado va sin cuenta: no saber no es «cero».
 */
export function personalVerificado(cargos: CargoDeBases[], resultados: ResultadoCargo[]) {
  return cargos.flatMap((c) => {
    const suyos = resultados.filter((r) => r.cargo === c.cargo);
    return suyos.length
      ? suyos.map((r) => ({ cargo: c.cargo, profesional: r.profesional, exigidos: c.meses, acreditados: (r.seguros !== undefined && r.seguros !== r.delTipo ? null : r.delTipo) as number | null }))
      : [{ cargo: c.cargo, profesional: '', exigidos: c.meses, acreditados: null }];
  });
}

/**
 * La observación para el ítem del cargo, y si lo deja sin cumplir. Solo
 * decide cuando con todos los certificados leídos se llega a lo exigido
 * y sin los observados no: si ni con todos se llega, la lista leída puede
 * estar incompleta y decide la lectura general.
 */
export function observacionDeCargo(r: ResultadoCargo): { noCumple: boolean; alComite: boolean; observacion: string } | null {
  const traslape = r.traslape ?? 0;
  // La duda solo importa si de ella depende llegar a lo exigido.
  const alComite = r.seguros !== undefined && r.delTipo >= r.exigidos && r.seguros < r.exigidos;
  if (r.sinObra.length === 0 && r.otroTipo.length === 0 && traslape < 1 && !alComite) return null;
  const quien = r.profesional ? `${r.profesional}: ` : '';
  const partes: string[] = [];
  if (r.sinObra.length) {
    partes.push(
      `los certificados de ${r.sinObra.map((x) => `${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''}`).join('; ')} no indican la obra o servicio de la que proviene la experiencia (${CRITERIO})`,
    );
  }
  if (r.otroTipo.length) {
    partes.push(
      `la experiencia de ${r.otroTipo
        .map((x) => `${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''}${x.motivo ? ` — ${x.motivo}` : ''}`)
        .join('; ')} no proviene del tipo de obra o servicio que exigen las Bases para el cargo`,
    );
  }
  if (alComite) {
    partes.push(
      `no es seguro que la experiencia de ${r.enDuda!.map((x) => `${x.empleador}${x.folio ? ` (folio ${x.folio})` : ''} — ${x.motivo}`).join('; ')} sea del tipo que exigen las Bases; sin ella se acreditan ${Math.round(r.seguros!)} de ${r.exigidos} meses y el comité debe decidirlo`,
    );
  }
  if (traslape >= 1) partes.push(`hay ${traslape} meses traslapados entre sus certificados, que se cuentan una sola vez`);
  const decide = r.delTipo < r.exigidos && r.total >= r.exigidos;
  return {
    noCumple: decide,
    alComite: alComite && !decide,
    observacion: decide
      ? `${quien}${partes.join('; ')}. Con esa corrección se acreditan ${Math.round(r.delTipo)} de ${r.exigidos} meses exigidos.`
      : `${quien}${partes.join('; ')}${r.delTipo >= r.exigidos && !alComite ? `; aun así se alcanzan los meses exigidos (${Math.round(r.delTipo)} de ${r.exigidos})` : ''}.`,
  };
}
