/**
 * Lo que el SEACE recibe de cada consulta u observación, y de cada
 * absolución, campo por campo.
 *
 * César pidió «exportar al SEACE dichas consultas… de manera directa y no
 * estar copiando y pegando» (doc 29, 21/12/2026). El SEACE no tiene carga
 * masiva ni API: cada fila se registra a mano en su formulario, con la
 * sesión de la persona, y el envío es definitivo. A-LexIA no entra con sus
 * credenciales. Lo que sí hace es dejar cada campo como el formulario lo
 * admite —texto plano y dentro de su límite— para copiarlo de un clic, y
 * avisar antes si algo no cabe.
 *
 * Los límites son los de los manuales del SEACE: «Formulación de consultas
 * y observaciones electrónicas» v2.1 (OSCE, 03/11/2022) para el proveedor
 * y «Concurso Público de Servicios» v1.1 (Ley N.° 32069, 02/07/2025),
 * §3.5–3.6, para la entidad.
 */
import { tramoTieneTexto, veredictoDe, type Absolucion, type Decision, type Formulacion, type Tramo } from './tipos';

/** Donde la persona entra con su usuario y clave (César, doc 30, pregunta 6). */
export const PORTAL_DEL_SEACE = 'https://prod1.seace.gob.pe/portal/';

export const LIMITES_SEACE = {
  numeral: 10,
  literal: 10,
  pagina: 4,
  /** «Consulta u observación» del proveedor y «Análisis» de la entidad. */
  texto: 5000,
  /** «Artículo y norma que se vulnera»: obligatorio en las observaciones. */
  norma: 100,
  /** «Precisión de aquello que se incorporará en las Bases», opcional. */
  precision: 1000,
} as const;

/** Sin las negritas del escrito: el campo del SEACE no admite formato. */
const plano = (t: string) => t.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/[ \t]+\n/g, '\n').trim();

/** Un tramo en texto plano: «Rótulo: primer párrafo», el resto y las viñetas con «–». */
function tramoEnTexto(t: Tramo): string {
  const [primero, ...resto] = t.parrafos.map(plano).filter(Boolean);
  const lineas: string[] = [];
  if (t.rotulo) lineas.push(primero ? `${t.rotulo}: ${primero}` : `${t.rotulo}:`);
  else if (primero) lineas.push(primero);
  lineas.push(...resto);
  for (const v of t.vinetas ?? []) {
    if (!v.texto.trim()) continue;
    lineas.push(`– ${v.titulo ? `${plano(v.titulo)}: ` : ''}${plano(v.texto)}`);
  }
  return lineas.join('\n');
}

/** El campo «Consulta u observación» tal como se pega en el SEACE. */
export function formulacionEnTextoSeace(f: Formulacion): string {
  return f.cuerpo.filter(tramoTieneTexto).map(tramoEnTexto).join('\n\n');
}

/**
 * El campo «Análisis» de la absolución: el veredicto, los fundamentos y el
 * cierre, en el orden del modelo de César.
 */
export function absolucionEnTextoSeace(a: Absolucion): string {
  return [veredictoDe(a), ...a.fundamentos.filter(tramoTieneTexto).map(tramoEnTexto), plano(a.conclusion)]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * El «Estado» del formulario de la entidad. El SEACE tiene tres: «Se
 * acoge», «Se acoge parcialmente» y «No se acoge». «Se aclara» —la
 * respuesta a una consulta— no tiene casilla propia: queda sin estado y la
 * persona elige. César, doc 30, pregunta 7 (22/12/2026): el término puede
 * ser «se aclara», «se precisa», «se confirma» o una combinación, y va al
 * inicio del análisis (`veredictoDe`).
 */
export function estadoEnElSeace(d: Decision): string | null {
  if (d === 'acoge') return 'Se acoge';
  if (d === 'acoge_parcialmente') return 'Se acoge parcialmente';
  if (d === 'no_acoge') return 'No se acoge';
  return null;
}

const exceso = (campo: string, valor: string, limite: number) =>
  valor.length > limite ? [`${campo}: ${valor.length} caracteres, el SEACE admite ${limite}`] : [];

/** Lo que no cabe en el formulario del proveedor. */
export function faltasParaSeace(f: Formulacion): string[] {
  const norma = f.normaVulnerada.trim();
  return [
    ...exceso('el numeral', f.ubicacion.numeral.trim(), LIMITES_SEACE.numeral),
    ...exceso('el literal', f.ubicacion.literal.trim(), LIMITES_SEACE.literal),
    ...exceso('la página', f.ubicacion.pagina.trim(), LIMITES_SEACE.pagina),
    ...exceso('el texto', formulacionEnTextoSeace(f), LIMITES_SEACE.texto),
    ...(f.tipo === 'observacion' ? exceso('el artículo y la norma', norma, LIMITES_SEACE.norma) : []),
  ];
}

/** Lo que no cabe en el formulario de la entidad, o no concuerda con la decisión. */
export function faltasParaSeaceDeLaAbsolucion(a: Absolucion): string[] {
  const precision = a.precisionEnBases.trim();
  return [
    ...exceso('el análisis', absolucionEnTextoSeace(a), LIMITES_SEACE.texto),
    ...exceso('la precisión', precision, LIMITES_SEACE.precision),
    // Si no se acoge, las bases no cambian: lo que diga la precisión
    // contradice la decisión.
    ...(a.decision === 'no_acoge' && precision ? ['la precisión: no se acoge, así que no se incorpora nada a las bases'] : []),
  ];
}

/** Las columnas del Excel, en el orden de los formularios del SEACE. */
export const COLUMNAS_SEACE_FORMULACION = ['N.°', 'Tipo', 'Sección', 'Numeral', 'Literal', 'Página', 'Consulta u observación', 'Artículo y norma que se vulnera'] as const;
export const COLUMNAS_SEACE_ABSOLUCION = ['N.°', 'Participante', 'Tipo', 'Sección', 'Numeral', 'Literal', 'Página', 'Consulta u observación', 'Estado', 'Análisis', 'Precisión de aquello que se incorporará en las Bases'] as const;

/** Una fila por solicitud, con lo que va en cada campo del SEACE. */
export function filasParaSeace(formulaciones: Formulacion[], absoluciones: Absolucion[] | null): string[][] {
  const porNumero = new Map((absoluciones ?? []).map((a) => [a.numero, a]));
  return formulaciones.map((f) => {
    const base = [f.tipo === 'observacion' ? 'Observación' : 'Consulta', f.ubicacion.seccion, f.ubicacion.numeral, f.ubicacion.literal, f.ubicacion.pagina, formulacionEnTextoSeace(f)];
    if (!absoluciones) return [String(f.numero), ...base, f.tipo === 'observacion' ? f.normaVulnerada.trim() : ''];
    const a = porNumero.get(f.numero);
    return [String(f.numero), f.participante, ...base, a ? estadoEnElSeace(a.decision) ?? veredictoDe(a) : '', a ? absolucionEnTextoSeace(a) : '', a?.precisionEnBases.trim() ?? ''];
  });
}
