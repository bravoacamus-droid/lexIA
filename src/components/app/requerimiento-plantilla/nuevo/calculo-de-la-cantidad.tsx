'use client';

/** «Calcular cuánto necesito»: la cuenta de `generadores/demanda.ts`, a la vista. */
import { useState } from 'react';
import { Calculator, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { calcularDemanda, cantidadCalculada, demandaVacia, type Demanda } from '@/lib/generadores/demanda';
import type { ItemDeFichas } from '@/lib/generadores/fichas/tipos';

const DATOS: Array<{ id: keyof Omit<Demanda, 'fuente'>; rotulo: string; pista: string }> = [
  { id: 'usuarios', rotulo: '¿Cuántos lo usarán?', pista: 'Personas, puestos o sedes' },
  { id: 'porUsuario', rotulo: '¿Cuánto cada uno?', pista: 'En todo el periodo' },
  { id: 'existencias', rotulo: '¿Cuánto hay en almacén?', pista: 'Pon 0 si no hay' },
  { id: 'entregas', rotulo: '¿Cuánto está por llegar?', pista: 'De otra contratación' },
  { id: 'reserva', rotulo: '¿Reserva?', pista: 'Solo si la sustentas' },
];

export function CalculoDeLaCantidad({ item, onCambio }: { item: ItemDeFichas; onCambio: (c: Partial<ItemDeFichas>) => void }) {
  const [abierto, setAbierto] = useState(false);
  const d = item.demanda ?? demandaVacia();
  const cuenta = calcularDemanda(d);
  const puesta = cuenta.neta !== null && cantidadCalculada(cuenta) === item.cantidad.trim();
  const pon = (c: Partial<Demanda>) => onCambio({ demanda: { ...d, ...c } });
  const empezo = DATOS.some((x) => d[x.id].trim());

  if (!abierto) {
    return (
      <Button variant="link" size="sm" className="-mt-2 h-auto justify-start px-0 text-[13.5px]" onClick={() => setAbierto(true)}>
        <Calculator className="h-4 w-4" />
        {puesta ? `Cantidad calculada: ${cuenta.cuenta}` : 'Calcular cuánto necesito'}
      </Button>
    );
  }
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[14.5px] font-semibold">
          <Calculator className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          Calcula cuánto necesitas
        </h3>
        <Button variant="ghost" size="sm" onClick={() => setAbierto(false)}>
          Cerrar
        </Button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {DATOS.map((x) => (
          <div key={x.id}>
            <Label htmlFor={`demanda-${x.id}`} className="text-[13px]">
              {x.rotulo}
            </Label>
            <Input id={`demanda-${x.id}`} inputMode="decimal" maxLength={20} value={d[x.id]} placeholder={x.pista} onChange={(e) => pon({ [x.id]: e.target.value })} className="mt-1.5 bg-background" />
          </div>
        ))}
      </div>
      <Label htmlFor="demanda-fuente" className="mt-3 block text-[13px]">
        ¿De dónde salen estos datos?
      </Label>
      <Input id="demanda-fuente" maxLength={300} value={d.fuente} placeholder="Inventario, padrón, informe del almacén…" onChange={(e) => pon({ fuente: e.target.value })} className="mt-1.5 bg-background" />

      <div className="mt-3 text-[13.5px]" role="status">
        {cuenta.neta === null ? (
          empezo && <p className="text-muted-foreground">Falta: {cuenta.faltan.join('; ')}.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-semibold tabular-nums">{cuenta.cuenta}</p>
            {puesta ? (
              <span className="inline-flex items-center gap-1 text-generar-700 dark:text-generar-400">
                <Check className="h-4 w-4" /> Puesta en la cantidad
              </span>
            ) : (
              cuenta.neta > 0 && (
                <Button size="sm" onClick={() => onCambio({ cantidad: cantidadCalculada(cuenta) })}>
                  Usar esta cantidad
                </Button>
              )
            )}
          </div>
        )}
        {cuenta.notas.map((n) => (
          <p key={n} className="mt-1 text-[13px] text-muted-foreground">
            {n}
          </p>
        ))}
      </div>
    </div>
  );
}
