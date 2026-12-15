/**
 * Carga de un proyecto de requerimiento y reparto por cláusulas.
 *
 * POR QUÉ EXISTE
 *
 * Es la primera de las tres observaciones de César: "debe permitir
 * agregar el requerimiento proyecto, leer el proyecto y redistribuir
 * según las cláusulas correspondientes". El área usuaria casi nunca
 * empieza de cero: llega con un borrador en Word, escrito con su propio
 * orden y sus propios títulos, y hasta ahora tenía que copiar y pegar
 * apartado por apartado en el formulario.
 *
 * QUÉ HACE Y QUÉ NO
 *
 * Reparte, no redacta. El texto que sale es el del proyecto: se puede
 * recortar y reordenar para que encaje en el apartado, nunca inventar lo
 * que el proyecto no dice. Si un apartado no tiene correspondencia, se
 * queda vacío y el usuario lo redacta o lo pide a A-LexIA, que para eso
 * está el otro botón.
 *
 * Y no pisa nada por su cuenta: devuelve una propuesta por apartado, y
 * los que ya tienen texto van marcados para que el usuario decida. Un
 * "cargar proyecto" que borra en silencio lo que alguien llevaba dos
 * horas escribiendo es peor que no tenerlo.
 *
 * LO QUE NO ENCAJA NO SE TIRA
 *
 * Un proyecto trae cosas que el formato oficial no contempla. Se
 * devuelven aparte, en `sin_ubicar`, porque el fallo más caro de un
 * repartidor es perder contenido sin decirlo: el usuario cree que está
 * todo dentro y firma un requerimiento incompleto.
 */
import type {
  Bloque,
  BloqueCampo,
  PlantillaRequerimiento,
  Seccion,
} from './plantilla-tipos';
import type { DestinoRespuesta, RespuestasRequerimiento } from './ensamblador';
import { bloqueVisible } from './ensamblador';

/** Un apartado del formato que puede recibir contenido del proyecto. */
export interface DestinoDistribucion {
  id: string;
  etiqueta: string;
  seccion: string;
  /** Lo que el formato oficial pide ahí. */
  instruccion: string;
  destino: DestinoRespuesta;
  /** Tipo del campo, para que el modelo no meta un párrafo en una fecha. */
  tipo?: BloqueCampo['tipo'];
  /**
   * Columnas, cuando el destino es una tabla.
   *
   * Las tablas quedaban fuera del reparto porque "exigen una estructura
   * que el reparto de texto libre no puede garantizar". César lo pidió
   * en agosto: su proyecto trae las otras penalidades y la experiencia
   * del personal clave en cuadros, y había que copiarlos a mano. Sí se
   * puede garantizar la estructura: se le dan las columnas al modelo y
   * se descarta la fila que no las respete.
   */
  columnas?: string[];
  /**
   * Cadena completa de condiciones que hay que encender para que el
   * apartado aparezca en el documento, de la sección exterior a la
   * interior. Es la cadena y no solo la propia: "Mantenimiento" vive
   * dentro de "Prestaciones accesorias", y encender la hija sin la
   * madre deja el texto escrito pero fuera del documento.
   */
  condiciones: string[];
  /** Si ya hay algo escrito. Aplicar encima es decisión del usuario. */
  ocupado: boolean;
}

export interface Asignacion {
  apartado_id: string;
  texto: string;
  /** Filas, cuando el apartado es una tabla. Una por fila, en orden. */
  filas?: string[][];
  confianza: 'alta' | 'media' | 'baja';
  /** Si el apartado ya tenía contenido; la interfaz lo destaca. */
  ocupado: boolean;
  /** Condiciones que hay que encender para que el apartado exista. */
  condiciones: string[];
}

export interface Distribucion {
  asignaciones: Asignacion[];
  /** Contenido del proyecto que no corresponde a ningún apartado. */
  sin_ubicar: string[];
  /** Condiciones que el proyecto da a entender que aplican. */
  condiciones: string[];
  /**
   * Contenido sustantivo sin apartado en el formato, para un apartado
   * propio. Solo cuando se pide (`conPropios`).
   */
  propios: Array<{ titulo: string; texto: string }>;
}

const CONFIANZAS: Asignacion['confianza'][] = ['alta', 'media', 'baja'];

