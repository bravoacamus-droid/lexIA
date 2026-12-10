/**
 * Los límites de la oferta económica y las bonificaciones, como los pide
 * el documento 22 de César, «Evaluación de ofertas» (10/12/2026). Solo
 * aritmética y reglas: se prueba sin IA (`scripts/pruebas/ofertas-fase-a.ts`).
 *
 * LÍMITES
 *
 * Doc 22: «Rango obligatorio calculado a dos decimales sin redondeo.
 * Ofertar un monto fuera de este rango (incluso por un centavo, ej. 94.99%
 * o 110.01%) determina la descalificación», y en la oferta fija, excluir
 * «incluso si la diferencia es de S/ 0,01». Las bases estándar: si el
 * límite inferior tiene más de dos decimales, se incrementa en un dígito el
 * segundo decimal. Antes se toleraba medio céntimo en el rango y S/ 0,50 en
 * la oferta fija.
 *
 * BONIFICACIONES
 *
 *   · MYPE, 5 % (numeral 75.5): se otorga cuando el REMYPE confirma la
 *     condición del postor o de cada integrante del consorcio. Lo verifican
 *     los evaluadores en el portal del MTPE (advertencia del anexo de
 *     solicitud de las bases estándar). A-LexIA no lo consulta: queda
 *     «verificación pendiente» y no se suma. Doc 22: «Un resultado
 *     inconcluso no equivale a una baja». Antes se sumaba con solo la
 *     solicitud, y el «la oferta adjunta el REMYPE» salía siempre, porque
 *     la advertencia del propio anexo nombra el REMYPE.
 *   · Domicilio en la provincia o colindante, 10 % (numeral 75.6): no
 *     aplica si se ejecuta en Lima o Callao; vale el domicilio de la
 *     constancia del RNP; en consorcio, el de cada integrante. Misma
 *     provincia para todos → otorgada. Otra provincia → la colindancia la
 *     verifica el comité con cartografía oficial: pendiente.
 */
import type { ResultadoPostor, SolicitudesDeBonificacion } from './etapas';
import type { ClaseDeProcedimiento, PerfilProcedimiento } from './procedimiento';

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const redondear = (n: number) => Math.round(n * 100) / 100;
/** En céntimos enteros, para comparar sin errores de coma flotante. */
const centimos = (n: number) => Math.round(n * 100);

/** Los extremos del rango en soles: el inferior sube al céntimo, el superior se trunca. */
export function limitesDeLaOferta(cuantia: number, rango: { minimo: number; maximo?: number }): { minimo: number; maximo?: number } {
  const inferior = Math.ceil(cuantia * rango.minimo * 100 - 1e-6) / 100;
  const superior = rango.maximo !== undefined ? Math.floor(cuantia * rango.maximo * 100 + 1e-6) / 100 : undefined;
  return { minimo: inferior, ...(superior !== undefined ? { maximo: superior } : {}) };
}

/** Por qué la oferta queda fuera del rango, o vacío si está dentro. */
export function fueraDelRango(monto: number, cuantia: number, rango: { minimo: number; maximo?: number }): string {
  const l = limitesDeLaOferta(cuantia, rango);
  if (centimos(monto) < centimos(l.minimo)) return `su oferta (${soles(monto)}) es menor al ${Math.round(rango.minimo * 100)} % de la cuantía (${soles(l.minimo)})`;
  if (l.maximo !== undefined && centimos(monto) > centimos(l.maximo)) return `su oferta (${soles(monto)}) supera el ${Math.round(rango.maximo! * 100)} % de la cuantía (${soles(l.maximo)})`;
  return '';
}

/** Oferta fija: debe ser la cuantía al céntimo. */
export const distintaDeLaFija = (monto: number, cuantia: number) => centimos(monto) !== centimos(cuantia);

// ───────────── Bonificaciones ─────────────

export type EstadoDeBonificacion = 'otorgada' | 'no_otorgada' | 'no_aplica' | 'pendiente';

export const NOMBRE_ESTADO_BONIFICACION: Record<EstadoDeBonificacion, string> = {
  otorgada: 'Sí',
  no_otorgada: 'No',
  no_aplica: 'No aplica',
  pendiente: 'Pendiente de verificación',
};

export interface DecisionDeBonificacion {
  tipo: 'mype' | 'provincia';
  estado: EstadoDeBonificacion;
  /** 0,05 o 0,10 sobre el puntaje total. */
  porcentaje: number;
  detalle: string;
}

/**
 * Márgenes de la modalidad abreviada en el régimen general 2026 (doc 22):
 * más de S/ 44 000 y menos de S/ 485 000; en obras, menos de S/ 5 000 000.
 * Con la cuantía fuera, el 5 % no aplica aunque las bases traigan el anexo
 * (Opinión N° D000082-2026-OECE-DTN). Hay que actualizarlos cada año.
 */
