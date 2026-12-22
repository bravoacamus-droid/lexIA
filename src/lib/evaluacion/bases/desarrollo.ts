/**
 * El desarrollo de cada observación: qué dicen las bases, qué exige la
 * norma, por qué no se cumple y qué puede pasar.
 *
 * POR QUÉ (César, documento 25, 14/12/2026)
 *
 * «En cada resultado de la evaluación tanto en “porque importa” y
 * “solicitud”, deben fundamentarse de manera detallada, fundamentada y
 * explicativa como para un usuario que tienen conocimiento básico en la
 * norma de contrataciones. […] Debe hacer mayor análisis de observación
 * tales como el OECE» en el Pronunciamiento N° 726-2026/OECE-DSAT. Ese
 * pronunciamiento dice qué se cuestiona, transcribe el texto, explica cada
 * norma por separado, razona («Ahora bien…») y termina con disposiciones
 * concretas. La evaluación daba dos o tres oraciones.
 *
 * Se escribe al final, y no en la revisión del capítulo, porque explicar
 * las normas una por una exige tener delante las que trajo la biblioteca.
 *
 * QUÉ COMPRUEBA EL CÓDIGO
 *
 *   · Toda norma o artículo que se cite tiene que estar en lo que se le dio
 *     (`citasAjenas`). Si no, esa parte se descarta; si era el análisis,
 *     queda el que ya había.
 *   · Lo que va entre «comillas» tiene que estar escrito así en las bases,
 *     en el estándar o en los documentos; si no, pierde las comillas.
 *   · Si el estándar permite lo observado con una condición —el error de la
 *     carta del fabricante, que se pidió eliminar por «no prevista» cuando
 *     el estándar admite otros documentos «en caso se haya sustentado»—, la
 *     observación pasa a consulta. Solo si la frase que lo permite está,
 *     literal, en el estándar. Nada se borra: queda a la vista.
 */
