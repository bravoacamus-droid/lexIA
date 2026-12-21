/**
 * El expediente de ejemplo del evaluador de ofertas («Expediente de
 * ejemplo» en el prototipo de César, 12/12/2026).
 *
 * La entidad, los postores y los folios son ficticios. Los puntajes, la
 * prelación y la buena pro no están escritos a mano: los calcula el mismo
 * motor que las evaluaciones reales (`economica.ts`), para que el ejemplo
 * no pueda enseñar una regla distinta.
 */
import { etapasFinales, type OfertaEconomica } from './economica';
import type { Etapa, FichaRequisito, ResultadoEtapa, ResultadoPostor } from './etapas';
import { basesDelExpediente, type DatosDelExpediente } from './expediente';
import type { LecturaBases } from './motor';
import { perfilDelProcedimiento } from './procedimiento';

const CONSULTADO = '2026-12-10T15:30:00.000Z';

const ficha = (id: string, requisito: string, reglaBases: string, presentado: string, folio: string, hallazgo: string, x: Partial<FichaRequisito> = {}): FichaRequisito => ({
  id,
  requisito,
  reglaBases,
  documentoPresentado: presentado,
  evidencia: folio ? [{ documento: 'Oferta del postor', ubicacion: folio, cita: '' }] : [],
  hallazgo,
  jurisprudencia: [],
  resultado: 'cumple',
  confianza: 'alta',
  naturalezaDefecto: 'ninguno',
  ...x,
});

const etapa = (nombre: Etapa, fichas: FichaRequisito[], x: Partial<ResultadoEtapa> = {}): ResultadoEtapa => ({
  etapa: nombre,
  fichas,
  resultado: 'cumple',
  subsanaciones: [],
  fundamento: '',
  ...(nombre === 'evaluacion' ? { puntaje: fichas.reduce((s, f) => s + (f.puntaje ?? 0), 0) } : {}),
  ...x,
});

const omitida = (nombre: Etapa, motivo: string): ResultadoEtapa => ({ etapa: nombre, omitida: true, motivoOmision: motivo, fichas: [], resultado: 'no_cumple', subsanaciones: [], fundamento: '' });

const ANEXO_1 = ficha('anexo_1', 'Declaración jurada de datos del postor (Anexo N.° 1)', 'Capítulo II, numeral 2.2.1: presentarla firmada por el representante legal.', 'Anexo N.° 1 firmado', 'Folio 3', 'Presentó la declaración completa y firmada por su representante legal.');
const ANEXO_3 = ficha('anexo_3', 'Declaración jurada del artículo 89 del Reglamento (Anexo N.° 3)', 'Capítulo II, numeral 2.2.1.', 'Anexo N.° 3 firmado', 'Folio 6', 'Presentó la declaración completa y firmada.');
const FICHA_TECNICA = ficha('ficha_tecnica', 'Ficha técnica de los equipos', 'Capítulo III: presión máxima de 4000 psi o más y garantía de 24 meses.', 'Ficha técnica del fabricante', 'Folios 12 a 15', 'La ficha del fabricante acredita presión máxima de 4200 psi y garantía de 24 meses.');
const experiencia = (monto: string, x: Partial<FichaRequisito> = {}) =>
  ficha('experiencia', 'Experiencia del postor en la especialidad', 'Acreditar S/ 500,000.00 en la venta de equipos iguales o similares en los últimos quince años.', 'Contratos con su conformidad', 'Folios 22 a 41', `Acredita ${monto} en ventas de equipos similares, con su conformidad o el comprobante de pago.`, x);
const factor = (id: string, requisito: string, regla: string, hallazgo: string, puntaje: number, puntajeMaximo: number, folio = '', x: Partial<FichaRequisito> = {}) =>
  ficha(id, requisito, regla, folio ? 'Documentos del factor' : 'No presentó', folio, hallazgo, { puntaje, puntajeMaximo, resultado: puntaje > 0 ? 'cumple' : 'no_cumple', ...x });

const PLAZO = 'De 1 a 10 días calendario: 20 puntos. De 11 a 20 días: 10 puntos.';
const GARANTIA = 'Más de 36 meses: 20 puntos. De 25 a 36 meses: 10 puntos.';
const ISO = 'Certificado ISO 9001 vigente con alcance en la venta de equipos: 20 puntos.';

