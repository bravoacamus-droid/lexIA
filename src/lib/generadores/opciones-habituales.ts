/**
 * Cómo se paga, si se puede subcontratar y cuánto dura la responsabilidad
 * por vicios ocultos, propuestos según lo que se contrata.
 *
 * Respuestas de César del 22/12/2026 a las opciones que el generador dejaba
 * siempre en blanco, comprobadas con los artículos 69 de la Ley y 108, 130,
 * 161 y 192 del Reglamento. Se proponen para confirmar, con su motivo. El
 * plazo máximo de respuesta NO se propone: «no existe un número único», lo
 * fija la Entidad (192.2) y se trae del requerimiento anterior si lo hay
 * (`datos-de-la-entidad.ts`).
 */
import type { PlantillaRequerimiento } from './plantilla-tipos';
import { esSupervision, type Encargo } from './consultoria-de-obra';
import type { EncargoVial } from './encargo-vial';
import type { EncargoDeInstalaciones } from './operacion-y-mantenimiento';

export interface OpcionHabitual {
  valor: string;
  motivo: string;
}

export interface CasoHabitual {
  plantilla: Pick<PlantillaRequerimiento, 'id' | 'objeto'>;
  /** Denominación y relato, sin tildes y en minúsculas. El proyecto adjunto no: trae cláusulas de formato. */
  texto: string;
  /** Solo la denominación, igual. */
  denominacion: string;
  /** ¿Se sabe cuánto se compra? */
  conCantidad: boolean;
  /** Meses que dura el servicio, si se sabe. */
  meses: number | null;
  /** Cuántos entregables o productos distintos lista. */
  entregables: number;
  /** En consultoría de obra, el servicio elegido o reconocido. */
  encargo?: Encargo | null;
  /** En mantenimiento vial, lo mismo. */
  vial?: EncargoVial | null;
  /** «Rutinario», «Periódico» o los dos. */
  mantenimiento?: string | null;
  /** En la gestión de instalaciones, qué se encarga. */
  instalaciones?: EncargoDeInstalaciones | null;
  /** El tipo que se eligió en el asistente (`prestaciones.ts`): lo dice mejor que el nombre. */
  prestacion?: string | null;
}

/** Cantidades que recién se saben al ejecutar: precios unitarios. */
// «Según demanda» es la respuesta rápida del asistente. «Por demanda» no se mira: está en el nombre de un tipo.
const A_DEMANDA = /\ba demanda\b|segun (?:la )?demanda|segun (?:el )?consumo|cantidad(?:es)? (?:estimad|referencial|aproximad)|(?:estimad|referencial)[oa]s? al mes|por cada (?:envio|galon|atencion|viaje)/;
/** Lo mismo, por lo que es. Solo en la denominación: las especificaciones de una camioneta también dicen «combustible». */
const DE_CONSUMO = /mensajeria|courier|combustible|gasohol|diesel/;
// «Suministro e instalación» es una sola entrega.
const VARIAS_ENTREGAS = /entregas? (?:parcial|mensual|semanal|quincenal|programad|periodic|sucesiv)|cronograma de (?:entrega|distribucion)|\bsuministro\b(?! (?:e|y) (?:instal|mont))|(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|\d{1,2}) (?:\(\d+\) )?entregas\b/;
const CONTINUO = /limpieza|vigilancia|seguridad y|mensajeria|mantenimiento|alquiler|arrendamiento|internet|telefon|\boperacion\b|suscripcion|concesion/;
const supervisa = (c: CasoHabitual) => (c.encargo ? esSupervision(c.encargo) : /supervis/.test(c.denominacion));
/** «Etapa I: supervisión, tarifas. Etapa II: liquidación, suma alzada» (ejemplo del formato). Las preguntas del asistente no cuentan. */
const CON_LIQUIDACION = (t: string) => /liquidacion/.test(t.replace(/¿[^?]*\?/g, ' ')) && !/(?:sin|no) (?:\w+ ){0,3}liquidacion/.test(t);

