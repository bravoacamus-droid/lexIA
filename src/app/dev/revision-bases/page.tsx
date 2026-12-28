import { notFound } from 'next/navigation';
import { BasesResultView } from '@/components/app/evaluator/bases-result-view';
import type { HallazgoBases } from '@/lib/evaluacion/bases/tipos';
import type { FilaDeFactor } from '@/lib/evaluacion/bases/factores-de-evaluacion';
import { PRECEDENTES_DE_LA_CARTA, analisisDeLaCarta, correccionDeLaCarta, normaDeLaCarta, solicitudDeLaCarta, tituloDeLaCarta } from '@/lib/evaluacion/bases/carta-del-fabricante';
import { NORMA_DE_PENALIDADES, PRECEDENTES_DE_PENALIDADES, analisisDePenalidades, correccionDePenalidades, solicitudDePenalidades, tituloDePenalidades } from '@/lib/evaluacion/bases/otras-penalidades';
import { planificarRevision } from '@/lib/evaluacion/requerimiento/evaluar-indice';
import { CONTROLES, cerrarEstados, type ResultadoDelControl } from '@/lib/evaluacion/requerimiento/indice-maestro';

/** Vista previa de la pantalla de resultados de bases (solo en desarrollo). */
export const metadata = { title: 'Vista previa · Evaluación de bases', robots: { index: false, follow: false } };

const base = (h: Partial<HallazgoBases> & Pick<HallazgoBases, 'id' | 'titulo' | 'severidad'>): HallazgoBases => ({
  tipo: 'exigencia_no_prevista',
  seccion: 'Específica',
  capitulo: 'CAPÍTULO III — REQUERIMIENTO',
  numeral: '',
  enLasBases: '',
  analisis: '',
  norma: '',
  paraElProveedor: { tipo: 'observacion', solicitud: '' },
  paraLaEntidad: '',
  origen: 'revision',
  avisos: [],
  ...h,
});

// Los dos casos del documento 25 de César (14/12/2026), con sus textos reales.
const CARTA = { inicio: 0, fin: 0, frase: 'Carta de autorización del fabricante.', momento: 'perfeccionamiento' as const, clase: 'carta' as const, conAlternativa: false };
const PENALIDADES = { inicio: 0, fin: 0, frase: '', falta: ['notificacion' as const, 'descargos' as const, 'decision' as const], procedimiento: 'Según informe del responsable del programa', repetido: [] };
const conId = (l: typeof PRECEDENTES_DE_LA_CARTA) => l.map((p, i) => ({ ...p, documentId: `p${i}` }));

