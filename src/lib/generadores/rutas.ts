/**
 * Las vías, los objetos y los tipos con que se entra al generador.
 *
 * Prototipo y propuesta v4 de César, 14/12/2026: se elige primero la vía
 * (contrato menor, procedimiento de selección o catálogo electrónico),
 * después el objeto y después el tipo, en lenguaje de área usuaria. Debajo
 * siguen estando los mismos quince formatos: aquí solo se dice cuál le toca
 * a cada tipo, qué documento sale, qué se pregunta primero y qué hay que
 * vigilar. Los textos de `pregunta` y `control` son los de su catálogo.
 *
 * No depende de las plantillas (son miles de líneas): lo usa la pantalla.
 * Que cada `plantilla` exista lo comprueba `scripts/pruebas/generador-v4.ts`.
 */

export const VIAS = ['menor', 'seleccion', 'catalogo'] as const;
export type Via = (typeof VIAS)[number];

export const OBJETOS = ['bienes', 'servicios', 'consultoria', 'consultoria_obra', 'obras'] as const;
export type Objeto = (typeof OBJETOS)[number];

export const NOMBRE_DE_VIA: Record<Via, string> = {
  menor: 'Contrato menor',
  seleccion: 'Procedimiento de selección',
  catalogo: 'Catálogo electrónico',
};

export const DETALLE_DE_VIA: Record<Via, string> = {
  menor: 'Para contrataciones de hasta 8 UIT, inclusive.',
  seleccion: 'Para licitaciones, concursos públicos y otros procedimientos.',
  catalogo: 'Para compras mediante los Acuerdos Marco de Perú Compras.',
};

export const NOMBRE_DE_OBJETO: Record<Objeto, string> = {
  bienes: 'Bienes',
  servicios: 'Servicios',
  consultoria: 'Consultoría general',
  consultoria_obra: 'Consultoría de obra',
  obras: 'Ejecución de obras',
};

export interface TipoDeRequerimiento {
  id: string;
  via: Via;
  objeto: Objeto;
  nombre: string;
  /** Una línea para quien no conoce el nombre. */
  detalle: string;
  /** El formato oficial que se llena, o null si todavía no hay. */
  plantilla: string | null;
  documento: string;
  pregunta: string;
  control: string;
}

const t = (
  id: string,
  via: Via,
  objeto: Objeto,
  nombre: string,
  detalle: string,
  plantilla: string | null,
  documento: string,
  pregunta: string,
  control: string,
): TipoDeRequerimiento => ({ id, via, objeto, nombre, detalle, plantilla, documento, pregunta, control });

const EETT = 'Especificaciones técnicas';
const TDR = 'Términos de referencia';

