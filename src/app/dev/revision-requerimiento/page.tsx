import { notFound } from 'next/navigation';
import { TdrAuditResultView } from '@/components/app/evaluator/tdr-audit-result-view';
import { planificarRevision } from '@/lib/evaluacion/requerimiento/evaluar-indice';
import { CONTROLES, cerrarEstados, type ResultadoDelControl } from '@/lib/evaluacion/requerimiento/indice-maestro';

/**
 * Vista previa de la pantalla de resultados del requerimiento con datos de
 * ejemplo (hallazgos reales del CPA 008-2026). Solo en desarrollo: en
 * producción no existe. Las acciones que llaman al servidor (contrastar,
 * guardar, Word) fallan aquí porque la evaluación «demo» no existe.
 */
export const metadata = { title: 'Vista previa · Revisión del requerimiento', robots: { index: false, follow: false } };

const ub = (pagina: string, capitulo: string, numeral: string, literal: string) => ({ pagina, capitulo, numeral, literal });
const linea = (u: ReturnType<typeof ub>) => `Pág. ${u.pagina} · Cap. ${u.capitulo} · Numeral ${u.numeral} · Literal ${u.literal}`;

const H = [
  {
    id: 'tema_penalidades_1',
    control: '3.7.2',
    posible_nulidad: {
      disposicion: 'artículo 119 del Reglamento',
      acto: 'la convocatoria, si se publica con este texto',
      incidencia: 'los postores no podrían conocer ni costear las penalidades que se les aplicarían',
    },
    categoria: 'penalidades',
    severidad: 'critico' as const,
    titulo: 'Omisión de supuestos, cálculo y verificación de otras penalidades',
    ubicacion_detalle: ub('26', 'CONDICIONES DE CONTRATACIÓN', '3.3', 'f)'),
    extracto_literal: 'f) Otras penalidades: Se aplicarán las penalidades que correspondan conforme a la normativa.',
    descripcion:
      'El requerimiento anuncia otras penalidades sin consignar el supuesto de aplicación, la forma de cálculo ni el procedimiento de verificación, lo que impide su aplicación objetiva y vulnera la previsibilidad exigida por la normativa.',
    solicitud: 'incorporar' as const,
    recomendacion:
      'Incorporar un cuadro de otras penalidades con, para cada una, el supuesto objetivo, la forma de cálculo y el procedimiento de verificación, cuidando que en conjunto no excedan el 10 % del monto del contrato.',
    origen: 'tema' as const,
    fundamento_normativo: [
      { norma: 'numeral 119.1 del artículo 119 del Reglamento' },
      { norma: 'Pronunciamiento N° 242-2026/OECE-DSAT', articulo: 'Pronunciamiento del OECE: las otras penalidades deben consignar supuestos de aplicación, forma de cálculo y procedimiento de verificación.' },
      { norma: 'Opinión N° 052-2022/DTN', articulo: 'Opinión del OECE: para aplicar penalidades distintas a la mora, la Entidad debe prever supuestos objetivos, razonables y congruentes con el objeto.' },
    ],
    terminos_clave: ['otras penalidades'],
  },
  {
    id: 'plazo_indeterminado',
    control: '3.3.1',
    categoria: 'plazos_insustentables',
    severidad: 'critico' as const,
    titulo: 'Plazo de ejecución indeterminado hasta agotar el monto contratado',
    ubicacion_detalle: ub('25', 'CONDICIONES DE CONTRATACIÓN', '3.3', 'c)'),
    extracto_literal: 'c) El plazo de ejecución será hasta agotar el monto contratado.',
    descripcion: 'Un plazo sujeto a que se agote el monto no define la duración de la prestación y genera incertidumbre sobre la vigencia del contrato.',
    solicitud: 'modificar' as const,
    recomendacion: 'Fijar un plazo de ejecución en días calendario y, si se requiere, un límite de consumo vinculado a ese plazo.',
    origen: 'auditor' as const,
    fundamento_normativo: [
      { norma: 'artículo 106 del Reglamento' },
      { norma: 'Opinión N° 120-2021/DTN', articulo: 'Opinión del OECE: todo contrato debe contemplar un plazo de ejecución definido desde el requerimiento.' },
    ],
  },
  {
    id: 'tema_ubicacion_1',
    control: '3.4.1',
    discrepancias: [
      {
        punto: 'exigir el taller dentro de un radio (textos de ejemplo, no son criterios reales)',
        criterios: [
          { tipo: 'pronunciamiento' as const, numero: 'Pronunciamiento de ejemplo A', documentId: 'ejemplo-a', postura: 'observa' as const, sostiene: 'El radio exigido no tenía sustento técnico.', hechos: 'Servicio de mantenimiento, en la etapa de consultas y observaciones.', cita: 'texto de ejemplo del criterio que observa la exigencia', fecha: '2025-11-05' },
          { tipo: 'resolucion_tce' as const, numero: 'Resolución de ejemplo B', documentId: 'ejemplo-b', postura: 'permite' as const, sostiene: 'El radio era necesario por la urgencia de las atenciones.', hechos: 'Ambulancias que requerían atención inmediata.', fundamento: '15', cita: 'texto de ejemplo del criterio que permite la exigencia', fecha: '2024-03-18', regimenAnterior: true, pertinencia: 'El análisis de proporcionalidad es similar en las dos leyes.' },
        ],
        aplicable: 'Pronunciamiento de ejemplo A',
        razon: 'hechos' as const,
        explicacion: 'Como en el pronunciamiento, se trata de un mantenimiento programado. La resolución se limita a vehículos de emergencia.',
      },
    ],
    competencia: 'Quedarían fuera los talleres con capacidad para atender el servicio ubicados a más de 7 km, por el radio exigido.',
    categoria: 'otro',
    severidad: 'alto' as const,
    titulo: 'Exigencia de taller a no más de 7 km sin sustento técnico',
    ubicacion_detalle: ub('25', 'CONDICIONES DE CONTRATACIÓN', '3.3', 'd)'),
    extracto_literal: 'd) El contratista deberá contar con taller ubicado en un radio no mayor de 7 km de la sede.',
    descripcion: 'La distancia exigida restringe la concurrencia sin una justificación técnica que la sustente.',
    solicitud: 'modificar' as const,
    recomendacion: 'Suprimir el radio o sustentarlo técnicamente, y exigirlo para la ejecución y no como condición para presentar oferta.',
    origen: 'tema' as const,
    fundamento_normativo: [
      { norma: 'Pronunciamiento N° 209-2024/OSCE-DGR', articulo: 'Pronunciamiento del OECE: exigir que el taller se ubique a una distancia determinada restringe la concurrencia si no está sustentado.' },
    ],
  },
  {
    id: 'tema_conformidad_1',
    control: '1.2.3',
    omision: { id: '1.2.3/a', contenido: 'El objetivo de la contratación.', sustento: 'numeral 46.1 del artículo 46 de la Ley' },
    categoria: 'finalidad_publica_debil',
    severidad: 'alto' as const,
    titulo: 'Falta el objetivo de la contratación',
    ubicacion_detalle: ub('No corresponde', 'Objetivo general y objetivos específicos', 'No corresponde', 'No corresponde'),
    extracto_literal: '(omisión) No se indica qué se busca obtener con la contratación ni para qué.',
    descripcion: 'Sin el objetivo no se puede relacionar lo que se exige con lo que la entidad busca obtener.',
    solicitud: 'incorporar' as const,
    recomendacion: 'Incorporar qué se busca obtener con la contratación y para qué.',
    origen: 'tema' as const,
    fundamento_normativo: [
      { norma: 'numeral 46.1 del artículo 46 de la Ley' },
    ],
  },
  {
    id: 'experiencia_privados',
    categoria: 'experiencia_restrictiva',
    severidad: 'medio' as const,
    titulo: 'Acreditación de experiencia con privados solo con comprobantes',
    ubicacion_detalle: ub('47', 'REQUISITOS DE CALIFICACIÓN', '3.5.1', 'a)'),
    extracto_literal: 'La experiencia con privados se acreditará únicamente con comprobantes de pago.',
    descripcion: 'Limitar la acreditación a comprobantes puede excluir formas válidas de acreditar la experiencia.',
    solicitud: 'ampliar' as const,
    recomendacion: 'Admitir contratos con su conformidad o constancia de prestación, o comprobantes de pago.',
    origen: 'auditor' as const,
    fundamento_normativo: [],
  },
  {
    id: 'redaccion_alcance',
    categoria: 'especificaciones_ambiguas',
    severidad: 'bajo' as const,
    titulo: 'Términos vagos en la descripción del servicio',
    ubicacion_detalle: ub('24', 'ALCANCE', '3.2', 'No corresponde'),
    extracto_literal: 'El servicio deberá ser de alta calidad.',
    descripcion: '«Alta calidad» no tiene una métrica verificable.',
    solicitud: 'precisar' as const,
    recomendacion: 'Reemplazar por estándares medibles (tiempos de respuesta, niveles de servicio).',
    origen: 'auditor' as const,
    fundamento_normativo: [],
  },
].map((h) => ({ ...h, ubicacion: linea(h.ubicacion_detalle) }));