/**
 * Los apartados que pueden recibir contenido.
 *
 * A diferencia de la revisión, aquí SÍ entran las secciones apagadas por
 * su condición: si el proyecto habla de la visita al lugar, lo que hay
 * que hacer es encender esa sección, no descartar el contenido.
 */
export function destinosDistribucion(
  plantilla: PlantillaRequerimiento,
  respuestas: RespuestasRequerimiento,
): DestinoDistribucion[] {
  const out: DestinoDistribucion[] = [];

  const campo = (c: BloqueCampo, seccion: string, condiciones: string[]) => {
    out.push({
      id: c.id,
      etiqueta: c.etiqueta,
      seccion,
      instruccion: c.ayuda,
      destino: 'campos',
      tipo: c.tipo,
      condiciones,
      ocupado: !!(respuestas.campos[c.id] ?? '').trim(),
    });
  };

  const bloques = (bs: Bloque[], seccion: string, condiciones: string[]) => {
    for (const b of bs) {
      // Un apartado que depende de una opción no elegida no puede
      // recibir contenido: no existe todavía.
      if (!bloqueVisible(b, respuestas)) continue;
      switch (b.clase) {
        case 'campo':
          campo(b, seccion, condiciones);
          break;
        case 'parrafo':
          for (const c of b.campos) campo(c, seccion, condiciones);
          break;
        case 'redactado':
          out.push({
            id: b.id,
            etiqueta: b.etiqueta,
            seccion,
            instruccion: b.instruccion,
            destino: 'redacciones',
            condiciones,
            ocupado: !!(respuestas.redacciones[b.id] ?? '').trim(),
          });
          break;
        case 'tabla':
          out.push({
            id: b.id,
            etiqueta: b.etiqueta,
            seccion,
            instruccion:
              b.instruccion ??
              `Cuadro con las columnas: ${b.columnas.join(' | ')}. Una fila por elemento.`,
            destino: 'tablas',
            columnas: b.columnas,
            condiciones,
            ocupado: (respuestas.tablas[b.id] ?? []).some((f) => f.some((c) => c.trim())),
          });
          break;
        default:
          // Los textos fijos y las opciones no se rellenan desde un
          // proyecto: los invariables no se tocan, y una opción es una
          // decisión del área usuaria, no un texto que se copie.
          break;
      }
    }
  };

  const seccion = (s: Seccion, heredadas: string[]) => {
    const cadena = s.condicion ? [...heredadas, s.condicion] : heredadas;
    bloques(s.bloques, s.titulo, cadena);
    for (const h of s.subsecciones ?? []) seccion(h, cadena);
  };

  for (const s of plantilla.secciones) seccion(s, []);

  // Si la entidad ya creó apartados propios, el proyecto también puede
  // repartirse en ellos: para eso los creó.
  for (const e of respuestas.extras) {
    out.push({
      id: e.id,
      etiqueta: e.titulo.trim() || 'Apartado adicional',
      seccion: 'Apartados añadidos por la entidad',
      instruccion:
        e.titulo.trim() ||
        'Apartado propio de la entidad, sin instrucción del formato oficial.',
      destino: 'extras',
      condiciones: [],
      ocupado: !!e.texto.trim(),
    });
  }
  return out;
}

/**
 * Lo que no cabe en el formato, como apartado propio.
 *
 * César, 15/12/2026: su TDR de mensajería traía «la clasificación del tipo
 * de envío» —local, regional, nacional— y el reparto lo dejaba en una
 * línea de «sin ubicar». El formato es el mínimo: lo que la contratación
 * necesita y el formato no prevé se agrega, no se pierde.
 */
const REGLA_PROPIOS = `
- Lo SUSTANTIVO del proyecto que no tenga apartado en el formato —una clasificación, un procedimiento, una condición propia de esta contratación— no se pierde: va en "propios", con un título corto y el texto completo tal como lo dice el proyecto. Lo accesorio (encabezados, firmas, sellos, la referencia a una norma derogada) va a "sin_ubicar". Antes de crear un propio, comprueba que no quepa en ningún apartado del formato.`;