export const TIPOS: TipoDeRequerimiento[] = [
  t('M01', 'menor', 'bienes', 'Adquisición o suministro', 'Compra de bienes en una o varias entregas.', 'uit-eett', EETT,
    '¿La cantidad ya descuenta las existencias utilizables?',
    'Demanda neta, unidad, entrega y recepción. El stock y el patrimonio los comprueba la DEC.'),
  t('M02', 'menor', 'servicios', 'Servicio en general', 'Una actividad o un resultado que presta un tercero.', 'uit-tdr', TDR,
    '¿Qué debe quedar hecho y cómo lo comprobarán?',
    'Precisar intervenciones, recursos de cada parte, acceso y conformidad.'),
  t('M03', 'menor', 'servicios', 'Servicio de persona natural', 'Locación de servicios por entregables.', 'uit-locadores', TDR,
    '¿Qué producto se entregará y qué autonomía tendrá la persona?',
    'Revisar producto y perfil. Cuidado con la subordinación y las restricciones sin sustento.'),
  // Los menores de consultoría se redactan con el ANEXO 2, que es el de
  // servicios: César no entregó un cuarto anexo.
  t('M04', 'menor', 'consultoria', 'Consultoría o estudio', 'Un producto intelectual: estudio, diagnóstico, diseño.', 'uit-consultoria', TDR,
    '¿Qué decisión permitirá tomar el estudio y con qué insumos se cuenta?',
    'Describir los datos de entrada, las revisiones y cómo se acepta el producto.'),

  t('P01', 'seleccion', 'bienes', 'Bienes en general', 'Equipos, mobiliario, materiales, uniformes…', 'ps-bienes-general', EETT,
    '¿Qué debe poder hacer el bien al recibirlo?',
    'Desempeño, entorno y tolerancias. Separar entrega, instalación, pruebas y posventa.'),
  t('P02', 'seleccion', 'bienes', 'Bien común con ficha técnica', 'Está en el listado de bienes comunes: subasta inversa electrónica.', 'ps-bienes-estandarizados', EETT,
    '¿Qué presentación y unidad requiere cada ítem?',
    'Confirmar código, versión, obligatoriedad y habilitación por ítem.'),
  t('P03', 'seleccion', 'bienes', 'Programa del Vaso de Leche', 'Suministro de insumos para las raciones del programa.', 'ps-vaso-de-leche', EETT,
    '¿Cuenta con el cuadro aprobado de beneficiarios y raciones por periodo?',
    'Conciliar raciones, días, conversión, presentación, inocuidad, vida útil y cronograma.'),
  t('P04', 'seleccion', 'bienes', 'Bien de oferta estándar', 'Se entrega tal como se vende: comparación de precios.', 'ps-bienes-comparacion-precios', EETT,
    '¿Se entrega tal como se comercializa o requiere adaptación?',
    'Revisar el supuesto que lo habilita, el plazo, la cuantía y el informe de la DEC.'),
  t('P05', 'seleccion', 'servicios', 'Servicio en general', 'Limpieza, vigilancia, internet, mantenimiento de equipos…', 'ps-servicios-general', TDR,
    '¿En qué sedes se presta y con qué frecuencia?',
    'Definir carga, turnos de cobertura, insumos, indicadores, contingencias y prueba de cumplimiento.'),
  t('P06', 'seleccion', 'servicios', 'Servicio de oferta estándar', 'Servicio habitual de mercado: comparación de precios.', 'ps-servicios-comparacion-precios', TDR,
    '¿Qué adaptaciones requiere respecto del servicio habitual?',
    'Revisar estandarización, plazo, supuesto aplicable, cuantía e informe de la DEC.'),
  t('P07', 'seleccion', 'servicios', 'Mantenimiento vial', 'Conservación de tramos de carreteras y caminos.', 'ps-mantenimiento-vial', TDR,
    '¿Tiene el inventario vial y diagnóstico de los tramos?',
    'Cruzar progresivas, longitudes, partidas y niveles de servicio. Descartar que corresponda obra.'),
  t('P08', 'seleccion', 'servicios', 'Expertos o gerentes de proyecto', 'Encargo especializado para evaluar o gestionar.', 'ps-expertos-gerentes', TDR,
    '¿Qué decisiones, productos e hitos corresponden al experto o gerente?',
    'Verificar el supuesto especial. No llevar factores de evaluación al perfil mínimo.'),
  t('P09', 'seleccion', 'consultoria', 'Consultoría en general', 'Estudios, diagnósticos y asesorías especializadas.', 'ps-servicios-consultoria', TDR,
    '¿Qué decisión permitirá tomar el estudio y con qué insumos se cuenta?',
    'Método cuando haga falta, datos de entrada, revisiones y aceptación del producto.'),
  t('P10', 'seleccion', 'consultoria_obra', 'Consultoría de obra', 'Expediente técnico, diseño o supervisión de una obra.', 'ps-consultoria-obras', TDR,
    '¿Qué se diseñará o supervisará y cuál es la inversión vinculada?',
    'Relacionar alcance, sistema, contrato principal, costos, entregables y responsabilidades.'),
  t('P11', 'seleccion', 'obras', 'Solo construcción', 'Ya existe un expediente técnico aprobado.', 'ps-obras-solo-construccion', 'Expediente técnico y condiciones',
    '¿Cuál es la última versión aprobada del expediente y qué acto la respalda?',
    'Cruzar planos, partidas, metrados, presupuesto, terreno y permisos.'),
  t('P12', 'seleccion', 'obras', 'Diseño y construcción', 'El contratista elabora el diseño y ejecuta la obra.', 'ps-obras-diseno-construccion', 'Objetivos funcionales y condiciones',
    '¿Qué rendimiento debe lograrse y qué estudios están disponibles?',
    'Separar diseño y ejecución. Precisar revisiones, hitos, terreno y riesgos.'),
  // El concurso del artículo 135, con las preguntas de la v5 de César
  // (15/12/2026). Se derivan de P10 y P12: `plantillas/concurso-arquitectonico.ts`.
  t('P13', 'seleccion', 'consultoria_obra', 'Concurso arquitectónico', 'El diseño se elige por su propuesta arquitectónica, que califica un jurado.', 'ps-concurso-arquitectonico', TDR,
    '¿Qué restricciones son obligatorias y qué decisiones quedan abiertas al proyectista?',
    'El área usuaria sustenta por qué va a concurso. Precisar programa de necesidades, predio y lineamientos de diseño.'),
  t('P14', 'seleccion', 'obras', 'Concurso arquitectónico con construcción', 'Quien gana con su propuesta arquitectónica diseña y ejecuta la obra.', 'ps-concurso-arquitectonico-obra', 'Objetivos funcionales y condiciones',
    '¿Qué resultados medibles debe conseguir el proyecto y cómo se verifican en obra?',
    'Solo para obras urbanas, edificaciones y afines. Separar los hitos del diseño y los de la obra.'),
  // Los dos con operación y mantenimiento (v5 de César): `operacion-y-mantenimiento.ts`.
  t('P15', 'seleccion', 'obras', 'Diseño, construcción, operación y mantenimiento', 'Quien diseña y construye también opera y mantiene la obra.', 'ps-obras-con-operacion', 'Objetivos funcionales y condiciones',
    '¿Durante qué período debe operar el activo y en qué estado se devolverá?',
    'Precisar niveles de servicio, medición y entrega final. Verificar cuantía y contrato estandarizado.'),
  t('P16', 'seleccion', 'servicios', 'Gestión de instalaciones', 'Operar o mantener una edificación o infraestructura, o diseñar cómo hacerlo.', 'ps-gestion-instalaciones', TDR,
    '¿Se encarga operación, mantenimiento o ambos, y qué diseño rige?',
    'Partir del estado actual y del inventario. Cada indicador lleva unidad, medición y periodicidad.'),

  // Para el catálogo no hay formato oficial: César pidió el de bienes y
  // servicios en general, ajustado al acuerdo marco (14/12/2026,
  // `plantillas/catalogo.ts`).
  t('C01', 'catalogo', 'bienes', 'Bien con ficha-producto', 'Está ofertado en un acuerdo marco vigente.', 'cat-bienes', 'Requerimiento para catálogo',
    '¿Qué presentación, cantidad y lugar de entrega necesita?',
    'La DEC coteja la ficha-producto, el monto mínimo de contratación y las condiciones del acuerdo.'),
  t('C02', 'catalogo', 'servicios', 'Servicio con ficha-producto', 'Está ofertado en un acuerdo marco vigente.', 'cat-servicios', 'Requerimiento para catálogo',
    '¿Qué alcance, cantidad y lugar de prestación necesita?',
    'La DEC coteja la ficha-producto, el monto mínimo de contratación y las condiciones del acuerdo.'),
];