import { generateText } from 'ai';
import { generatorModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { REGLA_DE_POSICIONES } from '@/lib/normativa/criterios-resueltos';
import { extraerCitas } from '@/lib/normativa/citas';
import { citaEnElFragmento, sinCodigos } from '@/lib/evaluacion/requerimiento/cita-textual';
import { bloquesDelAnalisis, unirBloques, type BloqueDeAnalisis } from './analisis-en-bloques';
import type { TextoLeido } from './biblioteca';
import type { HallazgoBases } from './tipos';

export interface DependenciasDelDesarrollo {
  redactar: (sistema: string, prompt: string) => Promise<{ texto: string; entrada: number; salida: number }>;
}

const DEPENDENCIAS: DependenciasDelDesarrollo = {
  redactar: async (sistema, prompt) => {
    const { text, usage } = await generateText({
      model: generatorModel,
      system: sistema,
      prompt,
      temperature: 0.2,
      maxTokens: 16_000,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(120_000),
    });
    return { texto: text, entrada: usage?.promptTokens ?? 0, salida: usage?.completionTokens ?? 0 };
  },
};

/** Observaciones por llamada: cada una lleva varios párrafos. */
const TAMANO_TANDA = 2;

const SISTEMA = `Eres abogado especialista en contratación pública del Perú (Ley N° 32069 y su Reglamento, Decreto Supremo N° 009-2025-EF). Recibes observaciones ya formuladas a unas bases. Las desarrollas para que las entienda una persona con conocimientos básicos de contrataciones: un proveedor que va a presentarlas al comité o quien elaboró las bases y va a corregirlas.

CÓMO SE ANALIZA
Como lo hace el OECE en sus pronunciamientos: primero qué dicen las bases, luego qué dice cada norma y qué significa, después el razonamiento que une las dos cosas, y al final qué consecuencia tiene y qué se pide.

PARTES DE CADA OBSERVACIÓN
· "que_dicen": qué establecen las bases en ese punto y en qué situación pone al postor o al contratista. Dos a cuatro oraciones. Si algo falta, di qué falta.
· "normas": una entrada por cada norma o documento que sirve, en este orden: Ley, Reglamento, bases estándar, resoluciones del Tribunal, acuerdos de Sala Plena, opiniones, pronunciamientos, informes de vicio de nulidad, dictámenes, directivas. "norma" es su nombre y artículo tal como aparece en el material; "explicacion" dice en una o dos oraciones qué manda y por qué viene al caso. En una resolución, opinión o pronunciamiento, di qué se resolvió.
· "por_que": el razonamiento. Aplica esas normas a lo que dicen las bases, paso a paso, en cuatro a siete oraciones. No repitas la norma: explica por qué lo que dicen las bases no la cumple, qué podría alegar la Entidad y por qué eso basta o no basta.
· "consecuencia": qué puede pasarle al postor, al contratista o a la Entidad si queda así. Una a tres oraciones, concretas.
· "solicitud": qué se pide al comité. Empieza por el pedido; si son varios, numéralos en renglones aparte («1. …», «2. …»). Cuando ayude, propone la redacción. Termina con la razón del pedido en una oración, con su norma. Si la observación es una CONSULTA, formula preguntas o pide precisar; no acuses.
· "para_la_entidad": qué corregir, dónde y con qué redacción. Dos a cinco oraciones.
· "lo_permite": casi siempre null. Solo si el ESTÁNDAR o la norma del material PERMITE lo que se observa con una condición (por ejemplo, «en caso se haya sustentado en la estrategia de contratación»), copia en "cita" esa frase exacta y explica en "condicion" qué tendría que haberse cumplido. No lo uses para excepciones que no son el caso.

REGLAS QUE NO SE NEGOCIAN
1. No cambies el defecto observado ni añadas otros. Si un punto ya figura en OTRAS OBSERVACIONES, no lo desarrolles aquí.
2. Cita solo normas, artículos y documentos del MATERIAL de esa observación, con su nombre completo. Ninguno de memoria. La Ley N° 30225 está derogada: un documento del régimen anterior se usa como antecedente y se dice.
3. Solo van entre «comillas» las palabras exactas de las bases o del material.
4. No inventes plazos, montos, porcentajes ni hechos. Lo que no esté en el material no se afirma.
5. No declares nulo el procedimiento: di qué regla se incumple y qué riesgo trae. La estrategia de contratación y el estudio de mercado no se revisan aquí: no digas que faltan; si importan, pide confirmarlos.
6. Escribe claro: oraciones cortas, en voz activa, una idea por oración. Explica el término técnico la primera vez que salga. Sin adjetivos de relleno («grave», «flagrante», «evidente») ni frases hechas («cabe precisar que», «en ese orden de ideas»). Registro formal, español del Perú.
7. No nombres códigos internos, documentos de revisión ni a quien los escribió.
8. ${REGLA_DE_POSICIONES}

Devuelve SOLO este JSON:
{"observaciones":[{"id":"<id>","que_dicen":"…","normas":[{"norma":"…","explicacion":"…"}],"por_que":"…","consecuencia":"…","solicitud":"…","para_la_entidad":"…","lo_permite":null}]}`;

export interface OpcionesDeDesarrollo {
  procedimiento?: string;
  /** El texto preparado de las bases, para dar el contexto de cada cita. */
  bases?: string;
  /** Todo el estándar del formato: se buscan ahí las líneas que tratan de lo mismo. */
  estandar?: string;
  /** Los fragmentos de la biblioteca que se leyeron para cada observación. */
  textos?: Map<string, TextoLeido[]>;
  alUsar?: (uso: { entrada: number; salida: number }) => void;
  limiteMs?: number;
  dependencias?: DependenciasDelDesarrollo;
}

const aplanar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const VACIAS = new Set('para como esta este esas esos pero sobre entre desde hasta cada debe deben sera seran cual cuales todo toda todos todas segun bases estandar entidad contratante contrato contratacion procedimiento seleccion postor oferta exigencia exige omision'.split(' '));

const claves = (t: string) => new Set(aplanar(t).split(' ').filter((p) => p.length >= 5 && !VACIAS.has(p)));

/** Las líneas del estándar que más palabras comparten con la observación. */
export function lineasDelEstandar(estandar: string, sobre: string, cuantas = 7): string[] {
  const buscadas = claves(sobre);
  if (buscadas.size === 0) return [];
  const vistas = new Set<string>();
  return estandar
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 40 && !vistas.has(l) && vistas.add(l))
    .map((l, i) => {
      const suyas = claves(l);
      let comunes = 0;
      for (const p of suyas) if (buscadas.has(p)) comunes++;
      return { l, i, puntos: comunes / Math.sqrt(Math.max(6, suyas.size)), comunes };
    })
    .filter((x) => x.comunes >= 2)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, cuantas)
    .sort((a, b) => a.i - b.i)
    .map((x) => (x.l.length > 700 ? `${x.l.slice(0, 700)}…` : x.l));
}

