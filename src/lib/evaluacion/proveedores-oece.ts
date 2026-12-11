/**
 * Lo que dice el Buscador de Proveedores del OECE de cada postor: sanciones
 * del Tribunal, inhabilitaciones, medidas cautelares, penalidades e
 * impedimentos.
 *
 * POR QUÉ
 *
 * César (11/12/2026, pregunta 13): la veracidad del Anexo N° 3 «se verifica
 * en el Buscador de Proveedores»; el acta ya lo dice, pero la consulta la
 * hacía el comité a mano. Aquí se hace por cada postor y, si es consorcio,
 * por cada integrante.
 *
 * QUÉ NO HACE
 *
 * No cambia ningún resultado: si una sanción vigente deja fuera a un postor
 * depende de la fecha y de su alcance, y lo decide el comité. Tampoco da por
 * limpio a nadie cuando el OECE no contesta o contesta a medias.
 *
 * Del buscador solo se guarda lo del proveedor. Los socios, representantes y
 * familiares que devuelve son datos de personas: de los impedimentos se dice
 * la fuente y cuántas coincidencias hay, y los nombres se miran en el
 * buscador.
 */
import type { IdentificacionPostor } from './identificacion';

const SERVICIO = 'https://eap.oece.gob.pe/ficha-proveedor-cns/1.0/ficha';
export const URL_DEL_BUSCADOR = 'https://apps.osce.gob.pe/perfilprov-ui/';
const ESPERA_MS = 20_000;

export interface HallazgoDelProveedor {
  clase: 'sancion' | 'inhabilitacion' | 'medida_cautelar' | 'penalidad' | 'impedimento' | 'sunat' | 'grupo_economico';
  /** null: el buscador no lo dice y hay que comprobarlo. */
  vigente: boolean | null;
  texto: string;
}

export interface ConsultaDeProveedor {
  /** El postor o el integrante, como se presenta en la oferta. */
  nombre: string;
  ruc?: string;
  estado:
    | 'consultado'
    /** El RUC leído de la oferta es de otra empresa: no se muestra lo suyo. */
    | 'otro_proveedor'
    | 'ruc_no_leido'
    | 'sin_respuesta';
  /** Como figura en el registro. */
  razonSocial?: string;
  /** El OECE no devolvió alguna de las secciones: que no salga algo no quiere decir que no exista. */
  incompleto?: boolean;
  hallazgos: HallazgoDelProveedor[];
  consultado: string;
}

// ── RUC ─────────────────────────────────────────────────────────────

/** Once dígitos con un prefijo que existe y el dígito verificador correcto: descarta los que el OCR leyó mal. */
export function rucValido(ruc: string): boolean {
  if (!/^(?:10|15|16|17|20)\d{9}$/.test(ruc)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(ruc[i]), 0);
  return (11 - (suma % 11)) % 10 === Number(ruc[10]);
}

const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

/** Palabras que comparten miles de empresas: no sirven para saber si dos nombres son el mismo. */
const GENERICAS = new Set(
  'SAC SAA SRL EIRL SA SCRL SOCIEDAD ANONIMA CERRADA ABIERTA COMERCIAL RESPONSABILIDAD LIMITADA EMPRESA INDIVIDUAL DE DEL LA EL LOS LAS Y E EN CONTRATISTA CONTRATISTAS GENERAL GENERALES CONSTRUCTORA CONSTRUCTOR CONSTRUCTORES CONSTRUCCION CONSTRUCCIONES CONSULTORES CONSULTORA CONSULTORIA SERVICIOS SERVICIO INVERSIONES CORPORACION GRUPO REPRESENTACIONES INGENIERIA INGENIEROS INGENIERO PERU COMPANIA MULTISERVICIOS NEGOCIACIONES IMPORTACIONES EXPORTACIONES'.split(' '),
);

function propias(nombre: string): string[] {
  const todas = plano(nombre)
    .replace(/\b((?:[A-Z]\.\s?){2,})/g, (s) => `${s.replace(/[.\s]/g, '')} `)
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  const p = todas.filter((w) => w.length > 1 && !GENERICAS.has(w));
  return p.length ? p : todas;
}

