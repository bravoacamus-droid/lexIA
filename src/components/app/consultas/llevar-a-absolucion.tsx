'use client';

/**
 * De la formulación a la absolución sin pasar por un archivo. César, doc 29,
 * punto 3 (21/12/2026) y 22/12/2026: quien formula con A-LexIA y también
 * absuelve «ya no sería necesario que adjunte un archivo, sino que jale
 * directamente». Se suma a una absolución abierta o se crea una nueva.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { mismoProcedimiento } from '@/lib/consultas/incorporar';
import { Etiqueta, Ventana } from './piezas';
import { ListaDeFormulaciones, NuevaAbsolucion, type ResumenDePliego } from './nueva-absolucion';
import { VentanaDeIncorporar } from './incorporar';

export function LlevarAAbsolucion({ formulacion, absoluciones }: { formulacion: ResumenDePliego; absoluciones: ResumenDePliego[] }) {
  const router = useRouter();
  const [paso, setPaso] = useState<'elegir' | 'nueva' | ResumenDePliego | null>(null);
  const suyas = absoluciones.filter((a) => mismoProcedimiento(a.nomenclatura, formulacion.nomenclatura));
  return (
    <>
      <Button variant="outline" disabled={!formulacion.registros} onClick={() => setPaso(suyas.length ? 'elegir' : 'nueva')} title={formulacion.registros ? undefined : 'Añade primero una consulta u observación'}>
        Llevar a absolución <ArrowRight className="h-4 w-4" />
      </Button>
      <Ventana
        abierta={paso === 'elegir'}
        alCerrar={() => setPaso(null)}
        titulo="Llevar a absolución"
        bajada="Ya tienes una absolución de este procedimiento. Puedes sumar estas consultas y observaciones o crear otra."
        acciones={
          <Button variant="outline" onClick={() => setPaso('nueva')}>
            <Plus className="h-4 w-4" /> Crear una nueva
          </Button>
        }
      >
        <ListaDeFormulaciones formulaciones={suyas} accion="Sumar a esta" alElegir={setPaso} etiqueta={() => <Etiqueta tono="verde">Absolución</Etiqueta>} />
      </Ventana>
      {paso === 'nueva' && <NuevaAbsolucion abierta alCerrar={() => setPaso(null)} formulaciones={[formulacion]} inicial={formulacion} />}
      {paso && typeof paso === 'object' && (
        <VentanaDeIncorporar abierta="alexia" inmediata alCerrar={() => setPaso(null)} pliegoId={paso.id} nomenclatura={paso.nomenclatura} formulaciones={[formulacion]} alIncorporar={() => router.push(`/evaluar/consultas/${paso.id}`)} />
      )}
    </>
  );
}
