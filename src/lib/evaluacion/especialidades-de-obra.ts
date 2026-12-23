/**
 * La especialidad y la subespecialidad de una obra, según el listado de la
 * Resolución Directoral N° 0016-2025-EF/54.01 (art. 157 del Reglamento de
 * la Ley N° 32069).
 *
 * POR QUÉ (César, doc 26, 18/12/2026)
 *
 * «En caso de ejecución de obras y consultoría de obras, adicionalmente
 * debes analizar y evaluar si cada uno de los contratos de las experiencias
 * del postor en la especialidad, estas se encuentran en la ESPECIALIDAD y
 * SUB ESPECIALIDAD establecida en las bases […] de acuerdo a la RESOLUCIÓN
 * DIRECTORAL N° 0016-2025-EF/54.01», y lo mismo con los certificados del
 * personal clave. El numeral 72.3 del Reglamento lo manda: en obras y
 * consultorías de obras, la experiencia del postor y la del personal clave
 * deben corresponder a la especialidad y subespecialidad del artículo 157.
 *
 * El listado es cerrado: cinco especialidades, cada una con sus
 * subespecialidades y tipologías (más las «afines»). Por eso lo clasifica el
 * código, con las palabras de cada tipología, y no el modelo. Las palabras
 * no lo saben todo («puente» puede ser vial, urbano o rural): si el código
 * y la lectura del modelo no coinciden, decide el comité. Nada se descarta
 * solo por estas palabras.
 */
import { plano } from './equipos';

export const RD_ESPECIALIDADES = 'Resolución Directoral N° 0016-2025-EF/54.01';

export type Especialidad = 'edificaciones' | 'viales' | 'saneamiento' | 'electromecanicas' | 'represas';

export const NOMBRE_ESPECIALIDAD: Record<Especialidad, string> = {
  edificaciones: 'Edificaciones y afines',
  viales: 'Viales, puertos y afines',
  saneamiento: 'Saneamiento y afines',
  electromecanicas: 'Electromecánicas, energéticas, telecomunicaciones y afines',
  represas: 'Represas, irrigaciones y afines',
};

/** Cómo se escribe cada especialidad en las Bases. */
const ESPECIALIDAD_EN_LAS_BASES: Array<[Especialidad, RegExp]> = [
  ['edificaciones', /edificaciones y afines/],
  ['viales', /viales,? puertos y afines/],
  ['saneamiento', /saneamiento y afines/],
  ['electromecanicas', /electromecanicas,? energeticas/],
  ['represas', /represas,? irrigaciones y afines/],
];

interface Subespecialidad {
  especialidad: Especialidad;
  nombre: string;
  /** Cómo la nombran las Bases (sin tildes, en minúsculas). */
  enLasBases: RegExp;
  /** Las palabras de sus tipologías en el nombre de una obra. */
  tipologias: RegExp;
  /** Si aparece esto, las palabras de arriba son de otra subespecialidad («reservorio para riego»). */
  salvo?: RegExp;
}

