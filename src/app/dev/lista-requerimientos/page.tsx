import { notFound } from 'next/navigation';
import { Pagina, MigaDePan } from '@/components/app/seccion/piezas';
import { ListaDeRequerimientos, type FilaDeRequerimiento } from '@/components/app/evaluator/lista-de-requerimientos';

/**
 * Vista previa de la lista de requerimientos con datos de ejemplo. Solo en
 * desarrollo: en producción no existe. Las acciones que llaman al servidor
 * (eliminar, evaluar) no funcionan aquí.
 */
export const metadata = { title: 'Vista previa · Lista de requerimientos', robots: { index: false, follow: false } };

const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();

const FILAS: FilaDeRequerimiento[] = [
  { id: 'demo-1', title: 'Servicio de mantenimiento preventivo y correctivo de vehículos de la sede central', status: 'done', created_at: hace(0), completed_at: hace(0), regimen: 'seleccion', objeto_contratacion: 'servicios', observaciones: 13 },
  { id: 'demo-2', title: 'Adquisición e implementación de soluciones de infraestructura de red', status: 'done', created_at: hace(1), completed_at: hace(1), regimen: 'seleccion', objeto_contratacion: 'bienes', observaciones: 16 },
  { id: 'demo-3', title: 'Construcción de espacio deportivo con cobertura en la I.E. 37001', status: 'done', created_at: hace(2), completed_at: hace(2), regimen: 'seleccion', objeto_contratacion: 'obras', observaciones: 24 },
  { id: 'demo-4', title: 'Limpieza y desinfección de tanques de agua', status: 'done', created_at: hace(4), completed_at: hace(4), regimen: 'menor_8uit', objeto_contratacion: 'servicios', observaciones: 0 },
  { id: 'demo-5', title: 'Supervisión de la obra de saneamiento', status: 'processing', created_at: hace(0), completed_at: null, regimen: 'seleccion', objeto_contratacion: 'consultoria_obras', observaciones: null },
  { id: 'demo-6', title: 'Mantenimiento de infraestructura de oficinas', status: 'failed', created_at: hace(6), completed_at: null, regimen: 'menor_8uit', objeto_contratacion: 'servicios', observaciones: null },
];

const PAPELERA: FilaDeRequerimiento[] = [
  { id: 'demo-7', title: 'Adquisición de uniformes institucionales', status: 'done', created_at: hace(9), completed_at: hace(9), eliminada_en: hace(1), regimen: 'seleccion', objeto_contratacion: 'bienes', observaciones: 7 },
];

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Pagina className="max-w-[1200px]">
      <MigaDePan trozos={[{ label: 'Inicio', href: '/app' }, { label: 'Evaluar', href: '/evaluar' }, { label: 'Requerimientos' }]} />
      <ListaDeRequerimientos filas={FILAS} papelera={PAPELERA} />
    </Pagina>
  );
}
