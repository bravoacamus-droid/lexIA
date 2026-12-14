/** Datos inventados para la vista previa: ninguno es de un caso real. */
import { nuevoItem } from '@/lib/generadores/fichas/expediente';
import { firmaDeItem } from '@/lib/generadores/fichas/reglas';
import type { Expediente, ItemDeFichas } from '@/lib/generadores/fichas/tipos';

const FECHA = '2026-12-14T15:00:00.000Z';

export const RESULTADOS_DE_EJEMPLO: ItemDeFichas['resultados'] = {
  FH: {
    estado: 'candidatas',
    consultadoEn: FECHA,
    candidatas: [
      {
        id: 'fh-1',
        nombre: 'Servicio de limpieza de oficinas (ficha de ejemplo)',
        detalle: 'Limpieza diaria y periódica de ambientes administrativos.',
        version: '02',
        resolucion: 'Resolución de ejemplo N° 001-2026',
        resolucionUrl: 'https://www.gob.pe/',
        url: 'https://www.gob.pe/',
        vigenteDesde: '01.06.2026',
        vigente: true,
        organismo: 'Ministerio de ejemplo',
      },
      { id: 'fh-2', nombre: 'Servicio de limpieza de ambientes hospitalarios (ficha de ejemplo)', vigente: false, version: '01' },
    ],
  },
  FT: { estado: 'manual', consultadoEn: FECHA, candidatas: [], nota: 'Búscala en el listado de bienes y servicios comunes por denominación o CUBSO, y registra lo que encuentres.' },
  DIC: { estado: 'manual', consultadoEn: FECHA, candidatas: [], nota: 'Por el nombre, sería el rubro de servicios.', url: 'https://www.gob.pe/' },
  CEAM: { estado: 'sin_candidatas', consultadoEn: FECHA, candidatas: [], nota: 'El buscador no muestra ofertas con ese nombre. No es concluyente: revisa la plataforma de acuerdos marco.' },
};

const item: ItemDeFichas = {
  ...nuevoItem(),
  nombre: 'Servicio de limpieza de oficinas',
  cantidad: '12',
  unidad: 'meses',
  resultados: RESULTADOS_DE_EJEMPLO,
  decisiones: {
    FH: { decision: 'total', ficha: RESULTADOS_DE_EJEMPLO.FH!.candidatas[0], fecha: FECHA },
    FT: { decision: 'no_corresponde', sustento: 'No está en el listado de servicios comunes.', fecha: FECHA },
  },
};
const lugar = 'Sede central';

export const EXPEDIENTE_DE_EJEMPLO: Expediente = {
  via: 'seleccion',
  objeto: 'servicios',
  tipo: 'P05',
  que: 'Servicio de limpieza de oficinas de la sede central',
  paraQue: 'Mantener ambientes adecuados para la atención a los usuarios.',
  resultado: 'Oficinas limpias, con registro de actividades.',
  area: 'Oficina de Servicios Generales',
  monto: '96000',
  lugar,
  plazo: '12 meses',
  detalle: '',
  respuesta: '',
  items: [{ ...item, consultadoCon: firmaDeItem(item, lugar) }],
  historial: [],
};