/** El anexo de la RD, subespecialidad por subespecialidad, con las palabras de sus tipologías. */
export const SUBESPECIALIDADES: Subespecialidad[] = [
  // ── Edificaciones y afines ──
  {
    especialidad: 'edificaciones',
    nombre: 'Establecimientos administrativos o de atención al público',
    enLasBases: /establecimientos administrativos/,
    tipologias: /\bsedes? (?:institucional|administrativa|fiscal)|oficinas? administrativ|palacio municipal|local (?:municipal|institucional)|intendencia|\bviviendas?\b|archivo (?:central|regional|general)|almacen(?:es)? (?:central|general|institucional)|centro de atencion al ciudadano|desarrollo integral de (?:las )?familias?|cedif|adulto mayor|\bciam\b|centros? juveniles?|orientacion al adolescente|emergencia mujer|centros? de acogida|atencion residencial|hogar(?:es)? de refugio|albergue/,
  },
  {
    especialidad: 'edificaciones',
    nombre: 'Edificación educativa',
    enLasBases: /edificacion educativa/,
    tipologias: /institucion(?:es)? educativas?|servicios? educativos?|\bi\.? ?e\.? ?(?:n|no|\d)|colegio|escuela|\baulas?\b|centro educativo|educacion (?:inicial|primaria|secundaria|basica|superior|tecnica)|universidad|instituto (?:de educacion )?superior|instituto tecnologico|\bcetpro\b|\bpronoei\b|laboratorios? de investigacion|centros? de (?:ciencia|innovacion)|infraestructura educativa|servicio educativo/,
  },
  {
    especialidad: 'edificaciones',
    nombre: 'Establecimientos o espacios deportivos',
    enLasBases: /(?:establecimientos|espacios) (?:o espacios )?deportivos/,
    tipologias: /estadio|coliseo|polideportiv|los[az] deportiva|losa multiusos|complejo deportivo|campo deportivo|instalaci\w* deportiva|\bcanchas?\b|piscina|grass sintetico|alto rendimiento|servicios? deportivos?|practica deportiva/,
  },
  {
    especialidad: 'edificaciones',
    nombre: 'Establecimientos de salud',
    enLasBases: /establecimientos de salud/,
    tipologias: /puesto de salud|centro de salud|hospital|establecimientos? de salud|posta medica|policlinico|clinica|laboratorios? de salud|\bipress\b|servicios? de salud|centro materno|odontologic|rehabilitacion fisica|salud ocupacional/,
  },
  {
    especialidad: 'edificaciones',
    nombre: 'Establecimientos de seguridad y vigilancia',
    enLasBases: /seguridad y vigilancia/,
    tipologias: /comisaria|compania de bomberos|bomberos|serenazgo|unidad(?:es)? policial|base policial|medicolegal|unidad(?:es)? militar|cuartel|seguridad ciudadana/,
  },
  {
    especialidad: 'edificaciones',
    nombre: 'Establecimientos penitenciarios',
    enLasBases: /establecimientos penitenciarios/,
    tipologias: /penitenciari|\bpenal(?:es)?\b/,
  },
  {
    especialidad: 'edificaciones',
    nombre: 'Espacios públicos y recreacionales',
    enLasBases: /espacios publicos y recreacionales/,
    tipologias: /mercado|biblioteca|\bparques?\b|plaza (?:de armas|principal|publica|mayor)|alameda|malecon|museo|cementerio|teatro|auditorio|centro cultural|patrimonio cultural|espacios? publicos?|areas? verdes|recreaci|mirador|servicios? turistic/,
  },
  {
    especialidad: 'edificaciones',
    nombre: 'Edificaciones de gestión ambiental',
    enLasBases: /gestion ambiental/,
    tipologias: /residuos solidos|relleno sanitario|monitoreo ambiental/,
  },
  {
    especialidad: 'edificaciones',
    nombre: 'Obras rurales (edificaciones)',
    enLasBases: /obras rurales/,
    tipologias: /establo|local(?:es)? comunal|salon comunal|galpon|granja|cobertizo/,
  },
  // ── Viales, puertos y afines ──
  {
    especialidad: 'viales',
    nombre: 'Obras viales',
    enLasBases: /obras viales/,
    // «Infraestructura vial» a secas puede ser urbana o no: va en las dos.
    tipologias: /carretera(?! vecinal)|infraestructura vial(?! urbana)(?! y peatonal)|red vial (?:nacional|departamental)|camino departamental|\bpuente(?:s)?\b(?! peatonal)(?! vehicular urbano)|viaducto|intercambio vial|desnivel|\btunel/,
  },
  {
    especialidad: 'viales',
    nombre: 'Vías urbanas',
    enLasBases: /vias urbanas/,
    // «Mejoramiento de calles» y «movilidad urbana» son nombres de obras de
    // vías urbanas que traía una supervisión real (18/12/2026).
    tipologias: /\bpistas?\b|veredas?|(?:mejoramiento|rehabilitacion|construccion|creacion|ampliacion|pavimentacion|asfaltado|recuperacion) (?:de |del )?(?:las |los |la |el )?(?:calles?|jiron(?:es)?|jr|avenidas?|av|pasajes?)\b|movilidad urbana|(?:infraestructura )?vial urbana|infraestructura vial(?! rural)|vial y peatonal|transito peatonal|prolongacion (?:de )?(?:la |el )?(?:jr|jiron|av|avenida|calle|pasaje)\b|\bvias? (?:urbanas?|locales|vehiculares|peatonales|expresas|arteriales|colectoras)|transitabilidad|ciclovia|puente peatonal|puentes? vehiculares? urbanos?|pasajes? peatonal|carretera vecinal|vias? de acceso|terminal terrestre|pavimentacion|berma|sardinel/,
    salvo: /adoquin|empedrado/,
  },
  {
    especialidad: 'viales',
    nombre: 'Infraestructura ferroviaria',
    enLasBases: /ferroviaria/,
    tipologias: /ferroviari|ferrocarril|via ferrea/,
  },
  {
    especialidad: 'viales',
    nombre: 'Infraestructura aeroportuaria',
    enLasBases: /aeroportuaria/,
    tipologias: /aeropuerto|aerodromo|pista de aterrizaje/,
  },
  {
    especialidad: 'viales',
    nombre: 'Infraestructura portuaria',
    enLasBases: /infraestructura portuaria/,
    tipologias: /embarcadero|\bpuertos?\b (?:maritimo|fluvial|lacustre)|terminal(?:es)? portuari/,
  },
  {
    especialidad: 'viales',
    nombre: 'Infraestructura pesquera',
    enLasBases: /infraestructura pesquera/,
    tipologias: /desembarcadero pesquero|centro acuicola|entrenamiento pesquero/,
  },
  {
    especialidad: 'viales',
    nombre: 'Obras para transporte',
    enLasBases: /obras para transporte/,
    tipologias: /teleferico/,
  },
  {
    especialidad: 'viales',
    nombre: 'Obras rurales (viales)',
    enLasBases: /obras rurales/,
    tipologias: /adoquin|empedrado|caminos? (?:vecinal|rural)|trocha|\bhuaros?\b|\bmuelles?\b|desembarcadero artesanal/,
  },
  // ── Saneamiento y afines ──
  {
    especialidad: 'saneamiento',
    nombre: 'Infraestructura para agua potable',
    enLasBases: /agua potable/,
    tipologias: /agua potable|reservorio|captacion de agua|linea de conduccion|redes? de (?:distribucion de )?agua|conexiones domiciliarias de agua|\bptap\b|planta de tratamiento de agua potable|abastecimiento de agua/,
    // «reservorio», «captación» o «línea de conducción» en un proyecto de
    // riego no son de agua potable; si dice «agua potable», sí.
    salvo: /riego|irrigacion/,
  },
  {
    especialidad: 'saneamiento',
    nombre: 'Infraestructura para alcantarillado',
    enLasBases: /alcantarillado/,
    tipologias: /alcantarillado|desague|redes? de aguas residuales|colector|estacion(?:es)? de bombeo de aguas residuales|camara de bombeo de desague/,
  },
  {
    especialidad: 'saneamiento',
    nombre: 'Infraestructura de tratamiento de aguas residuales y disposición final',
    enLasBases: /tratamiento de aguas residuales/,
    tipologias: /\bptar\b|planta de tratamiento de aguas residuales|lagunas? de (?:estabilizacion|oxidacion)|emisor final/,
  },
  {
    especialidad: 'saneamiento',
    nombre: 'Infraestructura para drenaje pluvial',
    enLasBases: /drenaje pluvial/,
    tipologias: /drenaje pluvial|evacuacion pluvial|aguas pluviales/,
  },
  {
    especialidad: 'saneamiento',
    nombre: 'Obras rurales (saneamiento)',
    enLasBases: /obras rurales/,
    tipologias: /tanques? septicos?|pozos? percolador|biodigestor|letrina|\bubs\b|unidad(?:es)? basicas? de saneamiento/,
  },
  // ── Electromecánicas, energéticas, telecomunicaciones y afines ──
  {
    especialidad: 'electromecanicas',
    nombre: 'Infraestructura para energía eléctrica',
    enLasBases: /energia electrica/,
    tipologias: /electrificacion|suministro electrico|redes? electricas?|redes? de distribucion (?:electrica|primaria|secundaria)|lineas? de (?:sub)?transmision|subestacion|central(?:es)? (?:hidroelectrica|termica|solar|eolica|de generacion)|alumbrado publico|fotovoltaic|media tension|baja tension|energia electrica/,
  },
  {
    especialidad: 'electromecanicas',
    nombre: 'Infraestructura para telecomunicaciones',
    enLasBases: /telecomunicaciones/,
    tipologias: /telecomunicacion|fibra optica|banda ancha|radioenlace|radio enlace|antenas?\b/,
  },
  {
    especialidad: 'electromecanicas',
    nombre: 'Infraestructura para hidrocarburos',
    enLasBases: /hidrocarburos/,
    tipologias: /hidrocarburo|refineria|estacion(?:es)? de (?:servicio|abastecimiento de combustible)|\bgrifo|gaseoducto|gasoducto|oleoducto|gas natural|combustibles?\b/,
  },
  // ── Represas, irrigaciones y afines ──
  {
    especialidad: 'represas',
    nombre: 'Represas',
    enLasBases: /\brepresas\b(?!,? irrigaciones)/,
    tipologias: /represa|\bembalse/,
  },
  {
    especialidad: 'represas',
    nombre: 'Infraestructura para riego',
    enLasBases: /infraestructura (?:para|de) riego/,
    tipologias: /\briego\b(?! tecnificado)(?! por (?:aspersion|goteo))|irrigacion|canal(?:es)? de (?:riego|irrigacion)|bocatoma|\bqochas?\b|almacenamiento hidrico|aguas subterraneas|servicio de agua (?:para|de) riego/,
  },
  {
    especialidad: 'represas',
    nombre: 'Infraestructura para encauzamiento',
    enLasBases: /encauzamiento/,
    tipologias: /encauzamiento|defensas? ribere|proteccion de (?:quebradas?|riberas?|cauces?)|presas? de laminacion|descolmatacion|gaviones/,
  },
  {
    especialidad: 'represas',
    nombre: 'Obras rurales (riego)',
    enLasBases: /obras rurales/,
    tipologias: /riego tecnificado|riego por (?:aspersion|goteo)|pozos? tubular/,
  },
];

