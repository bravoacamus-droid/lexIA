/**
 * «Ayúdame a identificarlo»: propone objeto, tipo y vía desde lo que cuenta
 * el área usuaria (César, propuesta v4, 14/12/2026).
 *
 * Va por código y no por el modelo: se pulsa antes de pagar nada, tiene que
 * contestar al instante y es una hipótesis que la persona confirma en la
 * pantalla siguiente. Lo que no se reconoce se deja sin marcar: «no
 * corresponde» nunca sale de no saber.
 */
import { clasificarObra } from '@/lib/evaluacion/especialidades-de-obra';
import { esConcursoArquitectonico } from './concurso-arquitectonico';
import { detectarEncargo } from './consultoria-de-obra';
import { esMantenimientoVial } from './encargo-vial';
import { esGestionDeInstalaciones, esObraConOperacion } from './operacion-y-mantenimiento';
import { avisoDeObjetoEnVia, objetoEnVia, prestacionDe, prestacionesDe } from './prestaciones';
import { tiposDe, topeDeContratoMenor, type Objeto, type Via } from './rutas';

const sinTildes = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export interface Clasificacion {
  via: Via | null;
  objeto: Objeto | null;
  tipo: string | null;
  /** La prestación de César dentro de ese tipo (`prestaciones.ts`). */
  prestacion: string | null;
  /** Por qué se propone, en una frase por cosa propuesta. */
  razones: string[];
}

const CONSULTORIA =
  /supervision de (?:la |una )?obra|consultor|elaboracion (?:de|del) (?:el )?(?:expediente|estudio|perfil|plan)|\bestudio (?:de|para)|diagnostico (?:de|para|situacional)|expediente tecnico|asesoria especializada/;
const OBRA =
  /\bconstruccion (?:de|del)|\bconstruir\b|ejecucion de (?:la |una )?obra|edificacion|pavimentacion|rehabilitacion de|reconstruccion|saldo de obra|ampliacion de (?:la )?(?:infraestructura|capacidad instalada)/;
const COMPRA = /^(?:la |una? )?(?:adquisicion|compra|suministro|dotacion)\b|\b(?:adquirir|comprar|necesitamos comprar)\b/;
const SERVICIO =
  /\bservicios?\b|limpieza de|\blimpiar\b|mantenimiento|reparacion|vigilancia|seguridad de (?:la|las|los)|alquiler|arrendamiento|internet|transporte de|capacitacion|locacion|locador|impresion de|catering|asesoria|organizacion de/;
// «Insumos de limpieza» es una compra aunque diga limpieza (prototipo de César).
const BIENES_DE_SERVICIO = /(?:insumos|materiales|productos|articulos|utiles) (?:de|para) (?:la )?(?:limpieza|aseo|mantenimiento)/;
const BIEN =
  /\b(?:adqui\w*|compra\w*|suministr\w*|equipos?|impresora\w*|uniformes?|papel\w*|sillas?|escritorios?|muebles?|mobiliario|laptops?|computadora\w*|materiales|alimentos?|combustible|gasolina|diesel|petroleo|productos?|insumos?|leche|hojuelas|boligrafos?|lapiceros?|vehiculos?|camionetas?|medicamentos?|cemento|tonner?s?|utiles|repuestos?|herramientas?)\b/;

/**
 * Cómo se llaman las inversiones: «Mejoramiento del servicio educativo de la
 * I.E. …». Decía «servicio» y salía como servicio.
 */
