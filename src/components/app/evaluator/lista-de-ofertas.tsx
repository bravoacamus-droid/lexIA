'use client';

/**
 * «Evaluación de ofertas»: la portada del módulo (prototipo de César,
 * alexia-evaluacion-ofertas, 12/12/2026): los tres accesos —nueva evaluación,
 * rutas y expediente de ejemplo— y «Mis evaluaciones», con el resultado de
 * cada una sin abrirla. La franja azul se quitó el 28/12/2026: César la
 * prefiere sin caja, igual que en Bases.
 */
import Link from 'next/link';
import { FileCheck2, FolderSearch, Medal, Plus, Route, Scale, Users } from 'lucide-react';
import { ROBOT_DE } from '@/components/marca/robots';
import { avisoDeOriginales } from '@/lib/archivos/plazo-originales';
import { Button } from '@/components/ui/button';
import { ListaDeTrabajo, estadoDeEvaluacion, fechaDeFicha, type FichaDeTrabajo } from '@/components/app/seccion/lista-de-trabajo';
import { CabeceraDeModulo, PasosDelModulo } from '@/components/app/seccion/modulo';
import { AccionesDePapelera } from './acciones-de-papelera';
import { EliminarEvaluacion } from './eliminar-evaluacion';

export interface FilaDeOfertas {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  created_at: string;
  completed_at: string | null;
  ofertas: number;
  /** Entidad y número de procedimiento, cuando ya se leyeron. */
  procedimiento: string | null;
  /** «Propuesta: X», «Empate entre 2», «Desierto». */
  resultado: string | null;
  eliminada_en?: string | null;
}

type Ficha = FichaDeTrabajo & { fila: FilaDeOfertas };

const aFicha = (f: FilaDeOfertas): Ficha => ({
  fila: f,
  id: f.id,
  titulo: f.title,
  href: `/evaluador/${f.id}`,
  icono: Users,
  sobre: f.procedimiento ?? undefined,
  detalles: [f.status === 'done' && f.resultado],
  estado: estadoDeEvaluacion(f.status, { texto: `${f.ofertas} ${f.ofertas === 1 ? 'oferta' : 'ofertas'}`, tono: 'verde', icono: 'listo' }),
  cuando: `${f.completed_at ? 'Evaluada' : 'Creada'} el ${fechaDeFicha(f.completed_at ?? f.created_at)}`,
  aviso: avisoDeOriginales(f.created_at),
  abrir: f.status === 'done' ? 'Abrir' : f.status === 'failed' ? 'Ver detalle' : 'Ver avance',
  eliminadaEn: f.eliminada_en,
});

const FILTROS = [
  { id: 'terminadas', etiqueta: 'Terminadas', pasa: (f: Ficha) => f.fila.status === 'done' },
  { id: 'en-curso', etiqueta: 'En curso', pasa: (f: Ficha) => f.fila.status !== 'done' },
];

export function ListaDeOfertas({ filas, papelera }: { filas: FilaDeOfertas[]; papelera: FilaDeOfertas[] }) {
  const nueva = (
    <Button asChild variant="evaluar" size="lg">
      <Link href="/evaluador/nuevo">
        <Plus className="h-4 w-4" /> Nueva evaluación
      </Link>
    </Button>
  );
  return (
    <>
      <CabeceraDeModulo
        icono={Scale}
        familia="evaluar"
        etiqueta="De la admisión a la buena pro"
        titulo="Evaluación de ofertas"
        bajada="Revisa cada oferta frente a las Bases y encuentra el folio que sustenta cada resultado."
        robot={ROBOT_DE.evaluarOfertas}
      >
        {nueva}
        <Button asChild variant="outline" size="lg">
          <Link href="/evaluador/rutas">
            <Route className="h-4 w-4" /> Rutas de evaluación
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/evaluador/ejemplo">
            <FolderSearch className="h-4 w-4" /> Ver un ejemplo
          </Link>
        </Button>
      </CabeceraDeModulo>

      <PasosDelModulo
        pasos={[
          { icono: FileCheck2, titulo: 'Sube Bases y ofertas', texto: 'Las Bases Integradas y hasta diez ofertas en PDF, completas.' },
          { icono: Scale, titulo: 'Revisa cada etapa', texto: 'Admisión, calificación, factores y oferta económica, con su folio.' },
          { icono: Medal, titulo: 'Decide y descarga el acta', texto: 'El comité resuelve lo pendiente y el acta sale con sus anexos.' },
        ]}
      />

      <ListaDeTrabajo
        id="mis-evaluaciones"
        titulo="Mis evaluaciones"
        bajada="Abre un expediente para retomar la revisión."
        que={['evaluación', 'evaluaciones']}
        femenino
        familia="evaluar"
        fichas={filas.map(aFicha)}
        papelera={papelera.map(aFicha)}
        filtros={FILTROS}
        buscarPor="Buscar por nombre, entidad o postor"
        vacio={{ titulo: 'Todavía no has evaluado ofertas', texto: 'Sube las Bases Integradas y las ofertas en PDF. Si prefieres ver antes cómo queda, recorre el ejemplo.', accion: nueva }}
        accionesDe={({ fila: f }) => <EliminarEvaluacion id={f.id} titulo={f.title} recuperable={f.status === 'done'} />}
        accionesDePapelera={({ fila: f }) => <AccionesDePapelera id={f.id} titulo={f.title} />}
      />
    </>
  );
}