/** Iguales, o con una letra de diferencia si la palabra es larga: el OCR confunde letras. */
function parecida(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let ja = a.length - 1;
  let jb = b.length - 1;
  while (ja >= i && jb >= i && a[ja] === b[jb]) {
    ja--;
    jb--;
  }
  return Math.max(ja, jb) - i < 1;
}

/** Si el nombre de la oferta y la razón social del registro son de la misma empresa. */
export function mismoProveedor(enLaOferta: string, enElRegistro: string): boolean {
  const a = propias(enLaOferta);
  const b = propias(enElRegistro);
  if (!a.length || !b.length) return false;
  const comunes = a.filter((x) => b.some((y) => parecida(x, y))).length;
  return comunes / Math.min(a.length, b.length) >= 0.6;
}

/**
 * Los RUC que pueden ser de `nombre`, del más probable al menos: el que leyó
 * el modelo y los que la oferta escribe junto a su nombre. En la evaluación
 * de Ayacucho una ficha atribuía a un postor el RUC de otra empresa, así que
 * ninguno vale hasta comprobar la razón social.
 */
export function rucsPosibles(nombre: string, leido: string | undefined, texto: string): string[] {
  const cuenta = new Map<string, number>();
  const limpio = leido?.replace(/\D/g, '') ?? '';
  if (rucValido(limpio)) cuenta.set(limpio, 1000);
  const clave = propias(nombre);
  if (clave.length) {
    const t = plano(texto);
    for (const m of t.matchAll(/\b(?:10|15|16|17|20)\d{9}\b/g)) {
      if (!rucValido(m[0])) continue;
      const cerca = new Set(t.slice(Math.max(0, m.index! - 160), m.index! + 160).split(/[^A-Z0-9]+/));
      if (clave.filter((w) => cerca.has(w)).length / clave.length >= 0.6) cuenta.set(m[0], (cuenta.get(m[0]) ?? 0) + 1);
    }
  }
  return [...cuenta].sort((a, b) => b[1] - a[1]).map(([r]) => r);
}

// ── Lectura de la respuesta ─────────────────────────────────────────

type Objeto = Record<string, unknown>;
const objeto = (x: unknown): Objeto | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Objeto) : null);
const lista = (x: unknown): Objeto[] => (Array.isArray(x) ? x.map(objeto).filter((o): o is Objeto => !!o) : []);
const texto = (x: unknown): string => (typeof x === 'string' || typeof x === 'number' ? String(x).replace(/\s+/g, ' ').trim() : '');

/** Cada sección del servicio dice si salió bien. `data` trae un código por cada registro que consultó. */
function salioBien(seccion: Objeto | null): boolean {
  const r = objeto(seccion?.resultadoT01);
  if (!r || texto(r.codigo) !== '00') return false;
  const codigos = objeto(r.mensajes)?.data;
  return !Array.isArray(codigos) || codigos.every((c) => texto(c) === '00');
}

const soles = (t: string) => {
  const n = Number(t.replace(/,/g, ''));
  return t && Number.isFinite(n) ? `S/ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : t;
};

function describir(o: Objeto, clase: string): string {
  const desde = texto(o.fechaIni);
  const hasta = texto(o.fechaFin);
  const motivos = Array.isArray(o.motivos) ? o.motivos.map(texto).filter(Boolean).join(' ') : texto(o.motivos);
  return [
    [clase, texto(o.descripcion).toLowerCase()].filter(Boolean).join(': ') + (texto(o.montoTexto) ? ` de ${soles(texto(o.montoTexto))}` : ''),
    texto(o.nroRes) ? `Resolución N° ${texto(o.nroRes)}${texto(o.fechaResol) ? ` (${texto(o.fechaResol)})` : ''}` : '',
    desde ? (hasta ? `del ${desde} al ${hasta}` : `desde el ${desde}, sin fecha de término`) : '',
    texto(o.periodo) ? `periodo: ${texto(o.periodo).toLowerCase()}` : '',
    texto(o.indPago) ? `pago de la multa: ${texto(o.indPago).toLowerCase()}` : '',
    motivos ? `motivo: ${motivos}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 900);
}

