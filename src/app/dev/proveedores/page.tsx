import { notFound } from 'next/navigation';
import { Pagina } from '@/components/app/seccion/piezas';
import { ControlDePlataformas } from '@/components/app/evaluator/control-de-plataformas';
import { ProveedoresOece } from '@/components/app/evaluator/proveedores-oece';
import type { EtapasFinales } from '@/lib/evaluacion/economica';
import type { ResultadoPostor } from '@/lib/evaluacion/etapas';

/**
 * Vista previa de la consulta al Buscador de Proveedores con empresas
 * inventadas. Solo en desarrollo: en producción no existe.
 */
export const metadata = { title: 'Vista previa · Proveedores del OECE', robots: { index: false, follow: false } };

const hoy = new Date().toISOString();
const base = { etapas: [], resultadoFinal: '' };
const POSTORES: ResultadoPostor[] = [
  {
    ...base,
    postor: 'CONSORCIO DE EJEMPLO',
    consorcio: [{ nombre: 'ALFAMAR CONTRATISTAS S.A.C.' }, { nombre: 'BETASUR E.I.R.L.' }],
    proveedores: [
      { nombre: 'ALFAMAR CONTRATISTAS S.A.C.', ruc: '20000000001', estado: 'consultado', razonSocial: 'ALFAMAR CONTRATISTAS S.A.C.', hallazgos: [], consultado: hoy },
      {
        nombre: 'BETASUR E.I.R.L.',
        ruc: '20000000002',
        estado: 'consultado',
        razonSocial: 'BETASUR E.I.R.L.',
        consultado: hoy,
        hallazgos: [
          { clase: 'sancion', vigente: true, sancion: 'inhabilitacion_temporal', resolucion: '000-2026-TCP-S1', hasta: '10/04/2027', texto: 'Sanción del Tribunal: inhabilitacion temporal · Resolución N° 000-2026-TCP-S1 (01/10/2026) · del 10/10/2026 al 10/04/2027 · periodo: 6 meses · motivo: presentar información inexacta.' },
          { clase: 'impedimento', vigente: null, texto: 'Posible impedimento — Autoridades en ejercicio: 1 coincidencia entre el proveedor y sus vinculados. Revise en el buscador de quién se trata y si el impedimento alcanza a esta contratación.' },
        ],
      },
    ],
  },
  {
    ...base,
    postor: 'GAMANORTE S.A.C.',
    proveedores: [
      {
        nombre: 'GAMANORTE S.A.C.',
        ruc: '20000000003',
        estado: 'consultado',
        razonSocial: 'GAMANORTE S.A.C.',
        consultado: hoy,
        hallazgos: [{ clase: 'sancion', vigente: false, sancion: 'multa', impaga: true, texto: 'Sanción del Tribunal: multa de S/ 24,750.00 · Resolución N° 000-2023-TCE-S5 (15/02/2023) · del 06/03/2023 al 06/06/2023 · pago de la multa: no pagado' }],
      },
    ],
  },
  { ...base, postor: 'DELTAESTE S.R.L.', proveedores: [{ nombre: 'DELTAESTE S.R.L.', ruc: '20000000004', estado: 'otro_proveedor', razonSocial: 'OTRA EMPRESA S.A.C.', hallazgos: [], consultado: hoy }] },
  { ...base, postor: 'EPSILON S.A.C.', proveedores: [{ nombre: 'EPSILON S.A.C.', ruc: '20000000005', estado: 'sin_respuesta', hallazgos: [], consultado: hoy }] },
];

const SOLICITAN: ResultadoPostor[] = POSTORES.slice(0, 2).map((p, i) => ({
  ...p,
  bonificacion: { mype: true, remype: false, provincia: i === 1, provinciaEjecucion: 'Huamanga', domicilios: [{ nombre: p.postor, provincia: 'Huamanga', deRnp: true }] },
}));
const FINALES = {
  bonificaciones: [
    { postor: SOLICITAN[0].postor, tipo: 'mype', estado: 'otorgada', aplicada: true, detalle: '' },
    { postor: SOLICITAN[1].postor, tipo: 'mype', estado: 'otorgada', aplicada: true, detalle: '' },
    { postor: SOLICITAN[1].postor, tipo: 'provincia', estado: 'otorgada', aplicada: true, detalle: '' },
  ],
} as unknown as EtapasFinales;

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Pagina className="max-w-[1100px]">
      <ProveedoresOece id="demo" postores={POSTORES} />
      <ControlDePlataformas id="demo" postores={SOLICITAN} finales={FINALES} />
      <ProveedoresOece id="demo" postores={POSTORES.map(({ proveedores: _, ...p }) => p)} />
    </Pagina>
  );
}
