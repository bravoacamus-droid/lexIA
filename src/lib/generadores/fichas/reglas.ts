/**
 * Qué significa lo verificado, y qué falta por verificar.
 *
 * Las reglas son las de César (propuesta v4, 14/12/2026, controles R01, R03,
 * R26 y R33 a R40). Van por código y solo avisan: la vía la confirma la DEC,
 * así que ningún aviso impide seguir con el borrador.
 */
import { sustentoDeLaCantidad } from '../demanda';
import { esEquipamientoMedico, NORMA_EQUIPAMIENTO_MEDICO } from '../equipamiento-medico';
import { ANTECEDENTES, esRespuestaDeContenido, prestacionPorId, validacionesDe } from '../prestaciones';
import { preguntaDelEncargo } from '../encargo';
import { topeDeContratoMenor, anioEnLima, NOMBRE_DE_VIA, tipoPorId, type Via } from '../rutas';
import { parteDeCandidata, sinRequisitoEspecifico } from './dic';
import { montoDe } from '../ensamblador';
import { NOMBRE_DE_FUENTE, type Fuente } from './expediente';
import type { Expediente, ItemDeFichas } from './tipos';

export interface AlertaDeRuta {
  /** El control de César del que sale. */
  control: string;
  nivel: 'critico' | 'alto' | 'aviso';
  titulo: string;
  texto: string;
  norma?: string;
  /** A qué paso hay que ir para resolverla. */
  paso: 'clasificacion' | 'necesidad' | 'verificacion';
  /** La vía o el tipo que se propone, para cambiarlo de un clic. */
  propone?: { via: Via; tipo?: string; /** Cómo se llama lo que se propone, si no es el tipo. */ nombre?: string };
}

const sinEspacios = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Los datos con que se hizo la consulta. Si cambian, la consulta ya no vale
 * (R40): cantidad, unidad y lugar también cuentan, porque cambian el mínimo
 * del catálogo y la presentación de la ficha.
 */
export const firmaDeItem = (it: ItemDeFichas, lugar: string) =>
  [it.nombre, it.cantidad, it.unidad, it.cubso ?? '', lugar].map(sinEspacios).join('|').slice(0, 1200);

export const consultaVencida = (it: ItemDeFichas, lugar: string) =>
  !!it.consultadoCon && it.consultadoCon !== firmaDeItem(it, lugar);

/** FT, DIC y catálogo no aplican a obras ni consultorías. */
export const fuentesDe = (ex: Pick<Expediente, 'objeto'>): Fuente[] =>
  ex.objeto === 'obras' || ex.objeto === 'consultoria' || ex.objeto === 'consultoria_obra' ? ['FH'] : ['FH', 'FT', 'DIC', 'CEAM'];

const confirmada = (it: ItemDeFichas, f: Fuente) =>
  it.decisiones[f]?.decision === 'total' || it.decisiones[f]?.decision === 'parcial';

/**
 * Las fuentes que siguen abiertas de un ítem. El DIC solo cuenta si hay
 * ficha técnica: sin ella no hay documento que cotejar.
 */
export function fuentesPendientes(ex: Expediente, it: ItemDeFichas): Fuente[] {
  return fuentesDe(ex).filter((f) => {
    if (f === 'DIC' && !confirmada(it, 'FT')) return false;
    const d = it.decisiones[f]?.decision;
    return !d || d === 'pendiente';
  });
}

/** Lo que no se entiende es «no se sabe», nunca cero: con cero todo cabría como contrato menor. */
const montoASoles = (texto: string) => {
  const n = montoDe(texto);
  return n && n > 0 ? n : null;
};