const HALLAZGOS: HallazgoBases[] = [
  base({
    id: 'control-otras-penalidades-1',
    control: '3.7.2',
    titulo: tituloDePenalidades(PENALIDADES.falta),
    severidad: 'alto',
    tipo: 'omision',
    numeral: '4',
    pagina: '29',
    enLasBases: '1 | Por entregar el producto con una vida útil menor a cuatro meses | 10% de la UIT por ocurrencia | Según informe del responsable del programa',
    analisis: analisisDePenalidades(PENALIDADES, conId(PRECEDENTES_DE_PENALIDADES), true),
    norma: NORMA_DE_PENALIDADES,
    fuentes: conId(PRECEDENTES_DE_PENALIDADES),
    paraElProveedor: { tipo: 'observacion', solicitud: solicitudDePenalidades(PENALIDADES.falta) },
    paraLaEntidad: correccionDePenalidades(),
    origen: 'control',
  }),
  base({
    id: 'control-carta-del-fabricante-1',
    titulo: tituloDeLaCarta(CARTA),
    severidad: 'medio',
    tipo: 'por_sustentar',
    numeral: '8',
    pagina: '35',
    enLasBases: CARTA.frase,
    analisis: analisisDeLaCarta(CARTA, conId(PRECEDENTES_DE_LA_CARTA), true),
    norma: normaDeLaCarta(true),
    fuentes: conId(PRECEDENTES_DE_LA_CARTA),
    paraElProveedor: { tipo: 'consulta', solicitud: solicitudDeLaCarta(CARTA) },
    paraLaEntidad: correccionDeLaCarta(CARTA),
    origen: 'control',
  }),
  base({
    id: 'tema-penalidades-1',
    control: '3.7.2',
    titulo: 'Omisión de supuestos objetivos, cálculo y verificación en otras penalidades',
    severidad: 'critico',
    tipo: 'omision',
    numeral: '3.3',
    pagina: '26',
    analisis: 'Se anuncian otras penalidades sin consignar supuesto, forma de cálculo ni procedimiento de verificación.',
    norma: 'numeral 119.1 del artículo 119 del Reglamento',
    fuentes: [
      { tipo: 'pronunciamiento', numero: 'Pronunciamiento N° 420-2026/OECE-DSAT', documentId: 'x1', criterio: 'Exige supuestos y procedimientos de verificación objetivos para otras penalidades.' },
      { tipo: 'informe_vicio_nulidad', numero: 'Informe IVN N° 066-2026/DSAT', documentId: 'x2', criterio: 'Las otras penalidades deben estructurarse con supuesto, cálculo y procedimiento.' },
    ],
    paraElProveedor: { tipo: 'observacion', solicitud: 'Se solicita incorporar el cuadro de otras penalidades con supuesto, cálculo y verificación.' },
    paraLaEntidad: 'Incorporar el cuadro de otras penalidades.',
  }),
  base({
    id: 'gen-1',
    titulo: 'Se modificó el texto de la Sección General sobre el perfeccionamiento del contrato',
    severidad: 'alto',
    tipo: 'modificacion_indebida',
    seccion: 'General',
    capitulo: 'CAPÍTULO III — DEL CONTRATO',
    numeral: '3.1',
    pagina: '12',
    enLasBases: 'El postor ganador deberá presentar los documentos dentro de los cinco días.',
    enElEstandar: 'El postor ganador presenta los documentos dentro de los ocho días hábiles.',
    analisis: 'La Sección General no puede modificarse, bajo sanción de nulidad.',
    origen: 'cotejo',
    paraElProveedor: { tipo: 'observacion', solicitud: 'Se solicita restituir el texto de las bases estándar.' },
    paraLaEntidad: 'Restituir el texto de las bases estándar.',
  }),
  base({
    id: 'cap4-1',
    titulo: '¿Cómo se acredita la experiencia con privados?',
    severidad: 'medio',
    capitulo: 'CAPÍTULO IV — FACTORES DE EVALUACIÓN',
    numeral: '4.1',
    literal: 'A.',
    pagina: '52',
    enLasBases: 'La experiencia con privados se acredita con comprobantes de pago.',
    analisis: 'No queda claro si se admiten contratos con conformidad.',
    paraElProveedor: { tipo: 'consulta', solicitud: '¿Se admitirán contratos con su conformidad para acreditar la experiencia con privados?' },
    paraLaEntidad: 'Precisar los documentos admitidos.',
  }),
  base({
    id: 'cap3-2',
    titulo: 'Exigencia de homologación vigente a la presentación de la oferta',
    severidad: 'bajo',
    numeral: '3.5.2',
    literal: 'B.3.',
    pagina: '48',
    enLasBases: 'Presentar homologación vigente de los equipos.',
    analisis: 'La homologación corresponde a la etapa de perfeccionamiento del contrato.',
    fuentes: [{ tipo: 'pronunciamiento', numero: 'Pronunciamiento N° 533-2026/OECE-DSAT', documentId: 'x3', criterio: 'La acreditación de equipamiento corresponde a la suscripción del contrato.' }],
    paraElProveedor: { tipo: 'observacion', solicitud: 'Se solicita exigir la homologación para el perfeccionamiento del contrato.' },
    paraLaEntidad: 'Trasladar la exigencia al perfeccionamiento.',
  }),
  base({
    id: 'regla-tramos-experiencia_personal',
    titulo: 'Se da puntaje por la experiencia del personal clave sin mejorar lo que ya exige el requerimiento',
    severidad: 'alto',
    tipo: 'modificacion_indebida',
    capitulo: 'CAPÍTULO IV — FACTORES DE EVALUACIÓN',
    pagina: '61',
    enLasBases: 'Más de 1 hasta 3 años: 10 puntos; Más de 3 años: 35 puntos',
    analisis: 'Un factor premia lo que supera el requerimiento, y cada valor posible debe tener un solo puntaje. Aquí:\n• El requerimiento ya exige 2 años, y «Más de 1 hasta 3 años: 10 puntos» da puntaje por cumplir lo mínimo.',
    paraElProveedor: { tipo: 'observacion', solicitud: 'Se solicita corregir los tramos para que empiecen justo por encima de lo que exige el requerimiento.' },
    paraLaEntidad: 'Rehacer los tramos desde el mínimo del requerimiento (2 años).',
    origen: 'control',
  }),
  base({
    id: 'regla-factor-no-permitido-riesgos',
    titulo: 'El factor «GESTIÓN DE RIESGOS» no está entre los que permiten las bases estándar',
    severidad: 'critico',
    capitulo: 'CAPÍTULO IV — FACTORES DE EVALUACIÓN',
    pagina: '64',
    enLasBases: 'GESTIÓN DE RIESGOS 10 puntos',
    analisis: 'El cuadro resumen de las bases estándar de este procedimiento no contempla la gestión de riesgos.',
    paraElProveedor: { tipo: 'observacion', solicitud: 'Se solicita suprimir el factor y redistribuir su puntaje entre los factores permitidos.' },
    paraLaEntidad: 'Suprimir el factor y repartir sus 10 puntos.',
    origen: 'control',
  }),
];

