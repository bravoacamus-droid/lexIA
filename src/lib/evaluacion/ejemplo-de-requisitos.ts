/**
 * Los ocho requisitos de calificación con datos inventados, para la vista
 * previa (`/dev/ofertas?caso=requisitos` y `?caso=requisitos-obra`) y las
 * pruebas de las tarjetas por documento (César, 28/12/2026).
 */
import type { ContratacionEvaluada, FichaRequisito, ItemDeFicha } from './etapas';

const ficha = (id: string, requisito: string, reglaBases: string, x: Partial<FichaRequisito>): FichaRequisito => ({
  id,
  requisito,
  reglaBases,
  documentoPresentado: '',
  evidencia: [],
  resultado: 'cumple',
  hallazgo: '',
  jurisprudencia: [],
  confianza: 'alta',
  ...x,
});

const contrato = (n: string, x: Partial<ContratacionEvaluada>): ContratacionEvaluada => ({
  n,
  cliente: 'Municipalidad Distrital de Ejemplo',
  objeto: 'Servicio de mantenimiento de parques y jardines',
  folios: '',
  montoDeclarado: 100_000,
  montoQueConsta: 100_000,
  participacion: 100,
  importe: 100_000,
  documentoDeCierre: 'Constancia de prestación',
  estado: 'computa',
  observaciones: [],
  ...x,
});

const EXPERIENCIA_OBRA: ContratacionEvaluada[] = [
  contrato('1', { contrato: 'Contrato N.° 010-2021-EJEMPLO', objeto: 'Mejoramiento de pistas y veredas del barrio Los Ejemplos', folios: 'páginas 30 a 41', fechaInicio: '15/03/2021', fechaTermino: '30/09/2021', especialidad: 'Vías urbanas', montoDelContrato: 900_000, montoDeclarado: 540_000, montoQueConsta: 900_000, participacion: 60, participacionDe: 'Constructora de Ejemplo S.A.C.', importe: 540_000, documentoDeCierre: 'Resolución de liquidación, página 40' }),
  contrato('2', { contrato: 'Contrato N.° 022-2022-EJEMPLO', cliente: 'Gobierno Regional de Ejemplo', objeto: 'Mejoramiento del servicio de agua potable del caserío Ejemplo', folios: 'páginas 42 a 55', fechaInicio: '01/02/2022', fechaTermino: '20/11/2022', montoDeclarado: 300_000, montoQueConsta: 300_000, importe: 300_000, documentoDeCierre: 'Acta de recepción', estado: 'por_verificar', observaciones: ['No es seguro que sea similar: la obra es de otra subespecialidad según la Resolución Directoral N° 0016-2025-EF/54.01: el comité decide si es similar.'] }),
  contrato('3', { contrato: 'Contrato N.° 031-2020-EJEMPLO', objeto: 'Construcción de pistas de la urbanización Ejemplo', folios: 'páginas 56 a 63', especialidad: 'Vías urbanas', montoDeclarado: 210_000, montoQueConsta: null, importe: 0, documentoDeCierre: 'acta de recepción, página 62, no indica monto', estado: 'no_computa', observaciones: ['Es una obra y ningún documento de cierre indica el monto que implicó su ejecución; no se computa.'] }),
  contrato('4', { contrato: 'Contrato N.° 044-2019-EJEMPLO', objeto: 'Rehabilitación de veredas del centro poblado Ejemplo', folios: 'páginas 64 a 70', especialidad: 'Vías urbanas', montoDeclarado: 150_000, montoQueConsta: 150_000, importe: 0, estado: 'no_computa', observaciones: ['Se ejecutó en un consorcio y no se adjunta la promesa ni el contrato de consorcio que acredite el porcentaje; no se computa.'] }),
  // La experiencia de una empresa absorbida, sin la declaración jurada (César, 29/12/2026).
  contrato('5', {
    contrato: 'Contrato N.° 052-2018-EJEMPLO',
    objeto: 'Mejoramiento de vías locales del sector Ejemplo',
    folios: 'páginas 71 a 86',
    especialidad: 'Vías urbanas',
    montoDeclarado: 160_000,
    montoQueConsta: 160_000,
    importe: 0,
    estado: 'no_computa',
    titularidad: {
      titular: 'Vías Ejemplo S.R.L.',
      aportante: 'Constructora de Ejemplo S.A.C.',
      tipo: 'Transferida por fusión',
      declaracion: 'Exigible (Anexo N° 14); no está en la oferta',
      resultado: 'No subsanable – experiencia no computable',
    },
    observaciones: [
      'Sus documentos nombran como contratista a «Vías Ejemplo S.R.L.», y la oferta sustenta que su experiencia pasó al postor por una fusión (página 84), pero no presenta la declaración jurada del literal c) del numeral 72.3 que piden las Bases (Anexo N° 14). La escritura no la reemplaza. Su omisión total no se subsana: no es un error dentro de un documento presentado (numeral 78.1 del artículo 78) ni un documento público (numeral 78.2), porque la emite el propio postor (Resolución N° 9097-2026-TCP-S3; en el régimen anterior, N° 651-2019-TCE-S1). La contratación no se cuenta.',
    ],
  }),
];

