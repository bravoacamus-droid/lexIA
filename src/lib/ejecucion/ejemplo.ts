/**
 * Un expediente inventado para la vista previa `/dev/ejecucion`: una
 * ampliación de plazo de un servicio, con el informe del Área Usuaria ya
 * redactado y la DEC por redactar. Se arma con el mismo código del
 * diagnóstico (sin modelo), así la pantalla se ve con datos de verdad.
 * Todo es ficticio.
 */
import { componerAnalisis, prepararCaso } from './diagnostico';
import type { ActuacionDelExpediente, EstadoDelExpediente } from './estado';
import { reconstruirFicha } from './ficha';
import type { BorradorDeDocumento, DocumentoDelExpediente, LecturaDeDocumento } from './tipos';
import { RESPUESTA_DESTINATARIO, RESPUESTA_PRECISIONES } from './tipos';

const CONTRATO = `CONTRATO N.° 015-2026-EJ/GAF
CONTRATACIÓN DEL SERVICIO DE LIMPIEZA DE LOCALES DE EJEMPLO

Conste por el presente documento la contratación del servicio de limpieza de locales, que celebra de una parte la MUNICIPALIDAD DISTRITAL DE EJEMPLO, con RUC N.° 20100000001, a quien en adelante se le denominará LA ENTIDAD, y de la otra parte SERVICIOS DE EJEMPLO S.A.C., con RUC N.° 20600000002, a quien en adelante se le denominará EL CONTRATISTA.

CLÁUSULA PRIMERA: ANTECEDENTES
Con fecha 5 de enero de 2026 se convocó el Concurso Público Abreviado N.° 002-2026-EJ/CS.

CLÁUSULA TERCERA: MONTO CONTRACTUAL
El monto total del presente contrato asciende a S/ 480,000.00 (cuatrocientos ochenta mil con 00/100 soles).

CLÁUSULA QUINTA: DEL PLAZO
El plazo de ejecución es de ciento ochenta (180) días calendario, que se computa desde el 11 de febrero de 2026.`;

const SOLICITUD = `CARTA N.° 027-2026-SE/GG
Asunto: Solicitud de ampliación de plazo contractual
Referencia: Contrato N.° 015-2026-EJ/GAF

Solicitamos una ampliación del plazo contractual de dieciséis (16) días calendario. Del 20 de mayo al 4 de junio de 2026, LA ENTIDAD dispuso el cierre de dos locales para trabajos de remodelación. Se trata de una paralización no imputable al contratista.`;

function doc(id: string, nombre: string, texto: string, lectura: Partial<LecturaDeDocumento>, extra: Partial<DocumentoDelExpediente> = {}): DocumentoDelExpediente {
  return {
    id,
    nombre,
    ruta: null,
    origen: 'cargado',
    estado: 'original',
    carpeta: lectura.clase === 'contrato' ? 1 : 4,
    clase: lectura.clase ?? 'otro',
    lectura: 'leido',
    error: null,
    texto,
    paginas: 1,
    datos: { resumen: '', titulo: nombre, ficha: [], hechos: [], montos: [], contiene: [], ...lectura } as LecturaDeDocumento,
    generacion: null,
    formalizacion: null,
    actuacion_id: null,
    version_de: null,
    created_at: '2026-12-20T15:00:00Z',
    ...extra,
  };
}