export interface Clase {
  especialidad: Especialidad;
  subespecialidad: string;
  /** La palabra que la reconoció, tal como está en el texto. */
  por: string;
}

/** Las subespecialidades que nombra el texto de una obra. Puede ser más de una («pistas, veredas y plaza de armas»). */
export function clasificarObra(texto: string): Clase[] {
  const t = plano(texto);
  const salida: Clase[] = [];
  for (const s of SUBESPECIALIDADES) {
    const m = t.match(s.tipologias);
    if (!m) continue;
    // La excepción no aplica si el texto nombra la subespecialidad tal cual («agua potable»).
    if (s.salvo && s.salvo.test(t) && !s.enLasBases.test(t)) continue;
    salida.push({ especialidad: s.especialidad, subespecialidad: s.nombre, por: m[0] });
  }
  return salida;
}

export interface Exigida {
  especialidades: Especialidad[];
  /** Vacío si las Bases solo nombran la especialidad. */
  subespecialidades: string[];
  /** De dónde salió: las Bases la nombran, o se dedujo de su definición de obras similares. */
  fuente: 'nombrada' | 'definicion';
}

/**
 * Lo que piden las Bases. Primero, si nombran la especialidad y la
 * subespecialidad con las palabras del listado («especialidad VIALES,
 * PUERTOS Y AFINES, subespecialidad VÍAS URBANAS»); si no, lo que dice su
 * definición de obras similares, clasificada con las mismas palabras.
 */