const EXPERIENCIA_SERVICIO: ContratacionEvaluada[] = [
  contrato('1', { contrato: 'Orden de Servicio N.° 451', folios: 'páginas 30 a 33', fechaInicio: '02/01/2023', fechaTermino: '31/12/2023', montoDeclarado: 240_000, montoQueConsta: 240_000, importe: 240_000, documentoDeCierre: 'Conformidad, página 33' }),
  contrato('2', { contrato: 'Contrato N.° 007-2022-EJEMPLO', cliente: 'Hospital de Ejemplo', folios: 'páginas 34 a 40', montoDeclarado: 90_000, montoQueConsta: null, importe: 0, estado: 'no_computa', documentoDeCierre: 'Constancia de cumplimiento', observaciones: ['Su documento de cierre solo consigna el monto contratado, no el ejecutado, facturado o pagado; no se computa.'] }),
];

const SUPERVISOR: ItemDeFicha = {
  item: 'Residente de obra',
  persona: 'Persona Ejemplo Uno',
  resultado: 'cumple',
  exigido: '24 meses como residente, supervisor o inspector en obras de vías urbanas.',
  acreditado: '33 meses.',
  observaciones: [],
  documentos: [{ documento: 'Certificado de trabajo', ubicacion: '80', cita: 'se desempeñó como residente de obra' }],
  meses: { exigidos: 24, acreditados: 33, dias: 1004 },
  exigencia: { computaDesde: 'La obtención de la colegiatura.', cargosValidos: 'Residente, supervisor o inspector de obra.', actividadesValidas: 'Obras de vías urbanas: pistas, veredas y pavimentación.' },
  certificados: [
    { documento: 'Certificado de trabajo', empleador: 'Constructora de Ejemplo S.A.C.', folio: '80', cargo: 'Residente de obra', actividad: 'dirección técnica de la ejecución de la obra', desde: '01/01/2020', hasta: '30/09/2022', emitido: '05/10/2022', obra: 'Mejoramiento de pistas y veredas del barrio Los Ejemplos', meses: 33, dias: 1004, estado: 'computa', motivo: '' },
    { documento: 'Constancia de prestación', empleador: 'Consorcio Vial de Ejemplo', folio: '82', cargo: 'Supervisor de obra', desde: '01/01/2025', hasta: '30/06/2025', emitido: '25/06/2025', obra: 'Creación de veredas en la calle Ejemplo', meses: 0, dias: 0, estado: 'no_computa', motivo: 'fue emitido el 25/06/2025, antes de que terminara el período que acredita (hasta el 30/06/2025): no da certeza del período efectivamente ejecutado (Resolución N° 7837-2026-TCP-S4)' },
  ],
};

const ESPECIALISTA: ItemDeFicha = {
  item: 'Especialista en suelos',
  persona: 'Persona Ejemplo Dos',
  resultado: 'revision_humana',
  exigido: '12 meses como especialista en suelos o pavimentos.',
  acreditado: '14 meses, si se acepta el cargo.',
  observaciones: ['Sin el certificado de Servicios de Ejemplo E.I.R.L. (folio 90) se acreditan 0 de 12 meses: el comité debe decidirlo.'],
  documentos: [],
  meses: { exigidos: 12, acreditados: 14 },
  certificados: [
    { documento: 'Certificado', empleador: 'Servicios de Ejemplo E.I.R.L.', folio: '90', cargo: 'Ingeniero de campo', desde: '01/01/2023', hasta: '29/02/2024', emitido: '01/03/2024', obra: '', meses: 14, dias: 425, estado: 'por_verificar', motivo: 'el cargo que dice es «Ingeniero de campo» y hay que comprobar si las funciones descritas corresponden al exigido' },
  ],
};

