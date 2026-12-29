'use client';

/**
 * «Mis expedientes» (prototipo de César, 21/12/2026): se busca por contrato o
 * asunto y se filtra por perfil —lo que pidió en la reunión del 27/07/2026,
 * «le das clic y aparece únicamente la lista de área usuaria»—. Cada ficha
 * lleva el contrato, la actuación en curso y quién la emite, y cuántos
 * proyectos preparó A-LexIA. Desde el 28/12/2026 es la lista común.
 */
import { FolderOpen } from 'lucide-react';
import { ACTUACIONES, PERFILES, type Actuacion, type Perfil } from '@/lib/ejecucion/catalogo';
import type { SemaforoProcedencia } from '@/lib/ejecucion/tipos';
import { cn } from '@/lib/utils';
import { AccionesDePapelera, type PapeleraDe } from '@/components/app/evaluator/acciones-de-papelera';
import { MoverAPapelera } from '@/components/app/papelera/mover-a-papelera';
import { ListaDeTrabajo, fechaDeFicha, type FichaDeTrabajo } from '@/components/app/seccion/lista-de-trabajo';
import { COLOR_PERFIL } from './colores';
import { ICONO_PERFIL } from './perfiles';
import { Luz } from './semaforos';

const PAPELERA: PapeleraDe = {
  restaurar: (id) => `/api/expedientes/${id}/restaurar`,
  borrar: (id) => `/api/expedientes/${id}?definitivo=1`,
  restaurado: 'Expediente restaurado',
  borrado: 'Expediente borrado definitivamente',
  conSu: 'con sus documentos, sus borradores y sus archivos',
};

export interface FilaDeExpediente {
  id: string;
  titulo: string;
  /** El número del contrato u orden, si ya se leyó de los documentos. */
  numero?: string | null;
  updated_at: string;
  documentos: number;
  actuaciones: Array<{ id: string; perfil: Perfil; actuacion: Actuacion | null; semaforo: SemaforoProcedencia | null; proyecto?: boolean }>;
  /** Cuándo se movió a la papelera (0096). */
  eliminado_en?: string | null;
}

type Ficha = FichaDeTrabajo & { fila: FilaDeExpediente };

function aFicha(f: FilaDeExpediente): Ficha {
  // La actuación en curso es la última: la que se abre al entrar.
  const actual = f.actuaciones[f.actuaciones.length - 1];
  const proyectos = f.actuaciones.filter((a) => a.proyecto).length;
  const color = actual ? COLOR_PERFIL[actual.perfil] : null;
  const antes = f.actuaciones.length - 1;
  return {
    fila: f,
    id: f.id,
    titulo: f.titulo,
    href: `/generador/expedientes/${f.id}`,
    icono: (actual && ICONO_PERFIL[actual.perfil]) || FolderOpen,
    tinta: color ? cn(color.fondo, color.texto) : undefined,
    senal: actual?.semaforo ? <Luz color={actual.semaforo} className="h-2 w-2" /> : undefined,
    sobre: (actual?.actuacion && ACTUACIONES[actual.actuacion]?.nombre) || 'Actuación por identificar',
    detalles: [f.numero || 'Contrato por identificar', actual && PERFILES[actual.perfil]?.nombre, antes > 0 && `${antes} ${antes === 1 ? 'actuación anterior' : 'actuaciones anteriores'}`],
    estado: proyectos > 0 ? { texto: `${proyectos} ${proyectos === 1 ? 'proyecto' : 'proyectos'}`, tono: 'verde', icono: 'listo' } : { texto: 'Sin proyecto aún', tono: 'gris' },
    cuando: `Editado el ${fechaDeFicha(f.updated_at)}`,
    abrir: 'Abrir',
    eliminadaEn: f.eliminado_en,
    buscar: f.actuaciones.map((a) => (a.actuacion ? ACTUACIONES[a.actuacion]?.nombre ?? '' : '')).join(' '),
  };
}

export function ListaDeExpedientes({ filas, papelera = [] }: { filas: FilaDeExpediente[]; papelera?: FilaDeExpediente[] }) {
  const perfiles = [...new Set(filas.flatMap((f) => f.actuaciones.map((a) => a.perfil)))].filter((p) => PERFILES[p]);
  return (
    <ListaDeTrabajo
      id="mis-expedientes"
      titulo="Mis expedientes"
      bajada="Retoma un contrato donde lo dejaste o empieza otra actuación."
      que={['expediente', 'expedientes']}
      familia="generar"
      fichas={filas.map(aFicha)}
      papelera={papelera.map(aFicha)}
      filtros={perfiles.length > 1 ? perfiles.map((p) => ({ id: p, etiqueta: PERFILES[p].nombre, pasa: (x: Ficha) => x.fila.actuaciones.some((a) => a.perfil === p) })) : []}
      buscarPor="Buscar por contrato o asunto"
      vacio={{ titulo: 'Todavía no tienes expedientes', texto: 'Cuenta arriba qué ocurrió en el contrato y aquí quedará guardado el expediente.' }}
      accionesDe={({ fila: f }) => <MoverAPapelera url={`/api/expedientes/${f.id}`} titulo={f.titulo} que="expediente" asociados="todos sus documentos asociados" />}
      accionesDePapelera={({ fila: f }) => <AccionesDePapelera id={f.id} titulo={f.titulo} de={PAPELERA} />}
    />
  );
}
