import { cn } from '@/lib/utils';
import type { FilaDeFactor, ResultadoDelFactor } from '@/lib/evaluacion/bases/factores-de-evaluacion';

/**
 * Los factores de evaluación de las bases, uno por fila, con lo que permite
 * su formato y el resultado (César, documento 32, 28/12/2026). Al elegir uno
 * con hallazgos, la lista de abajo muestra solo los suyos.
 */
const TONO: Record<ResultadoDelFactor, string> = {
  Conforme: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200',
  'Sin revisar': 'bg-secondary text-muted-foreground',
  'Requiere sustento o precisión': 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200',
  Inconsistencia: 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
  'Incumplimiento normativo': 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200',
  'Factor obligatorio omitido': 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200',
  'Factor no permitido': 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200',
  'Evaluador incompatible': 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200',
};

/** «PLAZO DE ENTREGA» se lee mejor como «Plazo de entrega». BIM y BEP siguen en mayúsculas. */
const legible = (n: string) => (n === n.toUpperCase() ? (n.charAt(0) + n.slice(1).toLowerCase()).replace(/\b(bim|bep)\b/g, (x) => x.toUpperCase()) : n);

export function TablaDeFactores({ filas, elegido, onElegir }: { filas: FilaDeFactor[]; elegido: string | null; onElegir: (nombre: string | null) => void }) {
  const total = filas.reduce((s, f) => s + (f.puntos ?? 0), 0);
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full min-w-[640px] text-left text-[13px]">
        <caption className="sr-only">Factores de evaluación de las bases y su resultado</caption>
        <thead className="bg-secondary/50 text-[11.5px] text-muted-foreground">
          <tr>
            {['Factor de evaluación', 'Puntos', 'En las bases estándar', 'Quién evalúa', 'Resultado'].map((t) => (
              <th key={t} scope="col" className="px-3 py-2 font-semibold">
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => {
            const activo = elegido === f.nombre;
            const limite = [f.minimo !== undefined ? `mínimo ${f.minimo}` : '', f.maximo !== undefined ? `máximo ${f.maximo}` : ''].filter(Boolean).join(', ');
            return (
              <tr key={`${f.nombre}-${i}`} className={cn('border-t border-border align-top', activo && 'bg-brand-50 dark:bg-brand-950/30')}>
                <th scope="row" className="px-3 py-2.5 font-medium">
                  {legible(f.nombre)}
                </th>
                <td className="px-3 py-2.5 tabular-nums">{f.puntos ?? '—'}</td>
                <td className="px-3 py-2.5 text-muted-foreground">
                  {f.caracter}
                  {limite && <span className="block text-[11.5px]">{limite} puntos</span>}
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">{f.evaluador ?? 'El formato no lo precisa'}</td>
                <td className="px-3 py-2.5">
                  <span className={cn('inline-block rounded-md px-2 py-0.5 text-[11.5px] font-semibold', TONO[f.resultado])}>{f.resultado}</span>
                  {f.hallazgos.length > 0 && (
                    <button
                      type="button"
                      aria-pressed={activo}
                      onClick={() => onElegir(activo ? null : f.nombre)}
                      className="mt-1 block text-[12px] font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-400"
                    >
                      {activo ? 'Ver todos' : f.hallazgos.length === 1 ? 'Ver su hallazgo' : `Ver sus ${f.hallazgos.length} hallazgos`}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t border-border bg-secondary/30 font-semibold">
            <th scope="row" className="px-3 py-2">
              Total
            </th>
            <td className="px-3 py-2 tabular-nums">{total}</td>
            <td colSpan={3} className="px-3 py-2 text-[12px] font-normal text-muted-foreground">
              «Conforme» quiere decir que no se halló nada en su contra, no que la Entidad no deba sustentarlo.
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
