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
 * QUÉ SE HACE CON ELLO (César, 11/12/2026, pregunta 15)
 *
 * La inhabilitación vigente —del Tribunal, judicial o de otra autoridad— deja
 * fuera al postor (`impedimento.ts`; César, 13/12/2026) y la consulta consta
 * en el acta (`constanciaDe`). La multa impaga no afecta la admisión ni la
 * evaluación, aunque el buscador muestre una suspensión en curso, que la Ley
 * N° 32069 no prevé (César, 14/12/2026): obliga a una cláusula en el contrato
 * (`avisoDeMulta`).
 * Nadie se da por limpio cuando el OECE no contesta o contesta a medias.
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
  /** Qué sanción del Tribunal es. Falta si el buscador no lo deja claro y en las consultas anteriores al 11/12/2026. */
  sancion?: 'inhabilitacion_temporal' | 'inhabilitacion_definitiva' | 'multa';
  resolucion?: string;
  /** Fecha de término, «dd/mm/aaaa». */
  hasta?: string;
  /** Multa que el buscador muestra como no pagada. */
  impaga?: boolean;
  /** Multa que el buscador muestra como pagada. */
  pagada?: boolean;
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
  /** Su domicilio fiscal registrado, que es el que consigna la constancia del RNP («según información declarada en la SUNAT»). */
  domicilio?: { departamento: string; provincia: string };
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