const nombreDe = (it: ItemDeFichas, i: number) => it.nombre.trim() || `Ítem ${i + 1}`;
const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { maximumFractionDigits: 2 })}`;

/**
 * Un tomógrafo pedido como compra simple: el sistema de entrega no es opcional.
 * Va aparte porque solo sirve mientras se elige el tipo: en un documento ya
 * creado manda su apartado, que tiene su propio control
 * (`controles-del-documento.ts`).
 */
export function avisoDeEquipamientoMedico(ex: Expediente): AlertaDeRuta | null {
  if (ex.via !== 'seleccion' || ex.tipo !== 'P01' || !ex.prestacion || ex.prestacion === 'BLM' || !esEquipamientoMedico(ex.que)) return null;
  return {
    control: 'EQM',
    nivel: 'alto',
    titulo: 'Es equipamiento médico',
    texto: 'Se compra con el sistema de entrega llave en mano con mantenimiento: es obligatorio, para garantizar su ciclo de vida y operatividad.',
    norma: NORMA_EQUIPAMIENTO_MEDICO,
    paso: 'clasificacion',
    propone: { via: 'seleccion', tipo: 'P01', nombre: 'Llave en mano con mantenimiento' },
  };
}

export function alertasDeRuta(ex: Expediente, anio = anioEnLima()): AlertaDeRuta[] {
  const salida: AlertaDeRuta[] = [];
  const monto = montoASoles(ex.monto);
  const tope = topeDeContratoMenor(anio);

  if (ex.via === 'menor' && monto !== null && tope !== null && monto > tope) {
    salida.push({
      control: 'R01',
      nivel: 'critico',
      titulo: 'El monto pasa de 8 UIT',
      texto: `${soles(monto)} supera las 8 UIT de ${anio} (${soles(tope)}). Un contrato menor no alcanza: corresponde un procedimiento de selección. Tus datos se conservan al cambiar de vía.`,
      norma: 'Ley N° 32069, arts. 34 y 50',
      paso: 'clasificacion',
      propone: { via: 'seleccion' },
    });
  }
  if (ex.via === 'seleccion' && monto !== null && tope !== null && monto > 0 && monto <= tope) {
    salida.push({
      control: 'R01',
      nivel: 'aviso',
      titulo: 'Cabe como contrato menor',
      texto: `${soles(monto)} no supera las 8 UIT de ${anio} (${soles(tope)}). Si es toda la necesidad del año, puede ir como contrato menor.`,
      norma: 'Ley N° 32069, art. 34',
      paso: 'clasificacion',
      propone: { via: 'menor' },
    });
  }
  // Del 1 de enero hasta que se cargue la UIT del año (el decreto sale en
  // diciembre y alguien tiene que ponerlo en `rutas.ts`), el tope no se
  // puede comprobar. Callarlo haría creer que el monto ya se contrastó.
  if (ex.via !== 'catalogo' && monto !== null && monto > 0 && tope === null) {
    salida.push({
      control: 'R01',
      nivel: 'aviso',
      titulo: `Falta la UIT de ${anio}`,
      texto: `Todavía no está cargada la UIT de ${anio}, así que no se comprobó si ${soles(monto)} pasa de 8 UIT. Contrástalo con el decreto supremo del año antes de elegir la vía.`,
      norma: 'Ley N° 32069, art. 34',
      paso: 'clasificacion',
    });
  }
  if (ex.via !== 'catalogo' && monto === null) {
    salida.push({
      control: 'R03',
      nivel: 'aviso',
      titulo: 'Cuantía pendiente',
      texto: 'Sin el monto total no se puede comprobar la vía ni los topes de experiencia. La DEC lo confirma.',
      paso: 'necesidad',
    });
  }

  ex.items.forEach((it, i) => {
    const n = nombreDe(it, i);
    if (consultaVencida(it, ex.lugar)) {
      salida.push({
        control: 'R40',
        nivel: 'alto',
        titulo: `${n}: cambió después de verificarlo`,
        texto: 'Se modificó el nombre, la cantidad, la unidad o el lugar. Vuelve a consultar las fichas; lo anterior queda en el historial.',
        paso: 'verificacion',
      });
    }
    if (confirmada(it, 'FH') && confirmada(it, 'FT')) {
      salida.push({
        control: 'R39',
        nivel: 'alto',
        titulo: `${n}: dos fichas sobre lo mismo`,
        texto: 'Marcaste una ficha de homologación y una ficha técnica. No conviven sobre el mismo objeto: revisa las versiones o separa los componentes en dos ítems.',
        norma: 'Reglamento, art. 266.2',
        paso: 'verificacion',
      });
    }
    for (const f of ['FH', 'FT'] as const) {
      const d = it.decisiones[f];
      if (confirmada(it, f) && d?.ficha && !d.ficha.vigente) {
        salida.push({
          control: 'R34',
          nivel: 'critico',
          titulo: `${n}: la ficha elegida no está vigente`,
          texto: `«${d.ficha.nombre}» figura en revisión. No puede exigirse mientras no esté vigente.`,
          paso: 'verificacion',
        });
      }
    }
    if (confirmada(it, 'CEAM') && ex.via !== 'catalogo') {
      salida.push({
        control: 'R36',
        nivel: 'critico',
        titulo: `${n}: está en catálogo electrónico`,
        texto:
          'La compra por catálogo es obligatoria si el bien o servicio está en un acuerdo marco vigente y el monto llega al mínimo de contratación. Para ir por otra vía hace falta sustentar una excepción.',
        norma: 'Ley N° 32069, art. 43; Reglamento, arts. 278 y 279',
        paso: 'verificacion',
        propone: { via: 'catalogo' },
      });
    }
    if (it.decisiones.FT?.decision === 'total' && ex.via === 'seleccion' && ex.objeto === 'bienes' && ex.tipo !== 'P02' && ex.tipo !== 'P03') {
      salida.push({
        control: 'R26',
        nivel: 'alto',
        titulo: `${n}: tiene ficha técnica`,
        texto:
          'Con ficha técnica corresponde revisar la subasta inversa electrónica. Comprueba si su uso es obligatorio u opcional para esta ficha.',
        norma: 'Reglamento, arts. 95 a 99 y 264',
        paso: 'clasificacion',
        propone: { via: 'seleccion', tipo: 'P02' },
      });
    }
    if (confirmada(it, 'FT') && !confirmada(it, 'DIC')) {
      salida.push({
        control: 'R38',
        nivel: 'alto',
        titulo: `${n}: falta cotejar el documento complementario`,
        texto: 'La ficha técnica se lee con el documento de su rubro: dice qué habilitación y qué documentos se exigen, y en qué etapa.',
        norma: 'Reglamento, art. 96.2',
        paso: 'verificacion',
      });
    }
    // R09 (Crítico en la propuesta de César): si el pasaje elegido del DIC es
    // de requisitos del proveedor y exige un documento, ese documento va en la
    // oferta, como requisito de calificación de las bases. Pedirlo recién al
    // entregar deja pasar a quien no puede vender el bien.
    const delDic = it.decisiones.DIC?.ficha;
    if (ex.via === 'seleccion' && confirmada(it, 'DIC') && delDic && parteDeCandidata(delDic.id) === 'requisitos' && !sinRequisitoEspecifico(delDic.detalle ?? '')) {
      salida.push({
        control: 'R09',
        nivel: 'critico',
        titulo: `${n}: el documento complementario exige un requisito al proveedor`,
        texto:
          'Lo que exige el DIC (autorización, registro o certificado) se pide en la oferta, en los requisitos de calificación de las bases, no solo al entregar. Revisa que figure con su titular y su etapa.',
        norma: 'Reglamento, art. 96.2',
        paso: 'verificacion',
      });
    }
    if (it.decisiones.FH?.decision === 'total' && ex.via === 'seleccion') {
      salida.push({
        control: 'R35',
        nivel: 'aviso',
        titulo: `${n}: requerimiento homologado`,
        texto: 'Si la ficha cubre todo el objeto, la DEC puede evaluar el procedimiento abreviado. El contenido de la ficha no se modifica.',
        norma: 'Reglamento, arts. 259 a 260.4',
        paso: 'verificacion',
      });
    }
    const pendientes = fuentesPendientes(ex, it);
    if (pendientes.length > 0) {
      salida.push({
        control: 'R33',
        nivel: 'aviso',
        titulo: `${n}: ${pendientes.length === 1 ? 'una verificación pendiente' : `${pendientes.length} verificaciones pendientes`}`,
        texto: `Por resolver: ${pendientes.map((f) => NOMBRE_DE_FUENTE[f].toLowerCase()).join(', ')}. Puedes seguir con el borrador; la DEC las cierra.`,
        paso: 'verificacion',
      });
    }
  });

  // Las validaciones de la prestación (prototipo v5 de César, 15/12/2026).
  const prestacion = prestacionPorId(ex.prestacion);
  if (prestacion && validacionesDe(prestacion).length > 0) {
    const todas = validacionesDe(prestacion);
    const observadas = todas.filter((v) => ex.validaciones?.[v] === 'observado');
    const faltan = todas.filter((v) => !ex.validaciones?.[v]).length;
    if (observadas.length > 0) salida.push({ control: 'V5', nivel: 'alto', titulo: observadas.length === 1 ? 'Una validación observada' : `${observadas.length} validaciones observadas`, texto: observadas.join(' '), paso: 'verificacion' });
    if (faltan > 0) salida.push({ control: 'V5', nivel: 'aviso', titulo: `Comprobaciones de la prestación: ${faltan} por resolver`, texto: 'Puedes seguir con el borrador; la DEC las cierra.', paso: 'verificacion' });
  }

  const orden = { critico: 0, alto: 1, aviso: 2 };
  return salida.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
}

/**
 * El relato con que se genera el borrador: lo que la persona escribió en el
 * asistente, en frases con su rótulo.
 *
 * De las fichas confirmadas va lo que se puede citar (nombre, versión y
 * resolución) con la orden de no inventar lo que dicen: el texto completo de
 * cada ficha todavía no se lee (sprint 3).
 */
export function relatoDelExpediente(ex: Expediente): string {
  const tipo = tipoPorId(ex.tipo);
  const lineas: string[] = [];
  const pon = (rotulo: string, v: string) => {
    if (v.trim()) lineas.push(`${rotulo}: ${v.trim()}`);
  };
  pon('Qué se necesita contratar', ex.que);
  const prestacion = prestacionPorId(ex.prestacion);
  if (tipo && ex.via) lineas.push(`Tipo: ${prestacion?.nombre ?? tipo.nombre} (${NOMBRE_DE_VIA[ex.via].toLowerCase()})`);
  pon('Para qué (finalidad pública)', ex.paraQue);
  pon('Resultado que se espera', ex.resultado);
  pon('Área usuaria', ex.area);
  pon('Monto total estimado en soles', ex.monto);
  pon('Lugar de entrega o prestación', ex.lugar);
  pon('Plazo previsto', ex.plazo);
  if (esRespuestaDeContenido(ex.respuesta)) pon(prestacion?.pregunta ?? 'Forma de entrega o prestación', ex.respuesta);
  // Solo lo que pide la prestación elegida: si se cambió de una a otra, lo
  // escrito para la anterior se conserva en la pantalla y no va al borrador.
  if (prestacion) for (const d of [...ANTECEDENTES, ...prestacion.datos]) pon(/^CUI\b/.test(d) && /\b\d{7}\b/.test(ex.datos?.[d] ?? '') ? 'CUI' : d, ex.datos?.[d] ?? '');
  if (prestacion) pon(prestacion.detalle ?? 'Precisiones adicionales', ex.detalle);
  else if (tipo) pon(preguntaDelEncargo(tipo, ex.que).pregunta, ex.detalle);

  const items = ex.items.filter((it) => it.nombre.trim());
  if (items.length > 0) {
    lineas.push('Ítems:');
    items.forEach((it, i) => {
      const cuanto = [it.cantidad.trim(), it.unidad.trim()].filter(Boolean).join(' ');
      lineas.push(`${i + 1}. ${it.nombre.trim()}${cuanto ? `: ${cuanto}` : ''}`);
      const calculo = sustentoDeLaCantidad(it);
      if (calculo) lineas.push(`   ${calculo}`);
      for (const f of ['FH', 'FT', 'DIC', 'CEAM'] as const) {
        const d = it.decisiones[f];
        if (!d || (d.decision !== 'total' && d.decision !== 'parcial')) continue;
        const ficha = d.ficha;
        const cita = ficha
          ? `«${ficha.nombre}»${ficha.version ? `, versión ${ficha.version}` : ''}${ficha.resolucion ? `, aprobada por ${ficha.resolucion}` : ''}`
          : (d.sustento ?? '').trim();
        if (!cita) continue;
        lineas.push(
          `   ${NOMBRE_DE_FUENTE[f]} aplicable (${d.decision === 'total' ? 'cubre todo el ítem' : 'cubre una parte'}): ${cita}. ` +
            'Remitirse a ella en las características; no inventar ni cambiar lo que dice.',
        );
      }
    });
  }
  return lineas.join('\n').slice(0, 15_900);
}

/** El nombre con que nace el requerimiento. Se puede cambiar en el documento. */
export function denominacionDelExpediente(ex: Expediente): string {
  const primera = ex.que
    .split(/\n|(?<!\b(?:jr|av|sr|dr|ing|no|nro|art|psje|cdra|km))(?<=[a-záéíóú)]|\d(?=\.\s+[A-ZÁÉÍÓÚ]))\.\s/i)[0]
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.,;:]+$/, '')
    // El personal, el horario y lo que incluye son condiciones, no el nombre.
    .replace(/^(.{15,}?),\s+(?:con|que|incluy\S+|el cual|la cual|a cargo)\s.*$/i, '$1')
    // «Necesitamos contratar el servicio de…» → «Servicio de…».
    .replace(/^(?:se\s+)?(?:necesit[ao](?:mos)?|requier[eo]|requerimos|quer(?:emos|íamos))\s+(?:contratar\s+)?(?:(?:el|la|los|las|un|una)\s+)?(?=\S{3})/i, '');
  const corta = primera.length > 240 ? `${primera.slice(0, 240).replace(/\s+\S*$/, '')}…` : primera;
  return corta.charAt(0).toUpperCase() + corta.slice(1);
}

// ── Cambios del expediente ────────────────────────────────────────────

/**
 * Pone lo que respondieron las fuentes en un ítem.
 *
 * Si el ítem cambió desde la última consulta, lo que se había decidido ya no
 * vale: pasa al historial con su fecha y se decide otra vez (R40). Si no
 * cambió, las decisiones se respetan.
 *
 * Que la búsqueda no encuentre nada no se registra como «sin coincidencia»:
 * el mismo bien puede llamarse de otra forma, y eso lo confirma la persona
 * (R33).
 */
export function ponerConsulta(
  ex: Expediente,
  itemId: string,
  resultados: ItemDeFichas['resultados'],
  ahora = new Date().toISOString(),
): Partial<Expediente> {
  const it = ex.items.find((x) => x.id === itemId);
  if (!it) return {};
  const firma = firmaDeItem(it, ex.lugar);
  const cambio = !!it.consultadoCon && it.consultadoCon !== firma;
  const historial = cambio ? [...ex.historial, ...aHistorial(it, 'Cambió el ítem y se volvió a consultar', ahora)] : ex.historial;
  const decisiones = cambio ? {} : it.decisiones;
  return {
    historial: historial.slice(-120),
    items: ex.items.map((x) => (x.id === itemId ? { ...x, resultados, decisiones, consultadoCon: firma } : x)),
  };
}

const aHistorial = (it: ItemDeFichas, motivo: string, fecha: string): Expediente['historial'] =>
  (Object.entries(it.decisiones) as Array<[Fuente, NonNullable<ItemDeFichas['decisiones'][Fuente]>]>)
    .filter(([, d]) => d && d.decision !== 'pendiente')
    .map(([fuente, decision]) => ({ item: it.nombre.trim() || 'Ítem', fuente, decision, motivo, fecha }));

export function quitarItem(ex: Expediente, itemId: string, ahora = new Date().toISOString()): Partial<Expediente> {
  const it = ex.items.find((x) => x.id === itemId);
  if (!it || ex.items.length <= 1) return {};
  return {
    items: ex.items.filter((x) => x.id !== itemId),
    historial: [...ex.historial, ...aHistorial(it, 'Se quitó el ítem', ahora)].slice(-120),
  };
}
