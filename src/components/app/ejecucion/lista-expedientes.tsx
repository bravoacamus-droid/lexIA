'use client';

/**
 * «Mis expedientes» con la forma del prototipo de César (21/12/2026): un
 * buscador por contrato o asunto, el filtro por perfil —el que pidió en la
 * reunión del 27/07/2026, «le das clic y aparece únicamente la lista de
 * área usuaria»— y una fila por expediente con el contrato, la actuación
 * en curso y quién la emite, cuántos proyectos preparó A-LexIA y cuándo se
 * tocó por última vez.
 */
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { FileText, FolderOpen, Search } from 'lucide-react';
import { RelativeTime } from '@/components/ui/relative-time';
import { cn } from '@/lib/utils';
import { ACTUACIONES, PERFILES, type Actuacion, type Perfil } from '@/lib/ejecucion/catalogo';
import type { SemaforoProcedencia } from '@/lib/ejecucion/tipos';
import { COLOR_PERFIL } from './colores';
import { ICONO_PERFIL } from './perfiles';
import { Luz } from './semaforos';

export interface FilaDeExpediente {
  id: string;
  titulo: string;
  /** El número del contrato u orden, si ya se leyó de los documentos. */
  numero?: string | null;
  updated_at: string;
  documentos: number;
  actuaciones: Array<{ id: string; perfil: Perfil; actuacion: Actuacion | null; semaforo: SemaforoProcedencia | null; proyecto?: boolean }>;
}

/** Sin tildes ni mayúsculas, para que «ampliacion» encuentre «Ampliación». */
function plano(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function ListaDeExpedientes({ filas }: { filas: FilaDeExpediente[] }) {
  const [perfil, setPerfil] = useState<Perfil | 'todos'>('todos');
  const [busqueda, setBusqueda] = useState('');
  const perfiles = useMemo(() => {
    const vistos: Perfil[] = [];
    for (const f of filas) for (const a of f.actuaciones) if (PERFILES[a.perfil] && !vistos.includes(a.perfil)) vistos.push(a.perfil);
    return vistos;
  }, [filas]);
  const visibles = useMemo(() => {
    const q = plano(busqueda.trim());
    return filas.filter((f) => {
      if (perfil !== 'todos' && !f.actuaciones.some((a) => a.perfil === perfil)) return false;
      if (!q) return true;
      const texto = [f.titulo, f.numero ?? '', ...f.actuaciones.map((a) => (a.actuacion ? ACTUACIONES[a.actuacion]?.nombre ?? '' : ''))].join(' ');
      return plano(texto).includes(q);
    });
  }, [filas, perfil, busqueda]);

  if (filas.length === 0) return null;
  return (
    <section className="overflow-hidden rounded-[14px] border border-border bg-card" aria-label="Mis expedientes">
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <h2 className="flex items-center gap-2 text-[18px] font-bold tracking-tight">
          Mis expedientes
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11.5px] font-semibold text-muted-foreground">{filas.length}</span>
        </h2>
        <div className="ml-auto flex w-full flex-wrap gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 sm:w-[240px] sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por contrato o asunto"
              aria-label="Buscar por contrato o asunto"
              className="w-full rounded-[9px] border border-border bg-background py-2 pl-8 pr-3 text-[13px] outline-none focus:border-generar-400"
            />
          </label>
          {perfiles.length > 1 && (
            <select
              value={perfil}
              onChange={(e) => setPerfil(e.target.value as Perfil | 'todos')}
              aria-label="Filtrar por perfil"
              className="rounded-[9px] border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-generar-400"
            >
              <option value="todos">Todos los perfiles</option>
              {perfiles.map((p) => (
                <option key={p} value={p}>
                  {PERFILES[p].nombre}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_110px_120px_88px] gap-3 border-b border-border bg-secondary/40 px-5 py-2 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground md:grid">
        <span>Contrato</span>
        <span>Actuación</span>
        <span>Documentos</span>
        <span>Actualización</span>
        <span className="text-right">Acciones</span>
      </div>

      {visibles.length === 0 ? (
        <p className="px-5 py-6 text-[13px] text-muted-foreground">Ningún expediente coincide con la búsqueda.</p>
      ) : (
        <ul className="divide-y divide-border">
          {visibles.map((f) => (
            <FilaDeLaLista key={f.id} f={f} />
          ))}
        </ul>
      )}
    </section>
  );
}

function FilaDeLaLista({ f }: { f: FilaDeExpediente }) {
  // La actuación en curso es la última: la que se abre al entrar.
  const actual = f.actuaciones[f.actuaciones.length - 1];
  const proyectos = f.actuaciones.filter((a) => a.proyecto).length;
  const Icono = actual ? ICONO_PERFIL[actual.perfil] : null;
  const color = actual ? COLOR_PERFIL[actual.perfil] : null;
  return (
    <li className="relative grid grid-cols-1 gap-2 px-4 py-3.5 transition-colors hover:bg-secondary/30 sm:px-5 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_110px_120px_88px] md:items-center md:gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-generar-700 dark:text-generar-400">
          <FolderOpen className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <Link href={`/generador/expedientes/${f.id}`} className="line-clamp-2 text-[13.5px] font-semibold leading-snug after:absolute after:inset-0 hover:underline">
            {f.titulo}
          </Link>
          <p className="truncate text-[11.5px] text-muted-foreground">{f.numero || 'Contrato por identificar'}</p>
        </div>
      </div>

      <div className="min-w-0 pl-12 md:pl-0">
        <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold">
          {actual?.semaforo && <Luz color={actual.semaforo} className="h-2 w-2 shrink-0" />}
          {actual?.actuacion ? ACTUACIONES[actual.actuacion]?.nombre : 'Por identificar'}
        </p>
        {actual && color && Icono && (
          <span className={cn('mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold', color.fondo, color.texto)}>
            <Icono className="h-3 w-3" /> {PERFILES[actual.perfil]?.nombre ?? actual.perfil}
          </span>
        )}
        {f.actuaciones.length > 1 && <span className="ml-1.5 text-[11px] text-muted-foreground">+{f.actuaciones.length - 1} antes</span>}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-12 text-[11.5px] text-muted-foreground md:contents">
        <span className="md:block">
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-800 dark:bg-sky-950/40 dark:text-sky-300" title={`${f.documentos} ${f.documentos === 1 ? 'archivo' : 'archivos'} en el expediente`}>
            <FileText className="h-3 w-3" />
            {proyectos} {proyectos === 1 ? 'proyecto' : 'proyectos'}
          </span>
        </span>
        <span className="md:block">
          <RelativeTime date={f.updated_at} />
        </span>
        <span className="hidden md:flex md:justify-end">
          <Link href={`/generador/expedientes/${f.id}`} tabIndex={-1} className="relative z-10 inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[12px] font-medium text-foreground hover:border-generar-300">
            Abrir
          </Link>
        </span>
      </div>
    </li>
  );
}