/** Cada registro que el buscador cruza para los impedimentos, y dónde viene su lista. */
const IMPEDIMENTOS: Array<[clave: string, lista: string, nombre: string]> = [
  ['autoridadesVigentes', 'autoridades', 'Autoridades en ejercicio'],
  ['servidoresSancionados', 'servidoresSanc', 'Servidores públicos sancionados'],
  ['abogadoSancionado', 'sanciones', 'Abogados sancionados'],
  ['sancionesTCE', 'sanciones', 'Vinculados a proveedores sancionados por el Tribunal'],
  ['inhabsMJ', 'inhabilitaciones', 'Vinculados a inhabilitaciones por mandato judicial'],
  ['inhabsAD', 'inhabilitaciones', 'Vinculados a inhabilitaciones administrativas'],
  ['jueces', 'jueces', 'Jueces'],
  ['funcionariosCgr', 'funcionarios', 'Funcionarios con declaración jurada de intereses'],
  ['famFuncionariosCgr', 'famfuncionarios', 'Familiares de funcionarios con declaración jurada de intereses'],
];

/** La respuesta del servicio, sin los datos de personas. null si no trae al proveedor. */
export function leerFichaDelOece(json: unknown): Pick<ConsultaDeProveedor, 'razonSocial' | 'incompleto' | 'hallazgos'> | null {
  const raiz = objeto(json);
  const sunat = objeto(raiz?.datosSunat);
  const razonSocial = texto(sunat?.razon).replace(/^"|"$/g, '').trim();
  if (!raiz || !razonSocial) return null;

  const hallazgos: HallazgoDelProveedor[] = [];
  const ant = objeto(raiz.antecedentes);
  const vigencia = (o: Objeto) => (typeof o.vigente === 'boolean' ? o.vigente : null);
  for (const o of lista(ant?.sanciones)) hallazgos.push({ clase: 'sancion', vigente: vigencia(o), texto: describir(o, 'Sanción del Tribunal') });
  for (const o of lista(ant?.inhsJudicial)) hallazgos.push({ clase: 'inhabilitacion', vigente: vigencia(o), texto: describir(o, 'Inhabilitación por mandato judicial') });
  for (const o of lista(ant?.inhsAdministrativa)) hallazgos.push({ clase: 'inhabilitacion', vigente: vigencia(o), texto: describir(o, 'Inhabilitación administrativa') });
  for (const o of lista(ant?.medidasCautelares)) hallazgos.push({ clase: 'medida_cautelar', vigente: vigencia(o), texto: describir(o, 'Medida cautelar') });
  for (const o of lista(ant?.penalidades)) hallazgos.push({ clase: 'penalidad', vigente: vigencia(o), texto: describir(o, 'Penalidad') });

  const imp = objeto(raiz.impedimentos);
  let incompleto = !salioBien(raiz) || !salioBien(sunat) || !salioBien(ant) || !salioBien(imp);
  // Una lista que falta no es una lista vacía.
  for (const k of ['sanciones', 'medidasCautelares', 'inhsJudicial', 'inhsAdministrativa', 'penalidades']) if (!Array.isArray(ant?.[k])) incompleto = true;
  for (const [clave, campo, nombre] of IMPEDIMENTOS) {
    const s = objeto(imp?.[clave]);
    if (!salioBien(s) || !Array.isArray(s?.[campo])) incompleto = true;
    const n = lista(s?.[campo]).length;
    if (n) {
      hallazgos.push({
        clase: 'impedimento',
        vigente: null,
        texto: `Posible impedimento — ${nombre}: ${n} ${n === 1 ? 'coincidencia' : 'coincidencias'} entre el proveedor y sus vinculados. Revise en el buscador de quién se trata y si el impedimento alcanza a esta contratación.`,
      });
    }
  }
  if (lista(objeto(imp?.gruposEconomicos)?.gruposeconomicos).length) {
    hallazgos.push({ clase: 'grupo_economico', vigente: false, texto: 'Figura en un grupo económico registrado ante la SMV: compruebe que no compita con otra empresa del mismo grupo.' });
  }
  const estado = texto(sunat?.estado).toUpperCase();
  const condicion = texto(sunat?.condicion).toUpperCase();
  if ((estado && estado !== 'ACTIVO') || (condicion && condicion !== 'HABIDO')) {
    hallazgos.push({ clase: 'sunat', vigente: true, texto: `Ante la SUNAT figura como ${[estado, condicion].filter(Boolean).join(' y ').toLowerCase()}.` });
  }
  return { razonSocial, hallazgos, ...(incompleto ? { incompleto } : {}) };
}

