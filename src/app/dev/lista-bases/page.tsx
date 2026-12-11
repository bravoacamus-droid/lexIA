import { notFound } from 'next/navigation';
import { Pagina, MigaDePan } from '@/components/app/seccion/piezas';
import { ListaDeBases, type FilaDeBases } from '@/components/app/evaluator/lista-de-bases';

/**
 * Vista previa de la lista de bases con datos de ejemplo. Solo en
 * desarrollo: en producción no existe.
 */
export const metadata = { title: 'Vista previa · Lista de bases', robots: { index: false, follow: false } };

const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();

const FILAS: FilaDeBases[] = [
  { id: 'demo-1', title: 'CPA 008-2026 — Servicio de mantenimiento de vehículos', status: 'done', created_at: hace(0), completed_at: hace(0), estandar: 'Concurso Público Abreviado de Servicios', hallazgos: 9, criticos: 1 },
  { id: 'demo-2', title: 'LP abreviada 01-2026 — Espacio deportivo con cobertura', status: 'done', created_at: hace(1), completed_at: hace(1), estandar: 'Licitación Pública Abreviada de Obras', hallazgos: 15, criticos: 1 },
  { id: 'demo-3', title: 'LP 001-2026 — Soluciones de infraestructura de red', status: 'processing', created_at: hace(0), completed_at: null, estandar: null, hallazgos: null, criticos: 0 },
];

const PAPELERA: FilaDeBases[] = [
  { id: 'demo-4', title: 'CP 003-2026 — Servicio de limpieza', status: 'done', created_at: hace(8), completed_at: hace(8), eliminada_en: hace(1), estandar: 'Concurso Público de Servicios', hallazgos: 6, criticos: 0 },
];

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Pagina className="max-w-[1100px]">
      <MigaDePan trozos={[{ label: 'Inicio', href: '/app' }, { label: 'Evaluar', href: '/evaluar' }, { label: 'Bases' }]} />
      <ListaDeBases filas={FILAS} papelera={PAPELERA} esProveedor={false} />
    </Pagina>
  );
}