export const tipoPorId = (id: string | null | undefined) => TIPOS.find((x) => x.id === id) ?? null;

export function tiposDe(via: Via | null, objeto: Objeto | null): TipoDeRequerimiento[] {
  if (!via || !objeto) return [];
  return TIPOS.filter((x) => x.via === via && x.objeto === objeto);
}

/** Los objetos que tienen formato en cada vía. */
export function objetosDe(via: Via | null): Objeto[] {
  if (!via) return [...OBJETOS];
  return OBJETOS.filter((o) => TIPOS.some((x) => x.via === via && x.objeto === o));
}

/**
 * El tipo que corresponde a un formato ya elegido: para los requerimientos
 * que se crearon antes de que existiera esta entrada.
 */
export const tipoDePlantilla = (plantilla: string) => TIPOS.find((x) => x.plantilla === plantilla) ?? null;

/**
 * La UIT de cada año. **Agrega aquí la de cada ejercicio** en cuanto salga
 * el decreto supremo: 2025, D.S. 260-2024-EF; 2026, D.S. 301-2025-EF.
 */
const UIT: Record<number, number> = { 2025: 5350, 2026: 5500 };

export const anioEnLima = (ahora = new Date()) =>
  Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric' }).format(ahora));

/** La UIT de un año en soles, o null si todavía no está cargada. */
export const uitDelAnio = (anio = anioEnLima()): number | null => UIT[anio] ?? null;

/** 8 UIT en soles, o null si la UIT del año todavía no está cargada. */
export function topeDeContratoMenor(anio = anioEnLima()): number | null {
  return UIT[anio] ? UIT[anio] * 8 : null;
}
