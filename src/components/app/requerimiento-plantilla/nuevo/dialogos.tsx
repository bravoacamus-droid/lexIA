'use client';

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { clasificar, type Clasificacion } from '@/lib/generadores/clasificar';
import { montoDe } from '@/lib/generadores/ensamblador';
import { anioEnLima, NOMBRE_DE_VIA, topeDeContratoMenor, type Via } from '@/lib/generadores/rutas';
import { cn } from '@/lib/utils';
import { ASPECTO_DE_VIA } from './piezas';

/** «¿Cuál elegir?»: las tres vías en el orden en que se revisan. */
export function DialogoDeVias({
  abierto,
  onCerrar,
  onElegir,
}: {
  abierto: boolean;
  onCerrar: () => void;
  onElegir: (v: Via) => void;
}) {
  const anio = anioEnLima();
  const tope = topeDeContratoMenor(anio);
  const filas: Array<{ via: Via; texto: string }> = [
    {
      via: 'catalogo',
      texto:
        'Se revisa primero. Si lo que necesitas está en un acuerdo marco vigente y el monto llega al mínimo de contratación, se compra por catálogo.',
    },
    {
      via: 'menor',
      texto: `Si toda la necesidad no pasa de 8 UIT${tope ? ` (S/ ${tope.toLocaleString('es-PE')} en ${anio})` : ''} y no corresponde el catálogo. Una misma necesidad no se parte para entrar aquí.`,
    },
    {
      via: 'seleccion',
      texto: 'Si pasa de 8 UIT: licitación, concurso, subasta inversa, comparación de precios y los demás procedimientos.',
    },
  ];
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>¿Qué vía elegir?</DialogTitle>
          <DialogDescription>Elige la que creas correcta: puedes cambiarla después y la DEC la confirma.</DialogDescription>
        </DialogHeader>
        <ol className="space-y-3">
          {filas.map(({ via, texto }, i) => {
            const a = ASPECTO_DE_VIA[via];
            return (
              <li key={via}>
                <button
                  type="button"
                  onClick={() => onElegir(via)}
                  className="flex w-full items-start gap-3 rounded-xl border border-border p-4 text-left transition-colors hover:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', a.suave)}>
                    <a.icono className={cn('h-5 w-5', a.tinta)} />
                  </span>
                  <span>
                    <span className="block text-[14.5px] font-semibold">
                      {i + 1}. {NOMBRE_DE_VIA[via]}
                    </span>
                    <span className="mt-0.5 block text-pretty text-[13px] leading-relaxed text-muted-foreground">{texto}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </DialogContent>
    </Dialog>
  );
}

const EJEMPLOS = [
  'Necesitamos la limpieza de las oficinas de la sede central por un año',
  'Compra de uniformes para el personal de atención al ciudadano',
  'Supervisión de la obra de mejoramiento del mercado',
];

/**
 * «Ayúdame a identificar cómo debo contratar» (César, 14/12/2026). Con dos
 * líneas propone objeto, tipo y vía; la persona lo confirma en el paso 1.
 */
export function DialogoIdentificar({
  abierto,
  inicial,
  via,
  onCerrar,
  onListo,
}: {
  abierto: boolean;
  inicial: { que: string; monto: string };
  via: Via | null;
  onCerrar: () => void;
  onListo: (datos: { que: string; monto: string }, c: Clasificacion) => void;
}) {
  const [que, setQue] = useState(inicial.que);
  const [monto, setMonto] = useState(inicial.monto);
  const [falta, setFalta] = useState(false);

  useEffect(() => {
    if (abierto) {
      setQue(inicial.que);
      setMonto(inicial.monto);
      setFalta(false);
    }
    // Solo al abrir: mientras está abierto manda lo que se escribe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  const seguir = () => {
    if (que.trim().length < 5) {
      setFalta(true);
      return;
    }
    onListo({ que: que.trim(), monto: monto.trim() }, clasificar(que, { via, monto: montoDe(monto) }));
  };

  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>¿Qué necesita tu área?</DialogTitle>
          <DialogDescription>
            Cuéntalo con tus palabras. A-LexIA te propone el objeto, el tipo y, si sabes el monto, la vía. Tú lo confirmas.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="identificar-que">Qué se necesita y para qué</Label>
            <Textarea
              id="identificar-que"
              rows={4}
              autoFocus
              value={que}
              onChange={(e) => {
                setQue(e.target.value);
                setFalta(false);
              }}
              aria-invalid={falta}
              aria-describedby={falta ? 'identificar-falta' : undefined}
              className="mt-1.5 text-[14.5px]"
            />
            {falta && (
              <p id="identificar-falta" role="alert" className="mt-1 text-xs text-destructive">
                Escribe al menos qué se va a contratar.
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {EJEMPLOS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => {
                    setQue(e);
                    setFalta(false);
                  }}
                  className="rounded-full border border-border px-3 py-1 text-left text-xs text-muted-foreground transition-colors hover:border-brand-400 hover:text-foreground"
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div className="max-w-[260px]">
            <Label htmlFor="identificar-monto">Monto total estimado, si lo sabes</Label>
            <Input
              id="identificar-monto"
              inputMode="decimal"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="S/ 40,000"
              className="mt-1.5"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={seguir}>
            <Sparkles className="h-4 w-4" />
            Ver qué me corresponde
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