/** Suma alzada, precios unitarios o tarifas (arts. 130 y 161). Solo si lo contado lo decide. */
export function modalidadDePago(c: CasoHabitual): OpcionHabitual | null {
  if (c.plantilla.objeto === 'obras') return null; // Depende de los metrados del expediente técnico.
  if (c.plantilla.objeto === 'consultoria_obras') {
    if ((c.encargo === 'supervision_obra' || c.encargo === 'supervision_diseno_construccion') && CON_LIQUIDACION(c.texto)) {
      return { valor: 'esquema_mixto', motivo: 'Incluye la liquidación: la supervisión se paga por tarifas y la liquidación a suma alzada, como en el ejemplo del formato (numeral 161.2 del Reglamento).' };
    }
    return supervisa(c) ? { valor: 'tarifas', motivo: 'La supervisión se paga por tarifas o con esquema mixto (numeral 161.2 del Reglamento).' } : null;
  }
  if (/mantenimiento-vial/.test(c.plantilla.id) && !A_DEMANDA.test(c.texto)) {
    if (c.vial === 'plan') return { valor: 'suma_alzada', motivo: 'Lo que se contrata es un producto definido: el plan de gestión vial (artículo 130 del Reglamento).' };
    if (c.vial === 'ejecucion' && c.mantenimiento === 'Rutinario') return { valor: 'suma_alzada', motivo: 'Es el ejemplo del formato para el mantenimiento rutinario con metrados definidos en su expediente. Si las cantidades pueden variar, corresponden precios unitarios.' };
    return null; // En el periódico depende de los metrados.
  }
  if (/gestion-instalaciones/.test(c.plantilla.id)) {
    // La prestación suele ir por esquema mixto, según el sistema: lo decide la estrategia.
    return c.instalaciones === 'diseno_gestion' ? { valor: 'suma_alzada', motivo: 'Lo que se contrata es un producto definido: el diseño de la gestión de instalaciones (artículo 130 del Reglamento).' } : null;
  }
  if (A_DEMANDA.test(c.texto) || DE_CONSUMO.test(c.denominacion)) return { valor: 'precios_unitarios', motivo: 'La cantidad exacta se conocerá durante la ejecución (artículo 130 del Reglamento).' };
  if (c.plantilla.objeto === 'bienes' ? c.conCantidad : c.meses !== null || c.entregables > 0) {
    return { valor: 'suma_alzada', motivo: 'Lo que se contrata está definido desde el inicio (artículo 130 del Reglamento). Si las cantidades son estimadas, corresponden precios unitarios.' };
  }
  return null;
}

export type FormaDePago = { principal: 'unico' | 'a_cuenta'; detalle?: 'mensual' | 'entregable' | 'parcial'; /** Un detalle que no está en la lista del formato. */ conOtroDetalle?: string; motivo: string };

/** Un solo pago o pagos a cuenta, y cada cuánto. */
export function formaDePago(c: CasoHabitual): FormaDePago | null {
  const { objeto } = c.plantilla;
  if (objeto === 'obras' || objeto === 'consultoria_obras') return null; // Valorizaciones: lo dice su formato.
  // Lo que se contó manda sobre lo habitual.
  if (/pagos? unicos?\b|(?:unico|un solo) pago\b|en una sola armada/.test(c.texto)) return { principal: 'unico', motivo: 'Dijiste que se paga de una sola vez.' };
  // El plan se paga por producto; la ejecución, por valorizaciones (149.1).
  if (c.vial === 'ejecucion') return { principal: 'a_cuenta', conOtroDetalle: ', por valorizaciones mensuales', motivo: 'El mantenimiento se paga por valorizaciones, al finalizar cada mes (numeral 149.1 del Reglamento).' };
  if (c.vial === 'plan_y_ejecucion') return { principal: 'a_cuenta', conOtroDetalle: ': el plan de gestión vial, con su conformidad, y la prestación del mantenimiento, por valorizaciones mensuales', motivo: 'Cada componente con su forma de pago, como piden las bases de mantenimiento vial.' };
  if (c.vial === 'plan') return c.entregables === 1 ? { principal: 'unico', motivo: 'El plan se presenta en un único entregable.' } : { principal: 'a_cuenta', detalle: 'entregable', motivo: 'Solo se contrata el plan: se paga por entregable, no por valorizaciones.' };
  if (c.instalaciones === 'gestion') return { principal: 'a_cuenta', conOtroDetalle: ', por valorizaciones mensuales', motivo: 'La operación y el mantenimiento se pagan por valorizaciones, al finalizar cada mes (numeral 149.1 del Reglamento).' };
  if (c.instalaciones === 'diseno_y_gestion') return { principal: 'a_cuenta', conOtroDetalle: ': el diseño de la gestión de instalaciones, con su conformidad, y la prestación, por valorizaciones mensuales', motivo: 'Cada componente con su forma de pago, como piden las bases de gestión de instalaciones.' };
  if (c.instalaciones === 'diseno_gestion') return c.entregables === 1 ? { principal: 'unico', motivo: 'El diseño se presenta en un único entregable.' } : { principal: 'a_cuenta', detalle: 'entregable', motivo: 'Solo se contrata el diseño: se paga por entregable, no por valorizaciones.' };
  if (/pagos? mensual|pagar\w* mensual|en forma mensual|mensualidad/.test(c.texto)) return { principal: 'a_cuenta', detalle: 'mensual', motivo: 'Dijiste que se paga cada mes.' };
  if (/pagos? por (?:cada )?entregable|(?:por|contra) cada entregable/.test(c.texto)) return { principal: 'a_cuenta', detalle: 'entregable', motivo: 'Dijiste que se paga por entregable.' };
  if (objeto === 'bienes') {
    return /vaso-de-leche/.test(c.plantilla.id) || c.prestacion === 'BS' || VARIAS_ENTREGAS.test(c.texto)
      ? { principal: 'a_cuenta', detalle: 'parcial', motivo: 'Se entrega por partes: cada entrega se paga con su conformidad.' }
      : c.conCantidad
        ? { principal: 'unico', motivo: 'Es una sola entrega: se paga tras la conformidad de todo.' }
        : null;
  }
  if (c.entregables > 1) return { principal: 'a_cuenta', detalle: 'entregable', motivo: `Hay ${c.entregables} entregables: se paga con la conformidad de cada uno.` };
  // «Por resultado» se paga contra el producto: no se propone cada mes solo porque dure varios.
  const continuo = c.prestacion === 'SC' || CONTINUO.test(c.denominacion) || (c.entregables === 0 && c.prestacion !== 'SR');
  if (objeto === 'servicios' && c.meses !== null && c.meses >= 2 && continuo) return { principal: 'a_cuenta', detalle: 'mensual', motivo: 'Es un servicio continuado: se valoriza y paga cada mes.' };
  if (c.entregables === 1) return { principal: 'unico', motivo: 'Culmina con un único producto o informe.' };
  return null;
}

