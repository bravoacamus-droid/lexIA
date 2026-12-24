'use client';

import { AsistenteDeRequerimiento } from '@/components/app/requerimiento-plantilla/nuevo/asistente';
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { RESULTADOS_DE_EJEMPLO } from './ejemplo';

/** El asistente con una consulta inventada: la de verdad pide sesión. */
export function VistaDelAsistente({ entrada, borrador, inicial }: { entrada: 'clasificar' | 'describir' | 'documento'; borrador: string | null; inicial: Partial<Expediente> }) {
  return (
    <AsistenteDeRequerimiento
      usuario="vista-previa"
      inicial={inicial}
      borradorId={borrador}
      entrada={entrada}
      consultar={consultar}
    />
  );
}

const consultar = async (items: Array<{ id: string }>) => {
  await new Promise((r) => setTimeout(r, 600));
  return Object.fromEntries(items.map((x) => [x.id, RESULTADOS_DE_EJEMPLO]));
};
