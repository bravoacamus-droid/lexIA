/**
 * Generar el requerimiento de una vez, desde lo que cuenta el área
 * usuaria.
 *
 * POR QUÉ EXISTE
 *
 * César, 23/09/2026: «el generador de requerimiento lo estaba revisando,
 * pero no vienen generando como lo esperado, no sé cómo podemos mejorar
 * a fin de que su generación sea sencilla y este sea generado conforme
 * lo regulado en la norma de contrataciones».
 *
 * Se probó como lo usaría él —un servicio de limpieza de doce meses con
 * seis operarios, pago mensual— y salieron cuatro cosas:
 *
 *   · Eran dos botones y un paso intermedio. «Proponer apartados» solo
 *     apagaba lo que no correspondía si además se pulsaba «Aplicar»; si
 *     no, «Redactar lo que esté en blanco» escribía también lo que la
 *     propuesta acababa de descartar.
 *   · Quedaban 48 apartados en blanco de 72. La redacción en lote solo
 *     escribe textos: el plazo, el lugar y el personal que venían en el
 *     relato no llegaban a sus campos ni a sus cuadros.
 *   · Los apartados que no correspondían salían en el Word con un
 *     párrafo explicando que no correspondían.
 *   · Se redactaban exigencias que nadie pidió —un registro sanitario de
 *     saneamiento ambiental para limpiar oficinas—: justo el tipo de
 *     restricción que la norma prohíbe y que César quiere evitar.
 *
 * QUÉ HACE, EN ORDEN
 *
 *   1. Decide los apartados con la entrevista. Lo que no corresponde se
 *      apaga, con su motivo. Lo que no se puede decidir se queda
 *      encendido —César: «todos los botones sin excepción dejar
 *      encendido, el área usuaria apagará en caso no corresponda»— pero
 *      SIN redactar: rellenarlo sería inventar una exigencia. Sale en el
 *      resumen como pregunta.
 *   2. Lleva los datos del relato a sus campos y cuadros, con el mismo
 *      repartidor de «Cargar un proyecto», que no inventa ni convierte
 *      cifras.
 *   3. Redacta lo que queda en blanco. Si el modelo dice que un apartado
 *      no corresponde, no se escribe: se apaga y se dice por qué.
 *
 * NO GUARDA NI PISA. Devuelve los cambios y la pantalla los coloca, como
 * el resto de botones. Solo se escribe lo que está en blanco.
 */
