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
 *   · MYPE, 5 % (numeral 75.5): se SUMA cuando el postor presentó la
 *     solicitud (el anexo de las bases estándar), y el acta dice que la DEC
 *     constata la condición en el REMYPE —la del postor o la de cada
 *     integrante del consorcio— antes de oficializar el cuadro. César,
 *     respuesta a la pregunta 14 (11/12/2026): «No, no se debe dejar
 *     pendiente de verificación […] evitando dejar resultados condicionados
 *     que generen apelaciones innecesarias». Entre el 10 y el 11/12/2026
 *     quedaba «pendiente» y no se sumaba (lectura del doc 22). Es el 5 %,
 *     no el 10 %: el 10 % es el de la colindancia (75.6).
 *   · Domicilio en la provincia o colindante, 10 % (numeral 75.6): no
 *     aplica si se ejecuta en Lima o Callao; vale el domicilio de la
 *     constancia del RNP; en consorcio, el de cada integrante.
 *
 * César, «Consideraciones para bonificaciones» (11/12/2026): el 10 % se
 * decide cruzando la provincia del RNP con la matriz de colindantes
 * (`colindancia.ts`): otorgada si todos cumplen, denegada si uno no. Y el
 * 5 % se confirma o se retira con lo que figure en el REMYPE.
 */
import { MONTOS, anioEnLima, topeDeContratoMenor } from '@/lib/normativa/montos-del-anio';
import { claveDeProvincia, colindan } from './colindancia';
import { aNumero, cortarAlCentimo, exacto, por, subirAlCentimo } from './cuentas-exactas';
import type { ResultadoPostor, SolicitudesDeBonificacion } from './etapas';
import type { ClaseDeProcedimiento, PerfilProcedimiento } from './procedimiento';

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const redondear = (n: number) => Math.round(n * 100) / 100;
/** En céntimos enteros, para comparar sin errores de coma flotante. */
const centimos = (n: number) => Math.round(n * 100);

