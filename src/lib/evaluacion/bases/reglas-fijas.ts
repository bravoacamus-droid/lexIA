/**
 * Las reglas fijas de la evaluación de bases: las que se comprueban
 * leyendo el texto, sin modelo.
 *
 * POR QUÉ (César, 07/12/2026: documento 19, «Para evaluar las bases», y
 * sus «Instrucciones del sistema A-LexIA Contrataciones para la revisión y
 * auditoría integral de bases administrativas»)
 *
 * El documento 19 pide comprobar topes y mínimos de puntaje, el tipo de
 * evaluador y lo que quedó del formato sin llenar o sin eliminar. Son
 * números y textos: si los decide el modelo, a veces los ve y a veces no.
 * Aquí salen siempre, con la norma que los fija. La revisión del modelo
 * sigue a cargo de lo que necesita criterio.
 *
 * Cada regla se probó contra las tres bases integradas reales que tenemos
 * (bienes, servicios y obras, `scripts/pruebas/reglas-fijas-de-bases.ts`):
 * una regla que da avisos falsos en bases bien hechas no sirve.
 *
 * Lo que César todavía no confirma (docs/preguntas-para-cesar-doc19.md)
 * se aplica con el criterio provisional que dice ese archivo.
 */
import { horasDeCapacitacion } from './capacitacion';
import type { CapituloDeLasBases } from './capitulos';
import { ubicarEnCapitulo, paginaEn, type PaginasDeLasBases } from './ubicacion';
import type { HallazgoBases, Severidad, TipoHallazgoBases } from './tipos';
import type { PrecedenteFijo } from './precedentes-fijos';
import { matrizDelFormato, factorPorSuNombre, PRECEDENTES_DE_FACTORES, reglasDeLaMatriz, TEMAS_DE_LA_MATRIZ } from './factores-de-evaluacion';
import { reglasAdministrativas, TEMAS_ADMINISTRATIVOS } from './reglas-administrativas';

// ---------------------------------------------------------------------------
// El cuadro resumen de los factores de evaluación
// ---------------------------------------------------------------------------

export type ClaveDeFactor =
  | 'oferta_economica'
  | 'valores_nutricionales'
  | 'condiciones_procesamiento'
  | 'componentes_nacionales'
  | 'preferencia_consumidores'
  | 'propuesta_arquitectonica'
  | 'casos_practicos'
  | 'entrevista'
  | 'experiencia_postor'
  | 'monitoreo_control'
  | 'mejora'
  | 'gestion_riesgos'
  | 'gestion_procura'
  | 'planificacion'
  | 'tecnologia'
  | 'otro';

const CLAVES: Array<[Exclude<ClaveDeFactor, 'otro'>, RegExp]> = [
  ['oferta_economica', /OFERTA\s+ECON[ÓO]MICA/i],
  ['valores_nutricionales', /VALORES?\s+NUTRICIONAL/i],
  ['condiciones_procesamiento', /CONDICIONES\s+DE\s+PROCESAMIENTO/i],
  ['componentes_nacionales', /COMPONENTES?\s+NACIONAL/i],
  ['preferencia_consumidores', /PREFERENCIA\s+DE\s+LOS\s+CONSUMIDORES/i],
  ['propuesta_arquitectonica', /PROPUESTA\s+ARQUITECT/i],
  ['casos_practicos', /CASOS?\s+PR[ÁA]CTICOS?/i],
  ['entrevista', /\bENTREVISTA\b/i],
  // «Experiencia (adicional) del postor (en la especialidad)»; no la del
  // personal clave.
  ['experiencia_postor', /EXPERIENCIA\s+(?:ADICIONAL\s+)?DEL\s+POSTOR/i],
  ['monitoreo_control', /MONITOREO\s+Y\s+CONTROL/i],
  ['mejora', /\bMEJORAS?\s+(?:AL|A\s+LOS|A\s+LAS)\b/i],
  ['gestion_riesgos', /GESTI[ÓO]N\s+DE\s+RIESGOS/i],
  ['gestion_procura', /GESTI[ÓO]N\s+DE\s+PROCURA/i],
  ['planificacion', /PLANIFICACI[ÓO]N\s+DETALLADA/i],
  ['tecnologia', /TECNOLOG[ÍI]A\s+Y\s+M[ÉE]TODOS/i],
];

export interface FactorDelCuadro {
  /** «Experiencia adicional del postor en la especialidad», como lo escriben las bases. */
  nombre: string;
  clave: ClaveDeFactor;
  /** Los puntos; `null` si dice «NO CORRESPONDE». */
  puntos: number | null;
  /** Los puntos de cada ítem, si las bases los separan; `puntos` es el mayor. */
  porItem?: Record<string, number>;
  /** La columna «Tipo de evaluador», en las bases que la tienen (obras, consultoría de obra). */
  evaluador: 'comite' | 'jurado' | 'comite_o_jurado' | 'oficial' | null;
  /** Dónde empieza la fila en el texto completo. */
  inicio: number;
  /** La fila tal como está en las bases. */
  fila: string;
}

export interface CuadroResumen {
  inicio: number;
  factores: FactorDelCuadro[];
  /** El «PUNTAJE TOTAL» que declaran las bases. */
  total: number | null;
  /**
   * Si quedaron cifras que no se pudieron asignar a una fila. Con el
   * cuadro leído a medias, la suma no se comprueba: diría que no suma
   * cien cuando lo que falla es la lectura.
   */
  completo: boolean;
}

