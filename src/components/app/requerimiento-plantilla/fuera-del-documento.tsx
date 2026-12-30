'use client';

/**
 * Lo que quedó fuera del documento, con su motivo (guía maestra de César,
 * 28/12/2026: registrar por qué no corresponde y no confundirlo con lo que no
 * se sabe). El motivo es interno y no sale en el Word; las reglas, en
 * `lib/generadores/fuera-del-documento.ts`.
 */
import { useId, useState } from 'react';
import { EyeOff, PenLine, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAX_MOTIVO, reparoDelMotivo, type ApartadoFuera } from '@/lib/generadores/fuera-del-documento';

const EJEMPLO = 'Por ejemplo: el bien se entrega listo para usar y no requiere instalación';

/** El motivo de un apartado: se lee, y al pulsarlo se escribe. */
export function MotivoDeFuera({ titulo, valor, onGuardar }: { titulo: string; valor: string; onGuardar: (v: string) => void }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(valor);
  const cerrar = () => {
    setEditando(false);
    if (texto.trim() !== valor) onGuardar(texto.trim());
  };
  if (editando) {
    return (
      <Input
        autoFocus
        value={texto}
        maxLength={MAX_MOTIVO}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={cerrar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') cerrar();
          if (e.key === 'Escape') {
            setTexto(valor);
            setEditando(false);
          }
        }}
        placeholder={EJEMPLO}
        aria-label={`Por qué no corresponde: ${titulo}`}
        className="mt-1 h-10 text-[13.5px]"
      />
    );
  }
  const reparo = reparoDelMotivo(valor);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTexto(valor);
          setEditando(true);
        }}
        aria-label={`${valor ? 'Cambiar' : 'Anotar'} el motivo: ${titulo}`}
        className="group mt-0.5 inline-flex max-w-full items-start gap-1.5 rounded text-left text-[13px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={valor ? '' : 'underline decoration-dotted underline-offset-4'}>{valor || 'Anotar por qué no corresponde'}</span>
        {valor && <PenLine className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-50 group-hover:opacity-100" aria-hidden />}
      </button>
      {reparo && <p className="mt-1 text-[13px] text-amber-800 dark:text-amber-300">{reparo}</p>}
    </>
  );
}

export function ListaDeFuera({ fuera, onIncluir, onMotivo }: { fuera: ApartadoFuera[]; onIncluir: (id: string) => void; onMotivo: (id: string, v: string) => void }) {
  return (
    <ul className="divide-y divide-border">
      {fuera.map((c) => (
        <li key={c.id} className="flex items-start justify-between gap-3 py-2.5 text-[13.5px]">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{c.titulo}</p>
            <MotivoDeFuera titulo={c.titulo} valor={c.motivo} onGuardar={(v) => onMotivo(c.id, v)} />
          </div>
          <Button type="button" size="sm" variant="outline" className="h-8 shrink-0" aria-label={`Incluir ${c.titulo}`} onClick={() => onIncluir(c.id)}>
            <Plus className="h-3.5 w-3.5" />
            Incluir
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** «No corresponde», desde el propio apartado: pregunta el motivo y lo quita. Se puede quitar sin escribirlo. */
export function QuitarApartado({ valor, onQuitar }: { valor: string; onQuitar: (motivo: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState(valor);
  const id = useId();
  if (!abierto) {
    return (
      <Button type="button" variant="ghost" size="sm" className="mt-3 text-muted-foreground" onClick={() => setAbierto(true)}>
        <EyeOff className="h-3.5 w-3.5" />
        No corresponde
      </Button>
    );
  }
  const reparo = reparoDelMotivo(texto);
  return (
    <form
      className="mt-4 rounded-xl border border-border bg-secondary/40 p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        onQuitar(texto.trim());
      }}
    >
      <Label htmlFor={id} className="text-[13.5px]">
        ¿Por qué no corresponde en esta contratación?
      </Label>
      <Input id={id} autoFocus value={texto} maxLength={MAX_MOTIVO} onChange={(e) => setTexto(e.target.value)} placeholder={EJEMPLO} className="mt-1.5 h-10" aria-describedby={`${id}-ayuda`} />
      <p id={`${id}-ayuda`} className={reparo ? 'mt-1.5 text-[13px] text-amber-800 dark:text-amber-300' : 'mt-1.5 text-[13px] text-muted-foreground'} aria-live="polite">
        {reparo ?? 'Queda en el registro interno: no sale en el Word.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="submit" size="sm">
          Quitar el apartado
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setAbierto(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