const CONSULTAS = [
  {
    id: 'consulta_3_4_1_1',
    tipo: 'consulta' as const,
    control: '3.4.1',
    categoria: 'otro',
    severidad: 'bajo' as const,
    titulo: 'Sedes donde se recogen los vehículos',
    ubicacion_detalle: ub('25', '3. CONDICIONES DE CONTRATACIÓN', '3.3', 'e)'),
    extracto_literal: 'e) El recojo se hará en las sedes que indique la entidad.',
    descripcion: 'No se indica cuáles son las sedes ni cuántas, y de ello depende el costo del traslado que cada proveedor incluirá en su oferta. Se consulta al área usuaria: ¿en qué sedes y con qué dirección se recogerán y entregarán los vehículos?',
    recomendacion: '',
    origen: 'tema' as const,
  },
].map((h) => ({ ...h, ubicacion: linea(h.ubicacion_detalle) }));

/** Estados de ejemplo: lo que resuelve el código y, en lo demás, uno de cada tipo. */
function controlesDeEjemplo(): ResultadoDelControl[] {
  const ctx = { regimen: 'seleccion', objeto: 'servicios' } as const;
  const { resueltos } = planificarRevision([], ctx);
  const ya = new Map(resueltos.map((r) => [r.id, r]));
  const lista = CONTROLES.map((c): ResultadoDelControl => {
    if (c.id === '6.1.2') return { id: c.id, estado: 'no_verificable', motivo: 'El monto exigido no se puede comparar con el tope.', falta: 'la cuantía de la contratación', clausulas: 2 };
    if (c.id === '6.2.3') return { id: c.id, estado: 'no_evaluado', motivo: 'No se pudo revisar esta parte. Vuelve a evaluar o revísala manualmente.', clausulas: 1 };
    if (c.id === '1.2.3') return { id: c.id, estado: 'omitido', motivo: 'Falta: El objetivo de la contratación. Lo exige: numeral 46.1 del artículo 46 de la Ley.', clausulas: 0 };
    return ya.get(c.id) ?? { id: c.id, estado: 'conforme', motivo: 'Está tratado y cumple lo que se revisa.', clausulas: 1 };
  });
  return cerrarEstados(lista, H as Array<{ control?: string; omision?: unknown }>);
}

