'use client';

import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useExpediente } from './piezas';

/** Descargar una carta en Word; en el ejemplo no hay nada guardado que descargar. */
export function Carta({ ruta, children, variante = 'outline' }: { ruta: string; children: React.ReactNode; variante?: 'outline' | 'default' }) {
  const { id, ejemplo } = useExpediente();
  const contenido = (
    <>
      <Download className="h-4 w-4" /> {children}
    </>
  );
  if (ejemplo)
    return (
      <Button type="button" variant={variante} disabled title="En el expediente de ejemplo no se descargan documentos">
        {contenido}
      </Button>
    );
  return (
    <Button asChild variant={variante}>
      <a href={`/api/evaluations/${id}/${ruta}`} download>
        {contenido}
      </a>
    </Button>
  );
}
