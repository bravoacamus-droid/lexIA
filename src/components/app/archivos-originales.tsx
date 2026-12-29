'use client';

/**
 * Los archivos que se subieron, para volver a descargarlos (César,
 * 28/12/2026): se guardan 30 días y en los últimos cinco el aviso va en
 * rojo. Es la misma tarjeta en todos los módulos.
 */
import { useEffect, useState } from 'react';
import { AlertTriangle, ChevronDown, Download, FileText, FolderDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cuandoSeBorran, diasQueQuedan, porVencer } from '@/lib/archivos/plazo-originales';
import type { DeQuien } from '@/lib/archivos/originales';
import { cn, formatBytes } from '@/lib/utils';

interface Archivo {
  n: number;
  nombre: string;
  peso: number;
  vence: number;
}

const enDia = (t: number) => new Date(t).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Lima' });

function entregar(href: string, nombre: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Un PDF de más de 45 MB se subió en partes: se entrega entero, como lo subieron. */
async function unir(enlaces: string[]): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const entero = await PDFDocument.create();
  for (const e of enlaces) {
    const r = await fetch(e);
    if (!r.ok) throw new Error('No se pudo descargar una de sus partes.');
    const parte = await PDFDocument.load(await r.arrayBuffer(), { ignoreEncryption: true });
    (await entero.copyPages(parte, parte.getPageIndices())).forEach((pg) => entero.addPage(pg));
  }
  return new Blob([(await entero.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}

export function ArchivosOriginales({ de, id, version, className }: { de: DeQuien; id: string; /** Cambia cuando se sube otro: se vuelve a leer. */ version?: string | number; className?: string }) {
  const [datos, setDatos] = useState<{ archivos: Archivo[]; hubo: boolean } | null>(null);
  const [abierta, setAbierta] = useState<boolean | null>(null);
  const [bajando, setBajando] = useState<number | null>(null);

  useEffect(() => {
    let vivo = true;
    fetch(`/api/archivos?de=${de}&id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => vivo && setDatos(j))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [de, id, version]);

  if (!datos) return null;
  if (datos.archivos.length === 0) {
    if (!datos.hubo) return null;
    return (
      <p className={cn('flex items-center gap-2 text-[12.5px] text-muted-foreground', className)}>
        <FolderDown className="h-4 w-4 shrink-0" aria-hidden /> Los archivos originales ya no están guardados: se conservan 30 días. El resultado sigue aquí.
      </p>
    );
  }

  const vence = Math.min(...datos.archivos.map((a) => a.vence));
  const dias = diasQueQuedan(vence);
  const urge = porVencer(dias);
  const cuantos = datos.archivos.length;
  const ver = abierta ?? urge;

  async function bajar(a: Archivo) {
    setBajando(a.n);
    try {
      const r = await fetch(`/api/archivos?de=${de}&id=${encodeURIComponent(id)}&n=${a.n}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail ?? 'Vuelve a intentarlo.');
      if (j.enlaces.length === 1) entregar(j.enlaces[0], j.nombre);
      else {
        const url = URL.createObjectURL(await unir(j.enlaces));
        entregar(url, j.nombre);
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch (e) {
      toast.error('No se pudo descargar el archivo', { description: (e as Error).message });
    } finally {
      setBajando(null);
    }
  }

  return (
    <section
      aria-label="Archivos originales"
      className={cn('rounded-2xl border bg-card p-4 shadow-ficha', urge ? 'border-red-300 dark:border-red-900' : 'border-border', className)}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={cn(
            'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
            urge ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400' : 'bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-400',
          )}
        >
          {urge ? <AlertTriangle className="h-5 w-5" aria-hidden /> : <FolderDown className="h-5 w-5" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-[14.5px] font-semibold">Archivos originales</h2>
          <p className={cn('text-pretty text-[13px]', urge ? 'font-medium text-red-700 dark:text-red-300' : 'text-muted-foreground')}>
            {urge
              ? `${cuandoSeBorran(dias, cuantos === 1)}. ${cuantos === 1 ? 'Descárgalo si lo necesitas' : 'Descárgalos si los necesitas'}; el resultado se conserva.`
              : `${cuantos === 1 ? '1 archivo' : `${cuantos} archivos`} · para descargar hasta el ${enDia(vence)}`}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setAbierta(!ver)} aria-expanded={ver}>
          {ver ? 'Ocultar' : 'Ver archivos'} <ChevronDown className={cn('h-4 w-4 transition-transform', ver && 'rotate-180')} />
        </Button>
      </div>
      {ver && (
        <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {datos.archivos.map((a) => (
            <li key={a.n} className="flex min-w-0 items-center gap-3 rounded-xl border border-border p-3">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium" title={a.nombre}>
                  {a.nombre}
                </p>
                <p className="text-[12px] text-muted-foreground">
                  {formatBytes(a.peso)}
                  {a.vence !== vence && ` · hasta el ${enDia(a.vence)}`}
                </p>
              </div>
              <Button variant="subtle" size="sm" onClick={() => void bajar(a)} disabled={bajando !== null} aria-label={`Descargar ${a.nombre}`}>
                {bajando === a.n ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                <span className="hidden sm:inline">Descargar</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