const MARGEN_ABREVIADA: Partial<Record<ClaseDeProcedimiento, [number, number]>> = {
  bienes: [44_000, 485_000],
  servicios: [44_000, 485_000],
  consultoria: [44_000, 485_000],
  consultoria_obra: [44_000, 485_000],
  obra: [44_000, 5_000_000],
};

const plano = (t?: string) => (t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
const EN_LIMA_O_CALLAO = new Set(['lima', 'callao', 'provinciaconstitucionaldelcallao']);

export function decidirMype(
  s: SolicitudesDeBonificacion,
  perfil: Pick<PerfilProcedimiento, 'clase' | 'bonificaciones'>,
  cuantia: number | null | undefined,
  base: number,
  consorcio: boolean,
): DecisionDeBonificacion | null {
  if (!s.mype) return null;
  const d = (estado: EstadoDeBonificacion, detalle: string): DecisionDeBonificacion => ({ tipo: 'mype', estado, porcentaje: 0.05, detalle });
  if (!perfil.bonificaciones.mype) {
    return d('no_aplica', 'Solicitó la bonificación MYPE, pero las Bases no la prevén para este procedimiento (art. 75.5: solo en la modalidad abreviada): no se aplica.');
  }
  const margen = MARGEN_ABREVIADA[perfil.clase];
  if (margen && cuantia && (cuantia <= margen[0] || cuantia >= margen[1])) {
    return d(
      'no_aplica',
      `Solicitó la bonificación MYPE, pero la cuantía (${soles(cuantia)}) está fuera del margen de la modalidad abreviada (más de ${soles(margen[0])} y menos de ${soles(margen[1])}): el 5 % no aplica aunque las Bases traigan el anexo (art. 75.5; Opinión N° D000082-2026-OECE-DTN).`,
    );
  }
  return d(
    'pendiente',
    `Solicitó la bonificación del 5 % por ser micro o pequeña empresa (art. 75.5 del Reglamento). Los evaluadores verifican en el portal del REMYPE del Ministerio de Trabajo la condición ${consorcio ? 'de cada integrante del consorcio (si uno no la tiene, no se otorga al consorcio)' : 'del postor'}, como dice la advertencia del anexo de solicitud. Si se confirma: ${redondear(base)} + ${redondear(base * 0.05)} = ${redondear(base * 1.05)} puntos. Hasta entonces no se suma.`,
  );
}

export function decidirColindancia(
  s: SolicitudesDeBonificacion,
  perfil: Pick<PerfilProcedimiento, 'bonificaciones'>,
  base: number,
  integrantes: string[],
): DecisionDeBonificacion | null {
  if (!s.provincia) return null;
  const d = (estado: EstadoDeBonificacion, detalle: string): DecisionDeBonificacion => ({ tipo: 'provincia', estado, porcentaje: 0.1, detalle });
  if (!perfil.bonificaciones.provincia) {
    return d('no_aplica', 'Solicitó la bonificación del 10 %, pero las Bases no la prevén (art. 75.6: servicios, consultorías y obras fuera de Lima y Callao, bajo los topes de cuantía): no se aplica.');
  }
  const ejecucion = s.provinciaEjecucion;
  if (ejecucion && EN_LIMA_O_CALLAO.has(plano(ejecucion))) {
    return d('no_aplica', `Solicitó la bonificación del 10 %, pero la prestación se ejecuta en la provincia de ${ejecucion}: el art. 75.6 la excluye para Lima y Callao, cualquiera sea el domicilio del postor.`);
  }
  const siSeConfirma = `Si corresponde: ${redondear(base)} + ${redondear(base * 0.1)} = ${redondear(base * 1.1)} puntos.`;
  if (!ejecucion) {
    return d('pendiente', `Solicitó la bonificación del 10 %. Las Bases leídas no determinan una sola provincia de ejecución: el comité la precisa y verifica el domicilio en el RNP (art. 75.6). ${siSeConfirma}`);
  }
  // Las evaluaciones anteriores solo traían un domicilio.
  const domicilios = s.domicilios?.length ? s.domicilios : s.provinciaDomicilio ? [{ nombre: 'Postor', provincia: s.provinciaDomicilio, deRnp: true }] : [];
  const sujetos = integrantes.length ? 'cada integrante del consorcio' : 'el postor';
  const faltan = integrantes.length
    ? integrantes.filter((n, i) => !domicilios[i]?.provincia || !domicilios[i]?.deRnp)
    : domicilios[0]?.provincia && domicilios[0]?.deRnp
      ? []
      : ['el postor'];
  if (faltan.length) {
    return d(
      'pendiente',
      `Solicitó la bonificación del 10 % (ejecución en la provincia de ${ejecucion}). Falta el domicilio de la constancia del RNP de ${faltan.join(', ')}: la ficha RUC, el DNI o la declaración jurada no lo sustituyen. El comité lo verifica en el RNP${integrantes.length ? '; en consorcio, el de cada integrante' : ''} (art. 75.6). ${siSeConfirma}`,
    );
  }
  const otras = domicilios.filter((x) => plano(x.provincia) !== plano(ejecucion));
  if (otras.length === 0) {
    return d(
      'otorgada',
      `Solicitó la bonificación del 10 %: el domicilio en el RNP de ${sujetos} está en la provincia de ${ejecucion}, donde se ejecuta la prestación (art. 75.6 del Reglamento). ${redondear(base)} + ${redondear(base * 0.1)} = ${redondear(base * 1.1)} puntos.`,
    );
  }
  return d(
    'pendiente',
    `Solicitó la bonificación del 10 % (ejecución en la provincia de ${ejecucion}). ${otras.map((x) => `${x.nombre}: domicilio en el RNP en ${x.provincia}`).join('; ')}. El comité verifica con cartografía oficial si esa provincia es colindante; la cercanía o el mismo departamento no bastan${integrantes.length ? ', y si un integrante no está en una provincia elegible, no se otorga al consorcio (Res. N° 01163-2026-TCP-S3)' : ''}. ${siSeConfirma}`,
  );
}

/**
 * ¿Puede cambiar el primer lugar si se confirman las bonificaciones
 * pendientes? Doc 21 de César: la prelación se proyecta «solo con datos
 * suficientes».
 */
export function prelacionCondicionada(
  primero: Pick<ResultadoPostor, 'postor' | 'puntajeTotal'>,
  otros: Array<{ postor: string; base: number; otorgado: number; pendiente: number }>,
): string {
  const total = primero.puntajeTotal ?? 0;
  const superan = otros
    .filter((o) => o.postor !== primero.postor && o.pendiente > 0)
    .map((o) => ({ ...o, posible: redondear(o.base * (1 + o.otorgado + o.pendiente)) }))
    .filter((o) => o.posible > total);
  if (!superan.length) return '';
  return ` La prelación depende de las bonificaciones pendientes: si se confirman, ${superan
    .map((o) => `${o.postor} llegaría a ${o.posible} puntos`)
    .join(' y ')}, por encima de los ${total} del primer lugar. Verifíquelas antes de otorgar la buena pro.`;
}

// ───────────── Domicilio de la constancia del RNP ─────────────

/**
 * Los domicilios de las constancias del RNP que trae la oferta, leídos por
 * código. La constancia tiene siempre la misma forma: «CONSTANCIA DE
 * INSCRIPCIÓN PARA SER PARTICIPANTE, POSTOR Y CONTRATISTA [nombre]
 * Domiciliado en: [dirección] DEPARTAMENTO - PROVINCIA - DISTRITO (Según
 * información declarada en la SUNAT)».
 *
 * Por qué no con IA: en la evaluación de mantenimiento vial de Ayacucho
 * (10/12/2026) el modelo leyó bien la provincia, pero en dos de cuatro
 * consorcios no vio la constancia del segundo integrante y la dio por
 * «otro documento»; con eso, la bonificación quedaba pendiente por falta
 * del RNP cuando el RNP estaba en la oferta.
 */
export function domiciliosDelRnp(texto: string): Array<{ nombre: string; provincia: string }> {
  const salida: Array<{ nombre: string; provincia: string }> = [];
  const rx = /CONSTANCIA\s+DE\s+INSCRIPCI[ÓO]N\s+PARA\s+SER\s+PARTICIPANTE,?\s+POSTOR\s+Y\s+CONTRATISTA\s+([\s\S]{3,200}?)\s+Domiciliad[oa]\s+en\s*:\s*([\s\S]{3,320}?)\s*\(\s*Seg[uú]n/gi;
  for (const m of texto.matchAll(rx)) {
    const nombre = m[1].replace(/\s+/g, ' ').trim();
    // «… AYACUCHO - HUAMANGA - SAN JUAN BAUTISTA»: la provincia es el
    // penúltimo tramo.
    const tramos = m[2]
      .replace(/\s+/g, ' ')
      .split(/\s*[-–]\s*/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (tramos.length < 3) continue;
    const provincia = tramos[tramos.length - 2];
    if (!/^[A-ZÁÉÍÓÚÑ .']{3,40}$/i.test(provincia)) continue;
    if (!salida.some((x) => plano(x.nombre) === plano(nombre))) salida.push({ nombre, provincia });
  }
  return salida;
}

/** La constancia de ese integrante, por su nombre (sin forma societaria ni signos). */
export function constanciaDe(nombre: string, constancias: Array<{ nombre: string; provincia: string }>) {
  const clave = (t: string) =>
    plano(t.replace(/\b(?:S\.?\s?A\.?\s?C\.?|S\.?\s?R\.?\s?L\.?|E\.?\s?I\.?\s?R\.?\s?L\.?|S\.?\s?A\.?)(?=\s|$)/gi, ''));
  const k = clave(nombre);
  return constancias.find((c) => {
    const kc = clave(c.nombre);
    return kc && k && (kc.startsWith(k.slice(0, 20)) || k.startsWith(kc.slice(0, 20)));
  });
}
