/**
 * Las formas de lo que se guarda en el expediente: la ficha maestra, la
 * lectura de cada documento, el análisis de cada actuación, el borrador
 * y su auditoría.
 */
import { FINALIDADES } from './catalogo';
import type { Actuacion, ClaseDocumental, EstadoDocumento, Perfil, TipoContratacion, Finalidad } from './catalogo';

// ── La ficha maestra del contrato (fase 2, «Reconstrucción») ─────────

export type CampoFicha =
  | 'entidad'
  | 'contratista'
  | 'ruc_contratista'
  | 'numero_contrato'
  | 'objeto'
  | 'tipo_contratacion'
  | 'procedimiento'
  | 'fecha_convocatoria'
  | 'fecha_suscripcion'
  | 'fecha_inicio'
  | 'plazo_dias'
  | 'fecha_fin'
  | 'monto_original'
  | 'monto_vigente'
  | 'sistema_entrega'
  | 'modalidad_pago'
  | 'supervision';

export const CAMPOS_FICHA: Record<CampoFicha, { nombre: string; formato?: 'fecha' | 'monto' | 'numero' }> = {
  entidad: { nombre: 'Entidad' },
  contratista: { nombre: 'Contratista' },
  ruc_contratista: { nombre: 'RUC del contratista' },
  numero_contrato: { nombre: 'Contrato' },
  objeto: { nombre: 'Objeto' },
  tipo_contratacion: { nombre: 'Tipo de contratación' },
  procedimiento: { nombre: 'Procedimiento de selección' },
  fecha_convocatoria: { nombre: 'Fecha de convocatoria', formato: 'fecha' },
  fecha_suscripcion: { nombre: 'Fecha de suscripción', formato: 'fecha' },
  fecha_inicio: { nombre: 'Inicio del plazo', formato: 'fecha' },
  plazo_dias: { nombre: 'Plazo de ejecución (días)', formato: 'numero' },
  fecha_fin: { nombre: 'Fin del plazo vigente', formato: 'fecha' },
  monto_original: { nombre: 'Monto del contrato original', formato: 'monto' },
  monto_vigente: { nombre: 'Monto vigente', formato: 'monto' },
  sistema_entrega: { nombre: 'Sistema de entrega' },
  modalidad_pago: { nombre: 'Modalidad de pago' },
  supervision: { nombre: 'Supervisión' },
};

export const LISTA_CAMPOS = Object.keys(CAMPOS_FICHA) as CampoFicha[];

export interface DatoDeFicha {
  valor: string;
  /** De qué documento salió, con la frase que lo dice. */
  documentoId?: string;
  documento?: string;
  cita?: string;
  /** Lo escribió o lo corrigió el usuario: es una declaración. */
  delUsuario?: boolean;
}

export type Ficha = Partial<Record<CampoFicha, DatoDeFicha>>;

/** Dos documentos que dicen cosas distintas del mismo dato. */
export interface Contradiccion {
  descripcion: string;
  campo?: CampoFicha;
  valores?: Array<{ valor: string; documento: string; cita?: string }>;
}

// ── La lectura de un documento ───────────────────────────────────────

export interface LecturaDeDocumento {
  clase: ClaseDocumental;
  titulo: string;
  numero?: string | null;
  /** AAAA-MM-DD */
  fecha?: string | null;
  emisor?: string | null;
  resumen: string;
  ficha: Array<{ campo: CampoFicha; valor: string; cita: string }>;
  hechos: Array<{ fecha?: string | null; hecho: string; cita: string }>;
  montos: Array<{ concepto: string; monto: number; cita: string }>;
  /** Otros documentos que vienen dentro: una resolución con su informe. */
  contiene: ClaseDocumental[];
  /** Citas que el modelo dio y no están en el documento: se descartan. */
  descartadas?: number;
}

export interface DocumentoDelExpediente {
  id: string;
  nombre: string;
  ruta: string | null;
  origen: 'cargado' | 'lexia';
  estado: EstadoDocumento;
  carpeta: number | null;
  clase: ClaseDocumental | null;
  lectura: 'pendiente' | 'leyendo' | 'leido' | 'error';
  error: string | null;
  texto: string | null;
  paginas: number | null;
  datos: Partial<LecturaDeDocumento>;
  generacion: DatosDeGeneracion | null;
  formalizacion: DatosDeFormalizacion | null;
  actuacion_id: string | null;
  version_de: string | null;
  created_at: string;
}

