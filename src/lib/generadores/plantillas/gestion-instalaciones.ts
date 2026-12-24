/**
 * Plantilla: SERVICIO ESPECIALIZADO DE GESTIÓN DE INSTALACIONES.
 *
 * César, v5 (15/12/2026): «crear un formato específico. La unidad de análisis
 * es el activo o sistema de la instalación. Recuperar el estado actual de la
 * edificación, inventario, planos disponibles, horarios, fallas y criticidad.
 * Precisar niveles de servicio, indicadores, acceso, seguridad física,
 * ciberseguridad y custodia».
 *
 * Se deriva del mantenimiento vial porque sus bases estándar son gemelas: los
 * mismos tres casos (solo el diseño, solo la prestación, los dos), con las
 * mismas reglas de plazo, valorización y pago. Lo propio —situación actual,
 * inventario, niveles, accesos, quince años de experiencia y capacidad
 * económica— sale del Capítulo III de las bases de gestión de instalaciones.
 */
import type { PlantillaRequerimiento, Seccion } from '../plantilla-tipos';
import { ID_INSTALACIONES } from '../operacion-y-mantenimiento';
import { seccionAntecedentes, seccionFinalidadPublica } from './comunes';
import { bloque, copia, ponerDespues, quitar, seccion } from './derivar';
import { PLANTILLA_MANTENIMIENTO_VIAL } from './mantenimiento-vial';
import { contratoEstandarizado, cuadroDeNiveles, ratioDeLiquidez, volumenDeVentas } from './operacion-comunes';

const SI_SE_PRESTA = { opcion: 'encargo_instalaciones', salvo: 'diseno_gestion' } as const;

const DEL_ACTIVO: Seccion[] = [
  {
    id: 'situacion_actual',
    titulo: 'Situación actual de la edificación o infraestructura',
    bloques: [
      {
        clase: 'redactado',
        id: 'situacion_actual',
        etiqueta: 'Situación actual',
        instruccion:
          'Describir el estado actual de la edificación o infraestructura: antigüedad, uso y horarios, fallas recurrentes, mantenimientos realizados, planos y documentación disponibles, con la fecha y la fuente del diagnóstico',
        metodo: ' Es lo mínimo que piden las bases. Usa solo lo que se te ha dado; lo que falte va como [Pendiente: …]. Distingue la información que entrega la Entidad de la que levantará el contratista.',
        extension: 'varios_parrafos',
      },
      {
        clase: 'tabla',
        id: 'inventario_activos',
        etiqueta: 'Inventario de activos y sistemas',
        instruccion: 'Listar los activos o sistemas comprendidos en el servicio, su ubicación, cantidad, estado y criticidad',
        metodo: ' No inventes activos, cantidades ni estados: lo que no conste va como [Pendiente: …].',
        columnas: ['Activo o sistema', 'Ubicación', 'Cant.', 'Estado actual', 'Criticidad'],
        minimo: 1,
      },
    ],
  },
  { id: 'niveles_servicio', titulo: 'Niveles de servicio e indicadores de desempeño', bloques: cuadroDeNiveles() },
  {
    id: 'transicion',
    titulo: 'Transición del diseño a la prestación',
    visibleSi: { opcion: 'encargo_instalaciones', valor: 'diseno_y_gestion' },
    bloques: [
      {
        clase: 'redactado',
        id: 'transicion',
        etiqueta: 'Transición del diseño a la prestación',
        instruccion:
          'Precisar qué hito habilita el inicio de la prestación, qué servicios deben continuar mientras se elabora el diseño y quién los presta, y desde cuándo se exige cada indicador',
        extension: 'varios_parrafos',
      },
    ],
  },
  {
    id: 'acceso_seguridad',
    titulo: 'Acceso, seguridad y custodia',
    bloques: [
      {
        clase: 'redactado',
        id: 'acceso_seguridad',
        etiqueta: 'Acceso, seguridad física, ciberseguridad y custodia de bienes',
        instruccion:
          'Establecer las reglas de acceso a las instalaciones, los protocolos de seguridad física y ciberseguridad, y las responsabilidades sobre la custodia de los bienes de la Entidad que utilizará el contratista',
        extension: 'lista',
      },
    ],
  },
];