const INICIO_DEL_CUADRO = /CUADRO\s+RESUMEN\s+(?:DE\s+)?(?:LOS\s+)?FACTORES\s+DE\s+EVALUACI[ÓO]N/gi;
const TOTAL = /PUNTAJE\s+TOTAL\s*:?\s*(\d{1,3})(?!\d)/i;
/** Encabezados de la tabla, que no son filas. */
const ENCABEZADOS =
  /FACTOR(?:ES)?\s+DE\s+EVALUACI[ÓO]N\s+(?:OBLIGATORIOS?|FACULTATIVOS?)(?:\s+EN\s+CASO\s+DE\s+USAR\s+BIM)?|PUNTAJE(?:\s+EN\s+(?:FORMULACI[ÓO]N\s+Y\s+DISE[ÑN]O\s+O\s+SOLO\s+DISE[ÑN]O|DISE[ÑN]O\s+Y\s+CONSTRUCCI[ÓO]N))?|TIPO\s+DE\s+EVALUADOR/gi;
/**
 * Una fila: el nombre del factor, su puntaje (o «NO CORRESPONDE») y, si la
 * hay, la columna del evaluador. Las llamadas a pie de página quedan
 * pegadas al texto («COMITÉ/JURADO27», «GESTIÓN DE CALIDAD29»): por eso el
 * puntaje solo cuenta si va separado por un espacio, y no se confunde
 * con un «9001» (`(?!\d)`).
 */
