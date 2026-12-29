/**
 * La entrevista que pregunta solo lo que falta (propuesta v4 de César,
 * 14/12/2026, apartado 4 de su instrucción).
 *
 * POR QUÉ
 *
 * Después de generar, el borrador puede tener cuarenta pendientes, y el
 * índice los lista todos a la vez y en el orden del formato. César pide otra
 * cosa: preguntar primero lo que cambia el objeto o el formato, después
 * volumen, lugar, plazo, responsabilidades, aceptación y pago; de una a tres
 * preguntas por turno, y de una en una cuando la respuesta decide las que
 * siguen. Y «si se descarta una sección completa, no preguntes por sus
 * subcampos».
 *
 * QUÉ HACE
 *
 * Sale del mismo índice que la pantalla (`indice.ts`), así que pregunta solo
 * lo que está pendiente y deja de preguntarlo en cuanto se llena, se responda
 * donde se responda. No usa IA ni red: se recalcula en cada tecla.
 *   · Un apartado «de corresponder» que sigue sin nada escrito se pregunta
 *     entero (¿corresponde?) antes que sus datos.
 *   · Un campo con opciones o una alternativa del formato: pregunta cerrada.
 *     Si admite otra, mixta.
 *   · Un dato corto: pregunta abierta con su casilla.
 *   · Un texto o un cuadro: se lleva al apartado (documental si es un cuadro,
 *     porque un documento lo puede llenar de una vez).
 *   · Dos datos que no cuadran (R10, R16, R17): pregunta de contraste.
 * «Aún no lo sé» dice cómo averiguarlo (`orientacion.ts`) y la aparta sin darla por resuelta: nunca escribe «No
 * corresponde» por desconocimiento.
 *
 * Prueba sin red: `scripts/pruebas/generador-v4.ts`.
 */
import { repartoIgual } from './controles-del-documento';
import type { Aviso, RespuestasRequerimiento } from './ensamblador';
import { construirIndice, anclaApartado } from './indice';
import type { Bloque, BloqueCampo, PlantillaRequerimiento, Seccion } from './plantilla-tipos';

export type Tema = 'objeto' | 'formato' | 'volumen' | 'lugar' | 'plazo' | 'responsabilidades' | 'aceptacion' | 'pago' | 'otros';
export type TipoDePregunta = 'abierta' | 'cerrada' | 'mixta' | 'documental' | 'contraste';

export const NOMBRE_DE_TEMA: Record<Tema, string> = {
  objeto: 'Qué se contrata',
  formato: 'Qué apartados van',
  volumen: 'Cantidades',
  lugar: 'Lugar',
  plazo: 'Plazos',
  responsabilidades: 'Responsabilidades',
  aceptacion: 'Conformidad',
  pago: 'Pago',
  otros: 'Otros datos',
};
const ORDEN: Tema[] = ['objeto', 'formato', 'volumen', 'lugar', 'plazo', 'responsabilidades', 'aceptacion', 'pago', 'otros'];

export interface Pregunta {
  /** Estable: `condicion:x`, `campo:x`, `opcion:x`, `ir:x` o `contraste:R10:x`. */
  id: string;
  tipo: TipoDePregunta;
  tema: Tema;
  texto: string;
  ayuda?: string;
  /** El apartado donde está, para situarla. */
  apartado: string;
  /** Dónde va la respuesta. */
  destino:
    | { clase: 'condicion'; id: string }
    | { clase: 'campo'; id: string; tipo: BloqueCampo['tipo'] }
    | { clase: 'opcion'; id: string }
    /** Las entregas, repartidas otra vez en partes iguales. */
    | { clase: 'reparto'; id: string; filas: string[][] }
    | { clase: 'ir' };
  /** Para las cerradas y mixtas. Del campo se guarda el texto; de la alternativa, el valor. */
  opciones?: Array<{ valor: string; texto: string }>;
  /** Para llevar al apartado: el de primer nivel (para desplegarlo) y el elemento. */
  raiz: string;
  ancla: string;
  /** Su respuesta cambia qué se pregunta después: va sola en su turno. */
  determina: boolean;
}