/** Sección 6: lo que lleva un documento creado por LexIA. */
export interface DatosDeGeneracion {
  fecha: string;
  usuario: string;
  perfil: Perfil;
  actuacion: Actuacion;
  fuentes: string[];
  version: number;
  nivel: NivelDeSalida;
  /**
   * Cuando se redacta otra versión, la anterior no se pisa: guarda aquí su
   * texto y queda como sustituida (César, doc 28 §6.2: «la propuesta
   * anterior permanece inmutable»). Así se puede volver a bajar.
   */
  borrador?: BorradorDeDocumento;
  sustituida?: boolean;
  /** La fila de la versión anterior, en la nueva. */
  anterior?: string | null;
  /** Para qué se generó: una simulación nunca es antecedente de otro documento. */
  finalidad?: Finalidad;
}

export interface DatosDeFormalizacion {
  numero?: string;
  fecha?: string;
  fechaPresentacion?: string;
  firmante?: string;
  expediente?: string;
  estadoTramite?: string;
}

// ── El análisis de una actuación ─────────────────────────────────────

export type Nivel = 1 | 2 | 3;

export type EstadoRequisito = 'acreditado' | 'declarado' | 'falta' | 'no_aplica';

export interface RequisitoEvaluado {
  id: string;
  texto: string;
  nivel: Nivel;
  estado: EstadoRequisito;
  porQue: string;
  base?: string;
  /** El documento que lo acredita. */
  documento?: string;
  /** Lo que respondió el usuario, si lo declaró. */
  declaracion?: string;
  /**
   * Lo cubre un borrador de A-LexIA de este mismo expediente: sirve para
   * seguir redactando, no para el documento concluido (César, doc 30,
   * respuesta 3, 22/12/2026).
   */
  borrador?: boolean;
}

export type EstadoCondicion = 'cumple' | 'no_cumple' | 'no_acreditado' | 'declarado' | 'no_aplica';

export interface CondicionEvaluada {
  id: string;
  texto: string;
  base: string;
  estado: EstadoCondicion;
  sustento: string;
  evidencia: Array<{ documento: string; cita: string }>;
  /** La calculó el sistema, no el modelo. */
  calculada?: boolean;
}

export interface HechoIdentificado {
  hecho: string;
  fecha?: string | null;
  estado: 'acreditado' | 'declarado' | 'no_acreditado';
  documento?: string;
  cita?: string;
}

export type SemaforoProcedencia = 'verde' | 'amarillo' | 'naranja' | 'rojo' | 'negro';
export type SemaforoInformacion = 'verde' | 'amarillo' | 'naranja' | 'rojo';

export type NivelDeSalida = 'diagnostico' | 'borrador_condicionado' | 'revision_final';

export interface PreguntaDecisiva {
  id: string;
  texto: string;
  porQue: string;
  /** Qué puede cambiar la respuesta: figura, procedencia, documento… */
  cambia: string[];
  opciones?: string[];
  /** Si la respuesta es «sí», qué documento pedir. */
  siEsSi?: string;
  /** Dato de la ficha que resuelve. */
  campo?: CampoFicha;
}

export interface Respuesta {
  preguntaId: string;
  pregunta: string;
  respuesta: string;
  fecha: string;
}

/**
 * Lo que el usuario escribe en «Datos del caso» del prototipo de César
 * (21/12/2026) viaja como respuestas suyas: llega al diagnóstico y a la
 * redacción como declaración, sin migración.
 */
export const RESPUESTA_PRECISIONES = 'precisiones';
export const RESPUESTA_DESTINATARIO = 'destinatario';
/** La «Finalidad de la generación» (César, doc 30, respuesta 18, 22/12/2026). */
export const RESPUESTA_FINALIDAD = 'finalidad';
export const PREGUNTA_DE_LA_RESPUESTA: Record<string, string> = {
  [RESPUESTA_PRECISIONES]: 'Precisiones técnicas de la actuación',
  [RESPUESTA_DESTINATARIO]: 'Destinatario o jefatura',
  [RESPUESTA_FINALIDAD]: 'Finalidad de la generación',
};

/** La finalidad se guarda como una respuesta más de la persona. */
export const respuestaDeFinalidad = (f: Finalidad): Respuesta => ({
  preguntaId: RESPUESTA_FINALIDAD,
  pregunta: PREGUNTA_DE_LA_RESPUESTA[RESPUESTA_FINALIDAD],
  respuesta: FINALIDADES[f].nombre,
  fecha: new Date().toISOString(),
});

export interface Calculo {
  concepto: string;
  resultado: string;
  detalle: string;
  base: string;
  /** Si el resultado impide la actuación. */
  impide?: boolean;
  /** Valores que el documento puede citar sin que la auditoría los marque. */
  valores?: string[];
  /** Una advertencia para quien revisa; no va al documento. */
  aviso?: string;
  /** Quién es competente según esta cuenta (las bandas de los adicionales). */
  organo?: string;
}

export interface PasoDeLaCadena {
  perfil: Perfil | 'contratista' | 'supervisor';
  documento: string;
  /** Vacío si siempre corresponde; si no, cuándo. */
  condicion?: string;
  base?: string;
  /** Ya está en el expediente. */
  hecho?: boolean;
}