const INVERSION = /^(?:(?:la )?(?:contratacion|ejecucion) de (?:la )?obra:? *)?[«"“]?(?:mejoramiento|creacion|construccion|ampliacion|recuperacion|rehabilitacion|instalacion|renovacion|remodelacion|reconstruccion)\b/;
const DE_OBRA = /(?:supervision|consultoria) de (?:la |una )?obra|expediente tecnico/;
/** «Supervisión del proyecto: Mejoramiento del servicio educativo…» salía como servicio. */
const SUPERVISA_INVERSION = /^(?:(?:contratacion|servicio|consultoria) (?:de|para) (?:la )?)?supervision (?!del servicio|de los servicios)(?:de|del|de la)\b[^:«"“]{0,60}[:«"“] *(?:mejoramiento|creacion|construccion|ampliacion|recuperacion|rehabilitacion|instalacion|renovacion|remodelacion|reconstruccion)\b/;
/** Los del artículo 222 y los evaluadores: tienen formato propio y el nombre no dice «servicio». */
const EXPERTO_O_GERENTE = /gerente de proyecto|gerencia de(?:l)? proyecto|(?:evaluador(?:es)? )?expertos? (?:para|que|en la evaluacion)|evaluador(?:es)? expertos?/;
/** «Contratación de un especialista en archivo»: alguien presta un servicio. */
const UNA_PERSONA = /^(?:contratacion|servicio) (?:de|del) (?:una? |los? servicios? de (?:una? )?)?(?:especialista|profesional|tecnic[oa]|asistente|analista|abogad[oa]|ingenier[oa]|contador|contadora|locador|persona natural)\b/;
/** Quien diseña y además ejecuta hace una obra, no una consultoría. */
const DISENA_Y_EJECUTA = /(?:diseno|expediente tecnico)(?: de (?:la )?obra)? y (?:la )?(?:ejecucion|construccion)/;

export function objetoDe(texto: string): Objeto | null {
  const s = sinTildes(texto);
  if (!s) return null;
  // «Concurso de proyectos arquitectónicos para la construcción de…»: sin
  // ejecutar la obra, es el diseño.
  if (esConcursoArquitectonico(texto)) return DISENA_Y_EJECUTA.test(s) ? 'obras' : 'consultoria_obra';
  // «Supervisión de la ejecución de la obra» salía como obra.
  // «Una retroexcavadora para la oficina de supervisión de obras» es una compra.
  if (/^(?:la )?(?:adquisicion|compra)\b/.test(s)) return 'bienes';
  if (esObraConOperacion(texto)) return 'obras';
  // Antes que la consultoría: «diseño de la gestión de instalaciones» no es el de una obra.
  if (esGestionDeInstalaciones(texto) && !COMPRA.test(s) && !INVERSION.test(s)) return 'servicios';
  if (EXPERTO_O_GERENTE.test(s)) return 'servicios';
  if (/supervis|elaboracion|formulacion|estudio definitivo/.test(s) && detectarEncargo(texto)) return 'consultoria_obra';
  if (SUPERVISA_INVERSION.test(s)) return 'consultoria_obra';
  // Elaborar el plan de gestión vial va en las bases de mantenimiento vial, no
  // en las de consultoría (literal d del artículo 129 del Reglamento).
  if (esMantenimientoVial(texto) && !/expediente tecnico/.test(s) && !COMPRA.test(s) && !BIENES_DE_SERVICIO.test(s) && !INVERSION.test(s)) return 'servicios';
  if (!/supervis/.test(s) && DISENA_Y_EJECUTA.test(s)) return 'obras';
  if (INVERSION.test(s) && clasificarObra(texto).length > 0) return 'obras';
  if (CONSULTORIA.test(s)) return DE_OBRA.test(s) || detectarEncargo(texto) ? 'consultoria_obra' : 'consultoria';
  if (COMPRA.test(s) || BIENES_DE_SERVICIO.test(s)) return 'bienes';
  if (OBRA.test(s) && !/^servicio de mantenimiento/.test(s)) return 'obras';
  if (SERVICIO.test(s) || UNA_PERSONA.test(s)) return 'servicios';
  if (BIEN.test(s)) return 'bienes';
  return null;
}

/** El tipo, solo cuando el texto lo dice; si hay duda lo elige la persona. */
export function tipoDe(texto: string, via: Via | null, objeto: Objeto | null): string | null {
  const opciones = tiposDe(via, objeto);
  if (opciones.length === 0) return null;
  if (opciones.length === 1) return opciones[0].id;
  const s = sinTildes(texto);
  const hay = (id: string) => (opciones.some((o) => o.id === id) ? id : null);
  if (/vaso de leche/.test(s)) return hay('P03');
  if (esConcursoArquitectonico(texto) && (hay('P13') || hay('P14'))) return hay('P13') ?? hay('P14');
  // Como contrato menor no hay formato vial: va el de servicios.
  if (objeto === 'servicios' && esMantenimientoVial(texto)) return hay('P07') ?? hay('M02');
  if (objeto === 'servicios' && esGestionDeInstalaciones(texto)) return hay('P16') ?? hay('M02');
  if (EXPERTO_O_GERENTE.test(s)) return hay('P08');
  // El procedimiento, solo si la persona lo nombra (R26 de César: del nombre del bien no se deduce).
  if (/comparacion de precios/.test(s)) return hay('P04') ?? hay('P06');
  if (/subasta inversa/.test(s) && hay('P02')) return 'P02';
  if (objeto === 'consultoria_obra') return hay('P10');
  if (/locador|persona natural|por honorarios/.test(s)) return hay('M03');
  if (objeto === 'obras') {
    if (esObraConOperacion(texto)) return hay('P15');
    if (DISENA_Y_EJECUTA.test(s)) return hay('P12');
    if (/expediente (?:tecnico )?aprobado/.test(s)) return hay('P11');
    return null;
  }
  if (objeto === 'consultoria') return hay('P09');
  // Como contrato menor, un especialista puede ser una persona natural o una empresa: se pregunta.
  if (UNA_PERSONA.test(s) && hay('M03')) return null;
  if (objeto === 'servicios') return hay('P05') ?? hay('M02');
  // En bienes, el general: si hay ficha técnica o catálogo, lo dirá la
  // verificación del paso 3, no el nombre del bien (R26 de César).
  return hay('P01');
}

export function clasificar(texto: string, dado: { via?: Via | null; monto?: number | null; anio?: number } = {}): Clasificacion {
  const razones: string[] = [];
  let via = dado.via ?? null;
  const tope = topeDeContratoMenor(dado.anio);
  if (!via && dado.monto && dado.monto > 0 && tope) {
    via = dado.monto <= tope ? 'menor' : 'seleccion';
    const cifra = tope.toLocaleString('es-PE').replace(/\s/g, ' ');
    razones.push(
      via === 'menor'
        ? `El monto no pasa de 8 UIT (S/ ${cifra}): cabe como contrato menor.`
        : `El monto pasa de 8 UIT (S/ ${cifra}): corresponde un procedimiento de selección.`,
    );
  }
  let objeto = objetoDe(texto);
  if (via === 'catalogo' && (objeto === 'obras' || objeto === 'consultoria' || objeto === 'consultoria_obra')) {
    razones.push('Las obras y consultorías no se compran por catálogo: elige otra vía.');
    via = null;
  }
  if (objeto) {
    razones.push(
      {
        bienes: 'Se recibe un bien: es una adquisición.',
        servicios: 'Alguien realiza una actividad para la Entidad: es un servicio.',
        consultoria: 'El resultado es un producto intelectual: es consultoría.',
        consultoria_obra: 'Se diseña o se supervisa una obra: es consultoría de obra.',
        obras: 'Se construye o rehabilita infraestructura: es una obra.',
      }[objeto],
    );
  }
  const cambio = avisoDeObjetoEnVia(objeto, via);
  if (cambio) razones.push(cambio);
  objeto = objetoEnVia(objeto, via);
  return { via, objeto, ...proponerTipo(texto, via, objeto), razones };
}

/** El tipo y la prestación que se proponen. Sin nada escrito no se adivina, salvo que haya una sola. */
export function proponerTipo(texto: string, via: Via | null, objeto: Objeto | null): Pick<Clasificacion, 'tipo' | 'prestacion'> {
  if (!texto.trim()) {
    const [unica, ...mas] = prestacionesDe(via, objeto);
    return unica && mas.length === 0 ? { tipo: unica.tipo, prestacion: unica.id } : { tipo: null, prestacion: null };
  }
  const tipo = tipoDe(texto, via, objeto);
  return { tipo, prestacion: prestacionDe(texto, tipo) };
}

/**
 * La pregunta de seguimiento de la necesidad, con sus respuestas rápidas
 * (prototipo de César). Siempre se puede contestar con otras palabras.
 */
export function preguntaDeSeguimiento(texto: string, objeto: Objeto | null): { pregunta: string; opciones: string[] } | null {
  if (!objeto) return null;
  const s = sinTildes(texto);
  if (objeto === 'bienes')
    return {
      pregunta: '¿Cómo se entregarán los bienes?',
      opciones: ['En una sola entrega', 'En entregas periódicas', 'Con instalación y pruebas', 'Aún no lo sé'],
    };
  if (objeto === 'obras')
    return {
      pregunta: '¿Qué documentación técnica está disponible?',
      opciones: ['Expediente aprobado', 'Estudios preliminares', 'Ninguna todavía', 'Aún no lo sé'],
    };
  if (objeto === 'consultoria' || objeto === 'consultoria_obra')
    return {
      pregunta: '¿Qué producto se requiere?',
      opciones: ['Estudio o diagnóstico', 'Expediente técnico o diseño', 'Supervisión', 'Aún no lo sé'],
    };
  if (/limpieza|aseo|fumigacion|desinfeccion/.test(s))
    return {
      pregunta: '¿Quién pone los materiales y equipos?',
      opciones: ['El contratista', 'La Entidad', 'Ambos, según distribución', 'Aún no lo sé'],
    };
  return {
    pregunta: '¿Cómo se prestará el servicio?',
    opciones: ['Por única vez', 'De forma continua', 'Por entregables', 'Según demanda', 'Aún no lo sé'],
  };
}