const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** El tema por el título del apartado y lo que se pide. El orden importa: «plazo de entrega» es plazo, no volumen. */
// Con límites de palabra: «servicios» contiene «vicios» y «aprobó», «prueba».
const TEMAS: Array<[Tema, RegExp]> = [
  ['pago', /\bpagos?\b|\badelanto|\breajuste|\bpenalidad/],
  ['aceptacion', /\bconformidad|\bverificacion|\bpruebas?\b|\bensayos?\b|\bentregables?\b|\bgarantia|\bvicios\b/],
  ['plazo', /\bplazos?\b|\bcronograma|\bvigencia|\bperiodo|\bduracion/],
  ['lugar', /\blugar\b|\bsedes?\b|\bubicacion|\bdomicilio/],
  ['volumen', /cantidad|metrado|distribucion|beneficiari|items?\b|bienes requeridos|unidad de medida/],
  ['responsabilidades', /personal|recurso|obligacion|equipamiento|infraestructura|seguro|subcontrat|capacitacion|requisito|experiencia|calificacion|habilitacion|proveedor|contratista|soporte|mantenimiento|asistencia/],
  ['objeto', /finalidad|objetivo|antecedente|justificacion|descripcion|denominacion|caracteristica|especificacion|alcance|actividad|necesidad|tecnic/],
];
/** Manda el título del apartado; lo que se pide solo desempata si el título no dice nada. */
const temaDe = (titulo: string, etiqueta: string): Tema => {
  const de = (t: string) => TEMAS.find(([, re]) => re.test(plano(t)))?.[0];
  return de(titulo) ?? de(etiqueta) ?? 'otros';
};

interface Ubicado {
  seccion: Seccion;
  bloque: Bloque;
  campo?: BloqueCampo;
}

/** Cada id del índice, con su sección y su bloque. */
function ubicar(plantilla: PlantillaRequerimiento) {
  const porId = new Map<string, Ubicado>();
  const madre = new Map<string, string>();
  const recorrer = (ss: Seccion[], arriba?: string) =>
    ss.forEach((s) => {
      if (arriba) madre.set(s.id, arriba);
      for (const b of s.bloques) {
        if (b.clase === 'parrafo') b.campos.forEach((c) => porId.set(c.id, { seccion: s, bloque: b, campo: c }));
        else if (b.clase === 'campo') porId.set(b.id, { seccion: s, bloque: b, campo: b });
        else if ('id' in b && typeof b.id === 'string') porId.set(b.id, { seccion: s, bloque: b });
      }
      recorrer(s.subsecciones ?? [], s.id);
    });
  recorrer(plantilla.secciones);
  const secciones = new Map<string, Seccion>();
  const todas = (ss: Seccion[]) => ss.forEach((s) => (secciones.set(s.id, s), todas(s.subsecciones ?? [])));
  todas(plantilla.secciones);
  /** Si una sección cuelga (a cualquier altura) de otra. */
  const dentroDe = (id: string, de: string) => {
    for (let x = madre.get(id); x; x = madre.get(x)) if (x === de) return true;
    return false;
  };
  /** El apartado de primer nivel del que cuelga: es el que se despliega. */
  const raizDe = (id: string) => {
    let x = id;
    while (madre.has(x)) x = madre.get(x)!;
    return x;
  };
  return { porId, secciones, dentroDe, raizDe };
}

const ETIQUETA_CORTA = (t: string) => t.replace(/[.:]\s*$/, '');
/** Una frase con su punto final, sin duplicarlo: «genera?» no lleva «?.». */
const frase = (t: string) => {
  const x = t.trim().replace(/\.{2,}$/, '.');
  return /[.?!:)»]$/.test(x) ? x : `${x}.`;
};