export function promptDistribucionSistema(
  plantilla: PlantillaRequerimiento,
  opciones: { conPropios?: boolean } = {},
): string {
  return `Eres A-LexIA, asistente jurídico en Contrataciones del Estado peruano (Ley N° 32069 y su Reglamento, DS N° 009-2025-EF).

El área usuaria trae un proyecto de requerimiento redactado a su manera. Tu trabajo es REPARTIR ese contenido en los apartados del formato oficial "${plantilla.encabezado} — ${plantilla.subtitulo}". Nada más.

REGLAS QUE NO PUEDES ROMPER:
- Devuelve SOLO un objeto JSON, sin texto alrededor y sin vallas de código.
- El contenido es del proyecto. Puedes recortarlo, reordenarlo y ajustar la redacción para que encaje en el apartado, pero NO puedes inventar datos, plazos, cantidades, requisitos ni normas que el proyecto no diga.
- Si el proyecto no dice nada que corresponda a un apartado, NO lo incluyas. Un apartado vacío es correcto; uno rellenado con generalidades es un daño.
- NO conviertas unidades ni recalcules cifras. Si el proyecto dice "doce (12) meses" y el apartado pide días, no escribas 360 ni 365: eso es decidir por el área usuaria y un plazo mal convertido acaba en el contrato. Copia la cifra tal como está o, si el apartado exige otra unidad, déjalo fuera y anótalo en "sin_ubicar" diciendo qué unidad falta.
- Que un dato aparezca en el proyecto no significa que encaje en un apartado. Antes de colocarlo, comprueba que sea LO QUE ESE APARTADO PIDE: una meta presupuestal no es una actividad del Plan Operativo Institucional, un correo no es un domicilio, un importe estimado no es la cuantía exigida como experiencia. Si es de otra cosa, va a "sin_ubicar".
- "alta" solo cuando el proyecto lo dice explícitamente para ese apartado. Si has tenido que interpretar a qué apartado pertenece, es "media"; si has encajado un dato aproximado, es "baja".
- No repartas la misma frase en dos apartados salvo que de verdad corresponda a los dos.
- En un CUADRO, llena las celdas que el proyecto diga y deja vacías ("") las que no. Si el proyecto dice "6 operarios de limpieza", la fila lleva el cargo y la cantidad aunque no diga la profesión ni la experiencia: una fila a medias es un dato; ninguna fila es un dato perdido. Lo que no inventas son las celdas vacías.
- Quita la numeración propia del proyecto ("5.1", "6.", "a)"): el formato pone la suya. El texto se conserva.
- Los títulos del proyecto no mandan: lo que manda es qué pide cada apartado del formato. Un párrafo titulado "Alcances" puede pertenecer a "Actividades" o a "Características técnicas" según lo que diga.
- Lo del proyecto que no corresponda a ningún apartado va en "sin_ubicar", resumido en una línea cada cosa. No lo descartes en silencio.
- En "condiciones" pon los identificadores de las secciones "de corresponder" que el proyecto dé a entender que aplican, y solo esas.${opciones.conPropios ? REGLA_PROPIOS : ''}
- "confianza" es tuya: "alta" si el proyecto lo dice claramente para ese apartado, "media" si lo dedujiste, "baja" si es un encaje dudoso.

FORMA DEL JSON:
{
  "asignaciones": [
    { "apartado_id": "id del apartado", "texto": "contenido para ese apartado", "confianza": "alta" | "media" | "baja" }
  ],
  "sin_ubicar": ["qué trae el proyecto que no cabe en el formato, una línea por cosa"],
  "condiciones": ["ids de las condiciones que aplican"]${opciones.conPropios ? ',\n  "propios": [{ "titulo": "título corto", "texto": "contenido del proyecto" }]' : ''}
}`;
}

