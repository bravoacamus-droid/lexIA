/**
 * Plantillas: REQUERIMIENTO PARA CATÁLOGO ELECTRÓNICO DE ACUERDO MARCO
 * (bienes y servicios).
 *
 * POR QUÉ (César, 14/12/2026, respuesta 1)
 *
 * No hay formato oficial. César pidió «la misma estructura de bienes y
 * servicios generales con los ajustes necesarios» para un acuerdo marco:
 *   · la garantía de cada producto es la que regula su ficha-producto;
 *   · el plazo se computa desde la aceptación de la orden, como dicen las
 *     reglas del acuerdo marco;
 *   · no se ponen condiciones: solo lo que dice la ficha-producto («a un
 *     aire acondicionado no se le puede pedir instalación, solo sería la
 *     compra del bien»);
 *   · ni experiencia del postor ni requisitos de calificación.
 *
 * Leído en la biblioteca (Directiva N° 005-2025-PERÚ COMPRAS): la entidad
 * contrata sin procedimiento de selección, elige entre las fichas-producto
 * que cumplen su requerimiento y paga según el artículo 67 de la Ley; y el
 * vínculo se formaliza con la aceptación de la orden en la plataforma
 * (Reglas Estándar, 7.7.2, citadas en la Resolución N° 9454-2026-TCP-S6).
 *
 * Por eso se derivan de las de bienes y servicios en general, en vez de
 * copiarlas: lo que César corrija en esas llega también aquí. Lo que no
 * aplica se quita entero; lo que manda la ficha o el acuerdo marco se
 * reemplaza por un texto fijo que remite a ellos.
 */
import type { Bloque, PlantillaRequerimiento, Seccion } from '../plantilla-tipos';
import { PLANTILLA_BIENES_GENERAL } from './bienes-general';
import { PLANTILLA_SERVICIOS_GENERAL } from './servicios-general';

const PLATAFORMA = 'la Plataforma de los Catálogos Electrónicos de Acuerdos Marco';

/** Lo que en un acuerdo marco no se pide: condiciones fuera de la ficha, calificación, experiencia. */
const SE_QUITA = new Set([
  // Condiciones y prestaciones que la ficha-producto no prevé.
  'documentacion_eett', 'verificacion_calidad', 'compatibilizacion', 'condiciones_operacion', 'prestaciones_accesorias',
  'envase_embalaje', 'transporte', 'seguros', 'disponibilidad', 'visitas_muestras', 'visita', 'anexos_tecnicos',
  'actividades', 'documentacion_perfeccionamiento', 'plan_trabajo',
  // Lo que regula el acuerdo marco, no la entidad.
  'modalidad_pago', 'sistema_entrega', 'reajuste', 'entregables', 'adelanto_directo', 'subcontratacion', 'confidencialidad',
  'plazo_entrega_accesoria', 'plazo_accesorias', 'lugar_entrega_accesoria', 'lugar_accesorias', 'forma_pago_accesoria', 'pago_accesorias',
  'recursos_entidad', 'verificaciones',
  // El proveedor y su calificación ya los vio Perú Compras.
  'requisitos_contratista', 'requisitos_calificacion',
]);

const CONDICIONES_QUE_NO_APLICAN = new Set(['tiene_prestaciones_accesorias', 'permite_pago_anticipado']);

const fijo = (texto: string, fundamento?: string): Bloque => ({ clase: 'fijo', texto, ...(fundamento ? { fundamento } : {}) });

const SOLO_LA_FICHA =
  'No se incluyen condiciones adicionales a las previstas en la Ficha-producto: en un acuerdo marco solo se contrata lo que la ficha describe. Por ejemplo, en la compra de un aire acondicionado no se puede pedir la instalación.';