function preguntaDeEntrada(u: Ubicado, entrada: { id: string; etiqueta: string; ancla: string }, raiz: string, apartado: string): Pregunta {
  const base = { apartado, raiz, ancla: entrada.ancla, determina: false };
  const tema = temaDe(u.seccion.titulo, entrada.etiqueta);
  const b = u.bloque;
  if (u.campo) {
    const c = u.campo;
    if (c.tipo === 'opciones' && c.opciones?.length) {
      return {
        ...base,
        id: `campo:${c.id}`,
        tipo: c.permiteOtro ? 'mixta' : 'cerrada',
        tema,
        texto: `${ETIQUETA_CORTA(c.etiqueta)}: ¿cuál corresponde?`,
        ayuda: c.ayuda || undefined,
        destino: { clase: 'campo', id: c.id, tipo: c.tipo },
        // Del campo con opciones se guarda el texto: el párrafo lo pone tal cual.
        opciones: c.opciones.map((o) => ({ valor: o.texto, texto: o.texto })),
      };
    }
    const larga = c.tipo === 'texto_largo';
    return {
      ...base,
      id: larga ? `ir:${c.id}` : `campo:${c.id}`,
      tipo: 'abierta',
      tema,
      texto: c.tipo === 'dias' ? `${ETIQUETA_CORTA(c.etiqueta)}: ¿cuántos días calendario?` : `${ETIQUETA_CORTA(c.etiqueta)}: ¿qué consignamos?`,
      ayuda: c.ayuda || undefined,
      destino: larga ? { clase: 'ir' } : { clase: 'campo', id: c.id, tipo: c.tipo },
    };
  }
  if (b.clase === 'opcion') {
    return {
      ...base,
      id: `opcion:${b.id}`,
      tipo: 'mixta',
      tema,
      texto: `${ETIQUETA_CORTA(b.etiqueta)}: ¿cuál aplica?`,
      ayuda: b.instruccion || undefined,
      destino: { clase: 'opcion', id: b.id },
      opciones: b.opciones,
    };
  }
  if (b.clase === 'tabla') {
    return {
      ...base,
      id: `ir:${b.id}`,
      tipo: 'documental',
      tema,
      texto: `${ETIQUETA_CORTA(b.etiqueta)}: ¿tienes el cuadro o un documento con esos datos?`,
      ayuda: `${b.instruccion ? `${frase(b.instruccion)} ` : ''}Puedes llenarlo en su apartado o cargar un documento con «Cargar proyecto» para que A-LexIA lo reparta.`,
      destino: { clase: 'ir' },
    };
  }
  const instruccion = 'instruccion' in b && typeof b.instruccion === 'string' ? b.instruccion : '';
  return {
    ...base,
    id: `ir:${entrada.id}`,
    tipo: 'abierta',
    tema,
    texto: `${ETIQUETA_CORTA(entrada.etiqueta)}: falta escribirlo.`,
    ayuda: instruccion ? `${frase(instruccion)} En su apartado puedes pedirle a A-LexIA que lo redacte con lo que ya contaste.` : undefined,
    destino: { clase: 'ir' },
  };
}

/** De los avisos del documento, los que son dos datos que no cuadran. */
function contrastes(plantilla: PlantillaRequerimiento, respuestas: RespuestasRequerimiento, avisos: Aviso[], { porId, secciones, raizDe }: ReturnType<typeof ubicar>): Pregunta[] {
  const salida: Pregunta[] = [];
  avisos.forEach((a, i) => {
    if (!['R10', 'R16', 'R17'].includes(a.validacion)) return;
    const u = a.bloque ? porId.get(a.bloque) : undefined;
    const pago = a.validacion === 'R17' ? [...secciones.values()].find((s) => /forma y requisitos de pago/i.test(s.titulo)) : undefined;
    const seccion = u?.seccion ?? pago;
    if (!seccion) return;
    const reparto = a.validacion === 'R10' ? repartoIgual(plantilla, respuestas) : null;
    salida.push({
      id: `contraste:${a.validacion}:${a.bloque ?? seccion.id}:${i}`,
      tipo: 'contraste',
      tema: a.validacion === 'R10' ? 'volumen' : 'pago',
      texto: a.mensaje,
      ayuda:
        a.validacion === 'R10'
          ? '¿Se corrige el total, falta distribuir una parte o hay un cuadro actualizado? No se reparte de oficio.'
          : a.validacion === 'R16'
            ? 'Cada penalidad necesita el supuesto, cómo se calcula, cómo se verifica y cómo se aplica.'
            : 'Revisa qué porcentaje falta o sobra, y a qué entregable o conformidad va cada pago.',
      apartado: seccion.titulo,
      ...(reparto && reparto.tabla === a.bloque
        ? {
            destino: { clase: 'reparto' as const, id: reparto.tabla, filas: reparto.filas },
            opciones: [{ valor: 'repartir', texto: `Repartir en ${reparto.entregas} entregas iguales de ${reparto.cada.toLocaleString('es-PE')}` }],
          }
        : { destino: { clase: 'ir' as const } }),
      raiz: raizDe(seccion.id),
      ancla: a.bloque ? `bloque-${a.bloque}` : anclaApartado(seccion.id),
      determina: true,
    });
  });
  return salida;
}