export function promptDistribucionUsuario(opts: {
  denominacion?: string;
  destinos: DestinoDistribucion[];
  condiciones: Array<{ id: string; titulo: string }>;
  proyecto: string;
}): string {
  const partes: string[] = [];

  if (opts.denominacion?.trim()) {
    partes.push(`CONTRATACIÓN: ${opts.denominacion.trim()}`);
  }

  partes.push(
    `\nAPARTADOS DEL FORMATO OFICIAL (usa estos identificadores en "apartado_id"):\n` +
      opts.destinos
        .map(
          (d) =>
            `— id: ${d.id}${d.columnas ? ' [CUADRO]' : d.tipo && d.tipo !== 'texto_largo' && d.tipo !== 'texto' ? ` [${d.tipo}]` : ''}${d.ocupado ? ' [YA TIENE TEXTO]' : ''}\n  sección: ${d.seccion}\n  apartado: ${d.etiqueta}\n  pide: ${d.instruccion}${d.columnas ? `\n  columnas, en este orden: ${d.columnas.join(' | ')}` : ''}`,
        )
        .join('\n\n'),
  );

  if (opts.condiciones.length > 0) {
    partes.push(
      `\nSECCIONES "DE CORRESPONDER" (usa estos identificadores en "condiciones"):\n` +
        opts.condiciones.map((c) => `— ${c.id}: ${c.titulo}`).join('\n'),
    );
  }

  partes.push(`\nPROYECTO DE REQUERIMIENTO DEL ÁREA USUARIA:\n"""\n${opts.proyecto}\n"""`);
  partes.push('\nDevuelve ahora el JSON del reparto.');
  return partes.join('\n');
}

/** Condiciones declaradas por la plantilla, con su título. */
export function condicionesDeclaradas(
  secciones: Seccion[],
  acc: Array<{ id: string; titulo: string }> = [],
): Array<{ id: string; titulo: string }> {
  for (const s of secciones) {
    if (s.condicion && !acc.some((c) => c.id === s.condicion)) {
      acc.push({ id: s.condicion, titulo: s.titulo });
    }
    if (s.subsecciones) condicionesDeclaradas(s.subsecciones, acc);
  }
  return acc;
}

/**
 * Filtra el reparto que devuelve el modelo.
 *
 * Se cae todo lo que no se pueda aplicar: apartados que no existen,
 * textos vacíos y condiciones inventadas. Un reparto que apunta a un id
 * inexistente no es un aviso para el usuario, es ruido.
 */
/**
 * Deja en forma de tabla lo que el modelo devuelva para un cuadro.
 *
 * Se le pide `filas: [["celda", "celda"]]` y a veces lo manda así, pero
 * también manda —comprobado con el cuadro de otras penalidades— un array
 * de objetos con el nombre de la columna como clave:
 *
 *   "texto": [{ "N°": 1, "Supuestos de aplicación": "…", … }]
 *
 * Exigir una sola forma significaba tirar las tres penalidades que el
 * modelo había extraído bien del proyecto. Se aceptan las dos, y lo que
 * llegue como texto suelto se pone en la primera columna con contenido
 * en vez de perderse.
 *
 * En todos los casos la fila sale con EXACTAMENTE una celda por columna:
 * una celda de más corre el resto y la tabla del Word sale desplazada.
 */
function filasDe(valor: unknown, columnas: string[]): string[][] {
  const ancho = columnas.length;
  const celda = (v: unknown) =>
    v === null || v === undefined ? '' : String(v).trim();

  const deObjeto = (o: Record<string, unknown>): string[] => {
    // Por nombre de columna, tolerando mayúsculas y acentos.
    const normal = (x: string) =>
      x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
    const porClave = new Map(Object.entries(o).map(([k, v]) => [normal(k), v]));
    return columnas.map((c) => celda(porClave.get(normal(c))));
  };

  const bruto = Array.isArray(valor) ? valor : valor ? [valor] : [];
  const filas: string[][] = [];

  for (const f of bruto) {
    if (Array.isArray(f)) {
      filas.push(Array.from({ length: ancho }, (_, i) => celda(f[i])));
    } else if (f && typeof f === 'object') {
      filas.push(deObjeto(f as Record<string, unknown>));
    } else {
      const t = celda(f);
      if (!t) continue;
      // Una fila escrita como texto con barras —«1 | Servicio de
      // limpieza | 12 meses»— es una fila, no una celda. Se colaba entera
      // en la segunda columna y el cuadro del Word salía con la fila
      // metida en una casilla.
      if (t.includes('|')) {
        const partes = t.split('|').map((x) => x.trim());
        filas.push(Array.from({ length: ancho }, (_, i) => partes[i] ?? ''));
        continue;
      }
      // Texto suelto: a la primera columna que no sea un ordinal, que es
      // donde va el contenido en los cuadros del formato.
      const destinoCelda = /^n\.?[°º]?$/i.test(columnas[0] ?? '') && ancho > 1 ? 1 : 0;
      filas.push(Array.from({ length: ancho }, (_, i) => (i === destinoCelda ? t : '')));
    }
  }

  return filas.filter((f) => f.some((c) => c.length > 0));
}