/** Lo que rodea a la cita en las bases. */
function contextoEnLasBases(bases: string | undefined, cita: string): string {
  if (!bases || !cita) return '';
  const i = bases.indexOf(cita.slice(0, 80));
  if (i < 0) return '';
  return bases.slice(Math.max(0, i - 900), i + cita.length + 900).replace(/\s+/g, ' ');
}

function materialDe(h: HallazgoBases, o: OpcionesDeDesarrollo): string {
  const leidos = o.textos?.get(h.id) ?? [];
  const lineas = o.estandar ? lineasDelEstandar(o.estandar, `${h.titulo} ${h.enLasBases.slice(0, 400)} ${(h.terminosClave ?? []).join(' ')}`) : [];
  const contexto = contextoEnLasBases(o.bases, h.enLasBases);
  return [
    `Norma que ya cita: ${h.norma || '(ninguna)'}`,
    h.enElEstandar ? `Estándar, según la revisión: ${h.enElEstandar.slice(0, 1_200)}` : '',
    lineas.length ? `Líneas del ESTÁNDAR sobre el tema:\n${lineas.map((l) => `- ${l}`).join('\n')}` : '',
    (h.fuentes ?? []).length ? `Documentos de la biblioteca elegidos:\n${h.fuentes!.map((f) => `- ${f.numero}: ${f.criterio}`).join('\n')}` : '',
    leidos.length ? `Texto de la Ley, el Reglamento y esos documentos:\n${leidos.map((t) => `- ${t.nombre}: ${t.texto.slice(0, 1_300)}`).join('\n')}` : '',
    contexto ? `Contexto en las BASES: …${contexto}…` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const plana = (clave: string) => clave.toUpperCase().replace(/[.\s°]/g, '').replace(/^0+/, '');

/** Las normas y artículos que el texto cita y el material no trae. */
export function citasAjenas(texto: string, material: string): string[] {
  const nombres = new Set<string>();
  const articulos = new Set<string>();
  for (const c of extraerCitas(material)) (c.clase === 'articulo' ? articulos : nombres).add(plana(c.clave));
  // Los artículos también se escriben «art. 75» o «55.3» dentro de la norma.
  for (const m of material.matchAll(/\bart(?:[íi]culos?|s?\.)\s*(\d{1,3})|\b(\d{1,3})\.\d{1,2}\b/gi)) articulos.add(m[1] ?? m[2]);
  return extraerCitas(texto)
    .filter((c) => {
      const clave = plana(c.clave);
      if (c.clase === 'articulo') return !articulos.has(clave);
      // Las dos normas del régimen vigente se pueden nombrar siempre.
      if (c.clase === 'ley' && clave === '32069') return false;
      if (c.clase === 'reglamento' && clave.startsWith('9-2025-EF')) return false;
      return ![...nombres].some((n) => n === clave || n.startsWith(clave) || clave.startsWith(n));
    })
    .map((c) => c.texto);
}

/** Quita las comillas de lo que no está escrito así en el material. */
export function comillasComprobadas(texto: string, material: string): string {
  const todo = aplanar(material);
  return texto.replace(/«([^«»]{12,})»/g, (entero, dentro: string) => {
    // «… […] …»: cada trozo por separado.
    const trozos = dentro.split(/\[[^\]]*\]|…|\.\.\./).map(aplanar).filter((t) => t.split(' ').length >= 3);
    return trozos.length === 0 || trozos.every((t) => todo.includes(t)) ? entero : dentro;
  });
}

/** Una redacción propuesta va entre comillas y no está en ninguna parte: se respeta. */
const PROPUESTA = /(redacci[óo]n\s+(?:propuesta|sugerida)[^«]{0,40})«([^«»]+)»/gi;

function solicitudComprobada(texto: string, material: string): string {
  const propuestas: string[] = [];
  const guardado = texto.replace(PROPUESTA, (_e, antes: string, dentro: string) => {
    propuestas.push(dentro);
    return `${antes}\u0001${propuestas.length - 1}\u0001`;
  });
  return comillasComprobadas(guardado, material).replace(/\u0001(\d+)\u0001/g, (_e, n: string) => `«${propuestas[Number(n)]}»`);
}

const texto = (v: unknown): string => (typeof v === 'string' ? sinCodigos(v.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\*\*/g, '').trim()) : '');

