import { restaurarDesdeRuta } from '@/lib/papelera/respuesta';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Saca el expediente de la papelera. */
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  return restaurarDesdeRuta('expedientes', params.id);
}
