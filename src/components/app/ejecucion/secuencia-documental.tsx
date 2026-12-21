'use client';

/**
 * «Secuencia documental»: el panel fijo a la derecha del prototipo de
 * César (21/12/2026). Los documentos del mismo expediente, uno por perfil
 * que intervino, con su estado y su Word, y el botón «Generar documento
 * sucesivo», que solo aparece cuando el actual ya tiene borrador.
 */
import { useState } from 'react';
import { FileDown, Loader2, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ACTUACIONES, PERFILES, type Perfil } from '@/lib/ejecucion/catalogo';
import { siguientePaso } from '@/lib/ejecucion/continuacion';
import type { ActuacionDelExpediente } from '@/lib/ejecucion/estado';
import { TEXTO_NIVEL } from '@/lib/ejecucion/suficiencia';
import { ICONO_PERFIL } from './perfiles';
import { COLOR_PERFIL } from './colores';

export function estadoDeLaActuacion(x: ActuacionDelExpediente): { texto: string; tono: 'azul' | 'ambar' | 'verde' | 'gris' | 'rojo' } {
  if (x.estado === 'analizando') return { texto: 'Analizando', tono: 'gris' };
  if (x.estado === 'redactando') return { texto: 'Redactando', tono: 'gris' };
  if (x.estado === 'error' && !x.analisis) return { texto: 'Con error', tono: 'rojo' };
  if (x.borrador) return { texto: TEXTO_NIVEL[x.borrador.nivel], tono: x.borrador.nivel === 'revision_final' ? 'verde' : 'ambar' };
  if (x.analisis) return { texto: 'Diagnosticado', tono: 'azul' };
  return { texto: 'En preparación', tono: 'gris' };
}

export const TONO: Record<'azul' | 'ambar' | 'verde' | 'gris' | 'rojo', string> = {
  azul: 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300',
  ambar: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  verde: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  gris: 'bg-secondary text-muted-foreground',
  rojo: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300',
};