/**
 * Cómo se presenta cada consulta. «alerta»: hay algo vigente o por
 * comprobar; «antecedentes»: solo cosas que ya no están vigentes;
 * «pendiente»: no se pudo consultar, o no del todo.
 */
export function nivelDe(c: ConsultaDeProveedor): 'alerta' | 'pendiente' | 'antecedentes' | 'sin_registros' {
  if (c.hallazgos.some((h) => h.vigente !== false && h.clase !== 'penalidad')) return 'alerta';
  if (c.estado !== 'consultado' || c.incompleto) return 'pendiente';
  return c.hallazgos.length ? 'antecedentes' : 'sin_registros';
}

// ── Consulta ────────────────────────────────────────────────────────

export type Pedir = (ruc: string) => Promise<unknown>;

/** Solo sale el RUC, que es público. Un reintento: el servicio a veces tarda o corta. */
const pedirAlOece: Pedir = async (ruc) => {
  for (let intento = 1; ; intento++) {
    try {
      const r = await fetch(`${SERVICIO}/${ruc}`, {
        headers: { accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(ESPERA_MS),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (intento >= 2) throw e;
    }
  }
};

async function consultarUno(nombre: string, rucs: string[], pedir: Pedir): Promise<ConsultaDeProveedor> {
  const base = { nombre, hallazgos: [] as HallazgoDelProveedor[], consultado: new Date().toISOString() };
  if (rucs.length === 0) return { ...base, estado: 'ruc_no_leido' };
  let otro: ConsultaDeProveedor | null = null;
  // Con dos basta: el que leyó el modelo y, si era de otro, el que más sale junto al nombre.
  for (const ruc of rucs.slice(0, 2)) {
    try {
      const ficha = leerFichaDelOece(await pedir(ruc));
      if (!ficha) {
        otro ??= { ...base, ruc, estado: 'sin_respuesta' };
        continue;
      }
      if (mismoProveedor(nombre, ficha.razonSocial!)) return { ...base, ruc, estado: 'consultado', ...ficha };
      otro = { ...base, ruc, estado: 'otro_proveedor', razonSocial: ficha.razonSocial };
    } catch (e) {
      console.warn(`[oece] sin respuesta para ${ruc}:`, (e as Error).message.slice(0, 120));
      // Si no contesta, no se insiste con otro RUC: sería esperar el doble.
      return otro ?? { ...base, ruc, estado: 'sin_respuesta' };
    }
  }
  return otro!;
}

/** Los proveedores detrás de un postor: él mismo o, si es consorcio, cada integrante (el consorcio no tiene RUC propio). */
export function sujetosDelPostor(
  postor: string,
  identificacion: Pick<IdentificacionPostor, 'esConsorcio' | 'ruc' | 'integrantes'> | null | undefined,
): Array<{ nombre: string; ruc?: string }> {
  if (identificacion?.esConsorcio && identificacion.integrantes.length) {
    return identificacion.integrantes.map((x) => ({ nombre: x.nombre, ruc: x.ruc }));
  }
  return [{ nombre: postor, ruc: identificacion?.ruc }];
}

/** Nunca lanza: el OECE caído no debe tumbar una evaluación. */
export async function consultarProveedores(
  sujetos: Array<{ nombre: string; ruc?: string }>,
  textoOferta: string,
  pedir: Pedir = pedirAlOece,
): Promise<ConsultaDeProveedor[]> {
  return Promise.all(sujetos.map((s) => consultarUno(s.nombre, rucsPosibles(s.nombre, s.ruc, textoOferta), pedir)));
}