export function depurarDistribucion(
  crudo: unknown,
  destinos: DestinoDistribucion[],
  condicionesValidas: Array<{ id: string }>,
): Distribucion {
  const vacio: Distribucion = { asignaciones: [], sin_ubicar: [], condiciones: [], propios: [] };
  if (!crudo || typeof crudo !== 'object') return vacio;
  const c = crudo as Record<string, unknown>;

  const porId = new Map(destinos.map((d) => [d.id, d]));
  const vistos = new Set<string>();
  const asignaciones: Asignacion[] = [];

  for (const bruto of Array.isArray(c.asignaciones) ? c.asignaciones : []) {
    if (!bruto || typeof bruto !== 'object') continue;
    const a = bruto as Record<string, unknown>;
    const id = typeof a.apartado_id === 'string' ? a.apartado_id.trim() : '';
    const destino = porId.get(id);
    if (!destino) continue;
    // Un mismo apartado dos veces: se queda la primera, que es la que el
    // modelo consideró principal.
    if (vistos.has(id)) continue;

    // Un cuadro se rellena con filas; el resto, con texto.
    //
    // Las filas se recortan o se rellenan hasta el número de columnas
    // del formato: una fila con una celda de más desplaza todo lo demás
    // y la tabla sale corrida. Y se descarta la fila entera vacía, que
    // es lo que devuelve el modelo cuando no encontró nada.
    let filas: string[][] | undefined;
    if (destino.columnas) {
      filas = filasDe(a.filas ?? a.texto, destino.columnas);
      if (filas.length === 0) continue;
    }

    const texto = typeof a.texto === 'string' ? a.texto.trim() : '';
    if (!filas && !texto) continue;

    vistos.add(id);
    asignaciones.push({
      apartado_id: id,
      texto,
      filas,
      confianza: CONFIANZAS.includes(a.confianza as Asignacion['confianza'])
        ? (a.confianza as Asignacion['confianza'])
        : 'media',
      ocupado: destino.ocupado,
      condiciones: destino.condiciones,
    });
  }

  const sin_ubicar = (Array.isArray(c.sin_ubicar) ? c.sin_ubicar : [])
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 3)
    .map((s) => s.trim())
    .slice(0, 25);

  const validas = new Set(condicionesValidas.map((x) => x.id));
  // Las condiciones de los apartados que reciben contenido se encienden
  // solas: si el reparto llena "Condiciones de la visita", la sección de
  // la visita tiene que estar dentro o el texto no aparecería.
  const condiciones = new Set<string>();
  for (const x of Array.isArray(c.condiciones) ? c.condiciones : []) {
    if (typeof x === 'string' && validas.has(x.trim())) condiciones.add(x.trim());
  }
  for (const a of asignaciones) {
    for (const c of a.condiciones) if (validas.has(c)) condiciones.add(c);
  }

  // Orden de lectura: el mismo que el formulario, para que el usuario
  // vaya comprobando de arriba abajo.
  const posicion = new Map(destinos.map((d, i) => [d.id, i]));
  asignaciones.sort(
    (x, y) => (posicion.get(x.apartado_id) ?? 0) - (posicion.get(y.apartado_id) ?? 0),
  );

  const propios = (Array.isArray(c.propios) ? c.propios : [])
    .map((p) => (p && typeof p === 'object' ? (p as Record<string, unknown>) : {}))
    .map((p) => ({
      titulo: typeof p.titulo === 'string' ? p.titulo.trim().slice(0, 160) : '',
      texto: typeof p.texto === 'string' ? p.texto.trim().slice(0, 6000) : '',
    }))
    .filter((p) => p.titulo.length > 2 && p.texto.length > 10)
    .slice(0, 8);

  return { asignaciones, sin_ubicar, condiciones: [...condiciones], propios };
}