export function requisitosDeEjemplo(objeto: 'obra' | 'servicio'): FichaRequisito[] {
  const obra = objeto === 'obra';
  const contrataciones = obra ? EXPERIENCIA_OBRA : EXPERIENCIA_SERVICIO;
  const montos = obra ? { exigido: 800_000, declarado: 1_360_000, computable: 840_000 } : { exigido: 200_000, declarado: 330_000, computable: 240_000 };
  const breve = `Conclusión: ${obra ? 'queda para el comité' : 'cumple'} — monto computable S/ ${montos.computable.toLocaleString('en-US')}.00 frente a S/ ${montos.exigido.toLocaleString('en-US')}.00 exigidos.`;
  return [
    ficha('legal', 'A. Capacidad legal: habilitación', 'Registro vigente de la actividad materia del servicio. En consorcio, cada integrante que la ejecute.', {
      hallazgo: 'El registro presentado está vigente y comprende la actividad convocada.',
      documentosEvaluados: [
        { n: '1', documento: 'Resolución Directoral N.° 000-2024-EJEMPLO', folio: '12', datos: [['Habilitación', 'Registro para la actividad materia del servicio'], ['Entidad que la otorga', 'Dirección Regional de Ejemplo'], ['A favor de', 'Constructora de Ejemplo S.A.C.'], ['Vigencia', 'Indeterminada']], estado: 'computa', observacion: 'El registro está vigente y su alcance comprende la actividad que piden las Bases.' },
      ],
    }),
    ficha('experiencia', 'B. Experiencia del postor en la especialidad', `El postor debe acreditar un monto facturado acumulado equivalente a S/ ${montos.exigido.toLocaleString('en-US')}.00.`, {
      resultado: obra ? 'revision_humana' : 'cumple',
      hallazgo: breve,
      sustentoBreve: breve,
      largoDelHallazgo: breve.length,
      contrataciones,
      montosDeLaExperiencia: montos,
    }),
    ficha('formacion', 'C.1 Formación académica del personal clave', 'Título profesional de Ingeniero Civil para el residente y el especialista en suelos.', {
      resultado: 'revision_humana',
      hallazgo: 'El título del residente corresponde al cargo. El del especialista, obtenido en el extranjero, no trae su reconocimiento.',
      documentosEvaluados: [
        { n: '1', documento: 'Título profesional', folio: '70', de: 'Persona Ejemplo Uno', cargo: 'Residente de obra', datos: [['Grado o título', 'Título profesional de Ingeniero Civil'], ['Institución que lo expidió', 'Universidad Nacional de Ejemplo'], ['Fecha de emisión', '14/08/2014'], ['Cargo propuesto', 'Residente de obra']], estado: 'computa', observacion: 'El grado y la carrera son los que piden las Bases para el cargo.' },
        { n: '2', documento: 'Título profesional', folio: '72', de: 'Persona Ejemplo Dos', cargo: 'Especialista en suelos', datos: [['Grado o título', 'Título de Ingeniero de Caminos'], ['Institución que lo expidió', 'Universidad de Ejemplo del Extranjero'], ['Fecha de emisión', '10/06/2012'], ['Cargo propuesto', 'Especialista en suelos']], estado: 'por_verificar', observacion: 'Es un título obtenido en el extranjero y la oferta no trae su revalidación o reconocimiento ante la SUNEDU.' },
      ],
    }),
    ficha('personal', 'C.2 Experiencia del personal clave', '24 meses para el residente y 12 meses para el especialista en suelos.', {
      resultado: 'revision_humana',
      hallazgo: 'El residente acredita lo exigido. La experiencia del especialista en suelos depende de si se acepta el cargo que dice su certificado.',
      items: [SUPERVISOR, ESPECIALISTA],
    }),
    ficha('capacitacion', 'C.3 Capacitación del personal clave', 'Capacitación mínima de ciento veinte (120) horas en seguridad vial o control de calidad.', {
      hallazgo: 'La suma de las horas alcanza lo exigido.',
      documentosEvaluados: [
        { n: '1', documento: 'Diploma', folio: '100', de: 'Persona Ejemplo Uno', cargo: 'Residente de obra', horas: 80, datos: [['Curso o materia', 'Control de calidad en obras viales'], ['Institución emisora', 'Instituto de Ejemplo'], ['Fecha', '12/03/2024'], ['Duración', '80 horas'], ['Modalidad', 'Virtual']], estado: 'computa', observacion: 'La materia corresponde a la exigida y el documento dice sus horas.' },
        { n: '2', documento: 'Constancia', folio: '101', de: 'Persona Ejemplo Uno', cargo: 'Residente de obra', horas: 40, datos: [['Curso o materia', 'Seguridad vial'], ['Institución emisora', 'Colegio Profesional de Ejemplo'], ['Fecha', '08/11/2023'], ['Duración', '40 horas'], ['Modalidad', 'Presencial']], estado: 'computa', observacion: 'La materia corresponde a la exigida y el documento dice sus horas.' },
      ],
    }),
    ...(obra
      ? []
      : [
          ficha('equipamiento', 'D. Equipamiento estratégico', 'Dos (2) camionetas y una (1) motobomba.', {
            resultado: 'no_cumple',
            hallazgo: 'Las camionetas se acreditan. El compromiso de la motobomba está condicionado.',
            items: [
              { item: 'Camioneta (2 unidades)', resultado: 'cumple', exigido: 'Dos camionetas de antigüedad no mayor de diez años.', acreditado: 'Dos camionetas de 2021.', observaciones: [], documentos: [] },
              { item: 'Motobomba', resultado: 'no_cumple', exigido: 'Una motobomba de 4 pulgadas.', acreditado: 'Un compromiso condicionado.', observaciones: ['El compromiso está sujeto a disponibilidad de stock.'], documentos: [] },
            ],
            documentosEvaluados: [
              { n: '1', documento: 'Tarjetas de propiedad', folio: '110', de: 'Camioneta (2 unidades)', datos: [['A favor de', 'Constructora de Ejemplo S.A.C.'], ['Fecha', '03/02/2021']], estado: 'computa', observacion: 'Acreditan la propiedad de las dos unidades y su año.' },
              { n: '2', documento: 'Compromiso de alquiler', folio: '112', de: 'Motobomba', datos: [['Quién lo otorga', 'Alquileres de Ejemplo S.A.C.'], ['A favor de', 'Constructora de Ejemplo S.A.C.'], ['Fecha', '20/05/2026']], estado: 'no_computa', observacion: 'El compromiso está sujeto a disponibilidad de stock.' },
            ],
          }),
          ficha('infraestructura', 'E. Infraestructura estratégica', 'Un (1) almacén de 200 m² en el distrito.', {
            hallazgo: 'El contrato de alquiler acredita el almacén.',
            items: [{ item: 'Almacén', resultado: 'cumple', exigido: 'Un almacén de 200 m².', acreditado: 'Un almacén de 240 m².', observaciones: [], documentos: [] }],
            documentosEvaluados: [{ n: '1', documento: 'Contrato de alquiler', folio: '120', de: 'Almacén', datos: [['Quién lo otorga', 'Persona Ejemplo Tres'], ['A favor de', 'Constructora de Ejemplo S.A.C.'], ['Fecha', '02/01/2026']], estado: 'computa', observacion: 'El local está en el distrito y supera el área exigida.' }],
          }),
        ]),
    ficha('consorcio', 'F. Participación en consorcio', 'Máximo tres (3) consorciados y 20 % como participación mínima.', {
      hallazgo: 'La promesa cumple el número máximo y el porcentaje mínimo.',
      documentosEvaluados: [{ n: '1', documento: 'Promesa de consorcio (Anexo N.° 4)', folio: '8', datos: [['Integrantes y porcentajes', 'Constructora de Ejemplo S.A.C. (60 %) y Servicios de Ejemplo E.I.R.L. (40 %)'], ['Fecha', '28/05/2026']], estado: 'computa', observacion: 'Son dos integrantes y ambos superan el porcentaje mínimo.' }],
    }),
  ];
}