export function expedienteDeEjemplo(): EstadoDelExpediente {
  const contrato = doc('d1', 'Contrato 015-2026.pdf', CONTRATO, {
    clase: 'contrato',
    titulo: 'Contrato N.° 015-2026-EJ/GAF',
    fecha: '2026-02-10',
    resumen: 'Contrato del servicio de limpieza: S/ 480,000.00 y 180 días calendario desde el 11/02/2026.',
    ficha: [
      { campo: 'numero_contrato', valor: '015-2026-EJ/GAF', cita: 'CONTRATO N.° 015-2026-EJ/GAF' },
      { campo: 'entidad', valor: 'Municipalidad Distrital de Ejemplo', cita: 'MUNICIPALIDAD DISTRITAL DE EJEMPLO' },
      { campo: 'contratista', valor: 'Servicios de Ejemplo S.A.C.', cita: 'SERVICIOS DE EJEMPLO S.A.C.' },
      { campo: 'objeto', valor: 'servicio de limpieza de locales', cita: 'servicio de limpieza de locales' },
      { campo: 'tipo_contratacion', valor: 'Servicios', cita: 'contratación del servicio' },
      { campo: 'fecha_convocatoria', valor: '2026-01-05', cita: 'Con fecha 5 de enero de 2026 se convocó' },
      { campo: 'plazo_dias', valor: '180', cita: 'ciento ochenta (180) días calendario' },
      { campo: 'monto_original', valor: 'S/ 480,000.00', cita: 'S/ 480,000.00' },
    ],
    montos: [{ concepto: 'monto contractual', monto: 480000, cita: 'S/ 480,000.00' }],
  });
  const solicitud = doc('d2', 'Carta 027-2026.pdf', SOLICITUD, {
    clase: 'solicitud_contratista',
    titulo: 'Carta N.° 027-2026-SE/GG',
    fecha: '2026-06-15',
    resumen: 'El contratista pide 16 días de ampliación por el cierre de dos locales.',
    ficha: [{ campo: 'numero_contrato', valor: 'Contrato N.° 015-2026-EJ/GAF', cita: 'Contrato N.° 015-2026-EJ/GAF' }],
  });

  const pedido = 'El contratista solicita ampliación de plazo de 16 días por el cierre de dos locales. Se requiere evaluar si procede.';
  const respuestas = [
    { preguntaId: RESPUESTA_PRECISIONES, pregunta: 'Precisiones técnicas de la actuación', respuesta: '16 días calendario; hecho del 20 de mayo al 4 de junio de 2026; carta del contratista, página 1.', fecha: '' },
    { preguntaId: RESPUESTA_DESTINATARIO, pregunta: 'Destinatario o jefatura', respuesta: 'Jefe de la Oficina de Abastecimiento', fecha: '' },
  ];
  const caso = prepararCaso({
    perfil: 'dec',
    actuacion: 'ampliacion_plazo',
    actuacionPedida: 'ampliacion_plazo',
    pedido,
    documentos: [contrato, solicitud],
    fichaUsuario: {},
    respuestas,
    hoy: '2026-12-21',
  });
  const analisis = componerAnalisis(
    caso,
    {
      entendimiento: 'El contratista pide 16 días de ampliación porque la Entidad cerró dos locales del 20 de mayo al 4 de junio de 2026.',
      figura: { nombre: 'Ampliación de plazo', corresponde: true, razon: 'Es una paralización no imputable al contratista.' },
      hecho_generador: 'Cierre de dos locales por remodelación',
      condiciones: [{ id: 'causal', estado: 'cumple', sustento: 'La carta invoca la paralización no imputable.', evidencia: [{ documento: 'Carta 027-2026.pdf', cita: 'Se trata de una paralización no imputable al contratista' }] }],
      hechos: [{ hecho: 'El contratista presentó la solicitud de ampliación', fecha: '2026-06-15', estado: 'acreditado', documento: 'Carta 027-2026.pdf', cita: 'Solicitamos una ampliación del plazo contractual de dieciséis (16) días calendario' }],
      procedencia: { semaforo: 'amarillo', razon: 'Procede si el Área Usuaria acredita el cierre de los locales.' },
    },
    '',
  );

  const borradorAU: BorradorDeDocumento = {
    generadoEn: '2026-12-20T16:00:00Z',
    version: 1,
    nivel: 'borrador_condicionado',
    tipo: 'informe_tecnico',
    titulo: 'Informe técnico del Área Usuaria sobre la ampliación de plazo',
    asunto: 'Sustento técnico de la ampliación de plazo solicitada',
    referencias: ['Carta N.° 027-2026-SE/GG'],
    secciones: [
      { titulo: 'ANTECEDENTES', parrafos: ['Con fecha 15 de junio de 2026, el contratista solicitó la ampliación del plazo contractual.'] },
      { titulo: 'ANÁLISIS', parrafos: ['Esta área verificó que los locales permanecieron cerrados del 20 de mayo al 4 de junio de 2026.'] },
      { titulo: 'CONCLUSIÓN', parrafos: ['El cierre impidió ejecutar el servicio en dos locales durante dieciséis días calendario.'] },
    ],
    pendientes: ['Número del informe'],
    actuacion: 'ampliacion_plazo',
    documentoId: 'g1',
  };
  const generado = doc('g1', `${borradorAU.titulo} (v1)`, '', { clase: 'informe_area_usuaria', titulo: borradorAU.titulo }, {
    origen: 'lexia',
    estado: 'generado',
    carpeta: 11,
    actuacion_id: 'a1',
    generacion: { fecha: borradorAU.generadoEn, usuario: 'Usuario de ejemplo', perfil: 'area_usuaria', actuacion: 'ampliacion_plazo', fuentes: [], version: 1, nivel: 'borrador_condicionado' },
  });

  const comun = { expediente_id: 'ejemplo', error: null, auditoria: null, created_at: '2026-12-20T15:00:00Z', updated_at: '2026-12-21T15:00:00Z' };
  const actuaciones: ActuacionDelExpediente[] = [
    { ...comun, id: 'a1', perfil: 'area_usuaria', actuacion: 'ampliacion_plazo', pedido, estado: 'listo', analisis: { ...analisis, documento: { tipo: 'informe_tecnico', titulo: borradorAU.titulo } }, respuestas: [], borrador: borradorAU, continua_de: null },
    { ...comun, id: 'a2', perfil: 'dec', actuacion: 'ampliacion_plazo', pedido, estado: 'listo', analisis, respuestas, borrador: null, continua_de: 'a1' },
  ];
  const documentos = [contrato, solicitud, generado];
  const { ficha, contradicciones } = reconstruirFicha(documentos, {});
  return {
    expediente: { id: 'ejemplo', user_id: 'ejemplo', titulo: 'Ampliación de plazo · Servicio de limpieza de locales', ficha: {}, created_at: '2026-12-20T15:00:00Z', updated_at: '2026-12-21T15:00:00Z' },
    ficha,
    contradicciones,
    documentos: documentos.map((d) => ({ ...d, texto: null, caracteres: d.texto?.length ?? 0 })),
    actuaciones,
  };
}
