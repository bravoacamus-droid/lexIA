'use client';

/**
 * El resultado del diagnóstico como lo pidió César (doc 30, respuestas 17 y
 * 22, 22/12/2026): el porcentaje de suficiencia, los dos controles por
 * separado —si están los documentos y si procede— y en qué termina. El
 * 100 % solo dice que la documentación está completa: con todo en regla el
 * análisis puede concluir que lo pedido no procede.
 */
import { AlertTriangle, CheckCircle2, CircleSlash, FileCheck2, FileText, Scale, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { resultadoDelDiagnostico, type ResultadoDelDiagnostico, type TonoDeControl } from '@/lib/ejecucion/suficiencia';
import type { AnalisisDeActuacion } from '@/lib/ejecucion/tipos';

const TEXTO: Record<TonoDeControl, string> = {
  verde: 'text-emerald-700 dark:text-emerald-300',
  ambar: 'text-amber-700 dark:text-amber-300',
  naranja: 'text-orange-700 dark:text-orange-300',
  rojo: 'text-red-700 dark:text-red-300',
  gris: 'text-muted-foreground',
};
const BARRA: Record<TonoDeControl, string> = {
  verde: 'bg-emerald-500',
  ambar: 'bg-amber-400',
  naranja: 'bg-orange-500',
  rojo: 'bg-red-500',
  gris: 'bg-muted-foreground',
};

const RESULTADO: Record<ResultadoDelDiagnostico['clave'], { icono: LucideIcon; caja: string }> = {
  concluido: { icono: CheckCircle2, caja: 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/25' },
  improcedencia: { icono: CircleSlash, caja: 'border-red-200 bg-red-50/60 dark:border-red-900/60 dark:bg-red-950/25' },
  condicionado: { icono: FileText, caja: 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/25' },
  insuficiente: { icono: AlertTriangle, caja: 'border-red-200 bg-red-50/60 dark:border-red-900/60 dark:bg-red-950/25' },
};

export function ResultadoDelAnalisis({ a, registrados, total, porValidar }: { a: AnalisisDeActuacion; registrados: number; total: number; porValidar: number }) {
  const r = resultadoDelDiagnostico(a);
  const { icono: Icono, caja } = RESULTADO[r.clave];
  return (
    <section aria-label="Resultado del diagnóstico" className="overflow-hidden rounded-[14px] border border-border">
      <div className="p-4">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div>
            <p className="text-[13px] font-semibold">Suficiencia documental e informativa</p>
            <p className="text-[12px] text-muted-foreground">
              {registrados} de {total} documentos registrados
              {porValidar > 0 && ` · ${porValidar} por validar`}
            </p>
          </div>
          <p className="text-[28px] font-bold leading-none tabular-nums">{a.suficiencia} %</p>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-secondary" role="meter" aria-valuenow={a.suficiencia} aria-valuemin={0} aria-valuemax={100} aria-label="Suficiencia documental e informativa">
          <div className={cn('h-full rounded-full', BARRA[r.documental.tono])} style={{ width: `${Math.max(2, a.suficiencia)}%` }} />
        </div>
      </div>
      <div className="grid border-t border-border sm:grid-cols-2 sm:divide-x sm:divide-border">
        <Control icono={FileCheck2} rotulo="Control documental" c={r.documental} />
        <Control icono={Scale} rotulo="Control técnico-normativo" c={r.normativo} className="border-t border-border sm:border-t-0" />
      </div>
      <div className={cn('flex items-start gap-3 border-t p-4', caja)}>
        <Icono className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <div className="min-w-0">
          <p className="text-[15.5px] font-bold leading-snug">Resultado: {r.titulo.charAt(0).toLowerCase() + r.titulo.slice(1)}</p>
          <p className="mt-0.5 text-pretty text-[12.5px] leading-relaxed">{r.texto}</p>
          <p className="mt-1.5 text-pretty text-[12.5px] leading-relaxed text-foreground/75">
            <span className="font-semibold">{r.estado.titulo}.</span> {r.estado.texto}
          </p>
        </div>
      </div>
    </section>
  );
}

function Control({ icono: Icono, rotulo, c, className }: { icono: LucideIcon; rotulo: string; c: { titulo: string; detalle: string; tono: TonoDeControl }; className?: string }) {
  return (
    <div className={cn('p-4', className)}>
      <p className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
        <Icono className="h-3.5 w-3.5" aria-hidden /> {rotulo}
      </p>
      <p className={cn('mt-1 text-[14px] font-bold leading-snug', TEXTO[c.tono])}>{c.titulo}</p>
      {c.detalle && <p className="mt-0.5 text-pretty text-[12.5px] leading-relaxed text-foreground/80">{c.detalle}</p>}
    </div>
  );
}