function secciones(): Seccion[] {
  // La opción del vial cambia de nombre y de valores: que ninguna condición quede apuntando a la suya.
  const ss: Seccion[] = JSON.parse(JSON.stringify(PLANTILLA_MANTENIMIENTO_VIAL.secciones).replaceAll('"opcion":"encargo_vial","salvo":"plan"', '"opcion":"encargo_instalaciones","salvo":"diseno_gestion"'));
  ss[ss.findIndex((s) => s.id === 'finalidad_publica')] = seccionFinalidadPublica();
  ss[ss.findIndex((s) => s.id === 'antecedentes')] = seccionAntecedentes(
    'Describir las razones que sustentan la contratación y, de corresponder, los documentos que las sustentan: diagnóstico de la edificación o infraestructura, inventario, historial de fallas, plan de mantenimiento y normativa técnica aplicable',
  );

  const general = seccion(ss, 'descripcion_general');
  const iVial = general.bloques.findIndex((b) => 'id' in b && b.id === 'encargo_vial');
  general.bloques.splice(
    iVial,
    1,
    {
      clase: 'opcion',
      id: 'encargo_instalaciones',
      etiqueta: 'Qué comprende el servicio',
      instruccion: 'Precisar si se contrata solo el diseño de la gestión de instalaciones, solo su prestación, o ambos',
      opciones: [
        { valor: 'diseno_gestion', texto: 'La contratación comprende únicamente el diseño del servicio especializado de gestión de instalaciones.' },
        { valor: 'gestion', texto: 'La contratación comprende únicamente la prestación del servicio especializado de gestión de instalaciones.' },
        { valor: 'diseno_y_gestion', texto: 'La contratación comprende el diseño y la prestación del servicio especializado de gestión de instalaciones.' },
      ],
    },
    {
      clase: 'opcion',
      id: 'alcance_gestion',
      etiqueta: 'Operación, mantenimiento o ambos',
      instruccion: 'Precisar de qué se encarga el contratista en la edificación o infraestructura',
      visibleSi: SI_SE_PRESTA,
      opciones: [
        { valor: 'operacion', texto: 'El contratista se encarga de la operación de la edificación o infraestructura.' },
        { valor: 'mantenimiento', texto: 'El contratista se encarga del mantenimiento de la edificación o infraestructura.' },
        { valor: 'operacion_y_mantenimiento', texto: 'El contratista se encarga de la operación y el mantenimiento de la edificación o infraestructura.' },
      ],
    },
  );
  const items = bloque(general, 'tabla', 'items');
  items.etiqueta = 'Servicios requeridos';
  items.instruccion = 'Indicar los servicios o ítems requeridos. Si la prestación principal conlleva prestaciones accesorias, consignarlas';
  const iDatos = general.bloques.findIndex((b) => 'id' in b && b.id === 'datos_tramo');
  general.bloques[iDatos] = {
    clase: 'tabla',
    id: 'datos_instalacion',
    etiqueta: 'Datos de la instalación',
    instruccion: 'Precisar la edificación o infraestructura, su ubicación, su uso y sus horarios',
    columnas: ['Aspecto', 'Descripción'],
    filasIniciales: [
      ['Edificación o infraestructura', ''],
      ['Ubicación', ''],
      ['Uso y horario de funcionamiento', ''],
    ],
    minimo: 1,
  };

  const tecnicas = seccion(ss, 'caracteristicas_tecnicas');
  const ct = bloque(tecnicas, 'redactado', 'caracteristicas_tecnicas');
  ct.instruccion =
    'Describir qué comprende el servicio en base a su desempeño y funcionalidad, cómo debe ejecutarse por cada activo o sistema, qué resultados se esperan, y qué estándares de gestión de información y herramientas tecnológicas son necesarios';
  delete ct.ejemplo;
  const nota = tecnicas.bloques.find((b) => b.clase === 'nota');
  if (nota?.clase !== 'nota') throw new Error('gestion-instalaciones: falta la nota de las características');
  nota.texto =
    'Deben incluirse las exigencias previstas en leyes, reglamentos y normas técnicas obligatorias vinculadas al objeto. El personal no clave y el equipamiento no estratégico pueden describirse, sin pedir que se acrediten en la oferta. Un mantenimiento aislado de equipos no configura por sí solo una gestión de instalaciones.';
  quitar(ss, 'partidas');
  ponerDespues(ss, 'caracteristicas_tecnicas', ...copia(DEL_ACTIVO));

  const plan = bloque(seccion(ss, 'plan_trabajo'), 'redactado', 'plan_trabajo');
  plan.ejemplo = plan.ejemplo?.replace('mantenimiento vial', 'gestión de instalaciones').replace('metodología de ejecución de las partidas previstas', 'metodología de ejecución por activo o sistema');
  bloque(seccion(ss, 'gestion_calidad'), 'redactado', 'gestion_calidad').instruccion =
    'Establecer los criterios de calidad aplicables al servicio: el cumplimiento de las normas técnicas, el aseguramiento de los niveles de servicio y el control del desempeño mediante los indicadores';
  bloque(seccion(ss, 'anexos_tecnicos'), 'redactado', 'anexos_tecnicos').instruccion =
    'Indicar los anexos que se adjuntan: el diseño de la gestión de instalaciones, de corresponder; inventario de activos con sus especificaciones; diagnóstico; planos post construcción (as-built) y documentación técnica; cuadros de niveles de servicio y de indicadores; protocolos de gestión de información; estudios de seguridad y accesibilidad, entre otros';

  const sistema = bloque(seccion(ss, 'sistema_entrega'), 'opcion', 'sistema_entrega');
  sistema.opciones = [
    { valor: 'diseno_operacion', texto: 'El contrato se rige por el sistema de entrega de Diseño de la operación y mantenimiento, de conformidad con el artículo 129 del Reglamento. Comprende la elaboración del diseño de la gestión de instalaciones.' },
    { valor: 'gestion_instalaciones', texto: 'El contrato se rige por el sistema de entrega de Gestión de instalaciones, de conformidad con el artículo 129 del Reglamento. El contratista se encarga de la operación y/o el mantenimiento de la edificación o infraestructura.' },
    { valor: 'gestion_con_diseno', texto: 'El contrato se rige por el sistema de entrega de Gestión de instalaciones, de conformidad con el artículo 129 del Reglamento. El contratista se encarga de la operación y/o el mantenimiento de la edificación o infraestructura, e incluye la elaboración del diseño de la gestión de instalaciones.' },
  ];
  ponerDespues(
    ss,
    'sistema_entrega',
    contratoEstandarizado([
      {
        clase: 'fijo',
        texto: 'Se utiliza el contrato estandarizado NEC4 Facilities Management Contract (FMC), reconocido por la Resolución Directoral N° 0011-2025-EF/54.01 para la gestión de instalaciones.',
        fundamento: 'Resolución Directoral N° 0011-2025-EF/54.01',
      },
    ]),
  );

  for (const b of seccion(ss, 'lugar_prestacion').bloques) if (b.clase === 'parrafo') b.campos[0].etiqueta = 'Lugar de prestación del servicio';
  seccion(ss, 'adelanto_directo').bloques.unshift({
    clase: 'nota',
    texto: 'Si el servicio incluye el diseño, el porcentaje del adelanto se fija por separado: uno respecto del monto del diseño y otro respecto del monto de la gestión de instalaciones. En conjunto no pueden exceder el 30% del monto del contrato original.',
  });
  bloque(seccion(ss, 'reajuste'), 'redactado', 'reajuste').instruccion =
    'Consignar las fórmulas monómicas o polinómicas de reajuste, conforme al numeral 149.4 del artículo 149 del Reglamento. Si no corresponde, consignar "NO APLICA"';

  // Quince años en este servicio: los veinticinco son del vial. Las bases los
  // repiten por arrastre en los servicios continuados; el formato de servicios
  // en general usa quince en los dos.
  const exp = seccion(ss, 'experiencia_postor');
  exp.bloques = JSON.parse(JSON.stringify(exp.bloques).replaceAll('veinticinco (25) años', 'quince (15) años').replaceAll('veinticinco años', 'quince años'));
  for (const b of exp.bloques) {
    if (b.clase !== 'parrafo') continue;
    for (const c of b.campos) {
      if (c.id === 'servicios_similares') c.ayuda = 'Consignar los servicios similares, por ejemplo: gestión integral de activos, mantenimiento integral de sistemas críticos (climatización, eléctricos, contra incendios) u operación técnica de edificaciones complejas';
    }
  }
  const tecnica = seccion(ss, 'capacidad_tecnica');
  const notaPersonal = tecnica.bloques.find((b) => b.clase === 'nota');
  if (notaPersonal?.clase !== 'nota') throw new Error('gestion-instalaciones: falta la nota del personal');
  notaPersonal.texto = notaPersonal.texto.replace(
    'considerando el de cada prestación (diseño y/o mantenimiento).',
    'considerando el de cada prestación. Para el diseño, la experiencia se enfoca en planificación y asesoramiento; para la gestión, en operatividad, gestión de servicios y cumplimiento de niveles de servicio.',
  );
  ponerDespues(ss, 'capacidad_tecnica', volumenDeVentas('19'));
  // Con la capacidad económica, el consorcio pasa a la letra D.
  const consorcio = seccion(ss, 'participacion_consorcio');
  consorcio.bloques = JSON.parse(JSON.stringify(consorcio.bloques).replace(/"C\.([123]) /g, '"D.$1 '));
  ponerDespues(ss, 'participacion_consorcio', ratioDeLiquidez('20'));
  return ss;
}

export const PLANTILLA_GESTION_INSTALACIONES: PlantillaRequerimiento = {
  ...PLANTILLA_MANTENIMIENTO_VIAL,
  id: ID_INSTALACIONES,
  subtitulo: 'SERVICIO ESPECIALIZADO DE GESTIÓN DE INSTALACIONES',
  origen: `${PLANTILLA_MANTENIMIENTO_VIAL.origen} (adaptado a la gestión de instalaciones según César, 15/12/2026)`,
  secciones: secciones(),
};
