import { restaurarDesdeRuta } from '@/lib/papelera/respuesta';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Saca el pliego de consultas de la papelera. */
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  return restaurarDesdeRuta('pliegos_consultas', params.id);
}