export function SecuenciaDocumental({
  expedienteId,
  actuaciones,
  activa,
  permitidos,
  ocupado,
  alElegir,
  alContinuar,
}: {
  expedienteId: string;
  actuaciones: ActuacionDelExpediente[];
  activa: string;
  permitidos: Perfil[];
  ocupado: boolean;
  alElegir: (id: string) => void;
  alContinuar: (perfil: Perfil, objetivo: string) => Promise<void>;
}) {
  const act = actuaciones.find((x) => x.id === activa);
  const conDocumento = actuaciones.filter((x) => x.borrador).length;
  return (
    <aside className="rounded-[14px] border border-border bg-card p-4 lg:sticky lg:top-4" aria-label="Secuencia documental">
      <h2 className="text-[16px] font-bold tracking-tight">Secuencia documental</h2>
      <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">Actores y documentos del mismo expediente.</p>
      <span className="mt-2 inline-block rounded-full bg-sky-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-sky-800 dark:bg-sky-950/40 dark:text-sky-300">
        {conDocumento} {conDocumento === 1 ? 'proyecto' : 'proyectos'}
      </span>

      <ol className="mt-3 space-y-1">
        {actuaciones.map((x) => {
          const Icono = ICONO_PERFIL[x.perfil];
          const e = estadoDeLaActuacion(x);
          const actual = x.id === activa;
          const titulo = x.borrador?.titulo ?? x.analisis?.documento.titulo ?? 'Por analizar';
          const figura = x.analisis?.actuacion ?? x.actuacion;
          return (
            <li key={x.id} className={cn('relative rounded-xl p-2.5 transition-colors', actual ? 'bg-generar-50/70 ring-1 ring-generar-100 dark:bg-generar-900/20 dark:ring-generar-900' : 'hover:bg-secondary/60')}>
              <button type="button" disabled={ocupado} onClick={() => alElegir(x.id)} className="flex w-full items-start gap-2.5 text-left disabled:cursor-wait" aria-current={actual ? 'step' : undefined}>
                <span className={cn('mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', COLOR_PERFIL[x.perfil].fondo)}>
                  <Icono className={cn('h-3.5 w-3.5', COLOR_PERFIL[x.perfil].texto)} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('inline-block rounded-md px-1.5 py-px text-[10.5px] font-semibold', COLOR_PERFIL[x.perfil].fondo, COLOR_PERFIL[x.perfil].texto)}>{PERFILES[x.perfil].nombre}</span>
                  <span className="mt-1 block text-[12.5px] font-semibold leading-snug">{titulo}</span>
                  {figura && <span className="block text-[11.5px] text-muted-foreground">{ACTUACIONES[figura].nombre}</span>}
                  <span className="mt-1 flex flex-wrap items-center gap-1">
                    <span className={cn('rounded-full px-2 py-px text-[10.5px] font-semibold', TONO[e.tono])}>{e.texto}</span>
                    {actual && <span className="rounded-full bg-generar-100 px-2 py-px text-[10.5px] font-semibold text-generar-800 dark:bg-generar-900/50 dark:text-generar-100">Documento actual</span>}
                  </span>
                </span>
              </button>
              {x.borrador && (
                <a
                  href={`/api/expedientes/${expedienteId}/actuaciones/${x.id}/word?que=documento&como=borrador`}
                  className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-border bg-card px-1.5 py-0.5 text-[10.5px] font-semibold text-muted-foreground hover:text-foreground"
                  title="Descargar el Word de este documento"
                >
                  <FileDown className="h-3 w-3" /> Word
                </a>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-3 border-t border-border pt-3">
        {act?.borrador && act.analisis ? (
          <DocumentoSucesivo act={act} actuaciones={actuaciones} permitidos={permitidos} ocupado={ocupado} alContinuar={alContinuar} alElegir={alElegir} />
        ) : (
          <p className="text-[12px] leading-relaxed text-muted-foreground">Genera y revisa el proyecto actual para continuar la secuencia.</p>
        )}
      </div>
    </aside>
  );
}

/**
 * El modal del prototipo («Se conservarán los archivos y el proyecto
 * actual como antecedentes»), aquí en el mismo panel: quién emite el
 * siguiente documento, preseleccionado según la cadena, y su objetivo.
 */
function DocumentoSucesivo({
  act,
  actuaciones,
  permitidos,
  ocupado,
  alContinuar,
  alElegir,
}: {
  act: ActuacionDelExpediente;
  actuaciones: ActuacionDelExpediente[];
  permitidos: Perfil[];
  ocupado: boolean;
  alContinuar: (perfil: Perfil, objetivo: string) => Promise<void>;
  alElegir: (id: string) => void;
}) {
  const { siguiente } = siguientePaso(act.analisis!, act.perfil);
  const propuesto = siguiente && permitidos.includes(siguiente.perfil as Perfil) ? (siguiente.perfil as Perfil) : permitidos.find((p) => p !== act.perfil);
  const [abierto, setAbierto] = useState(false);
  const [perfil, setPerfil] = useState<Perfil | undefined>(propuesto);
  const [objetivo, setObjetivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  // El documento de ese perfil que ya continúa este, si lo hay.
  const yaExiste = perfil ? actuaciones.find((x) => x.continua_de === act.id && x.perfil === perfil) : undefined;
  if (!propuesto) return null;
  if (!abierto)
    return (
      <button
        type="button"
        disabled={ocupado}
        onClick={() => setAbierto(true)}
        className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-generar-500 px-3 py-2.5 text-[13px] font-semibold text-white hover:bg-generar-600 disabled:opacity-50"
      >
        <Plus className="h-4 w-4" /> Generar documento sucesivo
      </button>
    );
  return (
    <form
      className="space-y-2.5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!perfil) return;
        setEnviando(true);
        try {
          await alContinuar(perfil, objetivo.trim() || `Evaluar los antecedentes del expediente y el proyecto previo de ${PERFILES[act.perfil].nombre}.`);
          setAbierto(false);
          setObjetivo('');
        } finally {
          setEnviando(false);
        }
      }}
    >
      <p className="text-[12px] leading-relaxed text-muted-foreground">Se conservan los archivos y el proyecto actual como antecedentes, y se diagnostica según el nuevo perfil.</p>
      <label className="block text-[12px] font-semibold">
        Actor emisor
        <select value={perfil} onChange={(e) => setPerfil(e.target.value as Perfil)} className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-[12.5px] font-normal">
          {permitidos
            .filter((p) => p !== act.perfil)
            .map((p) => (
              <option key={p} value={p}>
                {PERFILES[p].nombre}
                {siguiente?.perfil === p ? ' (sigue en la cadena)' : ''}
              </option>
            ))}
        </select>
      </label>
      {yaExiste && (
        <p className="rounded-lg bg-amber-50 p-2.5 text-[12px] leading-relaxed text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          Ya hay un documento de {PERFILES[yaExiste.perfil].nombre} que continúa este.{' '}
          <button type="button" onClick={() => alElegir(yaExiste.id)} className="font-semibold underline underline-offset-2">
            Abrirlo
          </button>{' '}
          o continuar para preparar otro.
        </p>
      )}
      <label className="block text-[12px] font-semibold">
        Objetivo del siguiente documento
        <textarea
          value={objetivo}
          onChange={(e) => setObjetivo(e.target.value)}
          rows={3}
          maxLength={1500}
          placeholder={`Evaluar los antecedentes del expediente y el proyecto previo de ${PERFILES[act.perfil].nombre}.`}
          className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-[12.5px] font-normal"
        />
      </label>
      <div className="flex gap-2">
        <button type="button" onClick={() => setAbierto(false)} className="rounded-lg border border-border px-3 py-1.5 text-[12.5px] font-medium hover:bg-secondary">
          Cancelar
        </button>
        <button type="submit" disabled={enviando || ocupado || !perfil} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-generar-500 px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-generar-600 disabled:opacity-50">
          {enviando && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Continuar
        </button>
      </div>
    </form>
  );
}