export function exigidaPorLasBases(texto: string): Exigida | null {
  const t = plano(texto);
  const especialidades = ESPECIALIDAD_EN_LAS_BASES.filter(([, rx]) => rx.test(t)).map(([e]) => e);
  if (especialidades.length) {
    // «Obras rurales» está en cuatro especialidades: solo cuenta en las nombradas.
    const nombradasEn = (x: string) => SUBESPECIALIDADES.filter((s) => especialidades.includes(s.especialidad) && s.enLasBases.test(x)).map((s) => s.nombre);
    // Si hay un rótulo «Subespecialidad: Obras rurales», manda lo que dice:
    // en la obra de riego del 15/10/2026 el resto del texto nombraba también
    // la «infraestructura de riego», que no es la subespecialidad exigida.
    const rotulo = t.match(/subespecialidad(?:es)?\s+(?!tipologia)([a-z ]{4,160}?)(?=\s+tipologia|$)/);
    const delRotulo = rotulo ? nombradasEn(rotulo[1]) : [];
    return { especialidades, subespecialidades: delRotulo.length ? delRotulo : nombradasEn(t), fuente: 'nombrada' };
  }
  const delTexto = clasificarObra(texto);
  if (!delTexto.length) return null;
  return {
    especialidades: [...new Set(delTexto.map((c) => c.especialidad))],
    subespecialidades: [...new Set(delTexto.map((c) => c.subespecialidad))],
    fuente: 'definicion',
  };
}