/** Cada pedido en su renglón, aunque el modelo los escriba seguidos. */
const enRenglones = (t: string) => t.replace(/([.:;])\s+(?=\d\.\s+[A-ZÁÉÍÓÚÑ¿])/g, '$1\n');

/**
 * Lo que escribió el modelo, pasado por las comprobaciones, sobre el
 * hallazgo. Devuelve el mismo si no hay nada que sirva.
 */
export function aplicarDesarrollo(h: HallazgoBases, crudo: Record<string, unknown>, material: string): HallazgoBases {
  const todo = `${material}\n${h.enLasBases}\n${h.analisis}\n${h.norma}`;
  const limpio = (v: unknown) => {
    const t = texto(v);
    return t && citasAjenas(t, todo).length === 0 ? comillasComprobadas(t, todo) : '';
  };
  const porQue = limpio(crudo.por_que);
  // Sin razonamiento no hay desarrollo: queda el análisis que había.
  if (porQue.length < 80) return h;

  const permitido = crudo.lo_permite && typeof crudo.lo_permite === 'object' ? (crudo.lo_permite as Record<string, unknown>) : null;
  const cita = permitido && h.origen === 'revision' && h.tipo !== 'omision' ? citaEnElFragmento(permitido.cita, material) : '';
  const condicion = cita ? limpio(permitido!.condicion) : '';
  const esConsulta = h.paraElProveedor.tipo === 'consulta' || !!condicion;

  const normas = (Array.isArray(crudo.normas) ? (crudo.normas as Array<Record<string, unknown>>) : [])
    .map((n) => ({ norma: limpio(n?.norma), explicacion: limpio(n?.explicacion) }))
    .filter((n) => n.norma && n.explicacion)
    .slice(0, 7);
  const bloques: BloqueDeAnalisis[] = [
    { subtitulo: 'Qué dicen las bases', texto: limpio(crudo.que_dicen) },
    { subtitulo: 'Qué dice la norma', texto: normas.map((n) => `• ${n.norma.replace(/[.:]$/, '')}: ${n.explicacion}`).join('\n') },
    ...(condicion ? [{ subtitulo: 'Cuándo está permitido', texto: `Las reglas lo admiten con una condición: «${cita}». ${condicion}` }] : []),
    { subtitulo: esConsulta ? 'Por qué conviene aclararlo' : 'Por qué no se cumple', texto: porQue },
    { subtitulo: 'Qué puede pasar si queda así', texto: limpio(crudo.consecuencia) },
  ];

  const pedido = (v: unknown) => {
    const t = enRenglones(texto(v));
    return t.length >= 60 && citasAjenas(t, todo).length === 0 ? solicitudComprobada(t, todo) : '';
  };
  // Al pasar a consulta, el pedido de antes («eliminar…») ya no vale: sin
  // uno nuevo, la observación se queda como estaba.
  const solicitud = pedido(crudo.solicitud);
  if (condicion && h.paraElProveedor.tipo === 'observacion' && !solicitud) return h;
  return {
    ...h,
    analisis: unirBloques(bloques),
    paraElProveedor: { tipo: esConsulta ? 'consulta' : 'observacion', solicitud: solicitud || h.paraElProveedor.solicitud },
    paraLaEntidad: pedido(crudo.para_la_entidad) || h.paraLaEntidad,
    ...(condicion && (h.severidad === 'critico' || h.severidad === 'alto') ? { severidad: 'medio' as const } : {}),
  };
}