/** La regla general es permitirla hasta el 40 % (art. 108). */
export function subcontratacion(c: CasoHabitual): OpcionHabitual | null {
  // «No cabe subcontratación en la contratación de evaluadores expertos o
  // especialistas técnicos de los contratos estandarizados» (108.4).
  // El formato de expertos sirve también para gerentes de proyecto, que la
  // norma no menciona: ahí lo decide la Entidad.
  if (/expertos/.test(c.plantilla.id) && (c.prestacion === 'GER' || (c.prestacion !== 'EXP' && /geren(?:te|cia)/.test(c.denominacion)))) return null;
  if (/expertos/.test(c.plantilla.id) || /evaluador(?:es)? experto|especialistas? tecnicos? de(?:l| los)? contratos? estandarizado/.test(c.denominacion)) {
    return { valor: 'prohibida', motivo: 'No cabe subcontratar a evaluadores expertos ni a especialistas técnicos (numeral 108.4 del Reglamento).' };
  }
  return { valor: 'permitida', motivo: 'Es la regla general, hasta el 40 % (artículo 108 del Reglamento). Prohíbela solo si tu estrategia de contratación lo sustenta.' };
}

/** El mínimo de la Ley (69.2). La Entidad puede fijar más. */
export function responsabilidadPorVicios(c: CasoHabitual): OpcionHabitual | null {
  if (c.plantilla.objeto === 'obras') return { valor: 'siete (7) años', motivo: 'Es el mínimo en obras, desde la recepción (artículo 69 de la Ley).' };
  if (c.plantilla.objeto === 'consultoria_obras') {
    if (supervisa(c)) {
      // Supervisar la elaboración del expediente no es supervisar la obra.
      if (c.encargo ? c.encargo === 'supervision_expediente' : /expediente|elaboracion|estudio/.test(c.denominacion) && !/ejecucion/.test(c.denominacion)) return null;
      return { valor: 'siete (7) años, contados desde la conformidad de la recepción de la obra', motivo: 'En supervisión no puede ser menor que el del ejecutor de la obra, que es de siete años como mínimo (artículo 69 de la Ley).' };
    }
    return (c.encargo ? c.encargo !== 'formulacion' : /expediente tecnico/.test(c.denominacion)) ? { valor: 'tres (3) años, contados desde la conformidad de la obra', motivo: 'Es el mínimo para expedientes técnicos (artículo 69 de la Ley).' } : null;
  }
  const perecible = /alimento|viveres|\bleche\b|carnes?\b|pollo|frutas?\b|verduras?\b|perecible|fungible|\bpan(?:es)?\b/.test(c.denominacion);
  return {
    valor: 'un (1) año',
    motivo: `Es el mínimo en bienes y servicios, desde la conformidad (artículo 69 de la Ley).${perecible ? ' En bienes perecibles o fungibles el contrato puede fijar otro, si la estrategia de contratación lo determinó.' : ''}`,
  };
}