/** La definición de obras similares de las Bases, o el tramo donde se nombra la especialidad. */
export function tramoDeLaEspecialidad(textoBases: string): string {
  const t = textoBases;
  const conNombre = t.search(/especialidad\s*:?\s*(?:de\s+)?(?:edificaciones|viales|saneamiento|electromec|represas)/i);
  if (conNombre >= 0) return t.slice(Math.max(0, conNombre - 200), conNombre + 1200);
  const similar = t.search(/(?:obras?|consultor[ií]as? de obras?)\s+similar(?:es)?\s*(?:a\b|:)/i);
  return similar >= 0 ? t.slice(similar, similar + 1500) : '';
}

export type Juicio =
  | { estado: 'corresponde'; clase: Clase }
  | { estado: 'otra_subespecialidad'; clases: Clase[] }
  | { estado: 'otra_especialidad'; clases: Clase[] }
  | { estado: 'sin_clasificar' };

export function juzgarEspecialidad(obra: string, exigida: Exigida): Juicio {
  const clases = clasificarObra(obra);
  if (!clases.length) return { estado: 'sin_clasificar' };
  const deLaSub = exigida.subespecialidades.length ? clases.find((c) => exigida.subespecialidades.includes(c.subespecialidad)) : clases.find((c) => exigida.especialidades.includes(c.especialidad));
  if (deLaSub) return { estado: 'corresponde', clase: deLaSub };
  if (clases.some((c) => exigida.especialidades.includes(c.especialidad))) return { estado: 'otra_subespecialidad', clases };
  return { estado: 'otra_especialidad', clases };
}

const describir = (c: Clase) => `${NOMBRE_ESPECIALIDAD[c.especialidad]} / ${c.subespecialidad}`;
const loExigido = (e: Exigida) =>
  e.subespecialidades.length ? e.subespecialidades.join(', ') : e.especialidades.map((x) => NOMBRE_ESPECIALIDAD[x]).join(', ');

/** Una frase con lo que el código vio, para la ficha. Null si no hay nada que decir. */
export function fraseDelJuicio(j: Juicio, exigida: Exigida): string | null {
  if (j.estado === 'sin_clasificar') return null;
  if (j.estado === 'corresponde') return `según la ${RD_ESPECIALIDADES}, es de ${describir(j.clase)} («${j.clase.por}»), que es lo que piden las Bases`;
  const vistas = [...new Map(j.clases.map((c) => [c.subespecialidad, c])).values()].map((c) => `${describir(c)} («${c.por}»)`).join('; ');
  return `según la ${RD_ESPECIALIDADES}, es de ${vistas}, y las Bases piden ${j.estado === 'otra_subespecialidad' ? 'la subespecialidad' : ''} ${loExigido(exigida)}`.replace(/\s+/g, ' ');
}