import { generateText } from 'ai';
import { chatModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import type { PlantillaRequerimiento, Seccion } from './plantilla-tipos';
import type { DestinoRespuesta, RespuestasRequerimiento } from './ensamblador';
import { interpretarNecesidad, type DecisionCondicion } from './entrevista';
import {
  condicionesDeclaradas,
  depurarDistribucion,
  destinosDistribucion,
  eleccionesDelFormato,
  esLargo,
  promptDistribucionSistema,
  promptDistribucionUsuario,
} from './distribuidor';
import {
  comprobadorDe,
  conSusSubtitulos,
  cuadrosPorColumnas,
  esCuadro,
  noAplicaDelProyecto,
  esTituloDelFormato,
  parrafosSinUbicar,
  partirEnParrafos,
  proyectoNumerado,
  textoDeParrafos,
  titulosDelFormato,
  yaEscrito,
} from './parrafos-del-proyecto';
import { apartadosPorRedactar, motivoNoCorresponde, redactarEnLote } from './redaccion-masiva';
import { decidirPorNaturaleza, type DecisionDeNaturaleza } from './naturaleza';
import { loEvidente } from './lo-que-ya-se-sabe';
import { encargoDe, opcionDelEncargo } from './encargo';

export interface CambioGenerado {
  destino: DestinoRespuesta;
  bloqueId: string;
  texto: string;
  filas?: string[][];
}

export interface ApartadoDecidido {
  id: string;
  titulo: string;
  razon: string;
  /**
   * Decisión de política de la Entidad (adelantos, confidencialidad, MYPE):
   * no se deduce de lo que se contrata. Se muestra aparte y plegada para
   * que no tape las pocas dudas que sí son de esta contratación.
   */
  institucional?: boolean;
}

/** Un valor que A-LexIA propone y la persona confirma. */
export interface DatoPropuesto {
  campo: string;
  /** Cómo se llama en pantalla. */
  etiqueta?: string;
  texto: string;
  motivo: string;
}

export interface ResultadoGeneracion {
  /** Los interruptores que cambian. Lo que no viene se queda como estaba. */
  condiciones: Record<string, boolean>;
  cambios: CambioGenerado[];
  /** Alternativas del formato que el proyecto ya elegía (modalidad de pago…). */
  opciones: Record<string, string>;
  /** Apartados propios con lo del proyecto que no cabe en el formato. */
  extras: Array<{ titulo: string; texto: string }>;
  resumen: {
    apagados: ApartadoDecidido[];
    encendidos: ApartadoDecidido[];
    /**
     * Ni el relato ni el proyecto los mencionan y no son contenido mínimo:
     * van apagados, para incluirlos con un clic (César, 17/12/2026). Si el
     * modelo no respondió, siguen encendidos y sin redactar.
     */
    porDecidir: ApartadoDecidido[];
    /** Campos y cuadros llenados con datos del relato. */
    datos: number;
    /** Textos redactados. */
    redactados: number;
    /** Lo que el modelo no supo devolver. */
    fallidos: number;
    /** Lo que traía el relato y no encaja en el formato. */
    sinUbicar: string[];
    /** Datos colocados desde el proyecto que se adjuntó. */
    delDocumento: number;
    /** Párrafos del proyecto que no encajaron y van en «Otras disposiciones del proyecto». */
    sinUbicarDelProyecto: number;
    /** Datos de la entidad traídos de sus otros requerimientos (lo pone la ruta). */
    deAnteriores?: string[];
    /** Lo que A-LexIA propone por la naturaleza o por lo que se contó: se confirma. */
    propuestos: DatoPropuesto[];
    /** Qué naturaleza reconoció: «vehículo», «mensajería». */
    naturaleza: string[];
    /** Lo que no se deduce y el área usuaria tiene que decir. */
    preguntas: string[];
  };
  tokens: { entrada: number; salida: number };
}

/**
 * Las condiciones de las que depende cada bloque, de fuera hacia dentro.
 *
 * Incluye la del propio bloque cuando la tiene —el pago anticipado, la
 * conformidad de las accesorias—: son interruptores igual que los de una
 * sección.
 */
function cadenas(plantilla: PlantillaRequerimiento): Map<string, string[]> {
  const mapa = new Map<string, string[]>();
  const seccion = (s: Seccion, heredadas: string[]) => {
    const propias = s.condicion ? [...heredadas, s.condicion] : heredadas;
    for (const b of s.bloques) {
      const suya =
        'visibleSi' in b && b.visibleSi?.condicion ? [...propias, b.visibleSi.condicion] : propias;
      if ('id' in b && typeof b.id === 'string') mapa.set(b.id, suya);
      if (b.clase === 'parrafo') for (const c of b.campos) mapa.set(c.id, suya);
    }
    for (const h of s.subsecciones ?? []) seccion(h, propias);
  };
  plantilla.secciones.forEach((s) => seccion(s, []));
  return mapa;
}

const vacio = (t?: string) => !(t ?? '').trim();

/**
 * Qué se enciende y qué se apaga. Manda, en este orden: lo que dijo la
 * persona, la naturaleza, lo que el proyecto declara «No aplica», lo que
 * trae su proyecto y, al final, el modelo.
 *
 * Lo que nadie menciona y no es contenido mínimo se queda fuera, con un
 * botón para incluirlo. Antes se quedaba encendido y vacío (César,
 * 16/09/2026: «todos los botones encendidos»), y un requerimiento salía con
 * decenas de apartados sin completar; ahora pide que «Generar» arme el
 * requerimiento «considerando el contenido mínimo de la estructura» (César,
 * 17/12/2026). No se apaga lo que la persona ya escribió a mano ni, si el
 * modelo no respondió, nada: ahí no se decidió nada de verdad.
 */
export function repartirDecisiones(
  decisiones: DecisionCondicion[],
  ctx: {
    confirmados: Set<string>;
    descartados: Set<string>;
    naturaleza: Record<string, { valor: boolean; razon: string }>;
    noAplica: Map<string, string>;
    conDatos: Set<string>;
    escritoAMano: Set<string>;
    actuales: Record<string, boolean>;
  },
): {
  condiciones: Record<string, boolean>;
  decidido: Map<string, DecisionCondicion['estado']>;
  apagados: ApartadoDecidido[];
  encendidos: ApartadoDecidido[];
  porDecidir: ApartadoDecidido[];
} {
  const out = {
    condiciones: {} as Record<string, boolean>,
    decidido: new Map<string, DecisionCondicion['estado']>(),
    apagados: [] as ApartadoDecidido[],
    encendidos: [] as ApartadoDecidido[],
    porDecidir: [] as ApartadoDecidido[],
  };
  for (const d0 of decisiones) {
    const n = ctx.naturaleza[d0.id];
    const d = ctx.confirmados.has(d0.id)
      ? { ...d0, estado: 'corresponde' as const, razon: 'Lo confirmaste tú.' }
      : ctx.descartados.has(d0.id)
        ? { ...d0, estado: 'no_corresponde' as const, razon: 'Lo descartaste tú.' }
        : n
          ? { ...d0, estado: n.valor ? ('corresponde' as const) : ('no_corresponde' as const), razon: n.razon }
          : ctx.noAplica.has(d0.id)
            ? { ...d0, estado: 'no_corresponde' as const, razon: 'Tu proyecto dice «No aplica».' }
            : ctx.conDatos.has(d0.id)
              ? { ...d0, estado: 'corresponde' as const, razon: 'Lo trae tu proyecto.' }
              : d0;
    out.decidido.set(d.id, d.estado);
    const fila = { id: d.id, titulo: d.titulo, razon: d.razon, ...(d.razon.startsWith('Lo decide la Entidad') ? { institucional: true } : {}) };
    if (d.estado === 'no_corresponde') {
      out.condiciones[d.id] = false;
      out.apagados.push(fila);
    } else if (d.estado === 'corresponde') {
      out.condiciones[d.id] = true;
      out.encendidos.push(fila);
    } else if (ctx.actuales[d.id] !== false) {
      if (!sinRespuestaDelModelo(d.razon) && !ctx.escritoAMano.has(d.id)) {
        out.condiciones[d.id] = false;
        out.decidido.set(d.id, 'no_corresponde');
      }
      out.porDecidir.push(fila);
    }
  }
  return out;
}

/** La razón que pone la entrevista cuando el modelo no llegó a responder. */
const sinRespuestaDelModelo = (razon: string) => razon.startsWith('A-LexIA no pudo pronunciarse');

/** Los títulos de las secciones del formato, tal como se leen. */
function titulosLegibles(secciones: Seccion[]): string[] {
  const out: string[] = [];
  const recorrer = (ss: Seccion[]) => {
    for (const s of ss) {
      out.push(s.titulo);
      if (s.subsecciones) recorrer(s.subsecciones);
    }
  };
  recorrer(secciones);
  return out;
}

export async function generarRequerimiento(
  plantilla: PlantillaRequerimiento,
  respuestasIniciales: RespuestasRequerimiento,
  opts: {
    relato: string;
    denominacion: string;
    organo?: string;
    /**
     * Interruptores que el área usuaria ya confirmó desde el resumen
     * («¿corresponde? Sí»). Mandan sobre lo que diga la entrevista: la
     * duda ya está resuelta, y lo que se espera es que se redacten.
     */
    confirmados?: string[];
    /** Y los que contestó que no: tampoco se le discuten. */
    descartados?: string[];
    /**
     * Texto del proyecto de requerimiento que se adjuntó («Adjuntar
     * documento»). Se reparte tal cual primero y el resto se redacta con él
     * como fuente (César, 15/12/2026: «yo ya tengo un modelo llenado… de
     * esas 20 preguntas solamente faltarían 2, 3»).
     */
    documento?: string;
  },
): Promise<ResultadoGeneracion> {
  const tokens = { entrada: 0, salida: 0 };
  const r: RespuestasRequerimiento = {
    ...respuestasIniciales,
    condiciones: { ...respuestasIniciales.condiciones },
    opciones: { ...respuestasIniciales.opciones },
    campos: { ...respuestasIniciales.campos },
    redacciones: { ...respuestasIniciales.redacciones },
    tablas: { ...respuestasIniciales.tablas },
  };
  const condiciones: Record<string, boolean> = {};
  const cambios: CambioGenerado[] = [];
  const cadena = cadenas(plantilla);
  const documento = opts.documento?.trim() ?? '';
  const confirmados = new Set(opts.confirmados ?? []);
  const descartados = new Set(opts.descartados ?? []);

  // ── 0. Lo que decide la naturaleza de lo que se contrata ──
  // Primero por la denominación: «mantenimiento de camionetas» no compra
  // una camioneta, y el relato puede mencionar de todo.
  // En una consultoría de obra y en un mantenimiento vial, el encargo se elige antes que nada: de él
  // depende qué apartados existen, y el reparto de datos mira los que se ven.
  const propuestos: DatoPropuesto[] = [];
  const opcionesPropuestas: Record<string, string> = {};
  const idEncargo = opcionDelEncargo(plantilla);
  const encargo = encargoDe(plantilla, r.opciones, opts.denominacion, opts.relato);
  if (idEncargo && encargo && !r.opciones[idEncargo]) {
    const e = loEvidente(plantilla, r, { denominacion: opts.denominacion, relato: opts.relato }).find((x) => x.campo === idEncargo)!;
    r.opciones[e.campo] = opcionesPropuestas[e.campo] = e.valor;
    propuestos.push({ campo: e.campo, etiqueta: e.etiqueta, texto: e.texto, motivo: e.motivo });
  }
  const prestacion = r.expediente?.prestacion ?? null;
  let naturaleza: DecisionDeNaturaleza = decidirPorNaturaleza(plantilla, opts.denominacion, encargo, prestacion);
  if (naturaleza.naturalezas.length === 0) {
    naturaleza = decidirPorNaturaleza(plantilla, `${opts.denominacion}\n${opts.relato}`, null, prestacion);
  }

  // ── 0b. El proyecto adjunto, a sus apartados, tal cual ──
  const extras: ResultadoGeneracion['extras'] = [];
  const delDocumento = new Set<string>();
  let sinUbicar: string[] = [];
  let sinUbicarDelProyecto = 0;
  /** Los párrafos del proyecto adjunto, para la comprobación final. */
  let proyecto: { parrafos: string[]; textoFijo: string } | null = null;
  const opcionesElegidas: Record<string, string> = {};
  /** Apartados que el proyecto declara «No aplica» bajo su título (id → título). */
  let noAplicaProyecto = new Map<string, string>();
  /** Interruptores cuyo apartado recibió datos: ya no están en duda. */
  const conDatos = new Set<string>();
  if (documento) {
    const destinosDoc = destinosDistribucion(plantilla, r).filter((d) => d.destino !== 'extras' && !d.ocupado);
    try {
      const declaradas = condicionesDeclaradas(plantilla.secciones);
      // Por números de párrafo: el modelo señala y el código copia completo
      // (TDR de mensajería del Sr. César, 17/12/2026: el reparto resumía y
      // se perdía la mitad del documento).
      const parrafos = partirEnParrafos(documento.slice(0, 150_000));
      const elecciones = eleccionesDelFormato(plantilla, r);
      const noAplica = noAplicaDelProyecto(parrafos, plantilla.secciones);
      noAplicaProyecto = noAplica.condiciones;
      const res = await generateText({
        model: chatModel,
        system: promptDistribucionSistema(plantilla, { conPropios: true, porParrafos: true }),
        prompt: promptDistribucionUsuario({
          denominacion: opts.denominacion,
          destinos: destinosDoc,
          condiciones: declaradas,
          proyecto: proyectoNumerado(parrafos),
          porParrafos: true,
          seccionesDelFormato: titulosLegibles(plantilla.secciones),
          elecciones,
        }),
        temperature: 0.1,
        maxTokens: 16384,
      });
      tokens.entrada += res.usage?.promptTokens ?? 0;
      tokens.salida += res.usage?.completionTokens ?? 0;
      const reparto = depurarDistribucion(parseJsonLoose(res.text ?? ''), destinosDoc, declaradas, parrafos, elecciones);
      for (const [id, valor] of Object.entries({ ...noAplica.opciones, ...(reparto.elecciones ?? {}) })) {
        const e = elecciones.find((x) => x.id === id);
        if (!e || e.condiciones.some((c) => descartados.has(c))) continue;
        r.opciones[id] = valor;
        opcionesElegidas[id] = valor;
        for (const c of e.condiciones) conDatos.add(c);
      }
      for (const a of reparto.asignaciones) {
        const d = destinosDoc.find((x) => x.id === a.apartado_id);
        if (!d) continue;
        // Lo que la persona descartó no se le vuelve a meter.
        if (a.condiciones.some((c) => descartados.has(c))) continue;
        if (d.destino === 'tablas' && a.filas?.length) {
          cambios.push({ destino: 'tablas', bloqueId: d.id, texto: '', filas: a.filas });
          r.tablas[d.id] = a.filas;
        } else if (d.destino === 'campos' && a.texto) {
          cambios.push({ destino: 'campos', bloqueId: d.id, texto: a.texto });
          r.campos[d.id] = a.texto;
        } else if (d.destino === 'redacciones' && a.texto) {
          cambios.push({ destino: 'redacciones', bloqueId: d.id, texto: a.texto });
          r.redacciones[d.id] = a.texto;
        } else continue;
        delDocumento.add(d.id);
        for (const c of a.condiciones) conDatos.add(c);
      }
      for (const c of reparto.condiciones) if (!descartados.has(c)) conDatos.add(c);
      sinUbicar = reparto.sin_ubicar;
      // Un apartado propio no repite el formato (corrida con el TDR del
      // Sr. César, 17/12/2026: salían «Normas de anticorrupción» y
      // «Confidencialidad» dos veces). Lo que el formato ya trae escrito se
      // quita; y si el propio se llama como una sección del formato, sus
      // párrafos vuelven al segundo paso, que los pone DENTRO de esa sección.
      const textoFijo = JSON.stringify(plantilla.secciones);
      proyecto = { parrafos, textoFijo };
      const enElFormato = comprobadorDe(textoFijo);
      const titulos = titulosDelFormato(plantilla.secciones);
      const usados = new Set(reparto.parrafosUsados ?? []);
      for (const p of reparto.propios) {
        if (!p.indices) {
          extras.push(p);
          continue;
        }
        const propios = p.indices.filter((i) => !yaEscrito(parrafos[i], enElFormato));
        if (esTituloDelFormato(p.titulo, titulos)) {
          propios.forEach((i) => usados.delete(i));
          continue;
        }
        if (!propios.some((i) => esCuadro(parrafos[i]) || parrafos[i].length >= 60)) continue;
        extras.push({ titulo: p.titulo, texto: textoDeParrafos(propios, parrafos) });
      }
      // Red de seguridad: lo del proyecto que no fue a ninguna parte entra
      // en un apartado propio, para revisarlo, en vez de perderse.
      const huerfanos = parrafosSinUbicar(
        parrafos,
        usados,
        [...cambios.map((c) => `${c.texto} ${(c.filas ?? []).flat().join(' ')}`), ...extras.map((e) => e.texto)],
        textoFijo,
      );
      // Segundo paso, solo con lo que quedó: el modelo suele dejar sin señalar
      // los detalles de un tema que ya ubicó (la facturación de la
      // correspondencia, la acreditación de cada entrega). Van debajo de lo
      // que ya tiene su apartado.
      // Primero, por código: un cuadro suelto que cabe por los nombres de
      // sus columnas en un cuadro vacío del formato va ahí.
      const vacios = destinosDoc.filter(
        (d): d is typeof d & { columnas: string[] } =>
          !!d.columnas && !cambios.some((c) => c.bloqueId === d.id && c.filas?.length) && !d.condiciones.some((c) => descartados.has(c)),
      );
      for (const c of cuadrosPorColumnas(parrafos, huerfanos, vacios)) {
        r.tablas[c.id] = c.filas;
        cambios.push({ destino: 'tablas', bloqueId: c.id, texto: '', filas: c.filas });
        delDocumento.add(c.id);
        for (const k of vacios.find((v) => v.id === c.id)?.condiciones ?? []) conDatos.add(k);
        huerfanos.splice(huerfanos.indexOf(c.indice), 1);
      }
      let quedan = huerfanos;
      if (huerfanos.length > 0) {
        try {
          const destinosLargos = destinosDoc.filter((d) => esLargo(d) || d.columnas);
          const res2 = await generateText({
            model: chatModel,
            system: promptDistribucionSistema(plantilla, { porParrafos: true }),
            prompt: promptDistribucionUsuario({
              denominacion: opts.denominacion,
              destinos: destinosLargos,
              condiciones: declaradas,
              proyecto: proyectoNumerado(parrafos, huerfanos),
              porParrafos: true,
            }),
            temperature: 0.1,
            maxTokens: 4096,
          });
          tokens.entrada += res2.usage?.promptTokens ?? 0;
          tokens.salida += res2.usage?.completionTokens ?? 0;
          const solo = parrafos.map((p, i) => (huerfanos.includes(i) ? p : ''));
          const reparto2 = depurarDistribucion(parseJsonLoose(res2.text ?? ''), destinosLargos, declaradas, solo);
          const ubicados = new Set(reparto2.parrafosUsados ?? []);
          for (const a of reparto2.asignaciones) {
            const d = destinosLargos.find((x) => x.id === a.apartado_id);
            if (!d || a.condiciones.some((c) => descartados.has(c))) continue;
            const previo = cambios.find((c) => c.bloqueId === d.id && c.destino === d.destino);
            if (d.destino === 'tablas' && a.filas?.length) {
              const filas = [...(r.tablas[d.id] ?? []).filter((f) => f.some((x) => x.trim())), ...a.filas];
              r.tablas[d.id] = filas;
              if (previo) previo.filas = filas;
              else cambios.push({ destino: 'tablas', bloqueId: d.id, texto: '', filas });
            } else if ((d.destino === 'redacciones' || d.destino === 'campos') && a.texto) {
              const coleccion = d.destino === 'redacciones' ? r.redacciones : r.campos;
              const texto = [coleccion[d.id]?.trim(), a.texto].filter(Boolean).join('\n\n');
              coleccion[d.id] = texto;
              if (previo) previo.texto = texto;
              else cambios.push({ destino: d.destino, bloqueId: d.id, texto });
            } else continue;
            delDocumento.add(d.id);
            for (const c of a.condiciones) conDatos.add(c);
          }
          quedan = huerfanos.filter((i) => !ubicados.has(i));
        } catch (e) {
          console.error('[generar] segundo reparto fallido:', (e as Error).message.slice(0, 120));
        }
      }
      if (quedan.length > 0) {
        extras.push({ titulo: 'Otras disposiciones del proyecto (revisar)', texto: conSusSubtitulos(quedan, parrafos) });
        sinUbicarDelProyecto = quedan.length;
      }
    } catch (e) {
      // Sin el reparto se sigue: el documento todavía sirve de fuente.
      console.error('[generar] reparto del documento fallido:', (e as Error).message.slice(0, 120));
    }
  }

  // ── 1. Qué apartados van ──
  // La denominación y los criterios por naturaleza también deciden: «Servicio
  // de mensajería» ya dice que no hay bienes que almacenar.
  const relatoEntrevista = [
    `CONTRATACIÓN: ${opts.denominacion}`,
    opts.relato,
    naturaleza.pautas.length
      ? `CRITERIOS DE A-LEXIA POR LA NATURALEZA (${naturaleza.naturalezas.map((n) => n.nombre).join(', ') || 'general'}):\n${naturaleza.pautas.map((p) => `- ${p}`).join('\n')}`
      : '',
    // Al final: es lo que se recorta si el conjunto es largo.
    documento ? `PROYECTO QUE TRAJO EL ÁREA USUARIA (extracto):\n${documento.slice(0, 6000)}` : '',
  ]
    .filter((t) => t.trim())
    .join('\n\n');
  const entrevista = await interpretarNecesidad(plantilla, relatoEntrevista);
  const titulo = new Map(entrevista.decisiones.map((d) => [d.id, d.titulo]));
  const apagados: ApartadoDecidido[] = [];
  const encendidos: ApartadoDecidido[] = [];
  const porDecidir: ApartadoDecidido[] = [];
  const decidido = new Map<string, DecisionCondicion['estado']>();
  // Lo que la persona ya escribió no se apaga por no mencionarlo.
  const escritoAMano = new Set(
    destinosDistribucion(plantilla, respuestasIniciales)
      .filter((d) => d.ocupado)
      .flatMap((d) => d.condiciones),
  );
  // Lo que decide la naturaleza puede no estar en la lista del modelo (la
  // entrevista deja fuera los institucionales): se añade igual.
  const decisiones = [...entrevista.decisiones];
  const tituloDeclarado = new Map(condicionesDeclaradas(plantilla.secciones).map((c) => [c.id, c.titulo]));
  for (const id of [...Object.keys(naturaleza.condiciones), ...noAplicaProyecto.keys(), ...conDatos]) {
    if (!decisiones.some((d) => d.id === id)) {
      decisiones.push({ id, titulo: tituloDeclarado.get(id) ?? id, estado: 'no_se_sabe', razon: '' });
    }
  }
  const reparto = repartirDecisiones(decisiones, {
    confirmados,
    descartados,
    naturaleza: naturaleza.condiciones,
    noAplica: noAplicaProyecto,
    conDatos,
    escritoAMano,
    actuales: r.condiciones,
  });
  Object.assign(condiciones, reparto.condiciones);
  for (const [k, v] of reparto.decidido) decidido.set(k, v);
  apagados.push(...reparto.apagados);
  encendidos.push(...reparto.encendidos);
  porDecidir.push(...reparto.porDecidir);
  Object.assign(r.condiciones, condiciones);

  const apagado = (id: string) => (cadena.get(id) ?? []).some((c) => r.condiciones[c] === false);
  const pendienteDeDecidir = (id: string) =>
    (cadena.get(id) ?? []).some((c) => decidido.get(c) === 'no_se_sabe');

  // ── 2. Los datos del relato, a sus campos y cuadros ──
  const destinos = destinosDistribucion(plantilla, r).filter(
    (d) => (d.destino === 'campos' || d.destino === 'tablas') && !d.ocupado && !apagado(d.id),
  );
  if (destinos.length > 0 && opts.relato.trim().length >= 20) {
    try {
      const declaradas = condicionesDeclaradas(plantilla.secciones);
      const res = await generateText({
        model: chatModel,
        system: promptDistribucionSistema(plantilla),
        prompt: promptDistribucionUsuario({
          denominacion: opts.denominacion,
          destinos,
          condiciones: declaradas,
          proyecto: opts.relato,
        }),
        temperature: 0.1,
      });
      tokens.entrada += res.usage?.promptTokens ?? 0;
      tokens.salida += res.usage?.completionTokens ?? 0;
      const reparto = depurarDistribucion(parseJsonLoose(res.text ?? ''), destinos, declaradas);
      for (const a of reparto.asignaciones) {
        const d = destinos.find((x) => x.id === a.apartado_id);
        if (!d) continue;
        if (d.destino === 'tablas' && a.filas?.length) {
          cambios.push({ destino: 'tablas', bloqueId: d.id, texto: '', filas: a.filas });
          r.tablas[d.id] = a.filas;
        } else if (d.destino === 'campos' && a.texto) {
          cambios.push({ destino: 'campos', bloqueId: d.id, texto: a.texto });
          r.campos[d.id] = a.texto;
        } else continue;
        // Un dato colocado enciende su apartado, salvo que la entrevista
        // lo haya descartado: entre las dos manda la que decidió por la
        // naturaleza de la contratación.
        for (const c of a.condiciones) {
          conDatos.add(c);
          if (decidido.get(c) !== 'no_corresponde' && r.condiciones[c] !== true) {
            condiciones[c] = true;
            r.condiciones[c] = true;
          }
        }
      }
      // Lo del relato que no fue a un campo no se pierde: el relato entero va
      // a la redacción. Listarlo como «sin sitio» confundía (15/12/2026).
      if (!documento) sinUbicar = [];
    } catch (e) {
      // Sin datos repartidos se sigue: los textos todavía sirven.
      console.error('[generar] reparto fallido:', (e as Error).message.slice(0, 120));
    }
  }

  // ── 2b. Lo que la naturaleza propone, donde siga en blanco ──
  for (const p of naturaleza.propuestas) {
    if (!vacio(r.campos[p.campo]) || apagado(p.campo)) continue;
    r.campos[p.campo] = p.texto;
    cambios.push({ destino: 'campos', bloqueId: p.campo, texto: p.texto });
    propuestos.push(p);
  }

  // ── 2c. Lo evidente, por código, donde el reparto no lo puso ──
  // El modelo no colocó ningún dato de la camioneta («se entrega en la sede
  // central…»), y quedaban 23 apartados sin completar (17/12/2026).
  for (const e of loEvidente(plantilla, r, { denominacion: opts.denominacion, relato: opts.relato, documento, apagado, prestacion })) {
    if (e.destino === 'opciones') {
      r.opciones[e.campo] = e.valor;
      opcionesPropuestas[e.campo] = e.valor;
    } else if (e.destino === 'tablas') {
      r.tablas[e.campo] = e.filas!;
      cambios.push({ destino: 'tablas', bloqueId: e.campo, texto: '', filas: e.filas });
    } else {
      r.campos[e.campo] = e.valor;
      cambios.push({ destino: 'campos', bloqueId: e.campo, texto: e.valor });
    }
    propuestos.push({ campo: e.campo, etiqueta: e.etiqueta, texto: e.texto, motivo: e.motivo });
  }

  // ── 3. Los textos que quedan en blanco ──
  const pendientes = apartadosPorRedactar(plantilla, r).filter(
    (p) =>
      !pendienteDeDecidir(p.bloque.id) &&
      vacio(p.destino === 'campos' ? r.campos[p.bloque.id] : r.redacciones[p.bloque.id]),
  );
  // Lo ya consignado viaja a la redacción para que los textos no lo
  // contradigan ni lo dejen en [Pendiente]: la garantía de la camioneta se
  // propuso por kilometraje y las condiciones de garantía la pedían otra vez
  // (prueba del 15/12/2026).
  const etiquetas = new Map(destinosDistribucion(plantilla, r).map((d) => [d.id, d.etiqueta]));
  const consignados = Object.entries(r.campos)
    .filter(([id, v]) => !vacio(v) && etiquetas.has(id) && !apagado(id))
    .map(([id, v]) => `- ${etiquetas.get(id)}: ${String(v).slice(0, 300)}`)
    .slice(0, 40)
    .join('\n');
  const lote = await redactarEnLote(plantilla, pendientes, {
    denominacion: opts.denominacion,
    organo: r.campos.organo || opts.organo,
    aporteUsuario: (consignados ? `DATOS YA CONSIGNADOS EN EL DOCUMENTO (úsalos tal cual; no los dejes en [Pendiente] ni los contradigas):\n${consignados}\n\n` : '') + (documento
      ? `${opts.relato}\n\nPROYECTO QUE TRAJO EL ÁREA USUARIA (es su fuente: úsalo y no lo contradigas; adécualo a la Ley N° 32069 si cita la norma derogada):\n${documento.slice(0, 12_000)}`
      : opts.relato),
    pautas: naturaleza.pautas,
  });
  for (const t of lote.textos) {
    tokens.entrada += t.tokens.entrada;
    tokens.salida += t.tokens.salida;
    const motivo = motivoNoCorresponde(t.texto);
    if (motivo) {
      // Se apaga el interruptor más cercano, salvo que la entrevista lo
      // haya dado por necesario: entonces el «no corresponde» contradice
      // lo decidido y el apartado se deja en blanco para el área usuaria.
      const propia = (cadena.get(t.bloque_id) ?? []).at(-1);
      if (propia && decidido.get(propia) !== 'corresponde') {
        condiciones[propia] = false;
        r.condiciones[propia] = false;
        if (!apagados.some((a) => a.id === propia)) {
          apagados.push({ id: propia, titulo: titulo.get(propia) ?? t.etiqueta, razon: motivo });
        }
      }
      continue;
    }
    cambios.push({ destino: t.destino, bloqueId: t.bloque_id, texto: t.texto });
  }
  const redactadosIds = new Set(lote.textos.map((t) => t.bloque_id));
  const propuestosIds = new Set(propuestos.map((p) => p.campo));

  // Un texto redactado dentro de un apartado que después se apagó no
  // aparecería en el documento: no se manda.
  const utiles = cambios.filter((c) => !apagado(c.bloqueId));

  // Comprobación final con el proyecto adjunto: todo párrafo suyo que no
  // esté en lo que se entrega (ni en el texto fijo del formato) va a
  // «revisar». Nada del documento del área usuaria se pierde en silencio,
  // aunque el modelo lo haya mandado a un apartado que luego se apagó.
  if (proyecto) {
    const faltan = parrafosSinUbicar(
      proyecto.parrafos,
      new Set(),
      [...utiles.map((c) => `${c.texto} ${(c.filas ?? []).flat().join(' ')}`), ...extras.map((e) => e.texto)],
      proyecto.textoFijo,
    );
    if (faltan.length > 0) {
      const titulo = 'Otras disposiciones del proyecto (revisar)';
      const previo = extras.find((e) => e.titulo === titulo);
      const texto = conSusSubtitulos(faltan, proyecto.parrafos);
      if (previo) previo.texto = `${previo.texto}\n\n${texto}`;
      else extras.push({ titulo, texto });
      sinUbicarDelProyecto += faltan.length;
    }
  }

  return {
    condiciones,
    cambios: utiles,
    opciones: { ...opcionesPropuestas, ...opcionesElegidas },
    extras,
    resumen: {
      apagados,
      encendidos,
      // Ya apagados (salvo si el modelo no respondió): se listan para
      // incluir con un clic los que sí correspondan.
      porDecidir: porDecidir.filter((p) => !conDatos.has(p.id)),
      datos: utiles.filter((c) => !redactadosIds.has(c.bloqueId) && !propuestosIds.has(c.bloqueId) && !delDocumento.has(c.bloqueId)).length,
      redactados: utiles.filter((c) => redactadosIds.has(c.bloqueId)).length,
      fallidos: lote.fallidos.length,
      sinUbicar,
      delDocumento: utiles.filter((c) => delDocumento.has(c.bloqueId)).length + Object.keys(opcionesElegidas).length,
      sinUbicarDelProyecto,
      propuestos: propuestos.filter((p) => !apagado(p.campo)),
      naturaleza: naturaleza.naturalezas.map((n) => n.nombre),
      preguntas: naturaleza.preguntas,
    },
    tokens,
  };
}