function postores(): ResultadoPostor[] {
  return [
    {
      postor: 'Equipos Cordillera S.A.C. (ficticio)',
      etapas: [
        etapa('admision', [ANEXO_1, ANEXO_3, FICHA_TECNICA]),
        etapa('calificacion', [experiencia('S/ 812,400.00')]),
        etapa('evaluacion', [
          factor('plazo', 'Plazo de entrega', PLAZO, 'Ofrece entregar los equipos en 10 días calendario.', 20, 20, 'Folio 48'),
          factor('garantia', 'Garantía comercial', GARANTIA, 'Ofrece 36 meses de garantía.', 10, 20, 'Folio 50'),
          factor('iso', 'Sistema de gestión de la calidad', ISO, 'El certificado está vigente, pero su alcance dice «comercialización de bienes industriales» y no menciona los equipos. Hay que decidir si ese alcance los comprende.', 0, 20, 'Folio 53', {
            resultado: 'revision_humana',
            confianza: 'baja',
          }),
        ]),
      ],
      resultadoFinal: 'Evaluado',
      bonificacion: { mype: true, remype: true, provincia: false },
      proveedores: [{ nombre: 'Equipos Cordillera S.A.C. (ficticio)', estado: 'consultado', hallazgos: [], consultado: CONSULTADO }],
    },
    {
      postor: 'Consorcio Andino Sur (ficticio)',
      consorcio: [
        { nombre: 'Maquinarias del Sur E.I.R.L.', participacion: '60 %' },
        { nombre: 'Servicios Andinos S.R.L.', participacion: '40 %' },
      ],
      etapas: [
        etapa(
          'admision',
          [
            ANEXO_1,
            ANEXO_3,
            ficha(
              'promesa',
              'Promesa de consorcio con firmas legalizadas (Anexo N.° 4)',
              'Capítulo II, numeral 2.2.1: firmas legalizadas de todos los integrantes, sus obligaciones y su participación.',
              'Promesa de consorcio',
              'Folios 8 a 10',
              'La promesa identifica a los integrantes y su participación, pero la firma del segundo integrante no está legalizada.',
              { resultado: 'subsanable', subsanable: true, naturalezaDefecto: 'formal', norma: 'Artículo 78 del Reglamento' },
            ),
            FICHA_TECNICA,
          ],
          { resultado: 'subsanable', subsanaciones: ['Presentar la promesa de consorcio con la firma legalizada del segundo integrante.'], fundamento: 'La oferta es admisible a condición de que el consorcio legalice la firma que falta en su promesa formal.' },
        ),
        etapa('calificacion', [experiencia('S/ 640,150.00')]),
        etapa('evaluacion', [
          factor('plazo', 'Plazo de entrega', PLAZO, 'Ofrece entregar los equipos en 15 días calendario.', 10, 20, 'Folio 61'),
          factor('garantia', 'Garantía comercial', GARANTIA, 'Ofrece 40 meses de garantía.', 20, 20, 'Folio 63'),
          factor('iso', 'Sistema de gestión de la calidad', ISO, 'El certificado ISO 9001 está vigente y su alcance comprende la venta de equipos hidráulicos.', 20, 20, 'Folios 65 y 66'),
        ]),
      ],
      resultadoFinal: 'Sujeta a subsanación',
      proveedores: [
        { nombre: 'Maquinarias del Sur E.I.R.L.', estado: 'consultado', hallazgos: [], consultado: CONSULTADO },
        { nombre: 'Servicios Andinos S.R.L.', estado: 'consultado', hallazgos: [], consultado: CONSULTADO },
      ],
    },
    {
      postor: 'Importaciones Nazca S.A. (ficticio)',
      etapas: [
        etapa('admision', [ANEXO_1, ANEXO_3, FICHA_TECNICA]),
        etapa(
          'calificacion',
          [
            experiencia('S/ 310,000.00', {
              hallazgo:
                'Conclusión: NO CUMPLE — monto computable S/ 310,000.00 frente a S/ 500,000.00 exigidos. Solo se computan S/ 310,000.00 de los S/ 500,000.00 exigidos: dos contratos no tienen conformidad ni comprobante de pago.',
              // Cada contrato en su tarjeta (César, doc 27, 21/12/2026).
              sustentoBreve: 'Conclusión: NO CUMPLE — monto computable S/ 310,000.00 frente a S/ 500,000.00 exigidos.',
              montosDeLaExperiencia: { exigido: 500000, declarado: 585000, computable: 310000 },
              contrataciones: [
                {
                  n: '1',
                  cliente: 'Gobierno Regional de ejemplo',
                  objeto: 'Adquisición de equipos de ensayo de compresión para el laboratorio regional.',
                  folios: 'Folios 22 a 27',
                  montoDeclarado: 190000,
                  montoQueConsta: 190000,
                  participacion: 100,
                  importe: 190000,
                  documentoDeCierre: 'Conformidad de recepción',
                  estado: 'computa',
                  observaciones: [],
                },
                {
                  n: '2',
                  cliente: 'Universidad Nacional de ejemplo',
                  objeto: 'Adquisición de prensas hidráulicas para ensayos de materiales.',
                  folios: 'Folios 28 a 33',
                  montoDeclarado: 120000,
                  montoQueConsta: 120000,
                  participacion: 100,
                  importe: 120000,
                  documentoDeCierre: 'Comprobante de pago cancelado',
                  estado: 'computa',
                  observaciones: [],
                },
                {
                  n: '3',
                  cliente: 'Municipalidad Provincial de ejemplo',
                  objeto: 'Adquisición de equipos de laboratorio de suelos.',
                  folios: 'Folios 34 a 37',
                  montoDeclarado: 155000,
                  montoQueConsta: null,
                  participacion: 100,
                  importe: 0,
                  documentoDeCierre: 'Orden de compra',
                  estado: 'no_computa',
                  observaciones: ['No consta el monto con la conformidad o el comprobante de pago cancelado que pide la «Acreditación» de las Bases (solo la orden de compra); no se computa.'],
                },
                {
                  n: '4',
                  cliente: 'Empresa Minera de ejemplo S.A.',
                  objeto: 'Venta de compresoras y equipos de ensayo.',
                  folios: 'Folios 38 a 41',
                  montoDeclarado: 120000,
                  montoQueConsta: null,
                  participacion: 100,
                  importe: 0,
                  documentoDeCierre: 'Factura sin constancia de pago',
                  estado: 'no_computa',
                  observaciones: ['La factura no acredita su cancelación: falta el voucher, el estado de cuenta o la constancia de pago; no se computa.'],
                },
              ],
              resultado: 'no_cumple',
              naturalezaDefecto: 'sustancial',
              subsanable: false,
            }),
          ],
          { resultado: 'no_cumple', fundamento: 'No acredita la experiencia mínima que exigen las Bases.' },
        ),
        omitida('evaluacion', 'No evaluada: la oferta quedó descalificada en la etapa anterior.'),
      ],
      resultadoFinal: 'Descalificada',
      proveedores: [{ nombre: 'Importaciones Nazca S.A. (ficticio)', estado: 'consultado', hallazgos: [], consultado: CONSULTADO }],
    },
  ];
}