export interface AnalisisDeActuacion {
  generadoEn: string;
  actuacion: Actuacion;
  /** Si el usuario eligió otra y LexIA identificó esta. */
  actuacionPedida?: Actuacion | null;
  tipo: TipoContratacion | null;
  regimen: { clave: 'ley_32069' | 'ley_30225' | 'por_determinar'; texto: string; base: string };
  entendimiento: string;
  figura: { nombre: string; corresponde: boolean; razon: string; alternativa?: Actuacion | null };
  requisitos: RequisitoEvaluado[];
  condiciones: CondicionEvaluada[];
  hechos: HechoIdentificado[];
  contradicciones: Contradiccion[];
  riesgos: Array<{ descripcion: string; gravedad: 'alta' | 'media' | 'baja' }>;
  calculos: Calculo[];
  competencia: { organo: string; base: string; verificar: string };
  cadena: PasoDeLaCadena[];
  explicacionCadena: string;
  documento: { tipo: TipoDeDocumento; titulo: string; advertencia?: string };
  suficiencia: number;
  semaforoInformacion: SemaforoInformacion;
  procedencia: { semaforo: SemaforoProcedencia; razon: string };
  nivelesPermitidos: NivelDeSalida[];
  mensajeSuficiencia: string;
  pregunta: PreguntaDecisiva | null;
  faltantes: Array<{ texto: string; nivel: Nivel; porQue: string }>;
  advertencias: string[];
  /** Los extractos normativos con que se analizó, para redactar y auditar. */
  sustento: string;
  /** Datos decisivos que se tomaron de los documentos en vez de preguntarlos. */
  datosDeLosDocumentos?: Array<{ id: string; pregunta: string; valor: string; documento: string; cita: string }>;
}

// ── El documento ─────────────────────────────────────────────────────

export type TipoDeDocumento =
  | 'informe_tecnico'
  | 'informe_dec'
  | 'informe_legal'
  | 'informe_diagnostico'
  | 'informe_supervisor'
  | 'memorandum'
  | 'resolucion'
  | 'carta'
  | 'acta'
  | 'adenda'
  /** El contrato complementario: un contrato nuevo, no una adenda (César, doc 28). */
  | 'contrato'
  | 'descargo';

export interface SeccionDeDocumento {
  titulo: string;
  parrafos: string[];
}

export interface BorradorDeDocumento {
  generadoEn: string;
  version: number;
  nivel: NivelDeSalida;
  tipo: TipoDeDocumento;
  titulo: string;
  asunto: string;
  referencias: string[];
  /** Informe, carta, acta, adenda, descargo. */
  secciones: SeccionDeDocumento[];
  /** Resolución. */
  vistos?: string[];
  considerandos?: string[];
  resuelve?: string[];
  destinatario?: { nombre: string; cargo?: string; entidad?: string };
  /**
   * «Destinatario o jefatura» que escribió el usuario (prototipo de César,
   * 21/12/2026): va en el PARA del informe en lugar del cargo genérico.
   */
  para?: string;
  firmante?: { nombre: string; cargo: string };
  pendientes: string[];
  documentoId?: string;
  /** Proyecto, simulación o análisis preventivo; sin dato, es un proyecto. */
  finalidad?: Finalidad;
  /** Concluye que lo pedido no procede (César, doc 30, respuesta 17). */
  improcedencia?: boolean;
  /** La actuación que se redactó: da la forma del acta y del informe de penalidad. */
  actuacion?: Actuacion;
  /** La frase de cortesía con que abre el informe o el memorándum. */
  apertura?: string;
  /** Resolución: el epígrafe de cada artículo, «APROBACIÓN DE LA PRESTACIÓN ADICIONAL». */
  epigrafes?: string[];
  /** Resolución: «Con el visto de…;». */
  visto?: string;
  /** Resolución: «En uso de las atribuciones conferidas por…;». */
  atribuciones?: string;
  /** Informe legal: el proyecto que remite con él, «resolución», «contrato complementario». */
  remiteProyecto?: string;
}

export const TIPO_DE_HALLAZGO: Record<HallazgoDeAuditoria['tipo'], string> = {
  identificacion: 'Identificación',
  fechas: 'Fechas',
  economia: 'Economía',
  normativa: 'Normativa',
  competencia: 'Competencia',
  coherencia: 'Coherencia',
};

export interface HallazgoDeAuditoria {
  tipo: 'identificacion' | 'fechas' | 'economia' | 'normativa' | 'competencia' | 'coherencia';
  gravedad: 'error' | 'advertencia';
  texto: string;
}

export interface AuditoriaDelDocumento {
  generadoEn: string;
  version: number;
  hallazgos: HallazgoDeAuditoria[];
  /** Hay un error: no se emite el documento definitivo. */
  bloquea: boolean;
}