/** La tabla de los factores del Capítulo IV (documento 32 de César). */
const FACTORES: FilaDeFactor[] = [
  { nombre: 'EXPERIENCIA ADICIONAL DEL POSTOR EN LA ESPECIALIDAD', puntos: 50, caracter: 'Facultativo', resultado: 'Conforme', hallazgos: [] },
  { nombre: 'EXPERIENCIA ADICIONAL DEL PERSONAL CLAVE', puntos: 35, caracter: 'Facultativo', resultado: 'Incumplimiento normativo', hallazgos: ['regla-tramos-experiencia_personal'] },
  { nombre: 'INTEGRIDAD EN LA CONTRATACIÓN PÚBLICA', puntos: 5, caracter: 'Facultativo', maximo: 5, resultado: 'Conforme', hallazgos: [] },
  { nombre: 'GESTIÓN DE RIESGOS', puntos: 10, caracter: 'No previsto', resultado: 'Factor no permitido', hallazgos: ['regla-factor-no-permitido-riesgos'] },
];

/** Estados de ejemplo de los 60 controles del Capítulo III (documento 18). */
function controlesDeEjemplo(): ResultadoDelControl[] {
  const { resueltos } = planificarRevision([], { regimen: 'seleccion', objeto: 'servicios' });
  const ya = new Map(resueltos.map((r) => [r.id, r]));
  const lista = CONTROLES.map((c): ResultadoDelControl => {
    if (c.id === '6.1.2') return { id: c.id, estado: 'no_verificable', motivo: 'El monto exigido no se puede comparar con el tope.', falta: 'la cuantía de la contratación', clausulas: 2 };
    return ya.get(c.id) ?? { id: c.id, estado: 'conforme', motivo: 'Está tratado y cumple lo que se revisa.', clausulas: 1 };
  });
  return cerrarEstados(lista, HALLAZGOS);
}

export default function VistaPreviaBases() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <div className="mx-auto min-h-screen max-w-[1400px] bg-background px-6 py-8">
      <BasesResultView
        id="demo"
        titulo="CPA 008-2026 — Servicio de mantenimiento de vehículos"
        documento="BASES INTEGRADAS CPA 008-2026.pdf"
        completada={new Date().toISOString()}
        lecturaInicial="proveedor"
        puedeFormular
        estandares={[{ id: 'be-9', titulo: 'Concurso Público Abreviado de Servicios' }]}
        resultado={{
          generadoEn: new Date().toISOString(),
          origen: 'pdf',
          estandar: { id: 'be-9', titulo: 'Concurso Público Abreviado de Servicios', parecido: 0.9 },
          alternativas: [],
          seccionGeneral: { textos: 120, modificados: 1, faltan: 0 },
          capitulosRevisados: ['CAPÍTULO III — REQUERIMIENTO', 'CAPÍTULO IV — FACTORES DE EVALUACIÓN'],
          hallazgos: HALLAZGOS,
          controlesDelRequerimiento: controlesDeEjemplo(),
          factoresDeEvaluacion: FACTORES,
          resumen:
            'Se cotejaron 120 textos de la Sección General con las bases estándar: 1 tramo difiere del estándar. En la sección específica se revisaron 2 capítulos, con 4 hallazgos en total (1 crítico).',
        }}
      />
    </div>
  );
}
