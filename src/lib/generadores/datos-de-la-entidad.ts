/**
 * Lo que un requerimiento nuevo trae de los anteriores de la misma persona.
 *
 * POR QUÉ EXISTE
 *
 * El Sr. César puso de ejemplo un requerimiento con 57 apartados sin
 * completar y pidió que «todos los documentos aprendan de todo» (17/12/2026).
 * En la base se ve lo mismo: el área usuaria se escribió 31 veces, el área
 * que da la conformidad 23 y el solicitante 21, casi siempre igual, porque
 * son de la entidad y no del contrato. Se traen de lo último que la persona
 * escribió y se le avisa para que los revise.
 *
 * Solo datos de la entidad: lo que cambia con cada contrato (actividad del
 * POI, CMN, lugar y plazo de entrega, montos) no se copia, porque un dato
 * viejo que parece bueno es peor que un hueco a la vista.
 */
import type { PlantillaRequerimiento, Seccion } from './plantilla-tipos';
import type { RespuestasRequerimiento } from './ensamblador';

/** Campos que son de la entidad y se repiten en cada requerimiento. */
export const CAMPOS_DE_LA_ENTIDAD = [
  'organo',
  'solicitante_nombre',
  'solicitante_cargo',
  'area_conformidad',
  'area_responsable_conformidad',
  'pago_canal',
  'pago_canal_medio',
  // No va `otra_documentacion_pago`: suele citar numerales del documento
  // donde se escribió («numerales 10.1 y 10.2 de los términos»), que en
  // otro no existen.
  'entregables_canal',
  'entregables_canal_medio',
  'canal_entregables',
  'canal_entregables_medio',
  'lugar_presentacion',
  // «Es un parámetro a consignar por la Entidad»: no lo fija la norma ni
  // cambia por contrato (César, 22/12/2026; numeral 192.2 del Reglamento).
  'plazo_respuesta',
] as const;

/** Cuadros que son de la entidad: los árbitros que admite no cambian por contrato. */
export const CUADROS_DE_LA_ENTIDAD = ['instituciones_arbitrales'] as const;

/**
 * Texto de relleno: «HJHJJ», «tttrtrtrtr», «asdasd». Los requerimientos de
 * prueba están llenos de eso (el del ejemplo del Sr. César también) y no
 * puede pasar a uno de verdad.
 */
export function pareceRelleno(texto: string): boolean {
  const letras = texto.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
  if (letras.length < 3) return true;
  const vocales = letras.replace(/[^aeiou]/g, '').length;
  if (vocales / letras.length < 0.2) return true;
  if (letras.length >= 6 && new Set(letras).size <= 3) return true;
  // Al menos una palabra que se pueda leer: cuatro letras con vocal y consonante.
  return !texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-zA-Z]+/)
    .some((p) => p.length >= 4 && /[aeiou]/i.test(p) && /[^aeiou]/i.test(p));
}

/** Los ids de campos y cuadros que tiene esta plantilla. */
function idsDelFormato(plantilla: PlantillaRequerimiento): Set<string> {
  const ids = new Set<string>();
  const recorrer = (ss: Seccion[]) => {
    for (const s of ss) {
      for (const b of s.bloques) {
        // Un campo va suelto (el cuadro de datos de los formatos de 8 UIT)
        // o dentro de un párrafo.
        if (b.clase === 'campo' || b.clase === 'tabla') ids.add(b.id);
        else if (b.clase === 'parrafo') for (const c of b.campos) ids.add(c.id);
      }
      recorrer(s.subsecciones ?? []);
    }
  };
  recorrer(plantilla.secciones);
  return ids;
}

/** Cómo se llama en pantalla un campo o cuadro del formato. */
export function etiquetaDe(plantilla: PlantillaRequerimiento, id: string): string {
  let hallada = '';
  const recorrer = (ss: Seccion[]) => {
    for (const s of ss) {
      for (const b of s.bloques) {
        if (b.clase === 'campo' && b.id === id && !hallada) hallada = b.etiqueta;
        if (b.clase === 'parrafo') for (const c of b.campos) if (c.id === id && !hallada) hallada = c.etiqueta;
        if (b.clase === 'tabla' && b.id === id && !hallada) hallada = s.titulo;
      }
      recorrer(s.subsecciones ?? []);
    }
  };
  recorrer(plantilla.secciones);
  return hallada || id;
}

/** ¿El formato tiene este campo o cuadro? */
export function tieneCampo(plantilla: PlantillaRequerimiento, id: string): boolean {
  return idsDelFormato(plantilla).has(id);
}

/** La fecha de hoy en Lima, como la escriben las áreas usuarias: 17/12/2026. */
export function fechaDeHoy(ahora = new Date()): string {
  return new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' }).format(ahora);
}

export interface DatosHeredados {
  campos: Record<string, string>;
  tablas: Record<string, string[][]>;
  /** Ids de lo que se trajo, para avisarlo en pantalla. */
  ids: string[];
}

/**
 * Lo que un requerimiento nuevo toma de los anteriores (`previos`, del más
 * reciente al más antiguo). Nunca pisa lo que ya tiene.
 */
export function datosDeTusRequerimientos(
  previos: Array<Partial<RespuestasRequerimiento> | null | undefined>,
  plantilla: PlantillaRequerimiento,
  actuales: Pick<RespuestasRequerimiento, 'campos' | 'tablas'>,
): DatosHeredados {
  const delFormato = idsDelFormato(plantilla);
  const out: DatosHeredados = { campos: {}, tablas: {}, ids: [] };
  for (const id of CAMPOS_DE_LA_ENTIDAD) {
    if (!delFormato.has(id) || (actuales.campos[id] ?? '').trim()) continue;
    const valor = previos.map((p) => (p?.campos?.[id] ?? '').trim()).find((v) => v && (id === 'plazo_respuesta' ? /^\d{1,2}$|\d+\)?\s*d[ií]as/i.test(v) : !pareceRelleno(v)));
    if (valor) {
      out.campos[id] = valor;
      out.ids.push(id);
    }
  }
  for (const id of CUADROS_DE_LA_ENTIDAD) {
    if (!delFormato.has(id) || (actuales.tablas[id] ?? []).some((f) => f.some((c) => c.trim()))) continue;
    const filas = previos
      .map((p) => (p?.tablas?.[id] ?? []).filter((f) => f.some((c) => c.trim())))
      // Los números y el RUC no son texto: solo se miran las celdas con letras.
      .find((fs) => fs.length > 0 && !fs.some((f) => f.some((c) => /[a-zA-Z]{3}/.test(c) && pareceRelleno(c))));
    if (filas) {
      out.tablas[id] = filas;
      out.ids.push(id);
    }
  }
  return out;
}