/** Los datos con los que se decide, aparte del texto que se muestra. */
function datosDeLaSancion(o: Objeto): Partial<HallazgoDelProveedor> {
  const tipo = plano(texto(o.descripcion));
  const sancion = /MULTA/.test(tipo)
    ? ('multa' as const)
    : /DEFINITIV/.test(tipo)
      ? ('inhabilitacion_definitiva' as const)
      : /INHABILIT|TEMPORAL/.test(tipo)
        ? ('inhabilitacion_temporal' as const)
        : undefined;
  return {
    ...(sancion ? { sancion } : {}),
    ...(texto(o.nroRes) ? { resolucion: texto(o.nroRes) } : {}),
    ...(texto(o.fechaFin) ? { hasta: texto(o.fechaFin) } : {}),
    ...(sancion === 'multa' && /^NO\b/.test(plano(texto(o.indPago))) ? { impaga: true } : {}),
    ...(sancion === 'multa' && /^(?:SI\b|PAGAD|CANCELAD)/.test(plano(texto(o.indPago))) ? { pagada: true } : {}),
  };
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

/**
 * El Tipo 4.D es de la persona inscrita, no de la empresa, pero quien está
 * inscrito no puede representarla (César, 14/12/2026). El nombre no se
 * guarda: lo compara el comité con quien firma.
 */
const DE_LA_PERSONA = new Set(['servidoresSancionados', 'inhabsAD']);
const QUE_MIRAR_DEL_INSCRITO =
  'Revise en el buscador de quién se trata. Si la sanción viene de su actuación en contrataciones (Tipo 4.D), no impide por sí sola que la empresa participe, pero esa persona no puede representarla: si firmó la oferta o los anexos, la oferta no es válida; para el contrato debe firmar otro representante acreditado.';

/** La respuesta del servicio, sin los datos de personas. null si no trae al proveedor. */
export function leerFichaDelOece(json: unknown): Pick<ConsultaDeProveedor, 'razonSocial' | 'incompleto' | 'hallazgos' | 'domicilio'> | null {
  const raiz = objeto(json);
  const sunat = objeto(raiz?.datosSunat);
  const razonSocial = texto(sunat?.razon).replace(/^"|"$/g, '').trim();
  if (!raiz || !razonSocial) return null;

  const hallazgos: HallazgoDelProveedor[] = [];
  const ant = objeto(raiz.antecedentes);
  const vigencia = (o: Objeto) => (typeof o.vigente === 'boolean' ? o.vigente : null);
  for (const o of lista(ant?.sanciones)) hallazgos.push({ clase: 'sancion', vigente: vigencia(o), texto: describir(o, 'Sanción del Tribunal'), ...datosDeLaSancion(o) });
  for (const o of lista(ant?.inhsJudicial)) hallazgos.push({ clase: 'inhabilitacion', vigente: vigencia(o), texto: describir(o, 'Inhabilitación por mandato judicial'), ...(texto(o.fechaFin) ? { hasta: texto(o.fechaFin) } : {}) });
  for (const o of lista(ant?.inhsAdministrativa)) hallazgos.push({ clase: 'inhabilitacion', vigente: vigencia(o), texto: describir(o, 'Inhabilitación administrativa'), ...(texto(o.fechaFin) ? { hasta: texto(o.fechaFin) } : {}) });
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
        texto: `Posible impedimento — ${nombre}: ${n} ${n === 1 ? 'coincidencia' : 'coincidencias'} entre el proveedor y sus vinculados. ${DE_LA_PERSONA.has(clave) ? QUE_MIRAR_DEL_INSCRITO : 'Revise en el buscador de quién se trata y si el impedimento alcanza a esta contratación.'}`,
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
  const provincia = texto(sunat?.provincia);
  return { razonSocial, hallazgos, ...(incompleto ? { incompleto } : {}), ...(provincia ? { domicilio: { departamento: texto(sunat?.departamento), provincia } } : {}) };
}

/**
 * Cómo se presenta cada consulta. «alerta»: hay algo vigente o por
 * comprobar; «antecedentes»: solo cosas que ya no están vigentes;
 * «pendiente»: no se pudo consultar, o no del todo.
 */
export function nivelDe(c: ConsultaDeProveedor): 'alerta' | 'pendiente' | 'antecedentes' | 'sin_registros' {
  if (c.hallazgos.some((h) => h.vigente !== false && h.clase !== 'penalidad' && h.sancion !== 'multa')) return 'alerta';
  if (c.estado !== 'consultado' || c.incompleto) return 'pendiente';
  return c.hallazgos.length ? 'antecedentes' : 'sin_registros';
}

/**
 * Lo que el acta deja constar de cada consulta (César, 11/12/2026): fecha,
 * RUC y «resultado individualizado». Los antecedentes no van como
 * impedimento, y lo que no se pudo consultar no va como limpio.
 */
export function constanciaDe(c: ConsultaDeProveedor): string {
  if (c.estado === 'ruc_no_leido') return 'No consultado: el RUC no se pudo leer en la oferta. Verificación pendiente a cargo del comité.';
  if (c.estado === 'sin_respuesta') return 'El buscador no respondió. Verificación pendiente a cargo del comité.';
  if (c.estado === 'otro_proveedor') return `El RUC leído en la oferta corresponde a otro proveedor (${c.razonSocial ?? 'sin razón social'}). Verificación pendiente a cargo del comité.`;
  const enCurso = c.hallazgos.filter((h) => h.vigente !== false);
  const graves = enCurso.filter((h) => h.clase === 'inhabilitacion' || (h.clase === 'sancion' && h.sancion !== 'multa'));
  const partes = graves.length
    ? graves.map((h) => `${h.vigente ? 'Inhabilitación o sanción vigente' : 'Sanción con vigencia por comprobar'}: ${h.texto}.`)
    : [c.incompleto ? 'El buscador devolvió la ficha incompleta: verificación pendiente a cargo del comité.' : 'Sin inhabilitaciones vigentes.'];
  for (const h of enCurso) {
    if (h.clase === 'medida_cautelar') partes.push(`Medida cautelar por verificar: ${h.texto}.`);
    if (h.clase === 'impedimento' || h.clase === 'sunat') partes.push(h.texto);
  }
  for (const h of c.hallazgos) {
    if (h.sancion !== 'multa' || (h.vigente === false && !h.impaga)) continue;
    const pago = h.pagada ? 'Multa pagada' : h.impaga ? 'Multa impaga' : 'Multa sin dato de pago en el buscador';
    partes.push(`${pago}${h.resolucion ? ` (Resolución N.º ${h.resolucion})` : ''}: no afecta la admisión ni la evaluación.`);
  }
  return partes.join(' ');
}

/**
 * Para el contrato, si gana (César, 11 y 14/12/2026). La cláusula la mandan
 * el art. 58.3 de la Ley y el 365.1 del Reglamento, que exceptúa la multa ya
 * en cobranza coactiva; el buscador no dice si lo está, así que la entidad
 * lo verifica en la Ficha Única del Proveedor antes de firmar.
 */
export function avisoDeMulta(consultas: ConsultaDeProveedor[] | undefined): string | null {
  const con = (que: (h: HallazgoDelProveedor) => boolean) => (consultas ?? []).filter((c) => c.estado === 'consultado' && c.hallazgos.some(que));
  const impagas = con((h) => !!h.impaga);
  // Sin dato del pago no se afirma que la deba, pero tampoco se calla.
  const sinDato = con((h) => h.sancion === 'multa' && h.vigente !== false && !h.pagada && !h.impaga).filter((c) => !impagas.includes(c));
  if (!impagas.length && !sinDato.length) return null;
  const nombres = (cs: ConsultaDeProveedor[]) => cs.map((c) => c.nombre).join(' y ');
  return [
    impagas.length ? `Atención: ${nombres(impagas)} registra multa impaga en el OECE. No impide admitir ni evaluar la oferta.` : '',
    sinDato.length ? `Atención: ${nombres(sinDato)} registra una multa y el buscador no dice si está pagada. No impide admitir ni evaluar la oferta.` : '',
    `De resultar adjudicatario, antes de firmar la entidad lo verifica en la Ficha Única del Proveedor y ${impagas.length ? '' : 'si sigue impaga '}se debe incorporar en el contrato la Cláusula de Compromiso de Pago de Multa (retención prorrateada de hasta el 10 % del monto del contrato), ` +
      'salvo que la multa ya esté en procedimiento coactivo (art. 58.3 de la Ley y 365.1 del Reglamento).',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Lo nuevo, salvo donde el OECE no contestó y ya había una consulta buena: un corte del servicio no borra lo comprobado. */
export function conservarLoComprobado(antes: ConsultaDeProveedor[] | undefined, ahora: ConsultaDeProveedor[]): ConsultaDeProveedor[] {
  return ahora.map((n) => {
    const previa = antes?.find((a) => a.nombre === n.nombre && a.estado === 'consultado');
    return previa && (n.estado === 'sin_respuesta' || (n.incompleto && !previa.incompleto)) ? previa : n;
  });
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