const FILA =
  /([A-ZÁÉÍÓÚÑÈÜ][A-ZÁÉÍÓÚÑÈÜa-záéíóúñèü0-9 .,;:/()“”"'\-–]*?)\s+(?:\[?\s*(?:COMO\s+)?M[ÍIÁA][NX]IMO\s+)?(NO\s+CORRESPONDE|\[?(\d{1,3}(?:[.,]\d{1,2})?)\]?(?!\d))(?:\s*PUNTOS?\d{0,2})?(?:\s*(COMIT[ÉE]\s*\/\s*JURADO|JURADO|COMIT[ÉE](?:\s+DE\s+SELECCI[ÓO]N)?|OFICIAL\s+DE\s+COMPRA(?:S)?))?\d{0,2}(?=\s|$)/gi;

/**
 * El puntaje separado por ítem: «Ítem 1: 20 puntos / Ítem 2: 10 puntos».
 * Cada ítem se evalúa aparte y suma sus propios 100. Con esa forma no se
 * entendían las filas y unas bases de Vaso de Leche que traían todos los
 * factores de la Ley N° 27470 salían como si los omitieran (14/12/2026).
 */
const POR_ITEM = /(?:[ÍI]TEMS?\s*(?:N[°º.]?\s*)?\d{1,2}\s*:?\s*\d{1,3}(?:[.,]\d{1,2})?\s*(?:PUNTOS?)?\s*[/;,·]?\s*)+/gi;

/** El puntaje de un ítem: el suyo, o el común a todos. Si la fila solo nombra otros ítems, no le toca. */
const puntosDelItem = (f: FactorDelCuadro, item: string) => (f.porItem ? (f.porItem[item] ?? 0) : (f.puntos ?? 0));

function claveDe(nombre: string): ClaveDeFactor {
  return CLAVES.find(([, re]) => re.test(nombre))?.[0] ?? 'otro';
}

function evaluadorDe(t: string | undefined): FactorDelCuadro['evaluador'] {
  if (!t) return null;
  const u = t.toUpperCase();
  if (/OFICIAL/.test(u)) return 'oficial';
  if (/COMIT[ÉE]\s*\/\s*JURADO/.test(u)) return 'comite_o_jurado';
  if (/JURADO/.test(u)) return 'jurado';
  return 'comite';
}

/** Cambia por espacios lo que no son filas, sin mover las posiciones. */
const tapar = (t: string, re: RegExp) => t.replace(re, (m) => ' '.repeat(m.length));

/**
 * Lee el cuadro resumen de los factores de evaluación. Si las bases traen
 * más de uno (p. ej. por ítem), lee el primero que tenga filas.
 */
export function leerCuadroResumen(texto: string, desde = 0, hasta = texto.length): CuadroResumen | null {
  // Las columnas de una hoja transcrita vienen separadas por « | ».
  const separados: Array<{ inicio: number; porItem: Record<string, number> }> = [];
  const zona = texto
    .slice(desde, hasta)
    .replace(/\|/g, ' ')
    .replace(POR_ITEM, (m, inicio: number) => {
      const porItem: Record<string, number> = {};
      for (const x of m.matchAll(/[ÍI]TEMS?\s*(?:N[°º.]?\s*)?(\d{1,2})\s*:?\s*(\d{1,3}(?:[.,]\d{1,2})?)/gi)) porItem[x[1]] = Number(x[2].replace(',', '.'));
      separados.push({ inicio, porItem });
      // Del mismo largo, para que las posiciones sigan valiendo.
      return `${Math.max(...Object.values(porItem))} puntos `.padEnd(m.length).slice(0, m.length);
    });
  for (const m of zona.matchAll(INICIO_DEL_CUADRO)) {
    const ini = (m.index ?? 0) + m[0].length;
    const resto = zona.slice(ini, ini + 3_000);
    const t = resto.match(TOTAL);
    const fin = t?.index ?? Math.min(resto.length, 2_000);
    const cuerpo = tapar(resto.slice(0, fin), ENCABEZADOS);
    const factores: FactorDelCuadro[] = [];
    let sobrante = cuerpo;
    for (const f of cuerpo.matchAll(FILA)) {
      const nombre = f[1]
        .replace(/^\s*[A-Z]\.\s*/, '')
        .replace(/\d{1,2}$/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (nombre.length < 4) continue;
      const puntos = /CORRESPONDE/i.test(f[2]) ? null : Number(f[3].replace(',', '.'));
      const aqui = ini + (f.index ?? 0);
      const items = separados.find((s) => s.inicio >= aqui && s.inicio < aqui + f[0].length + 2)?.porItem;
      factores.push({
        nombre,
        clave: claveDe(nombre),
        puntos,
        ...(items && puntos !== null ? { porItem: items } : {}),
        evaluador: evaluadorDe(f[4]),
        inicio: desde + ini + (f.index ?? 0) + (f[0].length - f[0].trimStart().length),
        fila: f[0].replace(/\s+/g, ' ').trim(),
      });
      sobrante = sobrante.slice(0, f.index) + ' '.repeat(f[0].length) + sobrante.slice((f.index ?? 0) + f[0].length);
    }
    if (factores.length === 0) continue;
    return {
      inicio: desde + (m.index ?? 0),
      factores,
      total: t ? Number(t[1]) : null,
      // Lo que quede con una cifra suelta es una fila que no se entendió.
      completo: !/(?:^|\s)\[?\d{1,3}\]?(?:\s|$)/.test(sobrante),
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Las reglas
// ---------------------------------------------------------------------------

/** Una regla que no se cumple, antes de ubicarla en las bases. */
export interface Incumplimiento {
  id: string;
  tipo: TipoHallazgoBases;
  severidad: Severidad;
  titulo: string;
  /** Dónde está, en el texto completo de las bases. */
  posicion: number;
  enLasBases: string;
  enElEstandar?: string;
  analisis: string;
  norma: string;
  solicitud: string;
  paraLaEntidad: string;
  tipoDeSolicitud?: 'consulta' | 'observacion';
  /** Otros lugares donde está lo mismo (las demás notas sin eliminar). */
  otras?: number[];
  /** Los pronunciamientos que resuelven el punto, si están en la biblioteca. */
  precedentes?: PrecedenteFijo[];
}

const BIENES_SIMULTANEA = new Set(['be-1', 'be-3', 'be-4']);
const VASO_DE_LECHE = new Set(['be-3', 'be-4']);
const CONSULTORIA_DE_OBRA = new Set(['be-12', 'be-13']);
const DOC19 = 'documento 19 de César, «Para evaluar las bases» (07/12/2026)';

const puntos = (n: number) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

function reglasDelCuadro(c: CuadroResumen, estandarId: string, texto: string, formato = ''): Incumplimiento[] {
  const fuera: Incumplimiento[] = [];
  const con = (clave: ClaveDeFactor) => c.factores.find((f) => f.clave === clave);
  const elegidos = c.factores.filter((f) => f.puntos !== null);
  // Con puntajes por ítem, cada ítem suma los suyos: si uno no llega a 100,
  // esa es la suma que se observa.
  const items = [...new Set(elegidos.flatMap((f) => Object.keys(f.porItem ?? {})))].sort();
  const sumas = items.map((item) => ({ item, suma: elegidos.reduce((s, f) => s + puntosDelItem(f, item), 0) }));
  const peor = sumas.find((s) => Math.abs(s.suma - 100) > 0.001) ?? sumas[0];
  const suma = peor ? peor.suma : elegidos.reduce((s, f) => s + (f.puntos ?? 0), 0);
  const delItem = peor ? ` en el ítem ${peor.item}` : '';

  // 1. Los factores suman exactamente 100 (bases estándar, cuadro resumen;
  //    documento 19, «Consistencia del cuadro resumen»).
  if (c.completo && elegidos.length >= 2 && (c.total !== null || suma !== 100)) {
    const declarado = c.total ?? suma;
    if (Math.abs(suma - 100) > 0.001 || Math.abs(declarado - 100) > 0.001) {
      fuera.push({
        id: 'regla-suma-del-cuadro',
        tipo: 'inconsistencia',
        severidad: 'critico',
        titulo:
          Math.abs(suma - declarado) > 0.001
            ? `Los puntajes del cuadro resumen suman ${suma}${delItem}, no los ${declarado} que declara el total`
            : `Los factores de evaluación suman ${suma} puntos${delItem}, no 100`,
        posicion: c.inicio,
        enLasBases: elegidos.map((f) => `${f.nombre}: ${puntos(peor ? puntosDelItem(f, peor.item) : (f.puntos ?? 0))}`).join('; ') + (c.total !== null ? `; PUNTAJE TOTAL: ${c.total} puntos` : ''),
        enElEstandar: 'PUNTAJE TOTAL: 100 puntos — Es la suma de los puntajes de todos los factores de evaluación.',
        analisis:
          'Las bases estándar exigen que los factores de evaluación sumen exactamente 100 puntos. Con otra suma, el puntaje máximo y el orden de prelación dejan de ser los que fija el formato, y el resultado de la evaluación puede cambiar.',
        norma: `Bases estándar — Capítulo de evaluación, cuadro resumen de factores de evaluación; ${DOC19}`,
        solicitud: 'Se solicita corregir los puntajes de los factores de evaluación para que sumen exactamente 100 puntos, conforme a las bases estándar.',
        paraLaEntidad: 'Ajustar los puntajes del cuadro resumen y de cada factor para que sumen exactamente 100 puntos.',
      });
    }
  }

  // 2. La oferta económica en la evaluación simultánea de bienes: hasta 40
  //    puntos; hasta 70 en la LP abreviada si el bien está homologado
  //    (art. 75 del Reglamento, advertencia de la bases estándar 2).
  const oferta = con('oferta_economica');
  if (oferta?.puntos != null) {
    const homologado = estandarId === 'be-2' && /homologad/i.test(texto);
    const tope = estandarId === 'be-2' ? 70 : 40;
    const pasaElTope = (BIENES_SIMULTANEA.has(estandarId) || estandarId === 'be-2') && oferta.puntos > tope;
    const sinHomologacion = estandarId === 'be-2' && oferta.puntos > 40 && oferta.puntos <= 70 && !homologado;
    if (pasaElTope || sinHomologacion) {
      fuera.push({
        id: 'regla-tope-oferta-economica',
        tipo: 'modificacion_indebida',
        severidad: pasaElTope ? 'critico' : 'alto',
        titulo: pasaElTope
          ? `La oferta económica tiene ${puntos(oferta.puntos)}, más del máximo de ${tope}`
          : `La oferta económica tiene ${puntos(oferta.puntos)} sin que conste que el bien está homologado`,
        posicion: oferta.inicio,
        enLasBases: oferta.fila,
        enElEstandar:
          estandarId === 'be-2'
            ? 'A. OFERTA ECONÓMICA [Máximo 40] puntos. Advertencia: en el caso de bienes homologados, de conformidad con el artículo 75 del Reglamento, se puede asignar a la oferta económica un puntaje máximo de setenta (70) puntos.'
            : 'A. OFERTA ECONÓMICA [Máximo 40] puntos',
        analisis: pasaElTope
          ? `Las bases estándar fijan para la oferta económica un máximo de ${tope} puntos. Asignarle más altera el peso de los factores y el orden de prelación, y expone el procedimiento a la nulidad.`
          : 'Solo en bienes homologados la oferta económica puede llegar a 70 puntos, previa verificación de que la homologación comprende el objeto. Las bases no mencionan la homologación: si el bien no está homologado, el máximo es 40 puntos.',
        norma: `Reglamento de la Ley N° 32069, art. 75; bases estándar — cuadro resumen de factores de evaluación; ${DOC19}`,
        solicitud: pasaElTope
          ? `Se solicita reducir el puntaje de la oferta económica a ${tope} puntos como máximo, conforme a las bases estándar.`
          : 'Se solicita precisar si el bien objeto de la contratación se encuentra homologado; de no estarlo, reducir el puntaje de la oferta económica a 40 puntos como máximo.',
        paraLaEntidad: pasaElTope
          ? `Reducir el puntaje de la oferta económica a ${tope} puntos como máximo y redistribuir el resto entre los factores facultativos.`
          : 'Identificar la ficha de homologación que comprende el bien o reducir la oferta económica a 40 puntos como máximo.',
        tipoDeSolicitud: pasaElTope ? 'observacion' : 'consulta',
      });
    }
  }

  // 3. Factores no elegidos que quedan en el cuadro con «NO CORRESPONDE».
  //    El documento 19 (máximas transversales) pide eliminarlos del capítulo
  //    y del cuadro; la bases estándar ofrece «[…] puntos / NO CORRESPONDE».
  //    Pregunta abierta a César (preguntas-para-cesar-doc19.md, punto 7):
  //    mientras tanto, un solo hallazgo medio.
  const noCorresponden = c.factores.filter((f) => f.puntos === null);
  if (noCorresponden.length > 0) {
    fuera.push({
      id: 'regla-factores-no-corresponde',
      tipo: 'inconsistencia',
      severidad: 'medio',
      titulo: `${noCorresponden.length === 1 ? 'Queda un factor' : `Quedan ${noCorresponden.length} factores`} con «NO CORRESPONDE» en el cuadro resumen`,
      posicion: noCorresponden[0].inicio,
      enLasBases: noCorresponden.map((f) => `${f.nombre} — NO CORRESPONDE`).join('; '),
      analisis:
        'Todo factor de evaluación facultativo que no se eligió debe eliminarse del capítulo de evaluación y del cuadro resumen, y el cuadro debe sumar exactamente 100 puntos. Dejarlos con «NO CORRESPONDE» mantiene en las bases reglas que no se aplicarán.',
      norma: `${DOC19}, máximas transversales («Control de factores de evaluación facultativos en blanco»)`,
      solicitud: 'Se solicita retirar del capítulo de evaluación y del cuadro resumen los factores de evaluación que no se aplicarán.',
      paraLaEntidad: 'Eliminar del capítulo de evaluación y del cuadro resumen los factores no elegidos.',
      tipoDeSolicitud: 'consulta',
    });
  }

  // 4. Los factores que el formato reserva al jurado (columna «Tipo de
  //    evaluador»): si los evalúa el comité o el oficial de compra, el
  //    documento 19 y sus Instrucciones lo tratan como vicio de nulidad.
  //    Lo reservado se lee del propio formato: en consultoría en general la
  //    planificación la evalúa también un comité, y en mantenimiento vial
  //    las mejoras son del jurado (documento 32 de César, 28/12/2026).
  const matriz = matrizDelFormato(formato);
  const DEL_JURADO: ClaveDeFactor[] = ['gestion_riesgos', 'gestion_procura', 'planificacion', 'tecnologia', 'monitoreo_control', 'propuesta_arquitectonica'];
  const reservados = c.factores.filter(
    (f) =>
      f.puntos !== null &&
      (f.evaluador === 'comite' || f.evaluador === 'oficial') &&
      (matriz.length
        ? matriz.some((x) => x.evaluador === 'jurado' && x.clave === factorPorSuNombre(f.nombre))
        : DEL_JURADO.includes(f.clave) || (f.clave === 'mejora' && ['be-5', 'be-6', 'be-12', 'be-13'].includes(estandarId))),
  );
  for (const f of reservados) {
    fuera.push({
      id: `regla-jurado-${f.clave}`,
      tipo: 'modificacion_indebida',
      severidad: 'critico',
      titulo: `«${f.nombre}» lo evalúa ${f.evaluador === 'oficial' ? 'el oficial de compra' : 'el comité'}, y el formato lo reserva al jurado`,
      posicion: f.inicio,
      enLasBases: f.fila,
      enElEstandar: `${f.nombre.toUpperCase()} — Tipo de evaluador: JURADO`,
      analisis:
        'La bases estándar asigna este factor exclusivamente a un jurado, porque se puntúa con una guía de puntuación. Si lo evalúa el comité de selección o el oficial de compra, el acto de evaluación queda viciado y puede afectar la buena pro.',
      norma: `Bases estándar — cuadro resumen de factores de evaluación, columna «Tipo de evaluador»; ${DOC19}`,
      solicitud: `Se solicita precisar que el factor «${f.nombre}» será evaluado por un jurado, conforme a las bases estándar.`,
      paraLaEntidad: `Asignar la evaluación de «${f.nombre}» a un jurado o retirar el factor.`,
      precedentes: PRECEDENTES_DE_FACTORES.evaluador,
    });
  }

  // 5. Vaso de Leche: los factores de la Ley N° 27470 (art. 4.1, modificado
  //    por la Ley N° 31554) son obligatorios. Si el requerimiento exige un
  //    producto 100 % nacional, el de componentes nacionales no se incluye.
  // Con el cuadro leído a medias no se afirma que falte un factor.
  if (VASO_DE_LECHE.has(estandarId) && c.completo) {
    const OBLIGATORIOS: Array<[ClaveDeFactor, string]> = [
      ['valores_nutricionales', 'Valores nutricionales'],
      ['condiciones_procesamiento', 'Condiciones de procesamiento'],
      ['componentes_nacionales', 'Porcentajes de componentes nacionales'],
      ['preferencia_consumidores', 'Preferencia de los consumidores beneficiarios'],
    ];
    const todoNacional = /\b100\s*%[^.\n]{0,80}nacional|nacional[^.\n]{0,40}\b100\s*%/i.test(texto);
    const faltan = OBLIGATORIOS.filter(([k]) => {
      if (k === 'componentes_nacionales' && todoNacional) return false;
      const f = con(k);
      return !f || f.puntos === null || f.puntos === 0;
    });
    if (faltan.length > 0) {
      fuera.push({
        id: 'regla-factores-vaso-de-leche',
        tipo: 'omision',
        severidad: 'critico',
        titulo: `Falta${faltan.length === 1 ? '' : 'n'} ${faltan.length === 1 ? 'el factor obligatorio' : 'los factores obligatorios'} de la Ley N° 27470: ${faltan.map(([, n]) => n).join(', ')}`,
        posicion: c.inicio,
        enLasBases: c.factores.map((f) => `${f.nombre}: ${f.puntos === null ? 'NO CORRESPONDE' : puntos(f.puntos)}`).join('; '),
        enElEstandar:
          'FACTORES DE EVALUACIÓN OBLIGATORIOS: A. Oferta económica [Máximo 40] puntos; B. Valores nutricionales; C. Condiciones de procesamiento; D. Porcentajes de componentes nacionales; E. Preferencia de los consumidores beneficiarios.',
        analisis:
          'En el suministro de bienes para el Programa del Vaso de Leche, estos factores son obligatorios por ley y cada uno debe tener su propio puntaje. Omitirlos o dejarlos como facultativos vulnera el principio de legalidad y puede ser un vicio de nulidad. Solo el factor de componentes nacionales se excluye cuando el requerimiento exige un producto 100 % nacional.',
        norma: `Ley N° 27470, art. 4.1 (modificado por la Ley N° 31554); bases estándar del Programa del Vaso de Leche — cuadro resumen; ${DOC19}`,
        solicitud: `Se solicita incorporar como factores de evaluación obligatorios, con su puntaje, ${faltan.map(([, n]) => `«${n}»`).join(', ')}, conforme a la Ley N° 27470.`,
        paraLaEntidad: `Incluir ${faltan.map(([, n]) => `«${n}»`).join(', ')} como factores obligatorios, con su metodología y puntaje.`,
        precedentes: PRECEDENTES_DE_FACTORES.vasoDeLeche,
      });
    }
  }

  // 6. Expertos y gerentes de proyectos: casos prácticos y entrevista con
  //    20 puntos como mínimo, experiencia del postor con 25 (bases estándar
  //    16, «[MÍNIMO 20] puntos», «[MÍNIMO 25] puntos»).
  if (estandarId === 'be-16') {
    const MINIMOS: Array<[ClaveDeFactor, string, number]> = [
      ['casos_practicos', 'Resolución de casos prácticos por escrito', 20],
      ['entrevista', 'Entrevista', 20],
      ['experiencia_postor', 'Experiencia del postor en la especialidad', 25],
    ];
    for (const [k, nombre, minimo] of MINIMOS) {
      const f = con(k);
      if (f && f.puntos !== null && f.puntos >= minimo) continue;
      fuera.push({
        id: `regla-minimo-${k}`,
        tipo: f ? 'modificacion_indebida' : 'omision',
        severidad: 'critico',
        titulo: f
          ? `«${nombre}» tiene ${f.puntos === null ? '«NO CORRESPONDE»' : puntos(f.puntos)}; el mínimo es ${minimo}`
          : `Falta el factor obligatorio «${nombre}»`,
        posicion: f?.inicio ?? c.inicio,
        enLasBases: f?.fila ?? '',
        enElEstandar: `${nombre.toUpperCase()} [MÍNIMO ${minimo}] puntos`,
        analisis: `En la contratación de expertos y gerentes de proyectos, «${nombre}» es un factor obligatorio con ${minimo} puntos como mínimo. Reducirlo o suprimirlo cambia la evaluación técnica que fija el formato y expone el procedimiento a la nulidad.`,
        norma: `Bases estándar de concurso público abreviado para expertos y gerentes de proyectos — cuadro resumen; ${DOC19}`,
        solicitud: `Se solicita asignar al factor «${nombre}» un puntaje no menor de ${minimo} puntos, conforme a las bases estándar.`,
        paraLaEntidad: `Asignar a «${nombre}» ${minimo} puntos como mínimo y ajustar los demás factores para que sumen 100.`,
      });
    }
  }

  // 7. Proyectos arquitectónicos: la propuesta arquitectónica, con 80
  //    puntos como mínimo (solo diseño, o formulación y diseño) o 50 (diseño
  //    y construcción) (art. 135.6 del Reglamento; bases estándar 7).
  if (estandarId === 'be-7') {
    const f = con('propuesta_arquitectonica');
    const disenoYConstruccion = /SISTEMA\s+DE\s+ENTREGA[^.\n]{0,80}DISE[ÑN]O\s+Y\s+CONSTRUCCI[ÓO]N/i.test(texto);
    const minimo = disenoYConstruccion ? 50 : 80;
    if (!f || f.puntos === null || f.puntos < minimo) {
      fuera.push({
        id: 'regla-minimo-propuesta-arquitectonica',
        tipo: f ? 'modificacion_indebida' : 'omision',
        severidad: 'critico',
        titulo: f
          ? `La propuesta arquitectónica tiene ${f.puntos === null ? '«NO CORRESPONDE»' : puntos(f.puntos)}; el mínimo es ${minimo}`
          : 'Falta el factor obligatorio «Propuesta arquitectónica»',
        posicion: f?.inicio ?? c.inicio,
        enLasBases: f?.fila ?? '',
        enElEstandar: 'A. PROPUESTA ARQUITECTÓNICA — MÍNIMO [80] puntos (formulación y diseño o solo diseño); MÍNIMO [50] puntos (diseño y construcción)',
        analisis: `La propuesta arquitectónica es el factor obligatorio del concurso de proyectos y no puede tener menos de ${minimo} puntos en ${disenoYConstruccion ? 'diseño y construcción' : 'solo diseño o formulación y diseño'}. Un puntaje menor invalida el capítulo de evaluación.`,
        norma: `Reglamento de la Ley N° 32069, art. 135.6; bases estándar del concurso de proyectos arquitectónicos y urbanísticos — cuadro resumen; ${DOC19}`,
        solicitud: `Se solicita asignar a la propuesta arquitectónica un puntaje no menor de ${minimo} puntos, conforme al artículo 135.6 del Reglamento.`,
        paraLaEntidad: `Asignar a la propuesta arquitectónica ${minimo} puntos como mínimo.`,
      });
    }
  }

  // 8. Monitoreo y control: solo en la supervisión de obra (art. 187.3 del
  //    Reglamento, Instrucciones del sistema, módulo 6).
  const monitoreo = con('monitoreo_control');
  if (monitoreo?.puntos && CONSULTORIA_DE_OBRA.has(estandarId) && !/SUPERVISI[ÓO]N/i.test(texto.slice(0, 40_000))) {
    fuera.push({
      id: 'regla-monitoreo-fuera-de-supervision',
      tipo: 'exigencia_no_prevista',
      severidad: 'critico',
      titulo: 'Se puntúa «Monitoreo y control» en una consultoría que no es de supervisión de obra',
      posicion: monitoreo.inicio,
      enLasBases: monitoreo.fila,
      analisis:
        'El factor «Monitoreo y control» solo procede cuando el objeto es la supervisión de obra. Las bases no tratan de una supervisión: incluirlo en la elaboración de expedientes técnicos u otra consultoría puntúa algo que no corresponde a la prestación.',
      norma: `Reglamento de la Ley N° 32069, art. 187.3; Instrucciones del sistema A-LexIA, módulo 6 (César, 07/12/2026)`,
      solicitud: 'Se solicita retirar el factor «Monitoreo y control», que solo procede en la supervisión de obra.',
      paraLaEntidad: 'Retirar «Monitoreo y control» y redistribuir su puntaje, o precisar que el objeto es la supervisión de obra.',
    });
  }

  // 9. Subasta inversa electrónica: el único factor es el precio (lances).
  if (estandarId === 'be-17') {
    const tecnicos = elegidos.filter((f) => f.clave !== 'oferta_economica');
    if (tecnicos.length > 0) {
      fuera.push({
        id: 'regla-subasta-sin-factores',
        tipo: 'exigencia_no_prevista',
        severidad: 'critico',
        titulo: 'La subasta inversa electrónica incluye factores de evaluación distintos del precio',
        posicion: tecnicos[0].inicio,
        enLasBases: tecnicos.map((f) => f.fila).join('; '),
        analisis:
          'En la subasta inversa electrónica el único factor es el monto de la oferta económica, mediante lances en el SEACE. Incorporar factores técnicos o facultativos es incompatible con el procedimiento.',
        norma: `Bases estándar de subasta inversa electrónica; ${DOC19}`,
        solicitud: 'Se solicita retirar los factores de evaluación distintos del precio, que no corresponden a la subasta inversa electrónica.',
        paraLaEntidad: 'Retirar todo factor de evaluación distinto del precio.',
      });
    }
  }

  // 10. «Desempeño del proveedor»: no se puede considerar en las bases ni
  //     puntuar hasta que el OECE comunique que culminó su implementación
  //     (art. 38 y Sexta Disposición Complementaria Transitoria del
  //     Reglamento). César, respuesta a la pregunta 13 (11/12/2026).
  const desempeno = c.factores.find((f) => /DESEMPE[ÑN]O\s+DEL\s+PROVEEDOR/i.test(f.nombre) && (f.puntos ?? 0) > 0);
  if (desempeno) {
    fuera.push({
      id: 'regla-desempeno-del-proveedor',
      tipo: 'exigencia_no_prevista',
      severidad: 'critico',
      titulo: `Se puntúa «Desempeño del proveedor» (${puntos(desempeno.puntos!)}), que aún no puede aplicarse`,
      posicion: desempeno.inicio,
      enLasBases: desempeno.fila,
      analisis:
        'El puntaje por desempeño se otorga solo con la clasificación trimestral (categorías A a E) que el OECE determina en la Ficha Única del Proveedor (art. 38 del Reglamento). La Sexta Disposición Complementaria Transitoria hace progresiva su consideración en las bases y la asignación de puntaje: rige desde que el OECE comunique la culminación de su implementación. Mientras tanto no se puede evaluar ni asignar ese puntaje.',
      norma: 'Reglamento de la Ley N° 32069, art. 38 y Sexta Disposición Complementaria Transitoria',
      solicitud: 'Se solicita retirar el factor «Desempeño del proveedor» y redistribuir su puntaje, hasta que el OECE comunique la culminación de su implementación.',
      paraLaEntidad: 'Retirar «Desempeño del proveedor» y redistribuir su puntaje entre los demás factores.',
    });
  }

  return fuera;
}

/**
 * Notas para la entidad que no se eliminaron: «Importante para la entidad
 * contratante» y «Esta nota debe ser eliminada una vez culminada la
 * elaboración de las bases». Las «Advertencia» no: algunas se conservan.
 * Documento 19: hallazgo formal (Bajo). Va un solo hallazgo, con dónde
 * está cada una: en las bases reales de obras quedaron veinte.
 */
const NOTA = /Importante\s+para\s+la\s+entidad(?:\s+contratante)?|Esta\s+nota\s+debe\s+ser\s+eliminada|Instrucci[óo]n\s+para\s+la\s+entidad/gi;

function notasSinEliminar(texto: string, paginas?: PaginasDeLasBases): Incumplimiento[] {
  // La leyenda de la portada del formato («Importante para la entidad
  // contratante • Xyz Se refiere a…») explica las convenciones; no es una
  // nota del procedimiento. Quedó en las tres bases reales.
  const todas = [...texto.matchAll(NOTA)]
    .map((m) => m.index ?? 0)
    .filter((i) => !/^[^•]{0,40}•\s*Xyz/i.test(texto.slice(i, i + 60)));
  if (todas.length === 0) return [];
  const enPaginas = paginas
    ? [...new Set(todas.map((p) => paginaEn(paginas, p)).map((x) => x.impresa ?? x.archivo))].sort((a, b) => a - b)
    : [];
  const primera = todas[0];
  return [
    {
      id: 'regla-notas-para-la-entidad',
      tipo: 'inconsistencia',
      severidad: 'bajo',
      titulo: `${todas.length === 1 ? 'Queda una nota dirigida' : `Quedan ${todas.length} notas dirigidas`} a la entidad que debían eliminarse`,
      posicion: primera,
      enLasBases: texto.slice(primera, primera + 220).replace(/\s+/g, ' ').trim(),
      analisis:
        `Las bases estándar traen notas para quien elabora las bases («Importante para la entidad contratante», «Esta nota debe ser eliminada una vez culminada la elaboración de las bases») que no deben figurar en las bases publicadas.` +
        (enPaginas.length ? ` Están en ${enPaginas.length === 1 ? 'la página' : 'las páginas'} ${enPaginas.slice(0, 25).join(', ')}${enPaginas.length > 25 ? '…' : ''}.` : '') +
        ' Su permanencia genera ambigüedad sobre qué reglas rigen el procedimiento.',
      norma: `Bases estándar — notas «Importante para la entidad contratante»; ${DOC19}, máximas transversales`,
      solicitud: 'Se solicita retirar de las bases las notas dirigidas a la entidad contratante, que no forman parte de las reglas del procedimiento.',
      paraLaEntidad: 'Eliminar las notas «Importante para la entidad contratante» y las que indican que deben eliminarse, y aplicar lo que cada una ordena.',
      tipoDeSolicitud: 'consulta',
      otras: todas.slice(1),
    },
  ];
}

/**
 * Campos que la entidad debía llenar y quedaron entre corchetes en los
 * capítulos que ella elabora (generalidades, procedimiento, requerimiento y
 * evaluación). En la proforma y los anexos los corchetes los llena el
 * postor o se llenan al firmar: no cuentan.
 */
const CORCHETE_POR_LLENAR =
  /\[(?:\s*(?:CONSIGNAR|INCLUIR|INDICAR|DETALLAR|PRECISAR|ESPECIFICAR|SEÑALAR|DE\s+SER\s+EL\s+CASO|DE\s+CORRESPONDER|EN\s+CASO\s+DE|ABC)\b[^\]\n]{0,300}|\s*(?:…|\.{3,}|X{3,})\s*)\]/g;

function corchetesPorLlenar(capitulos: CapituloDeLasBases[]): Incumplimiento[] {
  const fuera: Incumplimiento[] = [];
  for (const c of capitulos) {
    if (c.numero > 4 || /PROFORMA|CONTRATO|ANEXO|FORMATO/i.test(c.titulo)) continue;
    const vistos = [...c.bases.matchAll(CORCHETE_POR_LLENAR)];
    if (vistos.length === 0) continue;
    const primero = vistos[0];
    fuera.push({
      id: `regla-corchetes-capitulo-${c.numero}`,
      tipo: 'omision',
      severidad: 'medio',
      titulo: `${vistos.length === 1 ? 'Queda un campo' : `Quedan ${vistos.length} campos`} sin llenar entre corchetes en el ${c.rotulo}`,
      posicion: c.desde + (primero.index ?? 0),
      enLasBases: [...new Set(vistos.map((v) => v[0]))].slice(0, 6).join(' · '),
      analisis:
        'La entidad debía completar o eliminar estos campos del formato. Sin el dato, la regla queda indeterminada: el postor no sabe qué se le exige o cómo se le evalúa, y la entidad no puede aplicarla de manera objetiva.',
      norma: `Bases estándar — campos entre corchetes que completa la entidad; ${DOC19}, máximas transversales`,
      solicitud: 'Se solicita completar los campos que quedaron entre corchetes o, si no corresponden, retirarlos de las bases.',
      paraLaEntidad: 'Completar cada campo entre corchetes con el dato que corresponde, o retirarlo si no aplica.',
      tipoDeSolicitud: 'consulta',
    });
  }
  return fuera;
}

// ---------------------------------------------------------------------------
// Ubicar y devolver
// ---------------------------------------------------------------------------

function capituloEn(capitulos: CapituloDeLasBases[], caracter: number): CapituloDeLasBases | null {
  return capitulos.find((c) => caracter >= c.desde && caracter < c.desde + c.bases.length) ?? null;
}

export interface ReglasFijas {
  hallazgos: HallazgoBases[];
  /** Tramos del texto que cubre cada regla, para no repetir lo que diga la revisión del modelo. */
  tramos: Array<{ tramo: [number, number]; tema: RegExp }>;
  cuadro: CuadroResumen | null;
  /** Por el id del hallazgo: se buscan en la biblioteca al evaluar. */
  precedentes: Map<string, PrecedenteFijo[]>;
}

/** Qué temas de la revisión del modelo cubre cada regla, por su id. */
const TEMA_DE_LA_REGLA: Array<[RegExp, RegExp]> = [
  ...TEMAS_DE_LA_MATRIZ,
  ...TEMAS_ADMINISTRATIVOS,
  [/^regla-suma/, /suma|100\s*puntos|cien/i],
  [/^regla-tope-oferta/, /oferta\s+econ[óo]mica/i],
  [/^regla-factores-no-corresponde/, /no\s+corresponde/i],
  [/^regla-jurado/, /jurado|comit[ée]|evaluador/i],
  [/^regla-factores-vaso/, /nutricional|procesamiento|componentes|preferencia|27470/i],
  [/^regla-minimo/, /m[íi]nimo|puntos/i],
  [/^regla-monitoreo/, /monitoreo/i],
  [/^regla-subasta/, /factor/i],
  [/^regla-desempeno/, /desempe[ñn]o/i],
  [/^regla-notas/, /nota|importante\s+para\s+la\s+entidad|instrucci[óo]n(?:es)?\s+(?:para|dirigidas?\s+a)\s+la\s+entidad/i],
  [/^regla-capacitacion/, /capacitaci|horas/i],
  [/^regla-corchetes/, /corchete|consignar|sin\s+llenar|campo|\[(?:indicar|incluir|detallar|precisar|especificar|señalar)/i],
];

export function aplicarReglasFijas(args: {
  texto: string;
  capitulos: CapituloDeLasBases[];
  estandarId: string;
  paginas?: PaginasDeLasBases;
  /** Se leyeron todas las páginas. Si no, no se dice que algo falta. */
  completo?: boolean;
}): ReglasFijas {
  const { texto, capitulos, estandarId, paginas, completo = true } = args;
  const deEvaluacion = capitulos.find((c) => /EVALUACI/i.test(c.titulo));
  const cuadro = deEvaluacion
    ? leerCuadroResumen(texto, deEvaluacion.desde, deEvaluacion.desde + deEvaluacion.bases.length)
    : leerCuadroResumen(texto);
  const incumplimientos = [
    ...(cuadro ? reglasDelCuadro(cuadro, estandarId, texto, deEvaluacion?.estandar) : []),
    ...reglasDeLaMatriz({ texto, capitulos, cuadro, completo }),
    ...reglasAdministrativas({ texto, capitulos, completo }),
    ...corchetesPorLlenar(capitulos),
    ...notasSinEliminar(texto, paginas),
    ...horasDeCapacitacion(capitulos, estandarId).map(
      (h): Incumplimiento => ({
        ...h,
        norma: `Bases estándar aprobadas por la DGA, de uso obligatorio — ${h.enElEstandar}; respuesta 6b de César a las preguntas del documento 19 (10/12/2026)`,
        tipoDeSolicitud: 'observacion',
      }),
    ),
  ];
  const hallazgos = incumplimientos.map((i): HallazgoBases => {
    const cap = capituloEn(capitulos, i.posicion);
    const u = ubicarEnCapitulo({
      hallazgo: { numeral: '', enLasBases: i.enLasBases, titulo: '', analisis: '' },
      capitulo: cap?.bases ?? texto,
      desde: cap?.desde ?? 0,
      paginas,
      posicion: i.posicion - (cap?.desde ?? 0),
    });
    return {
      id: i.id,
      tipo: i.tipo,
      severidad: i.severidad,
      titulo: i.titulo,
      // Los anexos van detrás del último capítulo de la sección específica.
      seccion: cap || i.id === 'regla-anexos-por-llenar' ? 'Específica' : 'General',
      capitulo: cap ? `${cap.rotulo} — ${cap.titulo}` : i.id === 'regla-anexos-por-llenar' ? 'ANEXOS' : 'Bases',
      numeral: u.numeral,
      ...(u.literal ? { literal: u.literal } : {}),
      ...(u.pagina ? { pagina: u.pagina } : {}),
      ...(u.paginaArchivo ? { paginaArchivo: u.paginaArchivo } : {}),
      enLasBases: i.enLasBases,
      ...(i.enElEstandar ? { enElEstandar: i.enElEstandar } : {}),
      analisis: i.analisis,
      norma: i.norma,
      paraElProveedor: { tipo: i.tipoDeSolicitud ?? 'observacion', solicitud: i.solicitud },
      paraLaEntidad: i.paraLaEntidad,
      origen: 'control',
      avisos: [],
    };
  });
  // Cada regla cubre su tramo y, si las tiene, las otras apariciones: en
  // las bases de obras, la revisión del modelo volvía a observar una de las
  // 22 notas de la proforma (07/12/2026).
  const tramos = incumplimientos.flatMap((i) => {
    const tema = TEMA_DE_LA_REGLA.find(([id]) => id.test(i.id))?.[1] ?? /$^/;
    return [
      { tramo: [i.posicion, i.posicion + Math.max(400, i.enLasBases.length)] as [number, number], tema },
      ...(i.otras ?? []).map((p) => ({ tramo: [p, p + 400] as [number, number], tema })),
    ];
  });
  return { hallazgos, tramos, cuadro, precedentes: new Map(incumplimientos.flatMap((i) => (i.precedentes?.length ? [[i.id, i.precedentes] as [string, PrecedenteFijo[]]] : []))) };
}