/** Los extremos del rango en soles: el inferior sube al céntimo, el superior se trunca. */
export function limitesDeLaOferta(cuantia: number, rango: { minimo: number; maximo?: number }): { minimo: number; maximo?: number } {
  // Exacto: con montos de cientos de millones, el margen de 1e-6 que se
  // usaba era menor que el error de la coma flotante.
  const inferior = aNumero(subirAlCentimo(por(exacto(cuantia), exacto(rango.minimo))));
  const superior = rango.maximo !== undefined ? aNumero(cortarAlCentimo(por(exacto(cuantia), exacto(rango.maximo)))) : undefined;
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
 * El monto desde el que ya no cabe la modalidad abreviada, por año de la
 * convocatoria (`normativa/montos-del-anio.ts`), y las 8 UIT hasta las que hay
 * contrato menor. Con la cuantía fuera, el 5 % no aplica aunque las bases
 * traigan el anexo (doc 22; Opinión N° D000082-2026-OECE-DTN). Un año sin
 * cargar no se mide con los de otro: negaría la bonificación con un tope que
 * no es el suyo.
 */
function margenDeLaAbreviada(clase: ClaseDeProcedimiento, anio: number): { desde: number | null; hasta: number } | null {
  const t = MONTOS[anio]?.topes;
  const hasta = clase === 'obra' ? t?.obras : clase === 'bienes' ? t?.bienes : ['servicios', 'consultoria', 'consultoria_obra'].includes(clase) ? t?.servicios : undefined;
  return hasta ? { desde: topeDeContratoMenor(anio), hasta } : null;
}

/** El año de la convocatoria, de la nomenclatura («LP-ABR-5-2026-MDX/C-1»); si no se lee, el actual. */
export const anioDelProcedimiento = (nomenclatura?: string): number => Number(/(?:^|[-\s/])(20[2-4]\d)(?=[-\s/]|$)/.exec(nomenclatura ?? '')?.[1]) || anioEnLima();

const plano = (t?: string) => (t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
const EN_LIMA_O_CALLAO = new Set(['lima', 'callao']);
const enLimaOCallao = (p?: string) => EN_LIMA_O_CALLAO.has(claveDeProvincia(p));

export function decidirMype(
  s: SolicitudesDeBonificacion,
  perfil: Pick<PerfilProcedimiento, 'clase' | 'bonificaciones'>,
  cuantia: number | null | undefined,
  base: number,
  consorcio: boolean,
  /** Lo que el comité registró del portal del REMYPE. */
  remype?: ResultadoPostor['remype'],
  anio = anioEnLima(),
): DecisionDeBonificacion | null {
  if (!s.mype) return null;
  const margen = margenDeLaAbreviada(perfil.clase, anio);
  // Las clases que nunca tuvieron margen (mantenimiento vial, expertos…) no llevan la nota.
  const sinMargen = !margen && !!margenDeLaAbreviada(perfil.clase, 2026) && !!cuantia && perfil.bonificaciones.mype;
  const d = (estado: EstadoDeBonificacion, detalle: string): DecisionDeBonificacion => ({
    tipo: 'mype',
    estado,
    porcentaje: 0.05,
    detalle: sinMargen ? `${detalle} No se comprobó si la cuantía (${soles(cuantia)}) está dentro de los montos de la modalidad abreviada de ${anio}: verifíquelo el comité.` : detalle,
  });
  if (!perfil.bonificaciones.mype) {
    return d('no_aplica', 'Solicitó la bonificación MYPE, pero las Bases no la prevén para este procedimiento (art. 75.5: solo en la modalidad abreviada): no se aplica.');
  }
  if (margen && cuantia && ((margen.desde && cuantia <= margen.desde) || cuantia >= margen.hasta)) {
    return d(
      'no_aplica',
      `Solicitó la bonificación MYPE, pero la cuantía (${soles(cuantia)}) está fuera del margen de la modalidad abreviada de ${anio} (${margen.desde ? `más de ${soles(margen.desde)} y ` : ''}menos de ${soles(margen.hasta)}): el 5 % no aplica aunque las Bases traigan el anexo (art. 75.5; Opinión N° D000082-2026-OECE-DTN).`,
    );
  }
  if (remype) {
    const fecha = new Date(remype.fecha).toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' });
    const sin = remype.sujetos.filter((x) => !x.acreditado);
    if (sin.length) {
      return d(
        'no_otorgada',
        `El postor solicitó la bonificación MYPE, pero en la consulta al portal del REMYPE del ${fecha} ${consorcio ? `${sin.map((x) => x.nombre).join(' y ')} figura` : 'figura'} como NO ACREDITADO / INACTIVO${consorcio ? ' y el consorcio debe estar conformado en su totalidad por micro y pequeñas empresas' : ''} (art. 75.5 del Reglamento). Se retira la bonificación del 5 % y el puntaje queda en ${redondear(base)}.`,
      );
    }
    return d(
      'otorgada',
      `El postor solicitó la bonificación MYPE. Se constató la condición de Micro/Pequeña Empresa «Acreditada» activa ${consorcio ? 'de cada integrante ' : ''}en el portal del REMYPE el ${fecha}. Bonificación del 5 % confirmada (art. 75.5 del Reglamento): ${redondear(base)} + ${redondear(base * 0.05)} = ${redondear(base * 1.05)} puntos.`,
    );
  }
  return d(
    'otorgada',
    `Solicitó la bonificación del 5 % por ser micro o pequeña empresa con el anexo de solicitud (art. 75.5 del Reglamento): ${redondear(base)} + ${redondear(base * 0.05)} = ${redondear(base * 1.05)} puntos. La DEC constata en el portal del REMYPE del Ministerio de Trabajo la condición ${consorcio ? 'de cada integrante del consorcio (si uno no la tiene, no corresponde al consorcio)' : 'del postor'} antes de oficializar el cuadro de evaluación y el acta; si no la tiene, se quita la bonificación.`,
  );
}

export interface DomicilioDelSujeto {
  nombre: string;
  provincia?: string;
  deRnp: boolean;
  fuente?: 'oferta' | 'oece';
  /** La constancia de la oferta dice una provincia y la ficha del OECE otra. */
  enLaFicha?: string;
}

/**
 * El domicilio en el RNP del postor o de cada integrante: el de la
 * constancia que trae la oferta o, si no la trae, el de la ficha del
 * proveedor del OECE. César pidió tomarlo del portal de constancias, que
 * exige un código de seguridad en cada consulta; la constancia consigna el
 * mismo domicilio, «según información declarada en la SUNAT».
 */
export function domiciliosParaColindancia(p: Pick<ResultadoPostor, 'postor' | 'consorcio' | 'bonificacion' | 'proveedores'>): DomicilioDelSujeto[] {
  const s = p.bonificacion;
  if (!s) return [];
  const deLaOferta = s.domicilios?.length ? s.domicilios : s.provinciaDomicilio ? [{ nombre: p.postor, provincia: s.provinciaDomicilio, deRnp: true }] : [];
  const nombres = p.consorcio?.length ? p.consorcio.map((c) => c.nombre) : [p.postor];
  return nombres.map((nombre, i): DomicilioDelSujeto => {
    const o = deLaOferta[i];
    const ficha = p.proveedores?.find((c) => c.nombre === nombre && c.estado === 'consultado')?.domicilio?.provincia;
    if (o?.deRnp && o.provincia) {
      return { nombre, provincia: o.provincia, deRnp: true, fuente: 'oferta', ...(ficha && claveDeProvincia(ficha) !== claveDeProvincia(o.provincia) ? { enLaFicha: ficha } : {}) };
    }
    if (ficha) return { nombre, provincia: ficha, deRnp: true, fuente: 'oece' };
    return { nombre, provincia: o?.provincia, deRnp: false };
  });
}

export function decidirColindancia(
  s: SolicitudesDeBonificacion,
  perfil: Pick<PerfilProcedimiento, 'bonificaciones'>,
  base: number,
  integrantes: string[],
  /** Los de `domiciliosParaColindancia`. Sin ellos, los que se leyeron en la oferta. */
  conocidos?: DomicilioDelSujeto[],
): DecisionDeBonificacion | null {
  if (!s.provincia) return null;
  const d = (estado: EstadoDeBonificacion, detalle: string): DecisionDeBonificacion => ({ tipo: 'provincia', estado, porcentaje: 0.1, detalle });
  if (!perfil.bonificaciones.provincia) {
    return d('no_aplica', 'Solicitó la bonificación del 10 %, pero las Bases no la prevén (art. 75.6: servicios, consultorías y obras fuera de Lima y Callao, bajo los topes de cuantía): no se aplica.');
  }
  const ejecucion = s.provinciaEjecucion;
  if (enLimaOCallao(ejecucion)) {
    return d('no_aplica', `Solicitó la bonificación del 10 %, pero la prestación se ejecuta en la provincia de ${ejecucion}: el art. 75.6 la excluye para Lima y Callao, cualquiera sea el domicilio del postor.`);
  }
  const siSeConfirma = `Si corresponde: ${redondear(base)} + ${redondear(base * 0.1)} = ${redondear(base * 1.1)} puntos.`;
  if (!ejecucion) {
    return d('pendiente', `Solicitó la bonificación del 10 %. Las Bases leídas no determinan una sola provincia de ejecución: el comité la precisa y verifica el domicilio en el RNP (art. 75.6). ${siSeConfirma}`);
  }
  // Las evaluaciones anteriores solo traían un domicilio.
  const domicilios: Array<Omit<DomicilioDelSujeto, 'nombre'> & { nombre: string }> = conocidos?.length ? conocidos : s.domicilios?.length ? s.domicilios : s.provinciaDomicilio ? [{ nombre: 'Postor', provincia: s.provinciaDomicilio, deRnp: true }] : [];
  const sujetos = integrantes.length ? 'cada integrante del consorcio' : 'el postor';
  // Primero lo que ya la descarta: si un integrante no cumple, no importa el dato que falte de otro.
  const ajenas = domicilios.filter((x) => x.deRnp && !x.enLaFicha && colindan(x.provincia, ejecucion) === false);
  if (ajenas.length) {
    return d(
      'no_otorgada',
      `Bonificación del 10 % denegada (0 %): ${ajenas.map((x) => `${integrantes.length ? `${x.nombre}, ` : ''}domicilio en el RNP en ${x.provincia}`).join('; ')}, que no es la provincia de ejecución (${ejecucion}) ni colinda con ella según los límites provinciales del INEI (art. 75.6 del Reglamento)${integrantes.length ? '. En consorcio, todos los integrantes deben cumplir (Res. N° 01163-2026-TCP-S3)' : ''}.`,
    );
  }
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
  const distintos = domicilios.filter((x) => x.enLaFicha);
  if (distintos.length) {
    return d(
      'pendiente',
      `Solicitó la bonificación del 10 % (ejecución en la provincia de ${ejecucion}). ${distintos.map((x) => `${x.nombre}: la constancia del RNP de la oferta consigna ${x.provincia} y la ficha del proveedor del OECE, ${x.enLaFicha}`).join('; ')}. El comité verifica en el RNP el domicilio vigente (art. 75.6). ${siSeConfirma}`,
    );
  }
  const otras = domicilios.filter((x) => claveDeProvincia(x.provincia) !== claveDeProvincia(ejecucion));
  if (otras.length === 0) {
    return d(
      'otorgada',
      `Solicitó la bonificación del 10 %: el domicilio en el RNP de ${sujetos} está en la provincia de ${ejecucion}, donde se ejecuta la prestación (art. 75.6 del Reglamento). ${redondear(base)} + ${redondear(base * 0.1)} = ${redondear(base * 1.1)} puntos.`,
    );
  }
  // También si el domicilio es Lima y colinda (obra en Cañete o Huaral): el
  // art. 75.6 excluye por el lugar de EJECUCIÓN, «no del domicilio del postor»
  // (César, 13/12/2026, pregunta 18). Antes quedaba para el comité.
  if (otras.every((x) => colindan(x.provincia, ejecucion))) {
    return d(
      'otorgada',
      `Solicitó la bonificación del 10 %: ${otras.map((x) => `${integrantes.length ? `${x.nombre}, ` : ''}domicilio en el RNP en ${x.provincia}`).join('; ')}, provincia colindante con ${ejecucion}, donde se ejecuta la prestación, según los límites provinciales del INEI (art. 75.6 del Reglamento). ${redondear(base)} + ${redondear(base * 0.1)} = ${redondear(base * 1.1)} puntos.`,
    );
  }
  return d(
    'pendiente',
    `Solicitó la bonificación del 10 % (ejecución en la provincia de ${ejecucion}). ${otras.map((x) => `${x.nombre}: domicilio en el RNP en ${x.provincia}`).join('; ')}. El comité verifica con cartografía oficial si esa provincia es colindante; la cercanía o el mismo departamento no bastan${integrantes.length ? ', y si un integrante no está en una provincia elegible, no se otorga al consorcio (Res. N° 01163-2026-TCP-S3)' : ''}. ${siSeConfirma}`,
  );
}

/**
 * Los topes de cuantía del 10 % por colindancia (art. 75.6): servicios y
 * consultorías hasta S/ 200 000, obras hasta S/ 900 000.
 *
 * En una obra por diseño y construcción se exigen LOS DOS a la vez: el
 * componente de diseño hasta S/ 200 000 y el de obra hasta S/ 900 000; si
 * uno supera su tope, se deniega. César, respuesta a la pregunta 3
 * (11/12/2026): «los evaluadores deben verificar en la cuantía oficial
 * aprobada que se cumplan ambas condiciones de forma simultánea […] Si
 * cualquiera de los dos componentes supera su límite legal respectivo,
 * corresponde denegar la bonificación del 10 % para evitar vicios de
 * nulidad». Antes se aplicaba un solo tope de S/ 900 000 al total, y una
 * obra de S/ 1 000 000 (100 000 de diseño y 900 000 de obra) perdía la
 * bonificación que le corresponde.
 */
export function topeDeColindancia(
  clase: ClaseDeProcedimiento,
  cuantia: number | null | undefined,
  disenoYConstruccion: boolean,
  componentes: { diseno?: number; obra?: number } = {},
): { aplica: boolean; aviso?: string } {
  const OBRA = 900_000;
  const DISENO = 200_000;
  if (clase === 'bienes') return { aplica: false };
  if (clase === 'obra' && disenoYConstruccion) {
    const { diseno, obra } = componentes;
    if (diseno && obra) {
      const excesos = [
        centimos(diseno) > centimos(DISENO) ? `el componente de diseño (${soles(diseno)}) supera los ${soles(DISENO)}` : '',
        centimos(obra) > centimos(OBRA) ? `el componente de obra (${soles(obra)}) supera los ${soles(OBRA)}` : '',
      ].filter(Boolean);
      return excesos.length
        ? { aplica: false, aviso: `Las Bases traen la solicitud de bonificación del 10 %, pero en diseño y construcción se exigen los dos topes del art. 75.6 a la vez y ${excesos.join(' y ')}: no se aplica.` }
        : { aplica: true };
    }
    // Sin el desglose: si el total pasa de la suma de los dos topes, algún
    // componente excede por fuerza.
    if (cuantia && centimos(cuantia) > centimos(DISENO + OBRA)) {
      return { aplica: false, aviso: `Las Bases traen la solicitud de bonificación del 10 %, pero la cuantía (${soles(cuantia)}) supera la suma de los topes del art. 75.6 para diseño y construcción (${soles(DISENO)} de diseño y ${soles(OBRA)} de obra): no se aplica.` };
    }
    return {
      aplica: true,
      aviso: `Diseño y construcción: las Bases leídas no separan la cuantía de cada componente. El 10 % por colindancia exige a la vez diseño hasta ${soles(DISENO)} y obra hasta ${soles(OBRA)} (art. 75.6); el comité lo verifica en la cuantía aprobada y, si un componente supera su tope, se deniega.`,
    };
  }
  const tope = clase === 'obra' ? OBRA : DISENO;
  if (cuantia && centimos(cuantia) > centimos(tope)) {
    return { aplica: false, aviso: `Las Bases traen la solicitud de bonificación del 10 %, pero la cuantía (${soles(cuantia)}) supera el tope del art. 75.6 (${soles(tope)}): no se aplica.` };
  }
  return { aplica: true };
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