function reemplazos(objeto: 'bienes' | 'servicios'): Record<string, Partial<Seccion>> {
  const que = objeto === 'bienes' ? 'Los bienes' : 'El servicio';
  const orden = objeto === 'bienes' ? 'orden de compra' : 'orden de servicio';
  return {
    descripcion_general: {
      bloques: [
        {
          clase: 'tabla',
          id: 'items',
          etiqueta: objeto === 'bienes' ? 'Bienes requeridos' : 'Servicios requeridos',
          instruccion: `Identificar cada ${objeto === 'bienes' ? 'bien' : 'servicio'} con la Ficha-producto del Catálogo Electrónico de Acuerdo Marco que lo comprende, la cantidad y la unidad de medida`,
          columnas: ['N.°', 'Ficha-producto (código y denominación)', 'Cantidad', 'Unidad de medida'],
          minimo: 1,
        },
        fijo(`La denominación de cada ${objeto === 'bienes' ? 'bien' : 'servicio'} es la de su Ficha-producto en ${PLATAFORMA}.`),
      ],
    },
    caracteristicas_tecnicas: {
      bloques: [
        fijo(`${que} ${objeto === 'bienes' ? 'deben' : 'debe'} cumplir las características técnicas de la Ficha-producto que corresponda, publicada en ${PLATAFORMA}.`, 'Directiva N° 005-2025-PERÚ COMPRAS'),
        { clase: 'nota', texto: SOLO_LA_FICHA },
      ],
    },
    garantia_comercial: {
      condicion: undefined,
      bloques: [fijo('La garantía comercial de cada bien es la regulada en su Ficha-producto.')],
      subsecciones: [],
    },
    garantia_prestacion: {
      condicion: undefined,
      bloques: [fijo('La garantía de la prestación es la regulada en la Ficha-producto del servicio.')],
      subsecciones: [],
    },
    plazo_entrega_principal: {
      bloques: [
        {
          clase: 'parrafo',
          texto: `Los bienes se entregan en el plazo de {{plazo_entrega}} días calendario, computados desde el día siguiente de la aceptación de la ${orden} en ${PLATAFORMA}, conforme a las reglas del acuerdo marco.`,
          campos: [{ clase: 'campo', id: 'plazo_entrega', etiqueta: 'Plazo de entrega', ayuda: 'Consignar los días calendario, dentro de lo que permite el acuerdo marco', tipo: 'dias', obligatorio: true }],
        },
      ],
    },
    plazo_principal: {
      bloques: [
        {
          clase: 'parrafo',
          texto: `El servicio se presta en el plazo de {{plazo_servicio}} días calendario, computados desde el día siguiente de la aceptación de la ${orden} en ${PLATAFORMA}, conforme a las reglas del acuerdo marco.`,
          campos: [{ clase: 'campo', id: 'plazo_servicio', etiqueta: 'Plazo de ejecución', ayuda: 'Consignar los días calendario, dentro de lo que permite el acuerdo marco', tipo: 'dias', obligatorio: true }],
        },
      ],
    },
    penalidades: {
      bloques: [fijo('Se aplican las penalidades previstas en el Reglamento y en las reglas del acuerdo marco.')],
      subsecciones: [],
    },
    controversias: {
      bloques: [fijo('Las controversias se resuelven conforme a la Ley, el Reglamento y las reglas del acuerdo marco.')],
    },
  };
}

function adaptar(secciones: Seccion[], cambios: Record<string, Partial<Seccion>>): Seccion[] {
  return secciones
    .filter((s) => !SE_QUITA.has(s.id))
    .map((s) => {
      const c = cambios[s.id];
      const nueva: Seccion = { ...s, ...c };
      if (c && 'condicion' in c && c.condicion === undefined) delete nueva.condicion;
      // Sin las accesorias, nada depende ya de ellas; y el pago anticipado
      // no lo pacta la entidad, sino el acuerdo marco.
      nueva.bloques = nueva.bloques.filter((b) => !CONDICIONES_QUE_NO_APLICAN.has(b.visibleSi?.condicion ?? ''));
      if (nueva.subsecciones) nueva.subsecciones = adaptar(nueva.subsecciones, cambios);
      return nueva;
    })
    // Un apartado que se quedó sin nada no se imprime vacío.
    .filter((s) => s.bloques.length > 0 || (s.subsecciones?.length ?? 0) > 0);
}

/** Las validaciones de los campos que quedan. */
function soloLasQueQuedan(p: PlantillaRequerimiento, secciones: Seccion[]): PlantillaRequerimiento['validaciones'] {
  const usadas = new Set(JSON.stringify(secciones).match(/"validacion":"([^"]+)"/g)?.map((m) => m.slice(14, -1)));
  return p.validaciones.filter((v) => usadas.has(v.id));
}

function paraCatalogo(base: PlantillaRequerimiento, objeto: 'bienes' | 'servicios'): PlantillaRequerimiento {
  const secciones = adaptar(base.secciones, reemplazos(objeto));
  return {
    ...base,
    id: `cat-${objeto}`,
    subtitulo: `${objeto === 'bienes' ? 'BIENES' : 'SERVICIOS'} — CATÁLOGO ELECTRÓNICO DE ACUERDO MARCO`,
    origen: `${base.origen} (adaptado al catálogo según César, 14/12/2026)`,
    secciones,
    validaciones: soloLasQueQuedan(base, secciones),
  };
}

export const PLANTILLA_CATALOGO_BIENES = paraCatalogo(PLANTILLA_BIENES_GENERAL, 'bienes');
export const PLANTILLA_CATALOGO_SERVICIOS = paraCatalogo(PLANTILLA_SERVICIOS_GENERAL, 'servicios');