const DATOS: DatosDelExpediente = {
  organo: 'comite',
  ruta: 'licitacion-abreviada',
  objeto: 'bienes',
  nomenclatura: 'LP-ABR-N.° 000-2026 (ejemplo)',
  cuantia: 300_000,
  designacion: { documento: 'Resolución Gerencial N.° 000-2026', fecha: '2026-11-03' },
  integrantes: [
    { nombre: 'Integrante Uno (ficticio)', cargo: 'Presidente', condicion: 'Comprador público' },
    { nombre: 'Integrante Dos (ficticio)', cargo: 'Integrante', condicion: 'Área usuaria' },
    { nombre: 'Integrante Tres (ficticio)', cargo: 'Integrante', condicion: 'Experto independiente' },
  ],
};

/** Los montos hacen que la oferta con más puntaje pase la cuantía: así se ve todo el recorrido. */
export function expedienteDeEjemplo() {
  const bases: LecturaBases = {
    procedimiento: { entidad: 'Municipalidad de ejemplo', denominacion: 'Adquisición de cinco equipos de ensayo para el laboratorio de suelos', objeto: 'Bienes' },
    admision: [],
    calificacion: [],
    factores: [],
    evaluacionEconomica: { tipo: 'simultanea', puntajeMaximo: 40, formula: 'Puntaje máximo × menor oferta ÷ oferta evaluada' },
    puntajeTecnicoMinimo: null,
    advertencias: [],
  };
  const lista = postores();
  for (const p of lista) {
    const t = p.etapas.find((e) => e.etapa === 'evaluacion');
    if (t && !t.omitida) p.puntajeTecnico = t.puntaje;
  }
  const oferta = (monto: number, folio: string): OfertaEconomica => ({ monto, moneda: 'PEN', cita: `Anexo N.° 6, ${folio}` });
  const montos = new Map<string, OfertaEconomica | null>([
    [lista[0].postor, oferta(287_500, 'folio 70')],
    [lista[1].postor, oferta(312_000, 'folio 82')],
    [lista[2].postor, oferta(265_000, 'folio 58')],
  ]);
  const confirmadas = basesDelExpediente(bases, DATOS);
  const perfil = perfilDelProcedimiento(confirmadas, 'BASES INTEGRADAS. LICITACIÓN PÚBLICA ABREVIADA PARA BIENES. Adquisición de equipos. Solicitud de bonificación del cinco por ciento (5%) por tener la condición de micro y pequeña empresa.');
  return { version: 'etapas-1', bases, postores: lista, finales: etapasFinales(lista, montos, confirmadas, perfil), expediente: DATOS };
}