export default function VistaPreviaRevision() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <div className="min-h-screen bg-background pt-14">
      <TdrAuditResultView
        id="demo"
        title="Servicio de mantenimiento preventivo y correctivo de vehículos de la sede central"
        completedAt={new Date().toISOString()}
        origen="pdf"
        result={{
          tipo_documento: 'TDR',
          objeto_inferido: 'Mantenimiento de vehículos',
          regimen: 'seleccion',
          objeto_contratacion: 'servicios',
          stats: { criticos: 2, altos: 2, medios: 1, bajos: 1 },
          hallazgos: H,
          consultas: CONSULTAS,
          paginas_estimadas: true,
          controles: controlesDeEjemplo(),
          resumen_ejecutivo:
            'El requerimiento requiere correcciones antes de llevarse al mercado: omite el cuadro de otras penalidades y fija un plazo indeterminado, dos vicios críticos. Además restringe la concurrencia con la ubicación del taller y no regula la conformidad.',
          cobertura: [
            { tema: 'penalidades', nombre: 'Penalidades (mora y otras penalidades)', clausulas: 1, documentosEnLaBiblioteca: 4, leidos: 10, hallazgos: 1 },
            { tema: 'conformidad', nombre: 'Conformidad de la prestación', clausulas: 0, documentosEnLaBiblioteca: 8, leidos: 8, hallazgos: 1 },
            { tema: 'ubicacion', nombre: 'Ubicación del proveedor, taller o almacén', clausulas: 3, documentosEnLaBiblioteca: 219, leidos: 10, hallazgos: 1 },
            { tema: 'experiencia', nombre: 'Experiencia del proveedor', clausulas: 3, documentosEnLaBiblioteca: 271, leidos: 10, hallazgos: 0 },
          ],
        }}
      />
    </div>
  );
}