export interface EstadoDeEntrevista {
  /** Apartados «de corresponder» que la persona confirmó: ya se preguntan sus datos. */
  confirmados: string[];
  /** Lo que dejó para después con «Aún no lo sé». */
  aplazadas: string[];
}
export const entrevistaVacia = (): EstadoDeEntrevista => ({ confirmados: [], aplazadas: [] });

/** Todo lo que falta, ya en el orden en que se pregunta. */
export function preguntasPendientes(
  plantilla: PlantillaRequerimiento,
  respuestas: RespuestasRequerimiento,
  estado: EstadoDeEntrevista = entrevistaVacia(),
  avisos: Aviso[] = [],
): Pregunta[] {
  const ubicado = ubicar(plantilla);
  const { porId, secciones, dentroDe } = ubicado;
  const confirmados = new Set(estado.confirmados);
  const aplazadas = new Set(estado.aplazadas);
  const indice = construirIndice(plantilla, respuestas);
  const preguntas: Pregunta[] = [];
  const enDuda: string[] = [];
  /** Un mismo interruptor gobierna a veces dos apartados: se pregunta una vez. */
  const preguntados = new Set<string>();

  for (const g of indice) {
    const s = secciones.get(g.id);
    if (!s) continue; // Apartados que añadió la entidad: los ve el índice.
    if (enDuda.some((x) => dentroDe(s.id, x))) continue;
    const pendientes = g.entradas.filter((e) => e.estado === 'pendiente');
    // Lo que cuelga de un apartado en duda tampoco tiene nada escrito.
    const nadaEscrito = !indice.some((h) => (h.id === s.id || dentroDe(h.id, s.id)) && h.completas > 0);
    if (s.condicion && !confirmados.has(s.condicion) && nadaEscrito && (pendientes.length > 0 || indice.some((h) => dentroDe(h.id, s.id) && h.pendientes > 0))) {
      enDuda.push(s.id);
      if (preguntados.has(s.condicion)) continue;
      preguntados.add(s.condicion);
      preguntas.push({
        id: `condicion:${s.condicion}`,
        tipo: 'cerrada',
        tema: 'formato',
        texto: `${s.titulo}: ¿corresponde en esta contratación?`,
        ayuda: 'Es un apartado «de corresponder». Si no aplica, se quita entero y no se pregunta por lo que tiene dentro.',
        apartado: s.titulo,
        destino: { clase: 'condicion', id: s.condicion },
        opciones: [
          { valor: 'si', texto: 'Sí, corresponde' },
          { valor: 'no', texto: 'No corresponde' },
        ],
        raiz: g.raiz,
        ancla: g.ancla,
        // Decide sus propios datos, que se preguntan después; no decide los
        // demás apartados: van de tres en tres.
        determina: false,
      });
      continue;
    }
    for (const e of pendientes) {
      const u = porId.get(e.id);
      if (!u) continue;
      // Un dato suelto atado a un interruptor en duda (el lugar de las
      // accesorias, dentro del lugar de prestación) espera a que se decida.
      const suya = 'visibleSi' in u.bloque ? u.bloque.visibleSi?.condicion : undefined;
      if (suya && preguntados.has(suya) && !confirmados.has(suya)) continue;
      preguntas.push(preguntaDeEntrada(u, e, g.raiz, s.titulo));
    }
  }
  preguntas.push(...contrastes(plantilla, respuestas, avisos, ubicado));

  const posicion = new Map(preguntas.map((p, i) => [p.id, i]));
  return preguntas
    .filter((p) => !aplazadas.has(p.id))
    .sort(
      (a, b) =>
        ORDEN.indexOf(a.tema) - ORDEN.indexOf(b.tema) ||
        // Dentro de un tema, lo que no cuadra va primero.
        Number(b.tipo === 'contraste') - Number(a.tipo === 'contraste') ||
        posicion.get(a.id)! - posicion.get(b.id)!,
    );
}

/**
 * Las de este turno: una sola si decide las siguientes; si no, hasta tres del
 * mismo tema y del mismo apartado o seguidas.
 */
export function turno(preguntas: Pregunta[], max = 3): Pregunta[] {
  const [primera, ...resto] = preguntas;
  if (!primera) return [];
  if (primera.determina) return [primera];
  const juntas = [primera];
  for (const p of resto) {
    if (juntas.length >= max || p.determina || p.tema !== primera.tema) break;
    juntas.push(p);
  }
  return juntas;
}