/** Lo que ya viene explicado por partes (los controles propios) no se vuelve a escribir. */
const yaDesarrollado = (h: HallazgoBases) => bloquesDelAnalisis(h.analisis).filter((b) => b.subtitulo).length >= 2;

/**
 * Desarrolla las observaciones, en el orden en que vienen (las más graves
 * primero). Si el modelo falla o no alcanza el tiempo, las que queden
 * conservan su análisis.
 */
export async function desarrollarObservaciones(hallazgos: HallazgoBases[], o: OpcionesDeDesarrollo = {}): Promise<HallazgoBases[]> {
  const fin = o.limiteMs === undefined ? Infinity : Date.now() + o.limiteMs;
  const dep = o.dependencias ?? DEPENDENCIAS;
  const pendientes = hallazgos.filter((h) => h.origen !== 'cotejo' && !yaDesarrollado(h));
  if (pendientes.length === 0 || fin - Date.now() < 10_000) return hallazgos;

  const listos = new Map<string, HallazgoBases>();
  const tandas: HallazgoBases[][] = [];
  for (let i = 0; i < pendientes.length; i += TAMANO_TANDA) tandas.push(pendientes.slice(i, i + TAMANO_TANDA));
  const trabajo = Promise.all(
    tandas.map(async (tanda) => {
      const material = new Map(tanda.map((h) => [h.id, materialDe(h, o)]));
      const prompt =
        (o.procedimiento ? `PROCEDIMIENTO: ${o.procedimiento}\n\n` : '') +
        `OTRAS OBSERVACIONES (no las desarrolles aquí):\n${hallazgos
          .filter((h) => !tanda.includes(h))
          .map((h) => `- ${h.titulo}`)
          .join('\n')}\n\n` +
        tanda
          .map(
            (h) =>
              `=== OBSERVACIÓN ${h.id} (${h.paraElProveedor.tipo === 'consulta' ? 'CONSULTA' : 'OBSERVACIÓN'})\nTítulo: ${h.titulo}\nUbicación: ${h.capitulo}${h.numeral ? `, numeral ${h.numeral}` : ''}${h.literal ? `, literal ${h.literal}` : ''}\nTexto de las bases: ${h.enLasBases || '(no figura: es una omisión)'}\nAnálisis inicial: ${h.analisis}\nSolicitud inicial: ${h.paraElProveedor.solicitud}\nQué corregir: ${h.paraLaEntidad}\nMATERIAL\n${material.get(h.id)}`,
          )
          .join('\n\n') +
        '\n\nResponde SOLO con el JSON, empezando por {.';
      try {
        let crudo: { observaciones?: Array<Record<string, unknown>> } | null = null;
        for (let intento = 1; intento <= 2 && !crudo && Date.now() < fin; intento++) {
          const r = await dep.redactar(SISTEMA, prompt);
          o.alUsar?.({ entrada: r.entrada, salida: r.salida });
          try {
            crudo = parseJsonLoose(r.texto);
          } catch (e) {
            if (intento === 2) throw e;
          }
        }
        for (const x of crudo?.observaciones ?? []) {
          const h = tanda.find((y) => y.id === x.id);
          if (h) listos.set(h.id, aplicarDesarrollo(h, x, material.get(h.id)!));
        }
      } catch (e) {
        console.error('[bases] no se desarrollaron', tanda.map((h) => h.id).join(', '), (e as Error).message);
      }
    }),
  );
  let reloj: ReturnType<typeof setTimeout> | undefined;
  if (fin === Infinity) await trabajo;
  else {
    await Promise.race([
      trabajo,
      new Promise<void>((ok) => {
        reloj = setTimeout(ok, Math.max(0, fin - Date.now()));
      }),
    ]);
    clearTimeout(reloj);
  }
  const hechos = new Map(listos);
  return hallazgos.map((h) => hechos.get(h.id) ?? h);
}
