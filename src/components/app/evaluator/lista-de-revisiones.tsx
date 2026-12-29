'use client';

/** «Revisión de mi oferta»: el postor revisa la suya antes de presentarla. */
import Link from 'next/link';
import { FileCheck2, ListChecks, Pencil, Plus, ShieldCheck, Upload } from 'lucide-react';
import { ROBOT_DE } from '@/components/marca/robots';
import { avisoDeOriginales } from '@/lib/archivos/plazo-originales';
import { Button } from '@/components/ui/button';
import { ListaDeTrabajo, estadoDeEvaluacion, fechaDeFicha, type FichaDeTrabajo } from '@/components/app/seccion/lista-de-trabajo';
import { CabeceraDeModulo, PasosDelModulo } from '@/components/app/seccion/modulo';
import { EliminarEvaluacion } from './eliminar-evaluacion';

export interface FilaDeRevision {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  created_at: string;
  completed_at: string | null;
}

type Ficha = FichaDeTrabajo & { fila: FilaDeRevision };

const aFicha = (f: FilaDeRevision): Ficha => ({
  fila: f,
  id: f.id,
  titulo: f.title,
  href: `/revision-oferta/${f.id}`,
  icono: FileCheck2,
  detalles: [],
  estado: estadoDeEvaluacion(f.status, { texto: 'Revisada', tono: 'verde', icono: 'listo' }),
  cuando: `${f.completed_at ? 'Revisada' : 'Creada'} el ${fechaDeFicha(f.completed_at ?? f.created_at)}`,
  aviso: avisoDeOriginales(f.created_at),
  abrir: f.status === 'done' ? 'Abrir' : f.status === 'failed' ? 'Ver detalle' : 'Ver avance',
});

export function ListaDeRevisiones({ filas }: { filas: FilaDeRevision[] }) {
  const nueva = (
    <Button asChild variant="evaluar" size="lg">
      <Link href="/revision-oferta/nuevo">
        <Plus className="h-4 w-4" /> Nueva revisión
      </Link>
    </Button>
  );
  return (
    <>
      <CabeceraDeModulo
        icono={ShieldCheck}
        familia="evaluar"
        etiqueta="Antes de presentarla"
        titulo="Revisión de mi oferta"
        bajada="A-LexIA contrasta tu propuesta con las bases del proceso y te dice qué te puede observar el comité y qué puede dejarte fuera, a tiempo para corregirlo."
        robot={ROBOT_DE.evaluarOfertas}
      >
        {nueva}
      </CabeceraDeModulo>
      <PasosDelModulo
        pasos={[
          { icono: Upload, titulo: 'Sube las Bases y tu oferta', texto: 'En PDF, tal como la vas a presentar.' },
          { icono: ListChecks, titulo: 'Mira lo que verá el comité', texto: 'Cada requisito con el folio donde está o lo que le falta.' },
          { icono: Pencil, titulo: 'Corrige a tiempo', texto: 'Completa lo observado y vuelve a revisarla antes del plazo.' },
        ]}
      />
      <ListaDeTrabajo
        id="mis-revisiones"
        titulo="Mis revisiones"
        bajada="Abre una para ver qué falta corregir."
        que={['revisión', 'revisiones']}
        femenino
        familia="evaluar"
        fichas={filas.map(aFicha)}
        buscarPor="Buscar por nombre"
        vacio={{ titulo: 'Aún no has revisado ninguna oferta', texto: 'Sube las Bases del proceso y tu oferta: en minutos sabrás qué cubrir y qué corregir antes de presentar.', accion: nueva }}
        accionesDe={({ fila: f }) => <EliminarEvaluacion id={f.id} titulo={f.title} recuperable={f.status === 'done'} />}
      />
    </>
  );
}
